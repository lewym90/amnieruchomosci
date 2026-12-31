"""Przykładowy Raport Weryfikacyjny (PDF) na zmyślonych danych.

    python narzedzia/raport.py

Wymaga pakietu playwright i przeglądarki Chrome. Wszystkie dane są zmyślone: ulicy o tej nazwie
nie ma w Polsce, kod pocztowy to 00-000, a kodu sądu KR0X nie ma w Elektronicznych Księgach
Wieczystych. Sumy i ułamki liczy ten skrypt, żeby liczby w całym dokumencie zawsze się zgadzały.
"""

import re
from decimal import Decimal as D
from pathlib import Path

KATALOG = Path(__file__).resolve().parent.parent
FONTY = KATALOG / "zrodla/statyczne/strona/fonty"
CEL = KATALOG / "zrodla/statyczne/strona/dokumenty/przykladowy-raport-weryfikacyjny.pdf"
IMG = KATALOG / "zrodla/statyczne/strona/img"


def nb(t):
    """Twarde spacje w samym tekście: znaczniki i rysunki zostają bez zmian."""
    czesci = re.split(r"(<svg.*?</svg>|<[^>]+>)", t, flags=re.S)
    return "".join(c if c.startswith("<") else _nb(c) for c in czesci)


def _nb(t):
    t = re.sub(r"(?<![\w&])([aiouwzAIOUWZ]) (?=\S)", "\\1\u00a0", t)
    t = re.sub(r"(\d) (?=(?:m²|m³|zł|kWh|m\b|r\.|proc|cm|lat|dni|\d{3}\b))", "\\1\u00a0", t)
    t = re.sub(r"\b(nr|ul\.|art\.|pkt|godz\.|ust\.|poz\.|lit\.) (?=\S)", "\\1\u00a0", t)
    t = re.sub(r"(\d) (?=(?:stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia)\b)", "\\1\u00a0", t)
    return t.replace("dział I", "dział\u00a0I").replace("działu I", "działu\u00a0I").replace("dziale I", "dziale\u00a0I")


def zl(x):
    s = f"{D(x):,.2f}".replace(",", " ").replace(".", ",")
    return s.replace(" ", "\u00a0") + "\u00a0zł"


def m2(x, m=1):
    return f"{D(x):.{m}f}".replace(".", ",") + "\u00a0m²"


# ---------- dane ----------
POKOJE = [  # nazwa, z dokumentacji, z pomiaru
    ("Pokój 1", "18.9", "18.4"),
    ("Pokój 2", "12.6", "12.1"),
    ("Pokój 3", "9.8", "9.3"),
    ("Kuchnia", "8.1", "7.6"),
    ("Łazienka", "3.2", "3.9"),
    ("Przedpokój", "8.4", "7.4"),
]
DOK = sum(D(p[1]) for p in POKOJE)
POM = sum(D(p[2]) for p in POKOJE)
assert DOK == D("61.0") and POM == D("58.7")
PIWNICA = D("4.20")
BUDYNEK = D("521.60")  # suma powierzchni wszystkich lokali z pomieszczeniami przynależnymi
UDZIAL = (int((DOK + PIWNICA) * 10), int(BUDYNEK * 10))
assert UDZIAL == (652, 5216)
KREDYT = D(240000)
CZESC = KREDYT * UDZIAL[0] / UDZIAL[1]
assert CZESC == D(30000)
OPLATY = [
    ("Koszty zarządu nieruchomością wspólną", "3,50 zł za m²", D("3.50") * DOK),
    ("Fundusz remontowy, w tym spłata kredytu", "5,00 zł za m²", D("5.00") * DOK),
    ("Woda, ścieki i odpady (zaliczka)", "ryczałt do rozliczenia", D("190.00")),
]
RAZEM = sum(o[2] for o in OPLATY)
assert RAZEM == D("708.50")
ROZNICA = DOK - POM

NR = "000/0000"
STAN = "10 grudnia 2026 r., godz. 14:00"
KW = "KR0X/00000000/0"
KWG = "KR0X/00000001/0"

