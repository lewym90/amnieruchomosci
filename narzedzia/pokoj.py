"""Rysuje pokój do suwaka „ogłoszenie kontra dokumenty”: ta sama geometria raz jako zdjęcie z ogłoszenia
(barwy), raz jako rysunek z dokumentów (linie). Wynik: zrodla/szablony/strona/sekcje/_pokoj.html.

    python narzedzia/pokoj.py
"""

from pathlib import Path

F, D, OX, OY, OKO = 640, 2.2, 660, 262, 1.5
W = []


def p(x, y, z):
    s = F / (z + D)
    return OX + x * s, OY - (y - OKO) * s


def pts(L):
    return " ".join(f"{a:.1f},{b:.1f}" for a, b in (p(*q) for q in L))


def pol(kl, *L):
    W.append(f'<polygon class="{kl}" points="{pts(L)}"/>')


def lin(kl, *L):
    W.append(f'<polyline class="{kl}" points="{pts(L)}"/>')


def pudlo(kl, x0, x1, y0, y1, z0, z1):
    """Prostopadłościan widziany z przodu: góra, bok zwrócony do środka, przód."""
    if y1 < OKO:
        pol(kl + " g", (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1))
    if x0 > 0:
        pol(kl + " b", (x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1))
    if x1 < 0:
        pol(kl + " b", (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1))
    pol(kl + " p", (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0))


X, Y, Z, B = 3.2, 2.9, 5.0, -0.6
pol("pk-sufit", (-X, Y, B), (X, Y, B), (X, Y, Z), (-X, Y, Z))
pol("pk-lewa", (-X, 0, B), (-X, Y, B), (-X, Y, Z), (-X, 0, Z))
pol("pk-prawa", (X, 0, B), (X, Y, B), (X, Y, Z), (X, 0, Z))
pol("pk-tyl", (-X, 0, Z), (X, 0, Z), (X, Y, Z), (-X, Y, Z))
pol("pk-podloga", (-X, 0, B), (X, 0, B), (X, 0, Z), (-X, 0, Z))
for i in range(1, 32):
    x = -X + i * 0.2
    lin("pk-deska", (x, 0, B), (x, 0, Z))
# listwy
lin("pk-listwa", (-X, 0.12, B), (-X, 0.12, Z), (X, 0.12, Z), (X, 0.12, B))
# drzwi balkonowe na ścianie tylnej
a, b = -2.25, -0.75
pol("pk-szyba", (a, 0.05, Z), (b, 0.05, Z), (b, 2.35, Z), (a, 2.35, Z))
for x, w, h in ((-2.2, .26, .62), (-1.94, .2, .9), (-1.74, .3, .74), (-1.44, .12, 1.42), (-1.32, .3, .8), (-1.02, .22, .66)):
    pol("pk-miasto", (x, 0.05, Z), (min(x + w, b), 0.05, Z), (min(x + w, b), h, Z), (x, h, Z))
pol("pk-miasto", (-1.45, 1.42, Z), (-1.31, 1.42, Z), (-1.38, 1.78, Z))
for x in (a, (a + b) / 2, b):
    lin("pk-rama", (x, 0.05, Z), (x, 2.35, Z))
lin("pk-rama", (a, 2.35, Z), (b, 2.35, Z))
lin("pk-rama", (a, 0.05, Z), (b, 0.05, Z))
lin("pk-rama c", (a, 1.8, Z), (b, 1.8, Z))
pol("pk-smuga", (a, 0, Z), (b, 0, Z), (b + 1.3, 0, 1.4), (a + 0.6, 0, 1.4))
for x0, x1 in ((a - .34, a - .02), (b + .02, b + .34)):
    pol("pk-zaslona", (x0, 0.03, Z - .05), (x1, 0.03, Z - .05), (x1, 2.62, Z - .05), (x0, 2.62, Z - .05))
    for k in (1, 2, 3):
        x = x0 + (x1 - x0) * k / 4
        lin("pk-fald", (x, 0.03, Z - .05), (x, 2.62, Z - .05))
# okno w prawej ścianie
pol("pk-szyba", (X, 0.95, 1.7), (X, 2.35, 1.7), (X, 2.35, 3.5), (X, 0.95, 3.5))
lin("pk-rama", (X, 0.95, 1.7), (X, 2.35, 1.7), (X, 2.35, 3.5), (X, 0.95, 3.5), (X, 0.95, 1.7))
lin("pk-rama", (X, 0.95, 2.6), (X, 2.35, 2.6))
# drzwi w lewej ścianie
pol("pk-drzwi", (-X, 0, 2.3), (-X, 2.08, 2.3), (-X, 2.08, 3.3), (-X, 0, 3.3))
pol("pk-drzwi w", (-X, 1.15, 2.45), (-X, 1.93, 2.45), (-X, 1.93, 3.15), (-X, 1.15, 3.15))
pol("pk-drzwi w", (-X, 0.18, 2.45), (-X, 1.0, 2.45), (-X, 1.0, 3.15), (-X, 0.18, 3.15))
# obrazy nad sofą
for x0, x1, y0, y1 in ((-.2, .55, 1.32, 2.22), (.72, 1.47, 1.32, 2.22)):
    pol("pk-obraz", (x0, y0, Z), (x1, y0, Z), (x1, y1, Z), (x0, y1, Z))
    pol("pk-obraz w", (x0 + .09, y0 + .09, Z), (x1 - .09, y0 + .09, Z), (x1 - .09, y1 - .09, Z), (x0 + .09, y1 - .09, Z))
