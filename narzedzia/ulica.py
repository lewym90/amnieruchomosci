"""Rysuje nocną ulicę krakowskich kamienic do wstępu strony (jeden plik SVG na cały ekran).

    python narzedzia/ulica.py      → zrodla/statyczne/strona/img/ulica.svg

Kamienice są zmyślone. Okna zapalają się jedno po drugim przy wejściu na stronę, potem obraz stoi.
Lewa strona jest wyraźnie ciemniejsza, bo leży na niej nagłówek.
"""

import random
from pathlib import Path

CEL = Path(__file__).resolve().parent.parent / "zrodla/statyczne/strona/img/ulica.svg"
R = random.Random(23)
SZER, WYS, ZIEMIA = 2000, 640, 612
sciany, szyby, swiatla, grube, cienkie, drobne = [], [], [], [], [], []
BARWY = ("#F0D49A", "#DDB168", "#C18F45", "#A97A38")
n = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")


def pr(x0, y0, x1, y1):
    return f"M{n(x0)} {n(y0)}H{n(x1)}V{n(y1)}H{n(x0)}Z"


def luk(x0, y0, x1, y1):
    r = (x1 - x0) / 2
    return f"M{n(x0)} {n(y1)}V{n(y0 + r)}A{n(r)} {n(r)} 0 0 1 {n(x1)} {n(y0 + r)}V{n(y1)}Z"


def okno(cx, y, w, h, rodzaj="prosto", szansa=0.3, zwienczenie="", parapet=True):
    x0, x1, y1 = cx - w / 2, cx + w / 2, y + h
    d = luk(x0, y, x1, y1) if rodzaj == "luk" else pr(x0, y, x1, y1)
    szyby.append(d)
    if R.random() < szansa:
        barwa, op = R.choice(BARWY), R.uniform(0.62, 0.96)
        czas = 0.35 + R.random() ** 1.3 * 4.2
        swiatla.append(f'<g style="animation-delay:{czas:.2f}s"><path d="{d}" fill="{barwa}" fill-opacity="{op:.2f}"/>')
        g = y + (w / 2 if rodzaj == "luk" else 0)
        los = R.random()
        if los < 0.42:  # zasłony po bokach
            for a, b in ((x0, x0 + w * R.uniform(0.16, 0.3)), (x1 - w * R.uniform(0.16, 0.3), x1)):
                swiatla.append(f'<path d="{pr(a, g, b, y1)}" fill="#5E3D12" fill-opacity=".72"/>')
        elif los < 0.58:  # roleta
            swiatla.append(f'<path d="{pr(x0, g, x1, g + (y1 - g) * R.uniform(0.25, 0.5))}" fill="#5E3D12" fill-opacity=".66"/>')
        elif los < 0.7:  # lampa
            swiatla.append(f'<path d="M{n(cx)} {n(g)}V{n(g + h * .16)}M{n(cx - 4)} {n(g + h * .24)}L{n(cx - 2)} {n(g + h * .16)}H{n(cx + 2)}L{n(cx + 4)} {n(g + h * .24)}Z" fill="#3A2A14" stroke="#3A2A14" stroke-width=".6"/>')
        swiatla.append("</g>")
    cienkie.append(d)
    s = y + (w / 2 if rodzaj == "luk" else h * 0.3)
    drobne.append(f"M{n(cx)} {n(s)}V{n(y1)}M{n(x0)} {n(s)}H{n(x1)}")
    if parapet:
        drobne.append(f"M{n(x0 - 4)} {n(y1 + 3)}H{n(x1 + 4)}")
    if zwienczenie == "trojkat":
        cienkie.append(f"M{n(x0 - 5)} {n(y - 5)}L{n(cx)} {n(y - 17)}L{n(x1 + 5)} {n(y - 5)}Z")
    elif zwienczenie == "odcinek":
        cienkie.append(f"M{n(x0 - 5)} {n(y - 5)}Q{n(cx)} {n(y - 19)} {n(x1 + 5)} {n(y - 5)}Z")
    elif zwienczenie == "belka":
        cienkie.append(f"M{n(x0 - 5)} {n(y - 5)}H{n(x1 + 5)}M{n(x0 - 3)} {n(y - 8)}H{n(x1 + 3)}")
    elif zwienczenie == "klucz":
        drobne.append(f"M{n(cx - 3)} {n(y)}L{n(cx - 4)} {n(y - 7)}H{n(cx + 4)}L{n(cx + 3)} {n(y)}")