ZRODLA = [  # symbol, źródło, data i godzina
    ("Z1", "Ogłoszenie sprzedaży, zapis strony z ogłoszeniem", "3 grudnia 2026 r., 11:20"),
    ("Z2", f"Elektroniczne Księgi Wieczyste, księga lokalu {KW}, aktualna treść i wzmianki", "10 grudnia 2026 r., 9:05"),
    ("Z3", f"Elektroniczne Księgi Wieczyste, księga gruntu {KWG}, aktualna treść", "10 grudnia 2026 r., 9:20"),
    ("Z4", "Postanowienie o stwierdzeniu nabycia spadku, odpis ze wzmianką o prawomocności", "4 grudnia 2026 r., 12:40"),
    ("Z5", "Oświadczenie sprzedających z 7 grudnia 2026 r.", "7 grudnia 2026 r., 10:30"),
    ("Z6", "Oględziny i pomiar dalmierzem laserowym, protokół ze szkicem", "7 grudnia 2026 r., 10:00"),
    ("Z7", "Rzut lokalu z dokumentacji ustanowienia odrębnej własności", "4 grudnia 2026 r., 12:40"),
    ("Z8", "Zaświadczenie zarządcy wspólnoty o opłatach i zaległościach", "8 grudnia 2026 r., 13:15"),
    ("Z9", "Uchwały wspólnoty z lat 2023–2026 udostępnione przez zarządcę", "8 grudnia 2026 r., 13:15"),
    ("Z10", "Potwierdzenie salda od sprzedawcy energii elektrycznej", "8 grudnia 2026 r., 9:50"),
    ("Z11", "Miejscowy plan zagospodarowania przestrzennego, wypis i wyrys", "9 grudnia 2026 r., 11:00"),
    ("Z12", "Rejestr zabytków i gminna ewidencja zabytków", "9 grudnia 2026 r., 11:25"),
    ("Z13", "Mapy zagrożenia powodziowego (Hydroportal)", "9 grudnia 2026 r., 11:40"),
    ("Z14", "Uchwała o obszarze ograniczonego użytkowania lotniska, mapa stref", "9 grudnia 2026 r., 11:50"),
    ("Z15", "Rejestr obszarów górniczych (baza MIDAS)", "9 grudnia 2026 r., 12:05"),
    ("Z16", "Rejestr wniosków, decyzji i zgłoszeń w sprawach budowlanych", "9 grudnia 2026 r., 12:20"),
    ("Z17", "Dokumenty tożsamości sprzedającego i pełnomocnika, okazane do wglądu", "7 grudnia 2026 r., 10:15"),
    ("Z18", "Wypis pełnomocnictwa w formie aktu notarialnego", "7 grudnia 2026 r., 10:15"),
    ("Z19", "Zaświadczenie o liczbie osób zameldowanych w lokalu", "8 grudnia 2026 r., 9:30"),
]


def z(*s):
    znane = {a for a, _, _ in ZRODLA}
    assert set(s) <= znane, s
    return '<span class="z">' + ", ".join(s) + "</span>"


BRAK = '<span class="z">brak</span>'


# ---------- rzut z pomiaru (metry, w świetle ścian) ----------
def rzut(ciemny=False):
    s, g, w = 58, 0.36, 0.12  # px na metr, ściana zewnętrzna, działowa
    a, k, dA = 4.05, 2.60, 4.54  # szerokość pokoju 1, kolumny kuchnia/łazienka, głębokość traktu
    B = a + w + k
    kuch, laz = 2.92, 1.50
    kor = 1.093
    dC = 3.218
    p2 = 3.76
    H = dA + w + kor + w + dC
    kol = dict(linia="#E4CF9E" if ciemny else "#3A3630", opis="#EDE8DF" if ciemny else "#16161A", sub="#B9B2A6" if ciemny else "#5E584E", zl="#C6A15B" if ciemny else "#8A6A2B", sc="none" if ciemny else "#3A3630")
    X = lambda x: round((x + g) * s, 1)
    Y = lambda y: round((y + g) * s, 1)
    W, HH = (B + 2 * g) * s, (H + 2 * g) * s
    o = []
    R = lambda x, y, b, h, **q: o.append(f'<rect x="{X(x)}" y="{Y(y)}" width="{round(b*s,1)}" height="{round(h*s,1)}" ' + " ".join(f'{i.replace("_","-")}="{v}"' for i, v in q.items()) + "/>")
    st = dict(fill="none", stroke=kol["linia"], stroke_width=1.3)
    pom = {
        "Pokój 1": (0, 0, a, dA), "Kuchnia": (a + w, 0, k, kuch), "Łazienka": (a + w, kuch + w, k, laz),
        "Przedpokój": (0, dA + w, B, kor), "Pokój 2": (0, dA + w + kor + w, p2, dC), "Pokój 3": (p2 + w, dA + w + kor + w, B - p2 - w, dC),
    }
    for n, _, p in POKOJE:  # rysunek musi zgadzać się z tabelą
        x, y, b, h = pom[n]
        assert abs(b * h - float(p)) < 0.06, (n, b * h, p)
    if not ciemny:
        o.append(f'<path d="M0 0H{W:.1f}V{HH:.1f}H0Z ' + " ".join(f"M{X(x)} {Y(y)}V{Y(y+h)}H{X(x+b)}V{Y(y)}Z" for x, y, b, h in pom.values()) + f'" fill="{kol["sc"]}" fill-rule="evenodd"/>')
    else:
        o.append(f'<rect x=".7" y=".7" width="{W-1.4:.1f}" height="{HH-1.4:.1f}" fill="none" stroke="{kol["linia"]}" stroke-width="1.6"/>')
        for q in pom.values():
            R(*q, **st)
    tlo = "#0E0E10" if ciemny else "#FFFFFF"
    otw = []  # otwory: (x, y, szer, wys)
    otw += [(1.2, -g, 1.6, g, "o"), (a + w + 0.75, -g, 1.1, g, "o"), (0.95, H, 1.8, g, "b"), (p2 + w + 0.75, H, 1.3, g, "o")]
    for x, y, b, h, r in otw:
        R(x, y, b, h, fill=tlo, stroke=kol["linia"], stroke_width=1)
        o.append(f'<path d="M{X(x)} {Y(y+h/2)}h{b*s:.1f}" stroke="{kol["linia"]}" stroke-width="1"/>')
    dy = dA + w  # drzwi: (x, y, szer, wys)
    for x, y, b, h in [(2.6, dA, 0.9, w), (a + w + 1.55, dA, 0.8, w), (2.4, dy + kor, 0.9, w), (p2 + w + 0.35, dy + kor, 0.9, w), (-g, dy + 0.1, g, 0.9), (a, kuch - 1.15, w, 0.8)]:
        R(x, y, b, h, fill=tlo, stroke="none")
    # balkon przy pokoju 2
    R(0.55, H + g, 2.6, 1.02, fill="none", stroke=kol["linia"], stroke_width=1, stroke_dasharray="5 3")
    o.append(f'<text x="{X(0.55+1.3)}" y="{Y(H+g+0.6)}" class="s" fill="{kol["sub"]}" text-anchor="middle">balkon</text>')
    # ściana łazienki na rzucie z dokumentacji: 2,60 × 1,23 m = 3,2 m²
    yy = kuch + w + 1.23
    assert abs(k * 1.23 - float(POKOJE[4][1])) < 0.05
    o.append(f'<path d="M{X(a+w)} {Y(yy)}h{k*s:.1f}" stroke="{kol["zl"]}" stroke-width="2.4" stroke-dasharray="7 4"/>')
    for n, _, p in POKOJE:
        x, y, b, h = pom[n]
        cx, cy = X(x + b / 2), Y(y + h / 2) - (6 if n == "Łazienka" else 0)
        if n == "Przedpokój":
            cx = X(1.3)
        o.append(f'<text x="{cx}" y="{cy-3}" class="n" fill="{kol["opis"]}" text-anchor="middle">{n}</text><text x="{cx}" y="{cy+15}" class="s" fill="{kol["sub"]}" text-anchor="middle">{m2(p)}</text>')
    return f'<svg class="rzut" viewBox="-2 -2 {W+4:.0f} {HH+1.12*s:.0f}" role="img" aria-label="Rzut lokalu z pomiaru">{"".join(o)}</svg>'