# dywan, sofa, stolik
pol("pk-dywan", (-1.1, 0.005, 2.05), (1.9, 0.005, 2.05), (1.9, 0.005, 4.2), (-1.1, 0.005, 4.2))
lin("pk-fald", (-.98, .005, 2.15), (1.78, .005, 2.15), (1.78, .005, 4.1), (-.98, .005, 4.1), (-.98, .005, 2.15))
pudlo("pk-sofa", -.45, 1.75, .3, .86, 4.6, 4.85)
pudlo("pk-sofa", -.45, 1.75, .08, .44, 3.95, 4.62)
pudlo("pk-sofa", -.45, -.2, .08, .62, 3.95, 4.8)
pudlo("pk-sofa", 1.5, 1.75, .08, .62, 3.95, 4.8)
lin("pk-fald", (.65, .1, 3.95), (.65, .44, 3.95), (.65, .44, 4.6), (.65, .84, 4.6))
pol("pk-poduszka", (-.12, .46, 4.45), (.28, .44, 4.45), (.3, .8, 4.55), (-.1, .82, 4.55))
pol("pk-poduszka d", (1.05, .44, 4.45), (1.44, .46, 4.45), (1.42, .82, 4.55), (1.03, .8, 4.55))
pudlo("pk-stol", -.1, 1.2, .34, .4, 2.6, 3.25)
for x, z in ((-.04, 2.64), (1.14, 2.64), (-.04, 3.2), (1.14, 3.2)):
    lin("pk-noga", (x, 0, z), (x, .34, z))
# lampa stojąca i wisząca, roślina
lin("pk-noga", (2.45, 0, 4.5), (2.45, 1.45, 4.5))
pol("pk-klosz", (2.2, 1.42, 4.5), (2.7, 1.42, 4.5), (2.6, 1.84, 4.5), (2.3, 1.84, 4.5))
lin("pk-noga", (.55, 2.9, 2.9), (.55, 2.28, 2.9))
pol("pk-klosz", (.25, 2.06, 2.9), (.85, 2.06, 2.9), (.66, 2.3, 2.9), (.44, 2.3, 2.9))
pudlo("pk-doniczka", -2.95, -2.66, 0, .34, 4.3, 4.6)
cx, cy = p(-2.8, .34, 4.45)
for kat, dl in ((-62, 92), (-38, 112), (-14, 124), (9, 118), (33, 104), (58, 84)):
    W.append(f'<path class="pk-lisc" transform="translate({cx:.1f} {cy:.1f}) rotate({kat})" d="M0 0C-9 {-dl*.35:.0f} -11 {-dl*.7:.0f} 0 {-dl}C11 {-dl*.7:.0f} 9 {-dl*.35:.0f} 0 0Z"/>')
# wymiarowanie: tylko na rysunku z dokumentów
lin("pk-wym", (-X, 0, 1.62), (X, 0, 1.62))
for x in (-X, X):
    q = p(x, 0, 1.62)
    W.append(f'<path class="pk-wym" d="M{q[0]-5:.1f} {q[1]+7:.1f}l10-14"/>')
lin("pk-wym", (-2.98, 0, Z), (-2.98, Y, Z))
q = p(-1.55, 0, 1.62)
W.append(f'<g class="pk-opis"><rect x="{q[0]-66:.0f}" y="{q[1]-17:.0f}" width="132" height="34"/><text x="{q[0]:.0f}" y="{q[1]+5:.0f}" text-anchor="middle">58,7 m²</text></g>')

DEFS = """<defs>
<linearGradient id="pk-g-tyl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6EEDF"/><stop offset="1" stop-color="#DCCDB4"/></linearGradient>
<linearGradient id="pk-g-lewa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B9A688"/><stop offset="1" stop-color="#E2D5BE"/></linearGradient>
<linearGradient id="pk-g-prawa" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#CDBC9F"/><stop offset="1" stop-color="#EADFCB"/></linearGradient>
<linearGradient id="pk-g-podloga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C39A68"/><stop offset="1" stop-color="#8A6238"/></linearGradient>
<linearGradient id="pk-g-szyba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE3EE"/><stop offset=".6" stop-color="#FBEBCB"/><stop offset="1" stop-color="#F6D9A4"/></linearGradient>
<linearGradient id="pk-g-smuga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3D6" stop-opacity=".75"/><stop offset="1" stop-color="#FFF3D6" stop-opacity="0"/></linearGradient>
<radialGradient id="pk-g-klosz"><stop offset="0" stop-color="#FFF6E0"/><stop offset="1" stop-color="#F0D9AC"/></radialGradient>
</defs>"""
svg = (
    "{# Rysunek z narzedzia/pokoj.py – nie edytować ręcznie. #}"
    '<svg class="pokoj" viewBox="0 0 1320 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'
    + "{% if barwy %}" + DEFS.replace("\n", "") + "{% endif %}" + "".join(W) + "</svg>\n"
)
cel = Path(__file__).resolve().parent.parent / "zrodla/szablony/strona/sekcje/_pokoj.html"
cel.write_text(svg, encoding="utf-8")
print(cel.name, len(svg) // 1024, "KB")
