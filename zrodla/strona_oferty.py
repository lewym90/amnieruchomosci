"""Oferty na stronie www: z danych programu biura robi gotowe napisy, adresy i opisy dla Google.

Ten sam plik trafia do Mojej Agencji jako `apps/strona/oferty.py`. Nie zależy od niczego poza Pythonem.
Kształt danych oferty: docs/PRZEKAZANIE-MOJA-AGENCJA.md. Napisy: zrodla/tresc/*.json (`js`, `oferty`).
"""

import json
import re

NBSP = "\u00a0"
_LAC = str.maketrans("ąćęłńóśźż", "acelnoszz")
_CYR = {"а": "a", "б": "b", "в": "v", "г": "h", "ґ": "g", "д": "d", "е": "e", "є": "ie", "ж": "zh", "з": "z", "и": "y", "і": "i", "ї": "i", "й": "i", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "kh", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "shch", "ь": "", "ю": "iu", "я": "ia", "’": "", "'": ""}  # fmt: skip


def slug(tekst):
    tekst = "".join(_CYR.get(z, z) for z in str(tekst).lower().translate(_LAC))
    return re.sub(r"[^a-z0-9]+", "-", tekst).strip("-")


def w_jezyku(x, jezyk):
    return (x.get(jezyk) or x.get("pl")) if isinstance(x, dict) else x


def liczba(n, jezyk):
    """1790000 → 1 790 000, 81.42 → 81,42 (po angielsku 1,790,000 i 81.42)."""
    tekst = f"{n:,.2f}" if n % 1 else f"{int(n):,}"
    if jezyk == "pl" and n < 10000:  # po polsku liczby czterocyfrowe pisze się bez odstępu: 2800
        tekst = tekst.replace(",", "")
    return tekst if jezyk == "en" else tekst.replace(",", NBSP).replace(".", ",")


def odmiana(n, formy, jezyk):
    if jezyk == "en":
        k = "one" if n == 1 else "other"
    elif n == 1 if jezyk == "pl" else n % 10 == 1 and n % 100 != 11:
        k = "one"
    else:
        k = "few" if n % 10 in (2, 3, 4) and n % 100 not in (12, 13, 14) else "many"
    return formy.get(k) or formy["other"]


def sciezki(oferta, tresci):
    """Adres strony oferty w każdym języku. Numer na końcu, więc adres się nie zmienia, gdy poprawi się opis."""
    wynik = {}
    for jezyk, t in tresci.items():
        T, n = t["js"], oferta.get("pokoje")
        czesci = [T["typy"].get(oferta["typ"], T["typy"]["inne"]), f"{n} {odmiana(n, T['pokoje'], jezyk)}" if n and n > 1 else "", oferta.get("dzielnica"), oferta["miejscowosc"], oferta["numer"]]
        wynik[jezyk] = f"{t['oferty']['adresy']['lista']}/{slug(' '.join(c for c in czesci if c))}/"
    return wynik