def tab(wiersze, kl="dane", glowa=None):
    h = "<tr>" + "".join(f"<th>{g}</th>" for g in glowa) + "</tr>" if glowa else ""
    return f'<table class="{kl}">{"<thead>"+h+"</thead>" if h else ""}<tbody>' + "".join("<tr>" + "".join((f"<th>{k}</th>" if i == 0 and kl == "dane" else f"<td>{k}</td>") for i, k in enumerate(w)) + "</tr>" for w in wiersze) + "</tbody></table>"


def pkt(nr, lista):
    """Ustalenia: numer, treść, źródła."""
    return '<div class="pkty">' + "".join(f'<div class="p"><b>{nr}.{i}</b><p>{t}</p>{zr}</div>' for i, (t, zr) in enumerate(lista, 1)) + "</div>"


def sekcja(nr, tytul, tresc):
    return f'<section><h2><i>{nr}</i>{tytul}</h2>{tresc}</section>'


S1 = sekcja(1, "Metryka nieruchomości", tab([
    ("Adres", "ul. Srebrnego Kompasu 5 lok. 6, 00-000 Kraków", z("Z2")),
    ("Rodzaj", "lokal mieszkalny stanowiący odrębną nieruchomość: trzy pokoje, kuchnia, łazienka i przedpokój", z("Z2")),
    ("Położenie", "drugie piętro, budynek z ośmioma lokalami, cztery kondygnacje nadziemne, bez windy", z("Z6", "Z8")),
    ("Rok budowy", "1936", z("Z8")),
    ("Księga lokalu", KW, z("Z2")),
    ("Księga gruntu", KWG, z("Z3")),
    ("Powierzchnia użytkowa", f"{m2(DOK,2)} według księgi wieczystej, {m2(POM)} według pomiaru (punkt 5.1)", z("Z2", "Z6")),
    ("Pomieszczenie przynależne", f"piwnica, {m2(PIWNICA,2)}", z("Z2")),
    ("Udział w nieruchomości wspólnej", f"{UDZIAL[0]}/{UDZIAL[1]}", z("Z2")),
    ("Grunt", "działka nr 0/0, obręb 00, powierzchnia 0,0612 ha, współwłasność właścicieli lokali", z("Z3")),
]))