def balkon(x0, x1, y):
    cienkie.append(f"M{n(x0)} {n(y)}H{n(x1)}M{n(x0)} {n(y + 4)}H{n(x1)}M{n(x0 + 2)} {n(y - 19)}H{n(x1 - 2)}")
    drobne.append("".join(f"M{n(x)} {n(y - 19)}V{n(y)}" for x in [x0 + 2 + i * 4.5 for i in range(int((x1 - x0 - 4) / 4.5) + 1)]))
    for x in (x0 + 8, x1 - 8):
        cienkie.append(f"M{n(x - 4)} {n(y + 4)}Q{n(x - 3)} {n(y + 13)} {n(x + 3)} {n(y + 15)}V{n(y + 4)}")


def kamienica(x, w, osie, pietra, dach, ton, parter=92, zw=(), balk=(), lizeny=False, sklep=False, szansa=0.3, okw=27, lukowe=()):
    """pietra: wysokości od dołu; zw: zwieńczenia okien na piętrach; balk: (piętro, oś od, oś do)"""
    P, Q = x, x + w
    y = ZIEMIA - parter
    gora = y - sum(pietra)
    sciany.append(f'<path d="{pr(P, gora, Q, ZIEMIA)}" fill="{ton}"/>')
    grube.append(f"M{n(P)} {ZIEMIA}V{n(gora)}M{n(Q)} {ZIEMIA}V{n(gora)}")
    kroki = [P + w * (i + 0.5) / osie for i in range(osie)]
    # parter: boniowanie, brama, witryny albo okna
    drobne.append("".join(f"M{n(P)} {n(v)}H{n(Q)}" for v in range(int(y) + 12, ZIEMIA - 8, 11)))
    grube.append(f"M{n(P - 2)} {n(y)}H{n(Q + 2)}M{n(P - 4)} {n(y + 4)}H{n(Q + 4)}")
    cienkie.append(f"M{n(P)} {ZIEMIA - 9}H{n(Q)}")
    sr = osie // 2
    for i, cx in enumerate(kroki):
        if i == sr:
            b = luk(cx - 15, y + 17, cx + 15, ZIEMIA)
            sciany.append(f'<path d="{b}" fill="#0B0B0C"/>')
            grube.append(b)
            drobne.append(f"M{n(cx)} {n(y + 32)}V{ZIEMIA}M{n(cx - 15)} {n(y + 32)}H{n(cx + 15)}M{n(cx - 11)} {n(y + 40)}h7v{n(ZIEMIA - y - 50)}h-7zM{n(cx + 4)} {n(y + 40)}h7v{n(ZIEMIA - y - 50)}h-7z")
            drobne.append(f"M{n(cx)} {n(y + 17)}L{n(cx)} {n(y + 32)}M{n(cx - 10)} {n(y + 21)}L{n(cx)} {n(y + 32)}L{n(cx + 10)} {n(y + 21)}")
        elif sklep:
            a = w / osie * 0.36
            sciany.append(f'<path d="{pr(cx - a - 3, y + 15, cx + a + 3, ZIEMIA - 9)}" fill="#0E0E10"/>')
            okno(cx, y + 24, a * 2, ZIEMIA - 20 - y - 24, szansa=0.62, parapet=False)
            cienkie.append(pr(cx - a - 3, y + 14, cx + a + 3, y + 22))
        else:
            okno(cx, y + 20, okw, ZIEMIA - 26 - y - 20, rodzaj="luk" if 0 in lukowe else "prosto", szansa=szansa * 0.7, zwienczenie="klucz")
    # piętra
    for k, hp in enumerate(pietra):
        y -= hp
        z = zw[k] if k < len(zw) else ""
        for i, cx in enumerate(kroki):
            r = z if z != "przemian" else ("trojkat" if i % 2 else "odcinek")
            okno(cx, y + hp * 0.3, okw, hp * 0.56, rodzaj="luk" if k + 1 in lukowe else "prosto", szansa=szansa, zwienczenie=r)
        for a in balk:
            if a[0] == k:
                balkon(kroki[a[1]] - 22, kroki[a[2]] + 22, y + hp * 0.86 + 5)
        if k < len(pietra) - 1:
            cienkie.append(f"M{n(P)} {n(y)}H{n(Q)}M{n(P - 2)} {n(y + 3)}H{n(Q + 2)}")
    if lizeny:
        for v in [P + 7, Q - 7] + [P + w * i / osie for i in range(1, osie)]:
            drobne.append(f"M{n(v - 3)} {n(ZIEMIA - parter)}V{n(gora + 10)}M{n(v + 3)} {n(ZIEMIA - parter)}V{n(gora + 10)}")
    # gzyms z kostkami
    grube.append(f"M{n(P - 8)} {n(gora - 7)}H{n(Q + 8)}M{n(P - 5)} {n(gora - 3)}H{n(Q + 5)}M{n(P)} {n(gora + 9)}H{n(Q)}")
    drobne.append("".join(f"M{n(v)} {n(gora - 3)}V{n(gora + 5)}" for v in [P + 3 + i * 7 for i in range(int((w - 4) / 7) + 1)]))
    g = gora - 7
    rodzaj, hd = dach
    if rodzaj == "mansarda":
        a = f"M{n(P - 4)} {n(g)}L{n(P + 13)} {n(g - hd)}H{n(Q - 13)}L{n(Q + 4)} {n(g)}Z"
        sciany.insert(0, f'<path d="{a}" fill="#0C0C0E"/>')
        grube.append(a)
        drobne.append("".join(f"M{n(P + 13 - 17 * t + 3)} {n(g - hd + hd * t)}H{n(Q - 13 + 17 * t - 3)}" for t in (0.2, 0.4, 0.6, 0.8)))
        for i in range(0, osie, 2) if osie % 2 else range(osie - 1):
            cx = kroki[i] if osie % 2 else (kroki[i] + kroki[i + 1]) / 2
            sciany.append(f'<path d="M{n(cx - 13)} {n(g - 5)}V{n(g - 32)}L{n(cx)} {n(g - 43)}L{n(cx + 13)} {n(g - 32)}V{n(g - 5)}Z" fill="#0E0E10"/>')
            cienkie.append(f"M{n(cx - 13)} {n(g - 5)}V{n(g - 32)}L{n(cx)} {n(g - 43)}L{n(cx + 13)} {n(g - 32)}V{n(g - 5)}ZM{n(cx - 16)} {n(g - 31)}L{n(cx)} {n(g - 45)}L{n(cx + 16)} {n(g - 31)}")
            okno(cx, g - 29, 15, 22, szansa=szansa * 0.9, parapet=False)
    elif rodzaj == "attyka":
        a = pr(P, g - hd, Q, g)
        sciany.append(f'<path d="{a}" fill="{ton}"/>')
        grube.append(a + f"M{n(P - 4)} {n(g - hd)}H{n(Q + 4)}")
        for i in range(osie):
            u, v = P + w * i / osie + 7, P + w * (i + 1) / osie - 7
            drobne.append("".join(f"M{n(q)} {n(g - hd + 6)}V{n(g - 5)}" for q in [u + j * 6 for j in range(int((v - u) / 6) + 1)]) + f"M{n(u)} {n(g - hd + 6)}H{n(v)}M{n(u)} {n(g - 5)}H{n(v)}")
        cx = (P + Q) / 2
        cienkie.append(f"M{n(cx - 34)} {n(g - hd)}Q{n(cx - 30)} {n(g - hd - 16)} {n(cx - 16)} {n(g - hd - 17)}Q{n(cx)} {n(g - hd - 32)} {n(cx + 16)} {n(g - hd - 17)}Q{n(cx + 30)} {n(g - hd - 16)} {n(cx + 34)} {n(g - hd)}")
        cienkie.append(f"M{n(cx - 6)} {n(g - hd - 9)}a6 6 0 1 0 12 0a6 6 0 1 0 -12 0")
    else:  # połać z kominami
        a = f"M{n(P - 6)} {n(g)}L{n(P + 22)} {n(g - hd)}H{n(Q - 22)}L{n(Q + 6)} {n(g)}Z"
        sciany.insert(0, f'<path d="{a}" fill="#0C0C0E"/>')
        grube.append(a)
        drobne.append("".join(f"M{n(v)} {n(g)}L{n(v + (x + w / 2 - v) * .1)} {n(g - hd)}" for v in [P + 14 + i * 13 for i in range(int((w - 28) / 13) + 1)]))
    for f in (0.2, 0.78):
        kx, kh = P + w * f, hd + R.uniform(16, 26)
        sciany.insert(0, f'<path d="{pr(kx, g - kh, kx + 19, g)}" fill="#0E0E10"/>')
        cienkie.append(f"M{n(kx)} {n(g - hd + 1)}V{n(g - kh)}H{n(kx + 19)}V{n(g - hd + 1)}M{n(kx - 2)} {n(g - kh + 4)}H{n(kx + 21)}M{n(kx + 4)} {n(g - kh)}v-5h3v5M{n(kx + 12)} {n(g - kh)}v-5h3v5")


