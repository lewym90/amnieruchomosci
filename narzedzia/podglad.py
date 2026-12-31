"""Składa całą stronę (po polsku, z podstronami i mapą Krakowa) w jeden plik HTML do obejrzenia bez publikowania.

    python zbuduj.py && python narzedzia/podglad.py      → dist/Podglad-strony-AM.html
"""

import base64
import json
import mimetypes
import re
import sys
from pathlib import Path

K = Path(__file__).resolve().parent.parent
B = "/amnieruchomosci/"
S = K / "static/strona"


def b64(p):
    return base64.b64encode(Path(p).read_bytes()).decode()


def data(p):
    typ = mimetypes.guess_type(str(p))[0] or "application/octet-stream"
    return f"data:{'image/webp' if str(p).endswith('.webp') else typ};base64,{b64(p)}"


html = (K / "index.html").read_text(encoding="utf-8")
css = (S / "css/strona.css").read_text(encoding="utf-8")
css = re.sub(r"url\(\.\./([^)]+)\)", lambda m: f"url({data(S / m[1])})", css)
js = (S / "js/strona.js").read_text(encoding="utf-8")
silnik = re.sub(r'(\w+)\.src=(\w+)\+"swiatla\.webp"', r'\1.src=globalThis.PLIKI["swiatla.webp"]', (S / "mapa/mapa.js").read_text(encoding="utf-8"))
assert 'PLIKI["swiatla.webp"]' in silnik
pracownik = (S / "mapa/kafel.js").read_text(encoding="utf-8")