S2 = sekcja(2, "Księga wieczysta", pkt(2, [
    (f"<strong>Dział I księgi lokalu.</strong> Lokal mieszkalny nr 6, {m2(DOK,2)}, z piwnicą {m2(PIWNICA,2)}. Z własnością lokalu związany jest udział {UDZIAL[0]}/{UDZIAL[1]} w nieruchomości wspólnej.", z("Z2")),
    ("<strong>Dział II księgi lokalu.</strong> Współwłaściciele: Osoba A w udziale 1/2 i Osoba B w udziale 1/2. Podstawa wpisu: postanowienie o stwierdzeniu nabycia spadku.", z("Z2")),
    ("<strong>Dział III księgi lokalu.</strong> Brak wpisów.", z("Z2")),
    ("<strong>Dział IV księgi lokalu.</strong> Brak wpisanych hipotek. Widoczna jest <mark>wzmianka o wniosku o wpis hipoteki</mark>, zamieszczona 1 grudnia 2026 r. o godz. 12:48. Wniosek nie był rozpoznany w chwili sprawdzenia. Wzmianka nie podaje wierzyciela ani kwoty.", z("Z2")),
    ("<strong>Dział III księgi gruntu.</strong> <mark>Służebność przejazdu i przechodu</mark> przez działkę nr 0/0, pasem o szerokości 3 m wzdłuż wschodniej granicy, na rzecz każdoczesnego właściciela działki sąsiedniej nr 0/1.", z("Z3")),
    ("<strong>Dział IV księgi gruntu.</strong> Brak wpisów.", z("Z3")),
]) + '<p class="uw">Wydruki obu ksiąg z datą i godziną sprawdzenia są w załącznikach 1 i 2.</p>')

S3 = sekcja(3, "Obciążenia i ograniczenia", tab([
    ("Hipoteki", "brak wpisów, jeden nierozpoznany wniosek (punkt 2.4)", z("Z2")),
    ("Służebności", "służebność przejazdu i przechodu na gruncie wspólnym (punkt 2.5)", z("Z3")),
    ("Dożywocie, użytkowanie", "brak wpisów", z("Z2")),
    ("Roszczenia, prawo pierwokupu", "brak wpisów", z("Z2")),
    ("Ostrzeżenia o egzekucji", "brak wpisów", z("Z2")),
    ("Umowy najmu i użyczenia", "sprzedający oświadczyli, że lokal nie jest wynajęty ani użyczony", z("Z5")),
    ("Osoby zameldowane", "w lokalu nie jest zameldowana żadna osoba, stan na 8 grudnia 2026 r.", z("Z19")),
]))

S4 = sekcja(4, "Podstawa nabycia i stan prawny", pkt(4, [
    ("Sprzedający nabyli lokal w drodze dziedziczenia. Sąd stwierdził nabycie spadku przez Osobę A i Osobę B, po 1/2 części. Postanowienie jest prawomocne od 12 maja 2025 r.", z("Z4")),
    ("Krąg spadkobierców w postanowieniu jest zgodny z działem II księgi lokalu.", z("Z2", "Z4")),
    ("Sprzedający oświadczyli, że <mark>działu spadku nie przeprowadzono</mark>.", z("Z5")),
    ("Zaświadczenia naczelnika urzędu skarbowego dotyczącego podatku od spadków i darowizn nie przedstawiono do dnia sporządzenia raportu.", BRAK),
]))

S5 = sekcja(5, "Stan faktyczny a dokumentacja", '<div class="dwa"><div>' + tab(
    [(n, m2(a), m2(b)) for n, a, b in POKOJE] + [("<strong>Razem</strong>", f"<strong>{m2(DOK)}</strong>", f"<strong>{m2(POM)}</strong>")],
    "liczby", ("Pomieszczenie", "Dokumentacja", "Pomiar")) + f'<p class="uw">Różnica: {m2(ROZNICA)}. Balkon ({m2("2.7")}) nie jest wliczony. {z("Z6", "Z7")}</p></div><figure>{rzut()}<figcaption>Rzut z pomiaru. Linia przerywana: ściana łazienki na rzucie z dokumentacji.</figcaption></figure></div>' + pkt(5, [
    (f"<mark>Pomiar wykazał {m2(POM)}</mark>, a księga wieczysta podaje {m2(DOK,2)}.", z("Z2", "Z6")),
    ("Ściana między łazienką a przedpokojem stoi 27 cm dalej w stronę przedpokoju, niż pokazuje rzut z dokumentacji. Dokumentów dotyczących tej zmiany nie przedstawiono.", z("Z6", "Z7")),
    ("Instalacja elektryczna: tablica z wyłącznikami nadprądowymi i wyłącznikiem różnicowoprądowym. Instalacja gazowa: kuchenka i kocioł dwufunkcyjny.", z("Z6")),
    ("W dniu oględzin na widocznych powierzchniach nie było śladów wilgoci ani pęknięć tynku. Przestrzeni za zabudową kuchenną nie sprawdzono.", z("Z6")),
]))
assert abs(2.6 * 1.02 - 2.7) < 0.06

S6 = sekcja(6, "Wspólnota lub spółdzielnia", tab(
    [(a, b, zl(c)) for a, b, c in OPLATY] + [("<strong>Razem miesięcznie</strong>", "", f"<strong>{zl(RAZEM)}</strong>")],
    "liczby", ("Składnik opłaty", "Stawka", "Kwota")) + pkt(6, [
    ("Zaległości wobec wspólnoty na 8 grudnia 2026 r.: 0,00 zł.", z("Z8")),
    (f"Uchwała nr 3/2026 z 18 marca 2026 r.: <mark>kredyt na termomodernizację</mark>, {zl(KREDYT)}, okres 15 lat, spłata z funduszu remontowego.", z("Z9")),
    (f"Część kredytu odpowiadająca udziałowi {UDZIAL[0]}/{UDZIAL[1]} to {zl(CZESC)}. To wynik działania arytmetycznego, nie kwota z dokumentu wspólnoty.", z("Z2", "Z9")),
    ("W udostępnionych uchwałach nie ma uchwały dotyczącej najmu krótkoterminowego.", z("Z9")),
]))

