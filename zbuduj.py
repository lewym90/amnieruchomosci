"""Buduje stronę z szablonów i treści (zrodla/) do plików, które serwuje GitHub Pages.

    pip install -r zrodla/requirements.txt
    python zbuduj.py

Szablony to zwykłe szablony Django, a treść to pliki JSON o tym samym kształcie,
jaki dostanie panel „Strona www” w Mojej Agencji. Dzięki temu przeniesienie strony
do programu to skopiowanie szablonów i zaimportowanie JSON-ów do bazy (opis
w docs/PRZEKAZANIE-MOJA-AGENCJA.md). Nie edytuj index.html, en/, uk/ ani static/
ręcznie: każde budowanie zapisuje je od nowa.

Powstają: strona główna i cztery usługi w trzech językach, a po polsku także poradniki
(zrodla/poradniki/pl/*.md) i dzielnice Krakowa (zrodla/dzielnice/pl.json).
"""

import hashlib
import json
import re
import shutil
import sys
from datetime import date
from pathlib import Path

import django
from django.conf import settings
from django.utils.html import format_html

KATALOG = Path(__file__).resolve().parent
ZRODLA = KATALOG / "zrodla"
sys.path.insert(0, str(ZRODLA))


def wczytaj(nazwa):
    return json.loads((ZRODLA / "tresc" / f"{nazwa}.json").read_text(encoding="utf-8"))


def wersja_plikow():
    """Skrót z zawartości źródeł — zmienia się po każdej zmianie, więc
    przeglądarki pobierają nowy CSS i JS zamiast trzymać stary."""
    h = hashlib.sha256()
    for p in sorted(ZRODLA.rglob("*")):
        if p.is_file() and "__pycache__" not in p.parts:
            h.update(p.relative_to(ZRODLA).as_posix().encode())
            h.update(p.read_bytes())
    return h.hexdigest()[:10]


def skrot(tekst):
    """Opis dla wyszukiwarki: całe zdania, najwyżej 160 znaków."""
    wynik = ""
    for zdanie in re.split(r"(?<=[.?!]) ", tekst):
        if wynik and len(wynik) + len(zdanie) > 158:
            break
        wynik = (wynik + " " + zdanie).strip()
    return wynik


def pola_firmy(w, t):
    """Wartości do wstawienia w treść ([[pole]]). Puste = znacznik do uzupełnienia."""
    firma, napisy = w["firma"], t["wspolne"]

    def ph(opis):
        return format_html('<span class="ph" title="{}">[{}]</span>', napisy["do_uzupelnienia"], opis)

    puste = napisy["puste"]

    def pole(klucz, opis):
        return format_html("{}", firma[klucz]) if firma.get(klucz) else ph(opis)

    def cena_raportu():
        ceny = firma.get("cena_raportu") or {}
        if not (ceny.get("mieszkanie") and ceny.get("dom")):
            return ph(puste["cena_raportu"])
        return format_html("{}", napisy["cena_raportu_wzor"].format(**ceny))

    polisy = [
        format_html(
            "{} – {} {}, {}",
            wsp["imie_nazwisko"],
            napisy["polisa_nr"],
            wsp["polisa_oc"] or ph(puste["numer"]),
            wsp["ubezpieczyciel"] or ph(puste["towarzystwo"]),
        )
        for wsp in firma["wspolnicy"]
    ]
    okna = t["okna"]["rodo"]
    return {
        "_jezyk": t["jezyk"],
        "nazwa_pelna": pole("nazwa_pelna", w["firma"]["marka"]),
        "adres": pole("adres", puste["adres"]),
        "nip": pole("nip", puste["numer"]),
        "regon": pole("regon", puste["numer"]),
        "telefon": pole("telefon", puste["telefon"]),
        "email": pole("email", puste["email"]),
        "stawka": pole("stawka", puste["stawka"]),
        "cena_raportu": cena_raportu(),
        "okres_przechowywania_zapytan": pole("okres_przechowywania_zapytan", puste["okres"]),
        "polisy": format_html("; ".join(["{}"] * len(polisy)), *polisy),
        "rok": str(date.today().year),
        "formularz_dane": okna["formularz_program"] if w["program"]["zapytania"] else okna["formularz_poczta"],
        "poza_eog": ph(okna["poza_eog"]),
        "okres_ochronny": pole("okres_ochronny", puste["okres"]),
    }