def przygotuj(o, t, jezyk, adres, zdjecia, przyklad=None):
    """Jedna oferta gotowa do wstawienia w szablon. `zdjecia(nazwa)` zwraca adres pliku, `przyklad` to napisy ofert zmyślonych."""
    T, O, E = t["js"], t["oferty"], t["js"]["etykiety"]
    najem = o["tryb"] == "najem"
    typ = T["typy"].get(o["typ"], o.get("typ_nazwa") or T["typy"]["inne"])
    m2 = lambda n: f"{liczba(n, jezyk)}{NBSP}{T['m2']}"  # noqa: E731
    kwota = lambda n, j: f"{liczba(n, jezyk)}{NBSP}{j}"  # noqa: E731
    metraz = m2(o["powierzchnia"]) if o.get("powierzchnia") else ""
    cena = kwota(o["czynsz"], T["miesiecznie"]) if najem else kwota(o["cena"], T["zl"])
    pokoje = f"{o['pokoje']} {odmiana(o['pokoje'], T['pokoje'], jezyk)}".replace(" ", NBSP) if o.get("pokoje") else ""

    def pietro(krotko):
        if o.get("pietro") is None:
            return ""
        n, m = o["pietro"], o.get("liczba_pieter")
        if T["pietra_od_jedynki"]:  # w Ukrainie parter to „перший поверх”
            n, m = n + 1, m + 1 if m else m
        p = T["parter"] if o["pietro"] == 0 else str(n) if krotko else T["pietro"].format(n=n)
        return T["z_pieter"].format(n=p, m=m) if m else p

    tytul = (o["tytul"] if jezyk == "pl" else w_jezyku(o.get("tytuly") or {}, jezyk)) or ", ".join(x for x in (typ, metraz) if x)
    nazwa = tytul.split(",")[0]
    opis = o.get("opis") if jezyk == "pl" else (o.get("opisy") or {}).get(jezyk) or o.get("opis")
    miejsce = ", ".join(x for x in (o.get("ulica"), o.get("dzielnica"), o["miejscowosc"]) if x)
    okolica = ", ".join(x for x in (o.get("dzielnica"), o["miejscowosc"]) if x)
    zdj = []
    for n, z in enumerate(o.get("zdjecia") or [], 1):
        podpis = w_jezyku(z.get("opis"), jezyk) or T["zdjecie"].format(n=n)
        plik = w_jezyku(z["url"], jezyk)
        zdj.append({"url": zdjecia(plik), "mini": zdjecia(w_jezyku(z["mini"], jezyk)) if z.get("mini") else zdjecia(plik), "opis": podpis[:1].upper() + podpis[1:], "alt": f"{podpis[:1].upper() + podpis[1:]}: {nazwa[:1].lower() + nazwa[1:]}, {okolica}", "rzut": bool(z.get("rzut")), "szer": z.get("szer", 1152), "wys": z.get("wys", 864)})
    fotki = [z for z in zdj if not z["rzut"]]
    rynek = T["rynki"].get(o.get("rynek_kod"), o.get("rynek"))
    fakty = [(E["powierzchnia"], metraz), (E["pokoje"], o.get("pokoje")), (E["pietro"], pietro(True)), (E["dzialka"], m2(o["powierzchnia_dzialki"]) if o.get("powierzchnia_dzialki") else ""), (E["rok"], o.get("rok_budowy")), (E["rynek"], rynek), (E["oplaty"], kwota(o["oplaty_dodatkowe"], T["miesiecznie"]) if o.get("oplaty_dodatkowe") else "")]
    tryb_w = O["tryb_w_tytule"]["najem" if najem else "sprzedaz"]
    parametry = ", ".join(x for x in (pokoje, metraz) if x)
    akapity = [a for a in (opis or "").split("\n\n") if a.strip()]
    return {
        "id": str(o["numer"]), "numer": o["numer"], "adres": adres, "typ": o["typ"], "tryb": o["tryb"], "rodzaj": f"{typ}, {T['tryby'][o['tryb']]}",
        "tytul": tytul, "nazwa": nazwa, "reszta": tytul[len(nazwa) :].lstrip(", ").replace(f" {T['m2']}", f"{NBSP}{T['m2']}"), "cena": cena, "cena_m2": kwota(o["cena_m2"], T["zl_m2"]) if o.get("cena_m2") else "", "miejsce": miejsce, "okolica": okolica,
        "krotko": " · ".join(x for x in (metraz, pokoje, pietro(False)) if x), "fakty": [{"n": a, "w": b} for a, b in fakty if b not in (None, "")],
        "akapity": akapity, "nota_jezyk": T["opis_po_polsku"] if jezyk != "pl" and opis == o.get("opis") else "",
        "sprawdzone": [{"n": w_jezyku(x["n"], jezyk), "w": w_jezyku(x["w"], jezyk), "uwaga": x.get("uwaga")} for x in o.get("sprawdzone") or []],
        "szczegoly": [{"n": w_jezyku(x["n"], jezyk), "w": w_jezyku(x["w"], jezyk)} for x in o.get("szczegoly") or []],
        "zdjecia": zdj, "fotki": fotki, "rzuty": [z for z in zdj if z["rzut"]], "glowne": fotki[0] if fotki else None, "podglad": zdjecia(o["podglad"]) if o.get("podglad") else "",
        "ai": any(z.get("ai") for z in o.get("zdjecia") or []), "znak": w_jezyku(przyklad["znak"], jezyk) if przyklad else "", "uwaga": w_jezyku(przyklad["uwaga"], jezyk) if przyklad else "",
        "lat": o.get("lat"), "lon": o.get("lon"), "obrys": o.get("obrys"), "wysokosc": o.get("wysokosc"), "zmieniono": o.get("zmieniono", ""),
        "pytanie": T["zapytanie_oferta"].format(numer=o["numer"], tytul=tytul),
        "meta_tytul": ", ".join(x for x in (f"{typ} {tryb_w}", parametry, okolica) if x).replace(NBSP, " "),
        "meta_opis": O["meta_oferta"].format(nazwa=nazwa, okolica=okolica, cena=cena, opis=akapity[0] if akapity else "").replace(NBSP, " "),
        "ld": _ld(o, tytul, akapity, najem),
    }