S7 = sekcja(7, "Media i opłaty", tab([
    ("Energia elektryczna", "licznik: 14 382 kWh", "saldo 0,00 zł", z("Z6", "Z10")),
    ("Gaz", "licznik: 2 816 m³", "potwierdzenia salda nie przedstawiono", z("Z6")),
    ("Woda zimna", "wodomierz: 412 m³", "rozliczana przez wspólnotę", z("Z6", "Z8")),
    ("Ogrzewanie i ciepła woda", "kocioł gazowy w kuchni", "koszt w rachunku za gaz", z("Z6")),
], "cztery", ("Medium", "Stan na 7 grudnia 2026 r.", "Rozliczenia", "Źródło")))

S8 = sekcja(8, "Otoczenie i planowanie", pkt(8, [
    ("<strong>Plan miejscowy.</strong> Działka leży w planie obszaru „Srebrny Kompas”, w terenie MW.3 (zabudowa mieszkaniowa wielorodzinna).", z("Z11")),
    ("<strong>Sąsiednia działka od północy.</strong> Teren U.2 (zabudowa usługowa), maksymalna wysokość zabudowy 16 m.", z("Z11")),
    ("<strong>Zabytki.</strong> Budynku nie ma w rejestrze zabytków ani w gminnej ewidencji zabytków. Działka leży poza parkami kulturowymi.", z("Z12")),
    ("<strong>Powódź.</strong> Działka leży <mark>w obszarze zagrożenia powodzią o prawdopodobieństwie 0,2%</mark> (raz na 500 lat), poza obszarem o prawdopodobieństwie 1% (raz na 100 lat).", z("Z13")),
    ("<strong>Lotnisko.</strong> Działka leży poza obszarem ograniczonego użytkowania.", z("Z14")),
    ("<strong>Górnictwo.</strong> Działka leży poza obszarami i terenami górniczymi.", z("Z15")),
    ("<strong>Inwestycje w sąsiedztwie.</strong> W promieniu 100 m jest jedna decyzja o pozwoleniu na budowę: budynek usługowy na działce nr 0/2.", z("Z16")),
]))

S9 = sekcja(9, "Strona sprzedająca", pkt(9, [
    ("Osoba A: dane z okazanego dokumentu tożsamości są zgodne z działem II księgi lokalu.", z("Z2", "Z17")),
    ("Osobę B reprezentuje pełnomocnik. Pełnomocnictwo ma formę aktu notarialnego z 2 grudnia 2026 r. i obejmuje sprzedaż udziału 1/2 w lokalu oraz odbiór ceny.", z("Z18")),
    ("Dane Osoby B w pełnomocnictwie są zgodne z działem II księgi lokalu. Tożsamość pełnomocnika jest zgodna z treścią pełnomocnictwa.", z("Z2", "Z17", "Z18")),
]))

ROZB = [
    ("Powierzchnia 61 m²", f"{m2(DOK,2)} w księdze wieczystej, {m2(POM)} w pomiarze", "5.1"),
    ("„Dokumenty w porządku”", "wzmianka o nierozpoznanym wniosku o wpis hipoteki", "2.4"),
    ("„Dokumenty w porządku”", "dział spadku nieprzeprowadzony", "4.3"),
    ("Rzut z łazienką 3,2 m²", "łazienka 3,9 m², ściana w innym miejscu", "5.2"),
    ("Brak informacji", f"kredyt wspólnoty na termomodernizację, {zl(KREDYT)}", "6.2"),
    ("Brak informacji", "służebność przejazdu i przechodu na gruncie wspólnym", "2.5"),
    ("Brak informacji", "obszar zagrożenia powodzią o prawdopodobieństwie 0,2%", "8.4"),
]
BRAKI = [
    ("treść wniosku o wpis hipoteki i dokument, na podstawie którego go złożono", "2.4"),
    ("zaświadczenie naczelnika urzędu skarbowego", "4.4"),
    ("dokumenty dotyczące przesunięcia ściany łazienki", "5.2"),
    ("potwierdzenie salda od sprzedawcy gazu", "sekcja 7"),
    ("świadectwo charakterystyki energetycznej", "nie okazano"),
]
S10 = sekcja(10, "Rozbieżności i braki", '<h3>Rozbieżności między ogłoszeniem a źródłami</h3>' + tab(
    [(str(i), a, b, c) for i, (a, b, c) in enumerate(ROZB, 1)], "rozb", ("Nr", "Ogłoszenie", "Źródło", "Punkt")) +
    "<h3>Dokumenty, których nie przedstawiono do dnia raportu</h3><ul>" + "".join(f"<li>{a} <span class='z'>{b}</span></li>" for a, b in BRAKI) + "</ul>"
    '<p class="uw">Jeżeli dokument wpłynie później, przekażemy uzupełnienie raportu.</p>')