def wieza(x, w, pietra, ton):
    """narożna kamienica z wykuszem i hełmem"""
    P, Q, gora = x, x + w, ZIEMIA - 92 - sum(pietra)
    sciany.append(f'<path d="{pr(P, gora - 54, Q, ZIEMIA)}" fill="{ton}"/>')
    y = ZIEMIA - 92
    grube.append(f"M{n(P)} {ZIEMIA}V{n(gora - 54)}M{n(Q)} {ZIEMIA}V{n(gora - 54)}M{n(P - 4)} {n(y)}H{n(Q + 4)}M{n(P - 4)} {n(y + 4)}H{n(Q + 4)}")
    cx = (P + Q) / 2
    sciany.append(f'<path d="{luk(cx - 17, y + 15, cx + 17, ZIEMIA)}" fill="#0B0B0C"/>')
    grube.append(luk(cx - 17, y + 15, cx + 17, ZIEMIA))
    drobne.append("".join(f"M{n(P)} {n(v)}H{n(Q)}" for v in range(int(y) + 12, ZIEMIA - 8, 11)) + f"M{n(cx)} {n(y + 15)}V{ZIEMIA}M{n(cx - 17)} {n(y + 32)}H{n(cx + 17)}")
    for k, hp in enumerate(pietra + [54]):
        y -= hp
        for d in (-w * 0.27, w * 0.27) if k < len(pietra) else (-w * 0.27, 0, w * 0.27):
            okno(cx + d, y + hp * 0.28, 22 if k < len(pietra) else 14, hp * 0.58, rodzaj="luk" if k in (1, len(pietra)) else "prosto", szansa=0.5, zwienczenie="belka" if k == 0 else "")
        cienkie.append(f"M{n(P - 3)} {n(y)}H{n(Q + 3)}M{n(P - 3)} {n(y + 3)}H{n(Q + 3)}")
    grube.append(f"M{n(P - 9)} {n(y - 5)}H{n(Q + 9)}M{n(P - 6)} {n(y)}H{n(Q + 6)}")
    t = y - 5
    h = f"M{n(P - 4)} {n(t)}C{n(P - 2)} {n(t - 46)} {n(cx - 15)} {n(t - 44)} {n(cx - 12)} {n(t - 74)}H{n(cx + 12)}C{n(cx + 15)} {n(t - 44)} {n(Q + 2)} {n(t - 46)} {n(Q + 4)} {n(t)}Z"
    sciany.append(f'<path d="{h}" fill="#0C0C0E"/>')
    grube.append(h)
    drobne.append(f"M{n(cx - 20)} {n(t)}C{n(cx - 19)} {n(t - 40)} {n(cx - 7)} {n(t - 44)} {n(cx - 5)} {n(t - 74)}M{n(cx + 20)} {n(t)}C{n(cx + 19)} {n(t - 40)} {n(cx + 7)} {n(t - 44)} {n(cx + 5)} {n(t - 74)}")
    cienkie.append(f"M{n(cx - 12)} {n(t - 74)}V{n(t - 90)}H{n(cx + 12)}V{n(t - 74)}M{n(cx - 15)} {n(t - 90)}H{n(cx + 15)}L{n(cx)} {n(t - 118)}ZM{n(cx)} {n(t - 118)}V{n(t - 142)}M{n(cx - 3)} {n(t - 126)}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M{n(cx)} {n(t - 139)}l11 3l-11 3")