# kafle: Kraków z zapasem; dalej mapa pokazuje teren ogólny
D = S / "mapa/dane"
L = json.loads((D / "obrysy.json").read_text(encoding="utf-8"))
t = json.loads((K / "zrodla/tresc/pl.json").read_text(encoding="utf-8"))
pkt = [(L[m][3][i], L[m][3][i + 1]) for m in t["obszar"]["grupy"][0]["miejsca"] for i in range(0, len(L[m][3]), 2)]
chce = set()
for x, y in pkt:
    for a in (-1500, 0, 1500):
        for b in (-1500, 0, 1500):
            chce.add((int((x + a) // 2000), int((y + b) // 2000)))
for j in {c[1] for c in chce}:
    w = [c[0] for c in chce if c[1] == j]
    chce |= {(i, j) for i in range(min(w), max(w) + 1)}
pliki = {}
idx = json.loads((D / "indeks.json").read_text(encoding="utf-8"))
idx["kafle"] = [k for k in idx["kafle"] if (k[0], k[1]) in chce]
idx["warstwy"] = [k for k in idx["warstwy"] if (k[0], k[1]) in chce]
for i, j in chce:
    for n in (f"{i}_{j}.bin", f"w_{i}_{j}.bin"):
        if (D / n).exists():
            pliki[n] = b64(D / n)
for n in ("teren.bin", "przeglad.bin", "swiatla.webp", "miejsca.json", "obrysy.json", "przyklady.json"):
    pliki[n] = b64(D / n)
pliki["indeks.json"] = base64.b64encode(json.dumps(idx, separators=(",", ":")).encode()).decode()
pliki["przykladowy-raport-weryfikacyjny.pdf"] = b64(S / "dokumenty/przykladowy-raport-weryfikacyjny.pdf")
for p in (S / "dzielnice").glob("*.webp"):
    pliki[p.name] = b64(p)


def obrazki(h):
    h = re.sub(r'<source[^>]*srcset="[^"]*/dzielnice/[^"]*"[^>]*>', "", h)
    h = re.sub(r'\bsrc="[^"]*/dzielnice/([^"]+)"', r'data-plik="\1"', h)
    h = re.sub(r'<source media="([^"]+)" srcset="([^"]+)"', lambda m: f'<source media="{m[1]}" srcset="{data(K / m[2][len(B):])}"', h)
    h = re.sub(r'<img src="([^"]+)" srcset="([^"]+)" sizes="[^"]*"', lambda m: '<img src="' + data(K / m[2].split(", ")[-1].split(" ")[0][len(B):]) + '"', h)
    return re.sub(r'\bsrc="(/amnieruchomosci/static/[^"?]+)"', lambda m: f'src="{data(K / m[1][len(B):])}"', h)


strony = {}
for wz in ("uslugi/*/index.html", "poradniki/**/index.html", "obszar/**/index.html"):
    for p in K.glob(wz):
        h = p.read_text(encoding="utf-8")
        strony[B + str(p.parent.relative_to(K)) + "/"] = obrazki(h[h.index('<main id="main">') + 16 : h.index("</main>")])

html = re.sub(r'<link rel="(?:preload|manifest|icon|apple-touch-icon|canonical|alternate)"[^>]*>\n?', "", html)
html = re.sub(r'<link rel="stylesheet"[^>]*>', lambda m: "<style>" + css + "</style>", html)
html = re.sub(r'<script src="[^"]*strona\.js[^"]*" defer></script>', "@@SKRYPT@@", html)
html = obrazki(html)
DOD = """
<style>#pp{position:fixed;left:12px;bottom:12px;z-index:70;display:flex;gap:8px;align-items:center;background:rgba(14,14,16,.94);border:1px solid rgba(198,161,91,.5);padding:8px 8px 8px 14px;font-size:.82rem;color:#CFC9BE}#pp button{min-height:40px;padding:0 12px;background:none;border:1px solid rgba(237,232,223,.25);color:#EDE8DF;cursor:pointer;font-size:.82rem}@media(max-width:900px){#pp{top:calc(82px + env(safe-area-inset-top,0px));bottom:auto;left:auto;right:8px;padding:4px}#pp span{display:none}}body.mapa-pelna #pp{display:none}#main2 .rv{opacity:1;transform:none}</style>
<div id="pp"><span>Podgląd, nic nie jest opublikowane</span><button type="button" id="pp-of">Pokaż przykładowe oferty</button></div>
<script type="application/json" id="pp-pliki">@@PLIKI@@</script>
<script type="application/json" id="pp-strony">@@STRONY@@</script>
<script type="application/json" id="pp-kod">@@KOD@@</script>
<script>
(function(){
  var P = JSON.parse(document.getElementById("pp-pliki").textContent), KOD = JSON.parse(document.getElementById("pp-kod").textContent), U = window.PLIKI = {};
  var typ = function(n){ return /webp$/.test(n) ? "image/webp" : /json$/.test(n) ? "application/json" : /pdf$/.test(n) ? "application/pdf" : "application/octet-stream"; };
  var bajty = function(s){ var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  var BB = {}; Object.keys(P).forEach(function(n){ BB[n] = bajty(P[n]); if (!/bin$/.test(n)) U[n] = URL.createObjectURL(new Blob([BB[n]], { type: typ(n) })); });
  document.getElementById("pp-pliki").remove();
  var F = window.fetch.bind(window); window.fetch = function(u, o){ var n = String(u).split("/").pop(); return BB[n] ? Promise.resolve(new Response(BB[n], { headers: { "Content-Type": typ(n) } })) : /^(https?|blob|data):/.test(String(u)) ? F(u, o) : Promise.resolve(new Response("", { status: 404 })); };
  /* wątek mapy nie czyta plików sam (otwarcie z dysku tego nie pozwala): prosi o nie stronę */
  var W0 = window.Worker; window.Worker = function(u){ var w = new W0(u); w.addEventListener("message", function(e){ if (!e.data || !e.data._plik) return; e.stopImmediatePropagation(); var b = BB[e.data._plik], k = b ? b.slice().buffer : null; w.postMessage({ _dane: 1, nr: e.data.nr, k: k }, k ? [k] : []); }); return w; };
  var prac = "const CZEKA={};let NR=0;self.addEventListener('message',e=>{if(!e.data||!e.data._dane)return;e.stopImmediatePropagation();const f=CZEKA[e.data.nr];delete CZEKA[e.data.nr];f(e.data.k?new Response(e.data.k):new Response('',{status:404}))});self.fetch=u=>new Promise(f=>{CZEKA[++NR]=f;self.postMessage({_plik:String(u).split('/').pop(),nr:NR})});" + KOD.pracownik;
  var d = document.getElementById("dane-strony"), D = JSON.parse(d.textContent);
  D.mapa = { skrypt: URL.createObjectURL(new Blob([KOD.silnik], { type: "text/javascript" })), pracownik: URL.createObjectURL(new Blob([prac], { type: "text/javascript" })), dane: "dane/" }; D.program.oferty = "brak/oferty-brak.json"; d.textContent = JSON.stringify(D);
  var ST = JSON.parse(document.getElementById("pp-strony").textContent), B = "/amnieruchomosci/", dom = document.getElementById("main"), inna = document.createElement("main"); inna.id = "main2"; inna.hidden = true; dom.after(inna); var gdzie = 0;
  var wypelnij = function(e){ [].forEach.call(e.querySelectorAll("[data-plik]"), function(i){ var n = i.dataset.plik; if (innerWidth < 760 && U[n.replace(".webp", "-m.webp")]) n = n.replace(".webp", "-m.webp"); i.src = U[n]; }); };
  function strona(a){ if (!dom.hidden) gdzie = scrollY; inna.innerHTML = ST[a]; wypelnij(inna); [].forEach.call(inna.querySelectorAll(".steps"), function(s){ s.style.setProperty("--p", 1); [].forEach.call(s.children, function(l){ l.classList.add("on"); }); }); [].forEach.call(inna.querySelectorAll(".toc li"), function(l){ l.classList.add("in"); }); [].forEach.call(inna.querySelectorAll(".toc-more"), function(b){ b.addEventListener("click", function(){ b.closest(".sheet").classList.toggle("exp"); }); }); inna.hidden = false; dom.hidden = true; document.body.classList.add("podstrona"); scrollTo({ top: 0, behavior: "instant" }); }
  function glowna(h){ var byla = dom.hidden; dom.hidden = false; inna.hidden = true; document.body.classList.remove("podstrona"); if (byla) scrollTo({ top: h ? 0 : gdzie, behavior: "instant" }); if (!h) return;
    setTimeout(function(){ var z = /^#zapytanie-(\\w+)$/.exec(h); if (z) return window.AM.zapytanie(z[1], false); if (/^#miejsce-/.test(h)) return window.AM.miejsce(h); var e = document.querySelector(h); if (e) e.scrollIntoView(); }, 60); }
  document.addEventListener("click", function(e){
    var a = e.target.closest("a[href]"); if (!a) return; var h = a.getAttribute("href"), q = h.split("#"), p = q[0], k = q[1] ? "#" + q[1] : "";
    if (/\\.pdf$/.test(p)){ e.preventDefault(); e.stopPropagation(); window.open(U[p.split("/").pop()], "_blank"); return; }
    if (p.indexOf("../") === 0) p = B + "poradniki/" + p.slice(3);
    if (p === "" && !dom.hidden) return;
    if (p === ""){ e.preventDefault(); var c = inna.querySelector(k); if (c) c.scrollIntoView({ behavior: "smooth" }); return; }
    if (p.indexOf(B) !== 0) return; e.preventDefault(); e.stopPropagation(); var m = document.querySelector("#menu.open"); if (m) document.getElementById("burger").click();
    if (ST[p]) { strona(p); if (k){ var c2 = inna.querySelector(k); if (c2) c2.scrollIntoView(); } } else if (p === B) glowna(k || "#top"); else alert("W podglądzie jest tylko wersja polska. Angielska i ukraińska są gotowe.");
  }, true);
  document.getElementById("pp-of").addEventListener("click", function(){ if (dom.hidden) glowna(""); window.AM.przyklady(); this.remove(); document.getElementById("mapa").scrollIntoView(); if (!document.querySelector("#pp button")) document.getElementById("pp").remove(); });
})();
</script>
<script>@@JS@@</script>
"""


def w_json(o):
    return json.dumps(o, ensure_ascii=False).replace("<", "\\u003c")


for k, v in {"@@PLIKI@@": w_json(pliki), "@@STRONY@@": w_json(strony), "@@KOD@@": w_json({"silnik": silnik, "pracownik": pracownik}), "@@JS@@": js.replace("</script", "<\\/script")}.items():
    DOD = DOD.replace(k, v)
html = html.replace("@@SKRYPT@@", DOD)
(K / "dist").mkdir(exist_ok=True)
cel = K / "dist" / (sys.argv[1] if len(sys.argv) > 1 else "Podglad-strony-AM.html")
cel.write_text(html, encoding="utf-8")
print(cel, round(cel.stat().st_size / 1e6, 1), "MB, kafli", len(idx["kafle"]), "podstron", len(strony))