S11 = sekcja(11, "Podsumowanie", '<ol class="pods">' + "".join(f"<li>{t} <span class='z'>{p}</span></li>" for t, p in [
    ("Współwłaścicielami są dwie osoby, po 1/2. Dane sprzedających są zgodne z księgą wieczystą.", "2.2, 9.1–9.3"),
    ("W księdze lokalu jest wzmianka o nierozpoznanym wniosku o wpis hipoteki.", "2.4"),
    ("Dział spadku nie został przeprowadzony.", "4.3"),
    (f"Powierzchnia z pomiaru jest mniejsza o {m2(ROZNICA)} od powierzchni w księdze wieczystej.", "5.1"),
    ("Układ łazienki różni się od dokumentacji.", "5.2"),
    (f"Wspólnota spłaca kredyt na termomodernizację w kwocie {zl(KREDYT)}. Lokal nie ma zaległości wobec wspólnoty.", "6.1, 6.2"),
    ("Przez grunt wspólny prowadzi służebność przejazdu i przechodu.", "2.5"),
    ("Działka leży w obszarze zagrożenia powodzią o prawdopodobieństwie 0,2%.", "8.4"),
]) + '</ol><p class="uw">Raport nie zawiera rekomendacji. Decyzja należy wyłącznie do Państwa.</p>')

SZ = '<section><h2>Wykaz źródeł</h2>' + tab([(f"<b>{a}</b>", b, c) for a, b, c in ZRODLA], "zrod", ("Symbol", "Źródło", "Data i godzina sprawdzenia")) + "</section>"
ZAL = ["Wydruk księgi wieczystej lokalu", "Wydruk księgi wieczystej gruntu", "Odpis postanowienia o stwierdzeniu nabycia spadku", "Oświadczenie sprzedających", "Protokół pomiaru ze szkicem", "Zaświadczenie zarządcy i uchwała nr 3/2026", "Potwierdzenie salda za energię elektryczną", "Wypis i wyrys z planu miejscowego", "Wydruki map: powódź, lotnisko, zabytki, górnictwo", "Zaświadczenie o osobach zameldowanych"]
SK = '<section><h2>Załączniki</h2><ol class="zal">' + "".join(f"<li>{q}</li>" for q in ZAL) + f"""</ol></section>
<section><h2>Klauzula</h2><p>Raport sporządzono na podstawie dokumentów i informacji uzyskanych ze źródeł wskazanych w wykazie, według stanu na dzień 10 grudnia 2026 r. Ustalenia dotyczą wyłącznie stanu z tego dnia. Raport ma charakter analityczny i nie stanowi opinii prawnej, porady ani operatu szacunkowego.</p>
<div class="podpis"><div><span>Data</span><b>10 grudnia 2026 r.</b></div><div><span>Podpis osoby sporządzającej</span><b class="linia"></b></div></div></section>
<aside class="przyklad"><b>To jest przykład.</b> Pokazuje układ i sposób pracy. Ulica, budynek, numery ksiąg i działek, osoby, kwoty oraz wszystkie ustalenia są zmyślone. Zbieżność z prawdziwą nieruchomością byłaby przypadkowa.</aside>"""

SPIS = ["Metryka nieruchomości", "Księga wieczysta", "Obciążenia i ograniczenia", "Podstawa nabycia i stan prawny", "Stan faktyczny a dokumentacja", "Wspólnota lub spółdzielnia", "Media i opłaty", "Otoczenie i planowanie", "Strona sprzedająca", "Rozbieżności i braki", "Podsumowanie"]
STRONY = [
    f"""<section class="wstep"><h2>Jak czytać ten raport</h2>
<p>Każde ustalenie ma swój numer oraz symbol źródła, na przykład {z("Z2")}. Wykaz źródeł z datą i godziną każdego sprawdzenia jest na końcu.</p>
<p>Raport zestawia to, co mówi ogłoszenie, z tym, co wynika z dokumentów, rejestrów i oględzin. Podaje fakty. Nie ocenia ich skutków prawnych i nie zawiera rekomendacji.</p>
<div class="trzy"><div><b>Nie jest opinią prawną</b><span>ani poradą w żadnej dziedzinie.</span></div><div><b>Nie jest operatem szacunkowym.</b><span>Wartość nieruchomości określa rzeczoznawca majątkowy.</span></div><div><b>Nie zawiera rekomendacji.</b><span>Decyzja należy wyłącznie do Państwa.</span></div></div></section>
<section><h2>Spis treści</h2><ol class="spis">@@SPIS@@</ol></section>""",
    S1, S2, S3 + S4, S5, S6 + S7, S8 + S9, S10, S11, SZ, SK,
]