def obrazy(w, static):
    wynik = {}
    for klucz, z in w["zdjecia"].items():
        szer = z["szerokosci"]
        najw = szer[-1]
        adresy = {s: static(f"strona/img/{z['plik']}-{s}.webp") for s in szer}
        wynik[klucz] = {
            "src": adresy[szer[0]],
            "srcset": ", ".join(f"{adresy[s]} {s}w" for s in szer),
            "szerokosc": najw,
            "wysokosc": z[f"wysokosc_{najw}"],
            "ai": z["ai"],
        }
    return wynik


def dane_strukturalne(w, t, adres):
    firma = w["firma"]
    dane = {
        "@context": "https://schema.org",
        "@type": "RealEstateAgent",
        "name": firma["marka"],
        "url": adres,
        "description": t["meta"]["opis"],
        "image": w["strona"]["adres"] + "static/strona/img/og.jpg",
        "logo": w["strona"]["adres"] + "static/strona/img/logo.webp",
        "areaServed": [{"@type": "City", "name": "Kraków"}]
        + [{"@type": "AdministrativeArea", "name": g["nazwa"]} for g in t["obszar"]["grupy"][1:]],
        "knowsLanguage": [j["kod"] for j in w["jezyki"]],
    }
    if firma.get("telefon"):
        dane["telephone"] = firma["telefon"]
    if firma.get("email"):
        dane["email"] = firma["email"]
    tekst = json.dumps(dane, ensure_ascii=False)
    return tekst.replace("<", "\\u003c")


def odmien(wzor, **pola):
    return wzor.format(**pola)


def procent(n, p_t):
    if n < 0.1:
        return p_t["dz_brak"]
    return p_t["dz_ponizej"] if n < 1 else odmien(p_t["dz_ok"], n=round(n))


def wczytaj_poradniki(t, baza):
    """Poradniki Markdown z nagłówkiem YAML: ten sam format importuje Moja Agencja."""
    import yaml
    from markdown_it import MarkdownIt

    from strona_tagi import sierotki

    kolejnosc = ["jak-sprawdzic-mieszkanie-przed-zadatkiem", "mieszkanie-po-spadku-krakow", "sprzedaz-przed-5-latami-podatek", "spoldzielcze-wlasnosciowe-prawo-sprzedaz", "kamienica-krakow-zakup"]  # fmt: skip
    cel = {"raport": ("raport", 2), "sprawy-trudne": ("sprawa_trudna", 1), "uslugi": ("sprzedaz", 0)}
    wynik = []
    for plik in sorted((ZRODLA / "poradniki" / "pl").glob("*.md"), key=lambda x: kolejnosc.index(x.stem)):
        _, glowa, tresc = plik.read_text(encoding="utf-8").split("---\n", 2)
        m = yaml.safe_load(glowa)
        tresc = tresc.split("\n*Poradnik opisuje stan prawny")
        nota = ("*Poradnik opisuje stan prawny" + tresc[1]) if len(tresc) > 1 else ""
        html = MarkdownIt("commonmark", {"html": False, "linkify": False}).render(tresc[0] + "\n" + nota)
        spis = []

        def naglowek(mm):
            czysty = re.sub(r"<[^>]+>|^\d+\.\s*", "", mm.group(1))
            kotwica = slug(czysty)
            spis.append({"id": kotwica, "tekst": czysty})
            return f'<h2 id="{kotwica}">{mm.group(1)}</h2>'

        html = re.sub(r"<h2>(.*?)</h2>", naglowek, html)
        html = re.sub(r">([^<]+)<", lambda mm: ">" + sierotki(mm.group(1).replace("\n", " "), "pl") + "<", html)
        zrodla = []
        for z in m["zrodla"]:
            u = re.search(r"(https?://\S+)$", z)
            zrodla.append({"opis": z[: u.start()].rstrip(" :") if u else z, "url": u.group(1) if u else ""})
        zap, nr = cel[m["powiazane"]]
        wynik.append({
            "slug": m["slug"], "tytul": m["tytul"], "opis": m["opis"], "html": html, "spis": spis, "zrodla": zrodla,
            "stan": t["podstrony"]["stan_prawny"].format(data=m["stan_prawny"]), "data": str(m["data"]), "zapytanie": zap,
            "przycisk": t["uslugi"]["lista"][nr]["przycisk"], "powiazane": m["powiazane"], "adres": f"{baza}poradniki/{m['slug']}/",
        })  # fmt: skip
    return wynik