kamienica(-60, 262, 5, [96, 88, 78], ("polac", 40), "#0F0F11", zw=("belka", "", ""), szansa=0.14)
kamienica(202, 226, 4, [92, 84, 74], ("attyka", 24), "#101012", parter=84, zw=("trojkat", "belka", ""), szansa=0.14)
kamienica(428, 300, 5, [98, 90, 82, 70], ("mansarda", 58), "#0F0F11", parter=100, zw=("przemian", "belka", "klucz", ""), balk=((0, 2, 2),), szansa=0.18)
kamienica(728, 216, 3, [94, 86, 76], ("polac", 46), "#111113", parter=88, zw=("odcinek", "belka", ""), sklep=True, szansa=0.24, okw=30)
kamienica(944, 330, 5, [102, 92, 84, 72], ("mansarda", 62), "#121214", parter=104, zw=("przemian", "belka", "klucz", ""), balk=((0, 2, 2), (1, 1, 3)), lizeny=True, szansa=0.34, lukowe=(0,))
kamienica(1274, 222, 3, [96, 88, 78], ("attyka", 26), "#101012", parter=86, zw=("trojkat", "odcinek", ""), balk=((0, 1, 1),), sklep=True, szansa=0.36, okw=30)
kamienica(1496, 288, 5, [100, 90, 82, 70], ("polac", 44), "#121214", parter=98, zw=("belka", "przemian", "klucz", ""), balk=((1, 2, 2),), szansa=0.34, lukowe=(0, 4))
wieza(1784, 104, [100, 90, 82, 70], "#131315")
kamienica(1888, 250, 4, [100, 90, 82, 70], ("mansarda", 54), "#111113", zw=("belka", "trojkat", "", ""), sklep=True, szansa=0.34)