def html():
    n = len(STRONY) + 1
    gdzie = {}
    for i, t in enumerate(STRONY, 2):
        for m in re.finditer(r"<h2><i>(\d+)</i>", t):
            gdzie[int(m.group(1))] = i
    spis = "".join(f"<li><i>{k}</i><span>{t}</span><b>{gdzie[k]}</b></li>" for k, t in enumerate(SPIS, 1))
    spis += f'<li><i></i><span>Wykaz źródeł</span><b>{n-1}</b></li><li><i></i><span>Załączniki i klauzula</span><b>{n}</b></li>'
    for k, t in enumerate(SPIS, 1):
        assert f"<h2><i>{k}</i>{t}</h2>" in "".join(STRONY), t
    str_ = "".join(f'<article><header><span>Raport Weryfikacyjny nr {NR}</span><em>Przykład, dane zmyślone</em></header><main>{nb(t.replace("@@SPIS@@", spis))}</main><footer><span>AM Nieruchomości</span><span>Stan na {nb(STAN)}</span><span>{i} z {n}</span></footer></article>' for i, t in enumerate(STRONY, 2))
    ff = "".join(f"@font-face{{font-family:'{r}';src:url('{(FONTY/p).as_uri()}');font-weight:{w};font-style:{s};unicode-range:{u}}}" for r, p, w, s, u in
        [(rr, f"{pp}-{zz}-{ww}-{ss}.woff2", ww, ss, uu) for zz, uu in (("latin", "U+0000-00FF,U+2000-206F,U+20AC,U+2212"), ("latin-ext", "U+0100-02AF,U+1E00-1EFF")) for rr, pp, ww, ss in (("Cor", "cormorant-garamond", 500, "normal"), ("Cor", "cormorant-garamond", 500, "italic"), ("Arc", "archivo", 400, "normal"), ("Arc", "archivo", 500, "normal"), ("Arc", "archivo", 600, "normal"))])
    return f"""<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Przykładowy Raport Weryfikacyjny – AM Nieruchomości</title><style>{ff}
@page{{size:A4;margin:0}}*{{box-sizing:border-box;margin:0;padding:0}}html{{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
body{{font:400 11pt/1.5 Arc,sans-serif;color:#16161A}}
.okl{{width:210mm;height:297mm;background:#0B0B0D;color:#EDE8DF;padding:22mm 20mm 18mm;display:flex;flex-direction:column;page-break-after:always;position:relative;overflow:hidden}}
.okl .znak{{display:flex;align-items:center;gap:4mm;font:500 17pt/1 Cor}}.okl .znak img{{height:12mm}}
.okl .prz{{position:absolute;top:22mm;right:20mm;border:.3mm solid #C6A15B;color:#E4CF9E;padding:2.2mm 4mm;font:500 9.6pt/1.2 Arc;border-radius:.6mm}}
.okl svg{{height:128mm;margin:15mm auto 11mm;display:block;opacity:.92}}
.okl h1{{font:500 41pt/1.02 Cor;letter-spacing:-.4pt}}.okl h1 em{{color:#E4CF9E}}
.okl .ad{{font:400 13pt/1.45 Arc;margin-top:6mm;color:#D8D1C5}}
.okl dl{{display:grid;grid-template-columns:repeat(3,auto);gap:0 12mm;margin-top:auto;border-top:.25mm solid rgba(237,232,223,.22);padding-top:5mm}}.okl dt{{font-size:8.8pt;color:#A59E92}}.okl dd{{font-size:10.6pt;margin-top:.6mm}}
article{{width:210mm;height:297mm;padding:15mm 20mm 13mm;display:flex;flex-direction:column;page-break-after:always;overflow:hidden;background:#fff}}article:last-of-type{{page-break-after:auto}}
header,footer{{display:flex;justify-content:space-between;font-size:8.6pt;color:#6B655B}}header{{border-bottom:.25mm solid #D9D2C5;padding-bottom:2.6mm}}header em{{font-style:normal;color:#8A6A2B;font-weight:500}}footer{{border-top:.25mm solid #D9D2C5;padding-top:2.6mm}}
main{{flex:1;padding-top:9mm;min-height:0}}section+section{{margin-top:10mm}}
h2{{font:500 23pt/1.1 Cor;margin-bottom:5mm;display:flex;gap:4mm;align-items:baseline}}h2 i{{color:#8A6A2B;font:italic 500 23pt/1.1 Cor;min-width:8mm}}
h3{{font:600 10.4pt/1.35 Arc;margin:6mm 0 2.4mm}}p+p{{margin-top:2.6mm}}strong{{font-weight:600}}
mark{{background:linear-gradient(transparent 62%,#EBD9AE 62%);color:inherit;-webkit-box-decoration-break:clone}}
.z{{font-size:8.6pt;color:#8A6A2B;font-weight:500;white-space:nowrap}}.uw{{margin-top:3.4mm;color:#5E584E;font-size:9.6pt}}
table{{width:100%;border-collapse:collapse}}td,th{{text-align:left;vertical-align:top;padding:2.3mm 3mm 2.3mm 0;border-bottom:.2mm solid #E4DED2;font-weight:400}}thead th{{font-size:8.8pt;color:#5E584E;font-weight:500;border-bottom:.35mm solid #8A6A2B;padding-top:0}}
.dane th{{width:52mm;color:#5E584E}}.dane td:last-child{{text-align:right;padding-right:0;width:20mm;white-space:nowrap}}
.liczby td:not(:first-child),.liczby th:not(:first-child){{text-align:right;padding-right:0;padding-left:5mm;white-space:nowrap;font-variant-numeric:tabular-nums}}
.cztery td:last-child,.cztery th:last-child{{text-align:right;padding-right:0}}
.rozb td:first-child{{width:9mm;color:#8A6A2B}}.rozb td:nth-child(2){{width:52mm}}.rozb td:last-child,.rozb th:last-child{{width:14mm;text-align:right;padding-right:0;color:#8A6A2B}}
.zrod td{{padding-top:1.75mm;padding-bottom:1.75mm;font-size:10pt}}.zrod td:first-child{{width:16mm;color:#8A6A2B}}.zrod td:last-child,.zrod th:last-child{{width:50mm;text-align:right;padding-right:0;white-space:nowrap}}
.p{{display:grid;grid-template-columns:11mm 1fr auto;gap:0 3mm;padding:2.6mm 0;border-bottom:.2mm solid #E4DED2}}.p>b{{color:#8A6A2B;font-weight:500}}.p .z{{padding-top:.4mm}}
.dwa{{display:grid;grid-template-columns:74mm 1fr;gap:8mm;margin-bottom:4mm;align-items:start}}figure svg{{width:100%;max-height:112mm;display:block}}figcaption{{font-size:8.8pt;color:#5E584E;margin-top:2mm;line-height:1.4}}
.rzut .n{{font:500 16.5px Arc}}.rzut .s{{font:400 15px Arc}}
ul{{padding-left:5mm}}li{{margin:1.4mm 0}}li::marker{{color:#8A6A2B}}
.pods,.spis,.zal{{list-style:none;counter-reset:a}}.pods li{{counter-increment:a;display:grid;grid-template-columns:10mm 1fr auto;gap:0 3mm;padding:3.1mm 0;border-bottom:.2mm solid #E4DED2;margin:0}}.pods li::before{{content:counter(a);font:italic 500 15pt/1 Cor;color:#8A6A2B}}
.spis li{{display:grid;grid-template-columns:10mm 1fr auto;padding:2.1mm 0;border-bottom:.2mm solid #E4DED2;margin:0}}.spis i{{color:#8A6A2B;font:italic 500 13pt/1.2 Cor}}.spis b{{font-weight:500}}
.zal{{columns:2;column-gap:10mm}}.zal li{{counter-increment:a;padding-left:8mm;position:relative;break-inside:avoid;margin:0 0 2.2mm}}.zal li::before{{content:counter(a);position:absolute;left:0;color:#8A6A2B}}
.trzy{{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm;margin-top:7mm}}.trzy div{{border-top:.4mm solid #8A6A2B;padding-top:3mm}}.trzy b{{display:block;font-weight:600}}.trzy span{{color:#5E584E}}
.podpis{{display:grid;grid-template-columns:1fr 1.5fr;gap:14mm;margin-top:12mm}}.podpis span{{display:block;font-size:8.8pt;color:#5E584E;margin-bottom:2mm}}.podpis b{{font-weight:500}}.podpis .linia{{display:block;border-bottom:.3mm solid #16161A;height:9mm}}
.przyklad{{margin-top:14mm;background:#F3EEE5;padding:6mm 7mm;font-size:10pt}}
</style></head><body><div class="okl"><div class="znak"><img src="{(IMG/'znak.webp').as_uri()}" alt=""><span>AM Nieruchomości</span></div><div class="prz">Przykład, dane zmyślone</div>{rzut(True)}<h1>Raport <em>Weryfikacyjny</em></h1><p class="ad">{nb("ul. Srebrnego Kompasu 5 lok. 6, 00-000 Kraków")}<br>{nb("Lokal mieszkalny, trzy pokoje, drugie piętro")}</p><dl><div><dt>Numer</dt><dd>{NR}</dd></div><div><dt>Stan na</dt><dd>{nb(STAN)}</dd></div><div><dt>Zamówiono</dt><dd>{nb("3 grudnia 2026 r.")}</dd></div></dl></div>{str_}</body></html>"""


def main():
    from playwright.sync_api import sync_playwright

    CEL.parent.mkdir(parents=True, exist_ok=True)
    tmp = Path("/tmp/raport.html")
    tmp.write_text(html(), encoding="utf-8")
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        s = b.new_page()
        s.goto(tmp.as_uri())
        s.wait_for_timeout(500)
        zle = s.evaluate("[...document.querySelectorAll('article')].map((a,i)=>[i+2,a.querySelector('main').scrollHeight-a.querySelector('main').clientHeight]).filter(x=>x[1]>0)")
        zapas = s.evaluate("[...document.querySelectorAll('article')].map((a,i)=>{const m=a.querySelector('main'),l=m.lastElementChild;return [i+2,Math.round((m.getBoundingClientRect().bottom-l.getBoundingClientRect().bottom)/3.78)]})")
        s.pdf(path=str(CEL), prefer_css_page_size=True, print_background=True, tagged=True, outline=True)
        b.close()
    print("nie mieści się:", zle, "| zapas mm:", zapas, "|", CEL.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