def slug(nazwa):
    nazwa = nazwa.lower()
    for a, b in zip("ąćęłńóśźż", "acelnoszz", strict=True):
        nazwa = nazwa.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", nazwa).strip("-")


def wczytaj_dzielnice(t, baza, static, poradniki):
    """Dzielnice Krakowa: własny opis i liczby policzone z map (zrodla/dzielnice/pl.json)."""
    p_t = t["podstrony"]
    karty = t["krakow"]["karty"]  # zabytki, powódź, lotnisko, wyrobiska, spółdzielnie, plan
    wynik = []
    for d in json.loads((ZRODLA / "dzielnice" / "pl.json").read_text(encoding="utf-8"))["dzielnice"]:
        n = d["liczby"]
        wiersze = [
            (p_t["dz_pow"], f"{n['powierzchnia']:.1f} km²".replace(".", ",")),
            (p_t["dz_zab"], procent(n["obszary_zabytkowe"], p_t)),
            (p_t["dz_p100"], procent(n["powodz_100"], p_t)),
            (p_t["dz_p500"], procent(n["powodz_500"], p_t)),
            (p_t["dz_wal"], procent(n["wal"], p_t)),
        ]
        if n["lotnisko_strefy"]:
            wzor = p_t["dz_strefy"] if len(n["lotnisko_strefy"]) > 1 else p_t["dz_strefa"]
            strefy = ", ".join(n["lotnisko_strefy"])
            wiersze.append((p_t["dz_lot"], odmien(wzor, ile=procent(n["lotnisko"], p_t), strefy=strefy)))
        numery = [5, 4]
        if n["lotnisko_strefy"]:
            numery.insert(0, 2)
        if n["powodz_100"] >= 1 or n["wal"] >= 5:
            numery.insert(0, 1)
        if n["obszary_zabytkowe"] >= 3:
            numery.insert(0, 0)
        obraz = f"strona/dzielnice/{d['slug']}"
        wynik.append(dict(
            d, adres=f"{baza}obszar/{d['slug']}/", numer_opis=odmien(p_t["dz_numer"], n=d["numer"]),
            naglowek=odmien(p_t["dz_naglowek"], gdzie=d["gdzie"]), sprawdzamy_tytul=odmien(p_t["dz_sprawdzamy"], gdzie=d["gdzie"]),
            obraz_alt=odmien(p_t["dz_alt"], miejsce=d["nazwa"]), obraz=static(obraz + ".webp"), obraz_maly=static(obraz + "-m.webp"),
            wiersze=[{"nazwa": a, "wartosc": b} for a, b in wiersze], karty=[karty[i] for i in numery],
            poradniki_l=[p for s in d["poradniki"] for p in poradniki if p["slug"] == s],
        ))  # fmt: skip
    return wynik