w = [
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SZER} {WYS}" preserveAspectRatio="xMaxYMax slice">',
    "<style>.s>g{opacity:0;animation:z 1.1s ease-out forwards}@keyframes z{to{opacity:1}}@media (prefers-reduced-motion:reduce){.s>g{animation:none;opacity:1}}path{vector-effect:non-scaling-stroke}</style>",
    *sciany,
    f'<path d="{"".join(szyby)}" fill="#19191C"/><g class="s">',
    *swiatla,
    '</g><g fill="none" stroke-linejoin="round">',
    f'<path d="{"".join(drobne)}" stroke="#C6A15B" stroke-opacity=".3" stroke-width=".8"/>',
    f'<path d="{"".join(cienkie)}" stroke="#C6A15B" stroke-opacity=".62" stroke-width="1"/>',
    f'<path d="{"".join(grube)}" stroke="#C6A15B" stroke-opacity=".92" stroke-width="1.25"/>',
    f'<path d="M-10 {ZIEMIA}H{SZER + 10}" stroke="#C6A15B" stroke-width="1.4"/><path d="M-10 {ZIEMIA + 7}H{SZER + 10}" stroke="#C6A15B" stroke-opacity=".4"/>',
    "</g></svg>",
]
CEL.write_text("".join(w), encoding="utf-8")
print(CEL.name, round(CEL.stat().st_size / 1024), "KB, okien", len(szyby), "zapalonych", sum(1 for s in swiatla if s.startswith("<g")))