def dla_mapy(oferty):
    """To, czego potrzebuje mapa 3D i pasek wybranej oferty pod nią (jest w kodzie strony, więc nic nie trzeba dociągać)."""
    return [{"id": o["id"], "lat": o["lat"], "lon": o["lon"], "obrys": o["obrys"], "wysokosc": o["wysokosc"], "etykieta": o["cena"], "opis": f"{o['tytul']}, {o['cena']}", "tytul": o["nazwa"], "krotko": o["krotko"], "miejsce": o["miejsce"], "znak": o["znak"], "zdjecie": o["glowne"]["mini"] if o["glowne"] else "", "adres": o["adres"]} for o in oferty if o["lat"] and o["lon"]]


def _ld(o, tytul, akapity, najem):
    """Dane strukturalne schema.org: RealEstateListing z ceną i opisem lokalu. Adresy stron i zdjęć dokłada zbuduj.py."""
    rodzaj = {"mieszkanie": "Apartment", "dom": "SingleFamilyResidence"}.get(o["typ"], "Place")
    lokal = {"@type": rodzaj, "name": tytul, "address": {"@type": "PostalAddress", "streetAddress": o.get("ulica"), "addressLocality": o["miejscowosc"], "addressRegion": "małopolskie", "addressCountry": "PL"}}
    if rodzaj != "Place":
        if o.get("powierzchnia"):
            lokal["floorSize"] = {"@type": "QuantitativeValue", "value": o["powierzchnia"], "unitCode": "MTK"}
        if o.get("pokoje"):
            lokal["numberOfRooms"] = o["pokoje"]
        if o.get("rok_budowy"):
            lokal["yearBuilt"] = o["rok_budowy"]
    if o.get("lat") and o.get("lon"):
        lokal["geo"] = {"@type": "GeoCoordinates", "latitude": o["lat"], "longitude": o["lon"]}
    cena = {"@type": "Offer", "price": o["czynsz"] if najem else o["cena"], "priceCurrency": "PLN", "availability": "https://schema.org/InStock", "businessFunction": "http://purl.org/goodrelations/v1#" + ("LeaseOut" if najem else "Sell")}
    if najem:
        cena["priceSpecification"] = {"@type": "UnitPriceSpecification", "price": o["czynsz"], "priceCurrency": "PLN", "unitCode": "MON"}
    return json.loads(json.dumps({"@type": "RealEstateListing", "name": tytul, "description": " ".join(akapity), "about": lokal, "offers": cena}))