# pytania z FAQ pasujące do usługi (numery z faq.pytania) i poradniki
USLUGI = {
    "sprzedaz": ([0, 6, 7, 4, 5], ["sprzedaz-przed-5-latami-podatek", "mieszkanie-po-spadku-krakow"]),
    "sprawy-trudne": ([0, 4, 5], ["mieszkanie-po-spadku-krakow", "kamienica-krakow-zakup"]),
    "raport-weryfikacyjny": ([1, 0, 5], ["jak-sprawdzic-mieszkanie-przed-zadatkiem", "spoldzielcze-wlasnosciowe-prawo-sprzedaz"]),
    "najem": ([0, 9, 4, 5], []),
}  # fmt: skip


def main():
    w = wczytaj("wspolne")
    baza = w["strona"]["sciezka_bazowa"]
    settings.configure(
        DEBUG=False,
        USE_I18N=False,
        STATIC_URL=baza + "static/",
        TEMPLATES=[
            {
                "BACKEND": "django.template.backends.django.DjangoTemplates",
                "DIRS": [str(ZRODLA / "szablony")],
                "OPTIONS": {"libraries": {"strona": "strona_tagi"}, "string_if_invalid": "§BRAK§"},
            }
        ],
    )
    django.setup()
    from django.template.loader import render_to_string
    from django.templatetags.static import static

    wersja = wersja_plikow()

    # pliki statyczne: zrodla/statyczne/strona → static/strona
    cel_static = KATALOG / "static"
    if cel_static.exists():
        shutil.rmtree(cel_static)
    shutil.copytree(ZRODLA / "statyczne", cel_static)
    if not w["podstrony"]["dzielnice"]:
        shutil.rmtree(cel_static / "strona/dzielnice", ignore_errors=True)
    przyklady = w["oferty_przykladowe"]["wlaczone"] and (ZRODLA / "przyklady/oferty.json").exists()
    if przyklady:
        shutil.copytree(ZRODLA / "przyklady", cel_static / "strona/przyklady")
    for k in ("uslugi", "poradniki", "obszar", "en", "uk"):
        shutil.rmtree(KATALOG / k, ignore_errors=True)

    jezyki = w["jezyki"]
    for j in jezyki:
        j["adres"] = w["strona"]["adres"] + j["sciezka"]
        j["href"] = baza + j["sciezka"]
    domena = w["strona"]["adres"][: -len(baza)] if w["strona"]["adres"].endswith(baza) else w["strona"]["adres"].rstrip("/")

    bledy, adresy_stron = [], []
    z_mapa = w["mapa"]["wlaczona"]

    def zapisz(szablon, sciezka, kontekst):
        html = render_to_string(szablon, kontekst)
        html = re.sub(r"\n[ \t]*(?=\n)", "", html)
        if "§BRAK§" in html:
            bledy.append(f"{sciezka or 'index'}: brakująca treść w szablonie (szukaj §BRAK§ w wyniku)")
        cel = KATALOG / sciezka / "index.html"
        cel.parent.mkdir(parents=True, exist_ok=True)
        cel.write_text(html, encoding="utf-8")
        adresy_stron.append(w["strona"]["adres"] + sciezka)

    for j in jezyki:
        t = wczytaj(j["kod"])
        pl = j["kod"] == "pl"
        pola = pola_firmy(w, t)
        uklad = [
            dict(s, szablon=f"strona/sekcje/{s['sekcja']}.html")
            for s in w["uklad"]
            if s.get("gdy_mapa") in (None, z_mapa)
        ]
        dane_js = {
            "jezyk": j["kod"],
            "program": w["program"],
            "przyklady": static("strona/przyklady/") if przyklady else "",
            "email": w["firma"]["email"],
            "teksty": t["js"],
            "formularz": {
                "sprawy": {o["wartosc"]: o["tekst"] for o in t["kontakt"]["formularz"]["sprawy"]},
                "rodzaje": {o["wartosc"]: o["tekst"] for o in t["kontakt"]["formularz"]["rodzaje"]},
                "sytuacje": {o["wartosc"]: o["tekst"] for o in t["kontakt"]["formularz"]["sytuacje"]},
                "cele": {o["wartosc"]: o["tekst"] for o in t["kontakt"]["formularz"]["cele"]},
            },
            "raport": {"wiecej": t["raport"]["przycisk_wiecej"], "zwin": t["raport"]["przycisk_zwin"]},
        }
        poradniki = wczytaj_poradniki(t, j["href"]) if pl and w["podstrony"]["poradniki"] else []
        dzielnice = wczytaj_dzielnice(t, j["href"], static, poradniki) if pl and w["podstrony"]["dzielnice"] else []
        uslugi = [dict(u, adres=f"{j['href']}uslugi/{u['slug']}/") for u in t["uslugi"]["lista"]]
        wspolny = {
            "jezyk": j["kod"],
            "t": t,
            "w": w,
            "pola": pola,
            "jezyki": jezyki,
            "obrazy": obrazy(w, static),
            "adres_og_obrazu": w["strona"]["adres"] + "static/strona/img/og.jpg",
            "sciezka_bazowa": baza,
            "dane_js": dane_js,
            "wersja": wersja,
            "uslugi": uslugi,
            "poradniki": poradniki,
            "dzielnice": dzielnice,
            "adresy": {"poradniki": j["href"] + "poradniki/", "obszar": j["href"] + "obszar/"},
            "dom": "",
        }
        glowna = {
            "tytul": t["meta"]["tytul"], "opis": t["meta"]["opis"], "og_tytul": t["meta"]["og_tytul"], "og_opis": t["meta"]["og_opis"],
            "rodzaj": "website", "wersje": jezyki, "jezyki": jezyki,
        }  # fmt: skip
        zapisz("strona/glowna.html", j["sciezka"], dict(
            wspolny, strona=glowna, uklad=uklad, adres_kanoniczny=j["adres"], dane_strukturalne=dane_strukturalne(w, t, j["adres"]),
            dane_js=dict(dane_js, mapa={
                "skrypt": static("strona/mapa/mapa.js") + "?v=" + wersja,
                "pracownik": static("strona/mapa/kafel.js") + "?v=" + wersja,
                "dane": static("strona/mapa/dane/"),
                "etykiety": t["mapa"]["etykiety"],
                "punkt": t["mapa"]["punkt"],
            } if z_mapa else None),
        ))  # fmt: skip

        # ---- podstrony
        dom = j["href"]
        pola_pod = dict(pola, _dom=dom)
        p_t = t["podstrony"]
        biuro = {"@type": "RealEstateAgent", "name": w["firma"]["marka"], "url": w["strona"]["adres"]}

        def podstrona(szablon, sciezka, tytul, opis, okruszki, dane, wielojezyczna=False, rodzaj="website", ld=None, **k):
            adres = j["adres"] + sciezka
            inne = [dict(x, href=x["href"] + sciezka, adres=x["adres"] + sciezka) for x in jezyki] if wielojezyczna else [dict(x) for x in jezyki]
            if not wielojezyczna:
                inne[0] = dict(inne[0], href=dom + sciezka, adres=adres)
            strona = {"tytul": tytul, "opis": opis, "og_tytul": tytul, "og_opis": opis, "rodzaj": rodzaj, "wersje": inne if wielojezyczna else [], "jezyki": inne}
            okr = {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": n, "name": o["nazwa"], "item": domena + (o["adres"] or dom + sciezka)}
                for n, o in enumerate([{"nazwa": p_t["menu"], "adres": dom}] + okruszki, 1)]}
            graf = {"@context": "https://schema.org", "@graph": [okr] + ([ld] if ld else [])}
            zrodlo = dane.get("u") or dane.get("p") or {}
            koniec = {"koniec_cel": zrodlo.get("zapytanie", "sprzedaz"), "koniec_przycisk": zrodlo.get("przycisk", t["nawigacja"]["cta"])}
            zapisz(szablon, j["sciezka"] + sciezka, dict(
                wspolny, **koniec, dom=dom, pola=pola_pod, strona=strona, adres_kanoniczny=adres, okruszki=okruszki,
                dane_strukturalne=json.dumps(graf, ensure_ascii=False).replace("<", "\\u003c"), **dane, **k,
            ))  # fmt: skip

        for u in uslugi:
            pyt, por = USLUGI[u["slug"]]
            podstrona(
                "strona/podstrony/usluga.html", f"uslugi/{u['slug']}/", odmien(p_t["usluga_tytul"], usluga=u["tytul"]), skrot(u["akapity"][0]),
                [{"nazwa": u["tytul"], "adres": ""}],
                {"u": u, "pytania": [t["faq"]["pytania"][n] for n in pyt], "zwiazane": [p for s in por for p in poradniki if p["slug"] == s]},
                wielojezyczna=True,
                ld={"@type": "Service", "name": u["tytul"], "description": u["podtytul"], "provider": biuro, "areaServed": {"@type": "City", "name": "Kraków"}},
            )  # fmt: skip
        if poradniki:
            lista = {"nazwa": p_t["poradniki"], "adres": dom + "poradniki/"}
            podstrona("strona/podstrony/poradniki.html", "poradniki/", f"{p_t['poradniki']} | {w['firma']['marka']}", p_t["poradniki_opis"], [dict(lista, adres="")], {})
            for p in poradniki:
                podstrona(
                    "strona/podstrony/poradnik.html", f"poradniki/{p['slug']}/", p["tytul"], p["opis"], [lista, {"nazwa": p["tytul"], "adres": ""}],
                    {"p": p, "inne": [x for x in poradniki if x is not p]}, rodzaj="article",
                    ld={"@type": "Article", "headline": p["tytul"], "description": p["opis"], "inLanguage": "pl", "dateModified": p["data"], "author": biuro, "publisher": biuro, "mainEntityOfPage": domena + p["adres"]},
                )  # fmt: skip
        if dzielnice:
            lista = {"nazwa": t["obszar"]["kicker"], "adres": dom + "obszar/"}
            podstrona("strona/podstrony/obszar.html", "obszar/", f"{t['obszar']['kicker']} | {w['firma']['marka']}", skrot(t["obszar"]["lede"]), [dict(lista, adres="")], {})
            for d in dzielnice:
                podstrona(
                    "strona/podstrony/dzielnica.html", f"obszar/{d['slug']}/", odmien(p_t["dz_tytul"], miejsce=d["nazwa"]), d["opis"], [lista, {"nazwa": d["nazwa"], "adres": ""}], {"d": d},
                    ld={"@type": "Service", "name": d["naglowek"], "provider": biuro, "areaServed": {"@type": "Place", "name": d["nazwa"], "containedInPlace": {"@type": "City", "name": "Kraków"}}},
                )  # fmt: skip

    (KATALOG / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<url><loc>{a}</loc></url>\n" for a in adresy_stron) + "</urlset>\n", encoding="utf-8")  # fmt: skip
    print(f"stron: {len(adresy_stron)}")

    t_pl = wczytaj("pl")
    manifest = {
        "name": w["firma"]["marka"],
        "short_name": w["firma"]["marka"],
        "description": t_pl["meta"]["og_opis"],
        "lang": "pl",
        "start_url": baza,
        "scope": baza,
        "display": "standalone",
        "background_color": "#0B0B0D",
        "theme_color": "#0B0B0D",
        "icons": [
            {"src": static("strona/img/icon-192.png"), "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": static("strona/img/icon-512.png"), "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": static("strona/img/icon-maskable-512.png"), "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
    }
    (KATALOG / "manifest.webmanifest").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (KATALOG / "sw.js").write_text(
        render_to_string("strona/sw.js", {"wersja": wersja, "sciezka_bazowa": baza}), encoding="utf-8"
    )
    if bledy:
        print("\n".join(bledy))
        sys.exit(1)
    print(f"gotowe, wersja {wersja}")


if __name__ == "__main__":
    main()
