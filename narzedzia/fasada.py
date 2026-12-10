"""Generuje rysunek elewacji kamienicy (SVG) do hero strony AM Nieruchomości.

Wynik: zrodla/szablony/strona/sekcje/_fasada.html
Linie rysują się kolejno (stroke-dashoffset, pathLength=1), potem linia skanu
przechodzi z góry na dół, a okna zapalają się po jej przejściu.
Działa bez JavaScriptu (czysty CSS), JS tylko synchronizuje listę w hero.
"""
import sys
from pathlib import Path

OUT = Path(sys.argv[1])

linie = []   # (klasa, d, opóźnienie, czas)
okna = []    # (x, y, w, h, łuk, zapalone, opóźnienie zapalenia)
t = [0.0]


def P(klasa, d, dur=0.12, krok=None):
    linie.append((klasa, d, t[0], dur))
    t[0] += dur * 0.55 if krok is None else krok


L, R = 40, 360           # lico fasady
GROUND, F1, F2, F3, CROWN = 500, 400, 305, 215, 135
BAYS = [72, 136, 200, 264, 328]

# --- 1. bryła ---
P("fw", f"M{L-14} {GROUND}H{R+14}", 0.35)
P("fw", f"M{L} {GROUND}V120", 0.32)
P("fw", f"M{R} {GROUND}V120", 0.32)
P("fw", f"M28 120H372M32 128H368M{L} 135H{R}", 0.4)
P("fw", f"M{L} 120L56 70H344L{R} 120", 0.45)
for y in (F1, F2):
    P("fw", f"M{L} {y}H{R}M{L-4} {y+4}H{R+4}", 0.3, 0.12)
P("fw", f"M{L} {F3}H{R}", 0.22, 0.1)
P("fw", f"M{L-4} 492H{R+4}", 0.25, 0.1)

# lizeny
P("fd", f"M48 {F1}V135M352 {F1}V135", 0.4, 0.15)

# boniowanie parteru
d = "".join(f"M{L} {y}H{R}" for y in range(412, 492, 12))
P("fd fb", d, 0.6, 0.2)

# kostki pod gzymsem
d = "".join(f"M{x} 128V135" for x in range(36, 366, 8))
P("fd", d, 0.4, 0.15)

# dach: lukarny, kominy
for cx in (136, 264):
    P("fd", f"M{cx-12} 116V88H{cx+12}V116M{cx-16} 89L{cx} 76L{cx+16} 89M{cx} 92V112", 0.2, 0.08)
for x in (100, 288):
    P("fd", f"M{x} 70V48H{x+14}V70M{x-2} 48H{x+16}", 0.16, 0.06)
P("fd", "M200 70V112M188 112H212", 0.15, 0.06)

# --- 2. okna ---
def okno(cx, top, w, h, luk=False, zap=False, slupek=True):
    x0, x1, y1 = cx - w / 2, cx + w / 2, top + h
    if luk:
        r = w / 2
        P("fo", f"M{x0} {y1}V{top+r}A{r} {r} 0 0 1 {x1} {top+r}V{y1}Z", 0.16, 0.035)
    else:
        P("fo", f"M{x0} {top}H{x1}V{y1}H{x0}Z", 0.14, 0.035)
    if slupek:
        tr = top + (w / 2 if luk else h * 0.32)
        P("fd", f"M{cx} {tr}V{y1}M{x0} {tr}H{x1}", 0.1, 0.02)
    okna.append((x0, top, w, h, luk, zap))


for i, cx in enumerate(BAYS):          # parter
    if i == 2:
        P("fo", "M182 500V430A18 18 0 0 1 218 430V500", 0.22, 0.05)   # brama
        P("fd", "M200 412V419M186 470H214M200 430V500", 0.12, 0.03)
    else:
        okno(cx, 426, 30, 58, luk=True, zap=i in (0, 3))

for i, cx in enumerate(BAYS):          # piano nobile
    okno(cx, 328, 30, 58, zap=i in (1, 2, 4))
    P("fd", f"M{cx-20} 322L{cx} 309L{cx+20} 322Z", 0.12, 0.03)        # naczółek
    P("fd", f"M{cx-19} 388H{cx+19}", 0.08, 0.02)                      # parapet

# balkon
d = "M166 392H234M166 396H234M168 372H232" + "".join(f"M{x} 372V392" for x in range(170, 232, 6))
P("fd", d, 0.3, 0.08)

for i, cx in enumerate(BAYS):          # 2 piętro
    okno(cx, 236, 30, 52, zap=i in (0, 3))
    P("fd", f"M{cx-19} 232Q{cx} 220 {cx+19} 232", 0.1, 0.02)
    P("fd", f"M{cx-18} 291H{cx+18}", 0.08, 0.02)

for i, cx in enumerate(BAYS):          # 3 piętro
    okno(cx, 152, 28, 48, zap=i in (2,))
    P("fd", f"M{cx-3} 152L{cx} 158L{cx+3} 152", 0.06, 0.02)          # klucz
    P("fd", f"M{cx-17} 203H{cx+17}", 0.08, 0.02)

# --- 3. wymiarowanie ---
P("fm", "M40 36H360" + "".join(f"M{x} 32V40" for x in (40, 104, 168, 232, 296, 360)), 0.4, 0.1)
P("fm", "M384 500V70" + "".join(f"M380 {y}H388" for y in (500, 400, 305, 215, 135, 70)), 0.4, 0.1)
S = 2.4 / t[0]          # całe rysowanie w 2,4 s
KONIEC = 2.4

# --- SVG ---
out = []
out.append('<svg class="fasada" viewBox="-6 0 452 520" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMax meet">')
out.append('<defs>'
           '<linearGradient id="fz-swiatlo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3D9A0"/><stop offset="1" stop-color="#B9873C"/></linearGradient>'
           '<linearGradient id="fz-skan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C6A15B" stop-opacity="0"/><stop offset="1" stop-color="#C6A15B" stop-opacity=".16"/></linearGradient>'
           '<pattern id="fz-siatka" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#EDE8DF" stroke-opacity=".05" stroke-width=".6"/></pattern>'
           '<radialGradient id="fz-poswiata" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#C6A15B" stop-opacity=".10"/><stop offset="1" stop-color="#C6A15B" stop-opacity="0"/></radialGradient>'
           '</defs>')
out.append('<rect class="fz-siatka" x="-6" y="0" width="452" height="520" fill="url(#fz-siatka)"/>')
out.append('<ellipse class="fz-poswiata" cx="200" cy="320" rx="260" ry="240" fill="url(#fz-poswiata)"/>')

# okna: szyby i światło (pod liniami)
SKAN_START, SKAN_CZAS = KONIEC + 0.15, 2.6
out.append('<g class="fz-szyby">')
for (x0, top, w, h, luk, zap) in okna:
    r = w / 2
    if luk:
        d = f"M{x0} {top+h}V{top+r}A{r} {r} 0 0 1 {x0+w} {top+r}V{top+h}Z"
    else:
        d = f"M{x0} {top}H{x0+w}V{top+h}H{x0}Z"
    if zap:
        # okno zapala się, gdy skan przejdzie jego wysokość
        k = (top + h / 2 - 50) / 450
        dl = SKAN_START + k * SKAN_CZAS
        out.append(f'<path class="fz-ok zap" d="{d}" style="animation-delay:{dl:.2f}s"/>')
    else:
        out.append(f'<path class="fz-ok" d="{d}"/>')
out.append('</g>')

out.append('<g class="fz-linie" fill="none">')
for (k, d, dl, dur) in linie:
    out.append(f'<path class="{k}" pathLength="1" d="{d}" style="animation-delay:{dl*S:.2f}s;animation-duration:{dur*S:.2f}s"/>')
out.append('</g>')

# opisy wymiarów (liczby, bez tłumaczenia)
etyk = [(200, 30, "16,40"), (398, 452, "+0,00"), (398, 355, "+4,10"), (398, 262, "+7,85"), (398, 177, "+11,30"), (398, 104, "+14,60")]
out.append(f'<g class="fz-wym" style="animation-delay:{KONIEC-0.2:.2f}s">')
for x, y, s in etyk:
    anchor = "middle" if x == 200 else "start"
    out.append(f'<text x="{x}" y="{y}" text-anchor="{anchor}">{s}</text>')
out.append('</g>')

out.append(f'<g class="fz-skan" style="animation-delay:{SKAN_START:.2f}s"><rect x="-6" y="0" width="452" height="34" fill="url(#fz-skan)"/><path d="M-6 34H446" stroke="#E4CF9E" stroke-opacity=".9" stroke-width=".6"/></g>')
out.append('</svg>')

OUT.write_text("".join(out), encoding="utf-8")
print(f"linie: {len(linie)}, okna: {len(okna)}, rysowanie: {KONIEC:.2f}s, skan od {SKAN_START:.2f}s")
