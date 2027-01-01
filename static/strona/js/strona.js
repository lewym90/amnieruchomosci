/* AM Nieruchomości – skrypt strony. Źródło: zrodla/statyczne/strona/js/strona.js
   Teksty i adresy przychodzą z <script id="dane-strony"> (budowane z treści strony),
   więc ten plik jest wspólny dla wszystkich wersji językowych. */
(function(){
"use strict";
var D = JSON.parse(document.getElementById("dane-strony").textContent);
var T = D.teksty, JEZYK = D.jezyk;
var RM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var doc = document.documentElement, body = document.body;

function fmt(s, w){ return String(s).replace(/\{(\w+)\}/g, function(m, k){ return w && w[k] != null ? w[k] : m; }); }
var PR = window.Intl && Intl.PluralRules ? new Intl.PluralRules(JEZYK) : null;
function odm(n, formy){ var k = PR ? PR.select(n) : (n === 1 ? "one" : "other"); return formy[k] || formy.other; }

/* ---------- nawigacja ---------- */
var nav = document.getElementById("nav");
var burger = document.getElementById("burger"), menu = document.getElementById("menu");
function menuOtworz(o){
  burger.setAttribute("aria-expanded", String(o)); menu.classList.toggle("open", o); nav.classList.toggle("open", o);
  body.style.overflow = o ? "hidden" : "";
}
burger.addEventListener("click", function(){ menuOtworz(burger.getAttribute("aria-expanded") !== "true"); });
menu.addEventListener("click", function(e){ var a = e.target.closest("a"); if (a && a.getAttribute("href").charAt(0) === "#") menuOtworz(false); });
document.addEventListener("keydown", function(e){
  if (!menu.classList.contains("open")) return;
  if (e.key === "Escape"){ menuOtworz(false); burger.focus(); return; }
  if (e.key === "Tab"){
    /* menu zasłania cały ekran: Tab krąży między przyciskiem menu a jego linkami */
    var el = [burger].concat([].slice.call(menu.querySelectorAll("a")));
    var i = el.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1;
    if (i === -1 || n < 0 || n >= el.length){ e.preventDefault(); el[i === -1 ? 0 : (n < 0 ? el.length - 1 : 0)].focus(); }
  }
});

/* ---------- porównanie: ogłoszenie i dokumenty ----------
   --cut = położenie linii (100% = samo ogłoszenie, 0% = same dokumenty). Karty z tekstem nigdy nie są
   przecinane: gdy linia się do nich zbliża, gasną w całości. */
var cmp = document.getElementById("cmp"), cbox = document.getElementById("compare");
if (cmp && cbox){
  var kAd = cbox.querySelector(".k-ad"), kDo = cbox.querySelector(".k-docs"), kart = cbox.querySelector(".cmp-karty"), cAnim = 0, cV = 50;
  var ustawCut = function(v){
    cV = v; cmp.value = v; cbox.style.setProperty("--cut", v + "%"); cmp.setAttribute("aria-valuetext", fmt(T.suwak_wartosc, { p: Math.round(100 - v) }));
    var obok = getComputedStyle(kart).position === "absolute", a, d;
    if (obok){ var W = cbox.clientWidth, x = W * v / 100, og = function(q){ return Math.max(0, Math.min(1, q)); }; a = og((x - (kAd.offsetLeft + kAd.offsetWidth) + 6) / 26); d = og((kDo.offsetLeft - x + 6) / 26); }
    else { a = v >= 50 ? 1 : 0; d = 1 - a; }
    [[kAd, a], [kDo, d]].forEach(function(q){ q[0].style.opacity = q[1]; q[0].style.visibility = q[1] ? "visible" : "hidden"; });
    [].forEach.call(cbox.querySelectorAll("[data-cut]"), function(b){ b.setAttribute("aria-pressed", String(b.dataset.cut === "100" ? v > 50 : v < 50)); });
  };
  var jedzCut = function(cel, ms){
    cancelAnimationFrame(cAnim); if (RM){ ustawCut(cel); return; } var od = cV, st = 0;
    var kl = function(ts){ if (!st) st = ts; var k = Math.min((ts - st) / ms, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; ustawCut(od + (cel - od) * e); if (k < 1) cAnim = requestAnimationFrame(kl); }; cAnim = requestAnimationFrame(kl);
  };
  var waski = function(){ return getComputedStyle(kart).position !== "absolute"; };
  ustawCut(waski() ? 92 : 50);
  cmp.addEventListener("input", function(){ cancelAnimationFrame(cAnim); ustawCut(+cmp.value); });
  cbox.addEventListener("click", function(e){ var b = e.target.closest("[data-cut]"); if (b) jedzCut(waski() ? (b.dataset.cut === "100" ? 92 : 8) : +b.dataset.cut, 900); });
  window.addEventListener("resize", function(){ ustawCut(cV); });
  if (!RM && "IntersectionObserver" in window) new IntersectionObserver(function(en, ob){ if (!en.some(function(x){ return x.isIntersecting; })) return; ob.disconnect();
    if (waski()) setTimeout(function(){ if (cV === 92) jedzCut(8, 1700); }, 900);
    else { jedzCut(38, 900); setTimeout(function(){ jedzCut(57, 1100); }, 950); setTimeout(function(){ jedzCut(50, 800); }, 2100); }
  }, { threshold: .55 }).observe(cbox);
}

/* ---------- przewijanie: tło nawigacji ---------- */
var ticking = false;
function onScroll(){ ticking = false; nav.classList.toggle("solid", window.scrollY > 40); }
window.addEventListener("scroll", function(){ if (!ticking){ ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* ---------- zakładki formularza ---------- */
var tabs = [document.getElementById("t-sell"), document.getElementById("t-buy")].filter(Boolean);
function selTab(which){
  tabs.forEach(function(t){ var on = t.id === "t-" + which; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute("aria-controls")).hidden = !on; });
}
tabs.forEach(function(t, i){
  t.addEventListener("click", function(){ selTab(t.id.slice(2)); });
  t.addEventListener("keydown", function(e){ if (e.key === "ArrowRight" || e.key === "ArrowLeft"){ var n = tabs[(i + 1) % 2]; n.focus(); selTab(n.id.slice(2)); } });
});
if (tabs.length) selTab("sell");
var ofertaZapytanie = "";
/* #zapytanie-… (przyciski na stronie głównej i na podstronach): od razu właściwy formularz.
   Na wąskim ekranie strona zjeżdża prosto do formularza, na szerokim do całej sekcji. */
function zapytanie(co, plynnie){
  var kup = co === "szukam" || co === "raport"; if (!tabs.length) return;
  selTab(kup ? "buy" : "sell");
  var r = document.querySelector((kup ? '#f-buy input[name="cel"]' : '#f-sell input[name="sprawa"]') + '[value="' + co + '"]'); if (r){ r.checked = true; if (kup) polaRaportu(); }
  var cel = window.innerWidth > 900 ? document.getElementById("kontakt") : document.getElementById("formularz");
  var y = 0; for (var q = cel; q; q = q.offsetParent) y += q.offsetTop; y -= nav.offsetHeight + (cel.id === "kontakt" ? 0 : 12);
  window.scrollTo({ top: y, behavior: plynnie && !RM ? "smooth" : "instant" });
}
document.addEventListener("click", function(e){
  var a = e.target.closest('a[href^="#zapytanie-"]'); if (!a) return;
  e.preventDefault(); zapytanie(a.getAttribute("href").slice(11), true);
});
(function(){ var m = /^#zapytanie-(\w+)$/.exec(location.hash); if (!m) return; var f = function(){ zapytanie(m[1], false); }; setTimeout(f, 0); window.addEventListener("load", function(){ setTimeout(f, 60); }); })();

/* ---------- formularze ---------- */
var CZAS_START = Date.now();
var fs = document.getElementById("f-sell"), fb = document.getElementById("f-buy");
var cur = 1, fsteps = fs ? [].slice.call(fs.querySelectorAll(".fstep")) : [], bars = fs ? [].slice.call(fs.querySelectorAll(".stepper i")) : [];
function go(n){
  cur = n; fsteps.forEach(function(s){ s.classList.toggle("cur", +s.dataset.step === n); });
  bars.forEach(function(b, i){ b.classList.toggle("done", i < n); });
  document.getElementById("sell-live").textContent = fmt(T.krok, { n: n });
  var f = fs.querySelector(".fstep.cur input:not([type=radio]), .fstep.cur select"); if (f && n > 1) f.focus();
}
function req(el){ var ok = el.type === "checkbox" ? el.checked : el.value.trim().length > 0; el.setAttribute("aria-invalid", ok ? "false" : "true"); return ok; }
function wybrany(form, nazwa){ var el = form.querySelector('[name="' + nazwa + '"]:checked'); return el ? el.value : ""; }
if (fs) fs.addEventListener("click", function(e){
  if (e.target.closest("[data-next]")){
    if (cur === 2){ var l = fs.elements.lokalizacja; if (!req(l)){ document.getElementById("e2").textContent = T.blad_lokalizacja; l.focus(); return; } document.getElementById("e2").textContent = ""; }
    go(Math.min(cur + 1, 3));
  }
  if (e.target.closest("[data-prev]")) go(Math.max(cur - 1, 1));
});
function sprawdz(form, err){
  var E = form.elements, tel = E.telefon.value.trim(), mail = E.email.value.trim();
  [E.imie, E.telefon, E.email].forEach(function(x){ x.setAttribute("aria-invalid", "false"); });
  var okImie = req(E.imie);
  if (!okImie || (!tel && !mail)){
    if (!tel && !mail){ E.telefon.setAttribute("aria-invalid", "true"); E.email.setAttribute("aria-invalid", "true"); }
    err.textContent = T.blad_brak; (okImie ? E.telefon : E.imie).focus(); return false;
  }
  if (tel && tel.replace(/[^\d]/g, "").length < 9){ E.telefon.setAttribute("aria-invalid", "true"); err.textContent = T.blad_telefon; E.telefon.focus(); return false; }
  if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)){ E.email.setAttribute("aria-invalid", "true"); err.textContent = T.blad_email; E.email.focus(); return false; }
  err.textContent = ""; return true;
}
function daneZapytania(form){
  var E = form.elements, F = D.formularz, sprzedaz = form === fs;
  var dane = {
    rodzaj: sprzedaz ? "sprzedaz_najem" : "kupno",
    jezyk: JEZYK,
    imie: E.imie.value.trim(),
    telefon: E.telefon.value.trim(),
    email: E.email.value.trim(),
    strona_www: E.strona_www.value,
    czas_wypelniania_ms: Date.now() - CZAS_START,
    zrodlo: location.href.split("#")[0]
  };
  var linie;
  if (sprzedaz){
    dane.sprawa = wybrany(form, "sprawa"); dane.nieruchomosc = wybrany(form, "rodzaj");
    dane.lokalizacja = E.lokalizacja.value.trim(); dane.metraz = E.metraz.value.trim();
    dane.sytuacja = E.sytuacja.value; dane.wiadomosc = E.wiadomosc.value.trim();
    linie = [
      [T.pola.sprawa, F.sprawy[dane.sprawa]], [T.pola.rodzaj, F.rodzaje[dane.nieruchomosc]],
      [T.pola.lokalizacja, dane.lokalizacja], [T.pola.metraz, dane.metraz ? dane.metraz + " " + T.m2 : T.nie_podano],
      [T.pola.sytuacja, F.sytuacje[dane.sytuacja]], [T.pola.wiadomosc, dane.wiadomosc || "–"]
    ];
    dane.temat = fmt(T.temat, { opis: F.sprawy[dane.sprawa] + ", " + F.rodzaje[dane.nieruchomosc].toLowerCase() });
  } else {
    dane.cel = wybrany(form, "cel"); dane.nieruchomosc = E.rodzaj.value;
    dane.lokalizacja = E.lokalizacja.value.trim(); dane.kryteria = E.kryteria.value.trim();
    dane.oferta = ofertaZapytanie;
    if (dane.cel === "raport"){ dane.link = E.link.value.trim(); dane.termin_zadatku = E.termin_zadatku.value; }
    linie = [
      [T.pola.cel, F.cele[dane.cel]], [T.pola.rodzaj, F.rodzaje[dane.nieruchomosc]],
      [T.pola.lokalizacja, dane.lokalizacja || "–"], [T.pola.kryteria, dane.kryteria || "–"]
    ];
    if (dane.link) linie.push([T.pola.link, dane.link]);
    if (dane.termin_zadatku) linie.push([T.pola.termin_zadatku, dane.termin_zadatku]);
    dane.temat = fmt(T.temat, { opis: F.cele[dane.cel] });
  }
  linie.push(["", ""], [T.pola.imie, dane.imie]);
  if (dane.telefon) linie.push([T.pola.telefon, dane.telefon]);
  if (dane.email) linie.push([T.pola.email, dane.email]);
  var tekst = linie.map(function(l){ return l[0] ? l[0] + ": " + l[1] : l[1]; }).join("\n");
  return { dane: dane, tekst: tekst };
}
function el(tag, cls, tekst){ var e = document.createElement(tag); if (cls) e.className = cls; if (tekst != null) e.textContent = tekst; return e; }
function pokazWynik(form, tryb, z){
  var d = document.getElementById(form === fs ? "d-sell" : "d-buy");
  d.textContent = "";
  var tytul = { wyslane: T.wyslane_tytul, poczta: T.poczta_tytul, podglad: T.podglad_tytul }[tryb];
  var opis = { wyslane: T.wyslane_tekst, poczta: T.poczta_tekst, podglad: T.podglad_tekst }[tryb];
  d.appendChild(el("h3", null, tytul)); d.appendChild(el("p", null, opis));
  if (tryb === "podglad") d.appendChild(el("pre", null, z.dane.temat + "\n\n" + z.tekst));
  var btns = el("div", "btns");
  if (tryb === "poczta"){
    var m = el("a", "btn", T.poczta_przycisk);
    m.href = "mailto:" + D.email + "?subject=" + encodeURIComponent(z.dane.temat) + "&body=" + encodeURIComponent(z.tekst);
    btns.appendChild(m);
  }
  var n = el("button", "btn ghost", T.nowe); n.type = "button";
  n.addEventListener("click", function(){
    form.reset(); polaRaportu(); form.hidden = false; d.classList.remove("show"); d.textContent = ""; ofertaZapytanie = "";
    if (form === fs) go(1);
    var pierwsze = form.querySelector("input:not([type=radio]):not([type=hidden]), select"); if (pierwsze && form !== fs) pierwsze.focus();
  });
  btns.appendChild(n); d.appendChild(btns);
  form.hidden = true; d.classList.add("show"); d.focus();
}
function wyslij(form, err){
  if (!sprawdz(form, err)) return;
  var z = daneZapytania(form);
  if (z.dane.strona_www){ pokazWynik(form, "wyslane", z); return; }
  var adres = D.program && D.program.zapytania;
  if (!adres){ pokazWynik(form, D.email ? "poczta" : "podglad", z); return; }
  var przycisk = form.querySelector('[type="submit"]'), napis = przycisk.textContent;
  przycisk.setAttribute("aria-busy", "true"); przycisk.textContent = T.wysylanie;
  fetch(adres, { method: "POST", mode: "cors", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify(z.dane) })
    .then(function(r){ if (!r.ok) throw new Error(r.status); pokazWynik(form, "wyslane", z); })
    .catch(function(){ err.textContent = T.blad_wysylki; if (D.email) pokazWynik(form, "poczta", z); })
    .then(function(){ przycisk.removeAttribute("aria-busy"); przycisk.textContent = napis; });
}
/* zamówienie Raportu: dodatkowe pola tylko przy tym wyborze */
function polaRaportu(){ if (!fb) return; var r = wybrany(fb, "cel") === "raport"; fb.querySelector(".tylko-raport").hidden = !r; }
if (fb){ fb.addEventListener("change", function(e){ if (e.target.name === "cel") polaRaportu(); }); polaRaportu(); }
if (fs) fs.addEventListener("submit", function(e){ e.preventDefault(); wyslij(fs, document.getElementById("e3")); });
if (fb) fb.addEventListener("submit", function(e){ e.preventDefault(); wyslij(fb, document.getElementById("e-buy")); });

/* ---------- okna ---------- */
document.addEventListener("click", function(e){
  var o = e.target.closest("[data-open]"); if (o){ e.preventDefault(); var d = document.getElementById(o.dataset.open); if (d && d.showModal && !d.open) d.showModal(); }
  var c = e.target.closest("[data-close]"); if (c){ c.closest("dialog").close(); }
  if (e.target.tagName === "DIALOG") e.target.close();
});

/* ---------- spis raportu, pasek akcji ---------- */
(function(){
  var wi = document.getElementById("spis-wiecej"), sp = document.getElementById("spis");
  if (wi && sp) wi.addEventListener("click", function(){ var o = sp.classList.toggle("exp"); wi.setAttribute("aria-expanded", String(o)); wi.textContent = o ? D.raport.zwin : D.raport.wiecej; });
  var wk = document.getElementById("wk"); if (wk && window.innerWidth <= 900) wk.removeAttribute("open");
  var mc = document.getElementById("mcta"), hero = document.getElementById("top"), kon = document.getElementById("kontakt");
  if (mc && hero && kon){
    var tickM = false;
    var m = function(){ tickM = false; var vh = innerHeight; var past = hero.getBoundingClientRect().bottom < vh * 0.35; var nearK = kon.getBoundingClientRect().top < vh;
      mc.classList.toggle("show", past && !nearK && !menu.classList.contains("open")); };
    addEventListener("scroll", function(){ if (!tickM){ tickM = true; requestAnimationFrame(m); } }, { passive: true });
    m();
    mc.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", function(){ mc.classList.remove("show"); }); });
  }
})();

/* ---------- mapa 3D (zrodla/mapa, opis w docs/MAPA-3D.md) ----------
   Silnik wczytuje się dopiero, gdy sekcja jest blisko ekranu. Bez WebGL zostaje obraz,
   a przyciski dalej pokazują opisy. */
var MAPA = { oferty: [], pokaz: null, ustaw: function(){} };
(function(){
  var rama = document.getElementById("mapa"); if (!rama || !D.mapa) return;
  var sek = rama.closest(".mapa"), pole = document.getElementById("mapa-pole"), karta = document.getElementById("mapa-karta"), podp = document.getElementById("mapa-podp"), leg = document.getElementById("mapa-leg"), miejsca = document.getElementById("obszar");
  var M = null, poStarcie = null, stan = "", obrysy = null, tel = window.matchMedia("(max-width: 760px), (max-height: 500px)"), palec = window.matchMedia("(pointer: coarse)").matches;
  var WIDOK = { zabytki: { x: 150, y: -250, d: 2700, a: -12, p: 40 }, powodz: { x: 2600, y: -1200, d: 11500, a: -14, p: 44 }, lotnisko: { x: -12000, y: 300, d: 18000, a: 0, p: 50 }, grunt: { x: 8300, y: -9700, d: 8600, a: 0, p: 50 }, linie: { x: 1500, y: -4200, d: 17000, a: 0, p: 50 } }, WIDOK_TEL = { zabytki: { x: 100, y: -150, d: 3300, a: -12, p: 48 }, powodz: { x: 3600, y: -900, d: 17500, a: 0, p: 56 }, lotnisko: { x: -10600, y: 1500, d: 21000, a: 0, p: 58 }, grunt: { x: 8600, y: -9300, d: 9800, a: 0, p: 56 }, linie: { x: 2500, y: -3500, d: 21000, a: 0, p: 58 } };
  var WARSTWY = ["zabytki", "powodz", "lotnisko", "grunt", "linie"];
  var START = function(){
    /* są oferty: widok obejmuje je wszystkie; nie ma: Stare Miasto z Wawelem */
    if (M && MAPA.oferty.length){ var P = MAPA.oferty.map(function(o){ return metry(o.lat, o.lon); }), X = P.map(function(q){ return q[0]; }), Y = P.map(function(q){ return q[1]; }), a = Math.min.apply(0, X), b = Math.max.apply(0, X), c = Math.min.apply(0, Y), d = Math.max.apply(0, Y);
      return { x: (a + b) / 2, y: (c + d) / 2, d: Math.min(42000, Math.max(1500, Math.hypot(b - a, d - c) * (tel.matches ? 2.6 : 2))), a: -28, p: 36 }; }
    return tel.matches ? { x: 60, y: -330, d: 2500, a: -28, p: 40 } : { x: 200, y: -180, d: 2350, a: -28, p: 31 }; };
  function opis(id){ [].forEach.call(karta.querySelectorAll(".mapa-opis"), function(e){ e.classList.toggle("wid", e.dataset.opis === id); }); karta.classList.toggle("wid", !!id); karta.dataset.co = id || ""; karta.classList.toggle("nad-mapa", id === "oferta" || id === "punkt"); rama.classList.toggle("pracuje", !!(id || stan)); if (M && id !== "punkt") M.ustawZnak(); legenda(); kadr(); }
  /* kolory włączonej warstwy na samej mapie; na komputerze tylko wtedy, gdy jej opis jest zamknięty */
  function legenda(){ var e = stan && karta.querySelector('[data-opis="' + stan + '"] .legenda'); leg.innerHTML = e ? e.innerHTML : ""; leg.classList.toggle("wid", !!e); leg.classList.toggle("przy-opisie", karta.dataset.co === stan); }
  /* opis stoi z lewej strony: kadr przesuwa się w prawo, a nazwy miejsc omijają napisy i przyciski */
  function kadr(){
    if (!M) return; var R = pole.getBoundingClientRect(), L = [], duzy = R.width > 1100;
    [karta, leg, rama.querySelector(".mapa-pasek"), rama.querySelector(".mapa-ster")].concat(rama.classList.contains("pracuje") || rama.classList.contains("pelna") ? [] : [document.getElementById("h-mapa"), rama.querySelector(".mapa-glowa .lede")]).forEach(function(e){ var q = e.getBoundingClientRect(); if (q.width && q.bottom > R.top && q.top < R.bottom) L.push([q.left - R.left - 14, q.top - R.top - 10, q.right - R.left + 14, q.bottom - R.top + 10]); });
    var kr = karta.getBoundingClientRect(), nad = kr.height && tel.matches && kr.top < R.bottom - 20; M.ustawKadr(duzy ? Math.min(R.width * .13, 250) : 0, L, nad ? (R.bottom - kr.top) / 2 : !duzy && kr.height && !tel.matches ? (R.bottom - kr.top) * .42 : 0);
  }
  function guzik(id){ return rama.querySelector('[data-warstwa="' + id + '"]'); }
  /* warstwa zostaje w miejscu, które ktoś sam wybrał; gdy w kadrze nic z tej warstwy nie ma, mapa oddala się tylko tyle, żeby było widać najbliższą strefę */
  function warstwa(id, zostan){
    WARSTWY.forEach(function(w){ var tak = w === id; guzik(w).setAttribute("aria-pressed", String(tak)); if (M) M.warstwa(w, tak); });
    stan = id || ""; if (!id) return; opis(id); granica(null); if (!M || zostan) return;
    var leci = function(){ M.lec((pole.clientWidth < pole.clientHeight * 1.05 ? WIDOK_TEL : WIDOK)[id]); }; if (!M.reczne) return leci();
    M.blisko(id).then(function(d){ if (stan !== id) return; if (!d) leci(); else if (d > M.v.d * 1.02) M.lec({ d: Math.min(d, 40000), p: Math.max(M.v.p, 46) }); });
  }
  function panel(o, cofnij){ miejsca.classList.toggle("wid", o); rama.classList.toggle("panel", o); guzik("miejsca").setAttribute("aria-expanded", String(o)); if (o) miejsca.querySelector(".mapa-x").focus({ preventScroll: true }); else if (cofnij) guzik("miejsca").focus({ preventScroll: true }); }
  function granica(n){
    [].forEach.call(miejsca.querySelectorAll("[data-miejsce]"), function(b){ if (b.dataset.miejsce === n) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    if (!M) return; if (!n){ M.granica(null); return; }
    (obrysy || (obrysy = fetch(D.mapa.dane + "obrysy.json").then(function(r){ return r.json(); }))).then(function(O){ var g = O[n]; if (!g) return; M.granica(g[3]); M.lec({ x: g[0], y: g[1] - g[2] * .06, d: g[2] * (tel.matches ? 2.2 : 1.32), a: 0, p: 46 }); }).catch(function(){ obrysy = null; });
  }
  function miejsce(b){
    var n = b.dataset.miejsce, e = karta.querySelector('[data-opis="miejsce"]'), a = e.querySelector("a"); warstwa(null); panel(false);
    e.querySelector("h3").textContent = n; a.hidden = !b.dataset.adres; if (b.dataset.adres) a.href = b.dataset.adres; opis("miejsce"); granica(n);
    if (tel.matches && !rama.classList.contains("pelna")) pole.scrollIntoView({ block: "center", behavior: RM ? "auto" : "smooth" });
  }
  function pelny(o){
    rama.classList.toggle("pelna", o); body.classList.toggle("mapa-pelna", o); var b = rama.querySelector('[data-ster="pelny"]'), t = o ? b.dataset.tak : b.dataset.nie; b.setAttribute("aria-label", t); b.title = t;
    if (M) M.ustawPelny(o); if (!o) panel(false); kadr();
  }
  rama.addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.miejsce) return miejsce(b);
    var w = b.dataset.warstwa, s = b.dataset.ster;
    if (w === "miejsca") return panel(!miejsca.classList.contains("wid"));
    if (w === "oferty"){ var tak = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(tak)); if (M){ M.pokazOferty = tak; M.brudne = true; M.obudz(); } return; }
    if (w){ if (stan === w){ var co = karta.dataset.co; warstwa(null); opis(co === w ? null : co); } else warstwa(w); return; }
    if (s === "przybliz" || s === "oddal"){ if (M) M.przybliz(s === "przybliz" ? .58 : 1.72); }
    if (s === "gora" && M){ var g2 = M.zGory(); M.reczne = true; M.lec(g2 ? { p: 44 } : { p: 89, a: 0 }, .9); }
    if (s === "do-punktu" && M && M.znak) M.lec({ x: M.znak.x, y: M.znak.y, d: Math.min(M.v.d * .5, 900) });
    if (s === "start"){ warstwa(null); opis(null); granica(null); if (M){ M.wybierz(null); M.reczne = false; M.lec(START()); } }
    if (s === "pelny") pelny(!rama.classList.contains("pelna"));
    if (s === "zamknij"){ var g = stan && guzik(stan); opis(null); granica(null); if (M) M.wybierz(null); if (g) g.focus({ preventScroll: true }); }
    if (s === "zamknij-miejsca") panel(false, true);
  });
  document.addEventListener("keydown", function(e){ if (e.key !== "Escape") return; if (miejsca.classList.contains("wid")) panel(false, true); else if (rama.classList.contains("pelna")) pelny(false); });
  document.addEventListener("click", function(e){ if (!miejsca.classList.contains("wid")) { var a = e.target.closest('a[href="#obszar"]'); if (a){ e.preventDefault(); rama.scrollIntoView({ behavior: RM ? "auto" : "smooth" }); panel(true); } return; } if (!miejsca.contains(e.target) && !e.target.closest('[data-warstwa="miejsca"]') && !e.target.closest('a[href="#obszar"]')) panel(false); });
  var pt = 0; function podpowiedz(t){ podp.textContent = t; podp.classList.add("wid"); clearTimeout(pt); pt = setTimeout(function(){ podp.classList.remove("wid"); }, 3200); }
  var zg = false; function tryb(g){ var b = rama.querySelector('[data-ster="gora"]'), t = g ? b.dataset.trzy : b.dataset.gora; b.textContent = g ? "3D" : "2D"; b.setAttribute("aria-label", b.textContent + ", " + t); b.title = t; }

  /* współrzędne geograficzne → metry od Rynku Głównego (ta sama projekcja co dane mapy) */
  function metry(lat, lon){
    var a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), R = Math.PI / 180, p = lat * R, l = (lon - 19.9373) * R, ep = e2 / (1 - e2), s = Math.sin(p), c = Math.cos(p), N = a / Math.sqrt(1 - e2 * s * s), T2 = Math.pow(s / c, 2), C = ep * c * c, A = l * c;
    var m = function(q){ return a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * Math.pow(e2, 3) / 256) * q - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(2 * q) + (15 * e2 * e2 / 256 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(4 * q) - 35 * Math.pow(e2, 3) / 3072 * Math.sin(6 * q)); };
    return [N * (A + (1 - T2 + C) * Math.pow(A, 3) / 6), m(p) - m(50.0617 * R) + N * s / c * (A * A / 2 + (5 - T2 + 9 * C) * Math.pow(A, 4) / 24)];
  }
  MAPA.metry = metry;
  /* wejście z podstrony dzielnicy: #miejsce-krowodrza */
  MAPA.miejsce = function(adres){ var m = /^#miejsce-([a-z-]+)$/.exec(adres); if (!m) return; var b = [].filter.call(miejsca.querySelectorAll("[data-adres]"), function(x){ return x.dataset.adres.indexOf("/" + m[1] + "/") > 0; })[0]; if (!b) return; var f = function(){ rama.scrollIntoView({ behavior: "instant" }); }; f(); window.addEventListener("load", function(){ setTimeout(f, 60); }); if (M) miejsce(b); else poStarcie = function(){ miejsce(b); }; }; MAPA.miejsce(location.hash);
  function ofertyNaMape(){
    if (!M || !MAPA.oferty.length) return; var g = guzik("oferty"); g.hidden = false;
    M.ustawOferty(MAPA.oferty.map(function(o){ var q = metry(o.lat, o.lon); return { id: o.id, x: q[0], y: q[1], etykieta: o.etykieta, opis: o.opis, obrys: o.obrys, wysokosc: o.wysokosc }; }));
  }
  MAPA.ustaw = function(L){ MAPA.oferty = L; ofertyNaMape(); if (M && M.auto){ M.lec(START()); M.auto = !RM; } };
  MAPA.zapytanie = zapytanie; window.AM = MAPA; /* używa tego podgląd z narzedzia/podglad.py */
  MAPA.pokaz = function(id){ if (!M) return; (tel.matches ? pole : rama).scrollIntoView({ block: tel.matches ? "center" : "start", behavior: RM ? "auto" : "smooth" }); warstwa(null); granica(null); M.wybierz(id); };
  function wybrana(o){
    if (!o) return; M.reczne = true; var q = MAPA.oferty.filter(function(x){ return x.id === o.id; })[0], e = karta.querySelector('[data-opis="oferta"]'); if (!q) return; e.textContent = "";
    if (q.zdjecie){ var im = el("img", "zdj"); im.src = q.zdjecie; im.alt = ""; e.appendChild(im); }
    var op = el("div", "of-op"); if (q.znak) op.appendChild(el("span", "przyk", q.znak)); op.appendChild(el("span", "cena", q.cena)); op.appendChild(el("b", null, q.tytul)); op.appendChild(el("p", null, q.parametry)); e.appendChild(op);
    var st = el("p", "of-stan"); e.appendChild(st); var W = metry(q.lat, q.lon); M.sprawdz(W[0], W[1]).then(function(w){ var H = wiersze(w).filter(function(r){ return r[2]; }); st.textContent = H.length ? H.map(function(r){ return r[0] + ": " + r[1]; }).join(" · ") : D.mapa.punkt.nic; kadr(); }).catch(function(){ st.remove(); });
    if (q.otworz){ var b = el("button", "btn", e.dataset.zobacz); b.type = "button"; b.addEventListener("click", q.otworz); e.appendChild(b); }
    granica(null); opis("oferta");
  }
  /* wynik sprawdzenia punktu w słowach: [nazwa, stan, czy to ważne] */
  function wiersze(w){
    var T = D.mapa.punkt, S = T.stany, N = T.nazwy, p = w.pola, o = [], m = function(t, d, k){ return t.replace("{m}", String(Math.max(10, Math.round(d / 10) * 10))).replace("{kv}", String(k || "")); };
    var strefa = function(d, poza){ return d != null && d > -60 ? [m(S.blisko, -d), 1] : [poza, 0]; }, dod = function(n, r){ o.push([N[n], r[0], r[1]]); };
    var P = p.powodz || [], G = p.grunt || [], L = p.lotnisko || [], Z = p.zabytki || [];
    dod("powodz", P[0] > 0 ? [S.powodz1, 2] : P[1] > 0 ? [S.powodz5, 2] : P[2] > 0 ? [S.wal, 2] : strefa(P.length ? Math.max(P[0], P[1], P[2]) : null, S.poza));
    dod("grunt", G[0] > 0 ? [S.osuwisko, 2] : G[1] > 0 ? [S.zagrozony, 2] : strefa(G.length ? Math.max(G[0], G[1]) : null, S.poza)); if (G[2] > 0) dod("kopalnia", [S.kopalnia, 2]);
    dod("lotnisko", L[2] > 0 ? [S.A, 2] : L[1] > 0 ? [S.B, 2] : L[0] > 0 ? [S.C, 2] : strefa(L.length ? L[0] : null, S.poza));
    dod("zabytki", Z[1] > -2 ? [S.budynek, 2] : Z[0] > 0 ? [S.obszar, 2] : Z[1] > -15 ? [S.obok, 1] : [S.poza_rej, 0]);
    dod("linie", w.linia < 500 ? [m(S.linia, w.linia, w.kv), w.linia < 120 ? 2 : 1] : [S.daleko, 0]); return o;
  }
  var nrP = 0;
  function punkt(x, y){
    var e = karta.querySelector('[data-opis="punkt"]'), dl = e.querySelector("dl"), st = e.querySelector(".stan"), nr = ++nrP; if (M.wybrana) M.wybierz(null); dl.textContent = ""; st.textContent = D.mapa.punkt.wczytuje; M.reczne = true; M.ustawZnak(x, y); opis("punkt");
    M.sprawdz(x, y).then(function(w){ if (nr !== nrP) return; st.textContent = w.obszar ? "" : D.mapa.punkt.poza_obszarem; if (w.obszar) wiersze(w).forEach(function(r){ var d = el("div", r[2] > 1 ? "tak" : r[2] ? "obok" : null); d.appendChild(el("dt", null, r[0])); d.appendChild(el("dd", null, r[1])); dl.appendChild(d); }); kadr();
      var a = M.znak && M.znak.el.getBoundingClientRect(), k = karta.getBoundingClientRect(); if (a && a.bottom > k.top - 10 && a.top < k.bottom && a.left < k.right) M.lec({ x: x, y: y }, .8); });
  }

  /* jedna podpowiedź, gdy mapa jest na ekranie: jak nią ruszać */
  function zacheta(){ if (!palec){ pole.addEventListener("mouseenter", function(){ if (!M.reczne) podpowiedz(podp.dataset.mysz); }, { once: true }); return; } var o = new IntersectionObserver(function(en){ if (en.some(function(x){ return x.isIntersecting; })){ o.disconnect(); if (!M.reczne) podpowiedz(podp.dataset.palec); } }, { threshold: .7 }); o.observe(pole); }
  function wczytaj(){
    var gl = null; try { gl = document.createElement("canvas").getContext("webgl2"); } catch (x) {}
    if (!gl || typeof DecompressionStream === "undefined"){ sek.classList.add("bez-3d"); return; }
    var z = gl.getExtension("WEBGL_lose_context"); if (z) z.loseContext();
    import(D.mapa.skrypt).then(function(m){
      M = new m.Mapa(pole, { dane: D.mapa.dane, pracownik: D.mapa.pracownik, ruch: !RM, teksty: D.mapa.etykiety, naWybor: wybrana, naPunkt: punkt, naCiag: function(){ podp.classList.remove("wid"); }, naRuch: function(){ var g = M.zGory(); if (g !== zg) tryb(zg = g); } });
      window.__mapa = M; M.v = START(); M.c = START(); M.auto = !RM;
      return M.gotowa;
    }).then(function(){
      M.lec(START()); M.auto = !RM; kadr(); window.addEventListener("resize", kadr); ofertyNaMape(); if (stan){ var s = stan; stan = ""; warstwa(s); }
      fetch(D.mapa.dane + "miejsca.json").then(function(r){ return r.json(); }).then(function(L){ M.ustawMiejsca(L); }); if (poStarcie) poStarcie();
      var t0 = Date.now(); (function czekaj(){ var n = 0; M.kafle.forEach(function(k){ if (k.stan === 2) n++; }); if (n >= (tel.matches ? 5 : 8) || Date.now() - t0 > 9000){ sek.classList.add("gotowa"); zacheta(); } else setTimeout(czekaj, 120); })();
    }).catch(function(x){ sek.classList.add("bez-3d"); if (window.console) console.warn("mapa:", x); });
  }
  if ("IntersectionObserver" in window){ var ob = new IntersectionObserver(function(en){ if (en.some(function(x){ return x.isIntersecting; })){ ob.disconnect(); wczytaj(); } }, { rootMargin: "60% 0px" }); if (document.readyState === "complete") ob.observe(rama); else window.addEventListener("load", function(){ ob.observe(rama); }); }
  else wczytaj();
})();

/* ---------- oferty z programu biura (Moja Agencja) ---------- */
(function(){
  var lista = document.getElementById("oferty-lista"); if (!lista || !D.program || !D.program.oferty || !window.fetch) return;
  var LOC = { pl: "pl-PL", en: "en-GB", uk: "uk-UA" }[JEZYK] || "pl-PL";
  var zl = new Intl.NumberFormat(LOC, { maximumFractionDigits: 0 });
  var dz = new Intl.NumberFormat(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var oferty = [], P = null; /* P: napisy ofert przykładowych (zrodla/przyklady), puste przy prawdziwych ofertach */
  function jez(x){ return x && typeof x === "object" ? x[JEZYK] || x.pl : x; }
  function kod(s){ return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l"); }
  function typ(o){ return T.typy[o.typ] || o.typ_nazwa || T.typy.inne; }
  function tryb(o){ return T.tryby[o.tryb] || String(o.tryb_nazwa || "").toLowerCase(); }
  function rynek(o){ var k = o.rynek_kod || kod(o.rynek); return T.rynki[k] || o.rynek; }
  function tytul(o){ return (JEZYK === "pl" ? o.tytul : o.tytuly && o.tytuly[JEZYK]) || [typ(o), metraz(o)].filter(Boolean).join(", "); }
  function opis(o){ return JEZYK === "pl" ? o.opis : (o.opisy && o.opisy[JEZYK]) || o.opis; }
  function metraz(o){ return o.powierzchnia ? (o.powierzchnia % 1 ? dz : zl).format(o.powierzchnia) + "\u00a0" + T.m2 : ""; }
  function kwota(o){ return o.tryb === "najem" ? (o.czynsz ? zl.format(o.czynsz) + " " + T.miesiecznie : "") : (o.cena ? zl.format(o.cena) + " " + T.zl : ""); }
  function pietro(o, krotko){
    if (o.pietro == null) return "";
    var n = o.pietro, m = o.liczba_pieter;
    if (T.pietra_od_jedynki){ n += 1; if (m) m += 1; }   /* w Ukrainie parter to „перший поверх” */
    var p = o.pietro === 0 ? T.parter : (krotko ? String(n) : fmt(T.pietro, { n: n }));
    return m ? fmt(T.z_pieter, { n: p, m: m }) : p;
  }
  function parametry(o){
    var p = []; if (o.powierzchnia) p.push(metraz(o));
    if (o.pokoje) p.push(o.pokoje + " " + odm(o.pokoje, T.pokoje));
    if (o.pietro != null) p.push(pietro(o, false));
    return p.join(" · ");
  }
  function miejsce(o){ return [o.ulica, o.dzielnica, o.miejscowosc].filter(Boolean).join(", "); }
  function link(o){ return location.origin + location.pathname + "#oferta-" + o.numer; }
  /* galeria: przesuwanie palcem, strzałki, miniatury i powiększenie na cały ekran */
  function galeria(o){
    var g = el("div", "gal"), tor = el("div", "gal-tor"), min = el("div", "gal-min"), pod = el("p", "gal-pod"), n = o.zdjecia.length, teraz = 0, POW = "M9 4.5H4.5V9M15 4.5h4.5V9M9 19.5H4.5V15M15 19.5h4.5V15";
    function strz(kl, napis, d){ var b = el("button", "gal-s " + kl); b.type = "button"; b.setAttribute("aria-label", napis); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; return b; }
    function stan(i){ teraz = i; var z = o.zdjecia[i]; g.classList.toggle("plan", !!z.rzut); pod.textContent = ""; pod.appendChild(el("b", null, jez(z.opis) || fmt(T.zdjecie, { n: i + 1 }))); pod.appendChild(el("span", null, (i + 1) + " / " + n)); [].forEach.call(min.children, function(b, k){ b.setAttribute("aria-current", String(k === i)); }); wst.disabled = i === 0; dal.disabled = i === n - 1; }
    function idz(i, nagle){ i = Math.max(0, Math.min(n - 1, i)); tor.scrollTo({ left: i * tor.clientWidth, behavior: nagle || RM ? "instant" : "smooth" }); stan(i); }
    function duza(tak){ g.classList.toggle("duza", tak); pow.setAttribute("aria-label", tak ? T.pomniejsz : T.powieksz); pow.querySelector("path").setAttribute("d", tak ? "M6 6l12 12M18 6L6 18" : POW); idz(teraz, true); }
    var wst = strz("wst", T.poprzednie, "M15 5l-7 7 7 7"), dal = strz("dal", T.nastepne, "M9 5l7 7-7 7"), pow = strz("pow", T.powieksz, POW);
    o.zdjecia.forEach(function(z, i){
      var f = el("figure", z.rzut ? "rzut" : null), im = el("img"); im.src = jez(z.url); im.alt = tytul(o) + ", " + (jez(z.opis) || fmt(T.zdjecie, { n: i + 1 })); im.decoding = "async"; if (i > 1) im.loading = "lazy"; im.addEventListener("click", function(){ duza(!g.classList.contains("duza")); }); f.appendChild(im); tor.appendChild(f);
      var b = el("button"), mi = el("img"); b.type = "button"; b.setAttribute("aria-label", jez(z.opis) || fmt(T.zdjecie, { n: i + 1 })); mi.src = jez(z.url); mi.alt = ""; mi.loading = "lazy"; b.appendChild(mi); b.addEventListener("click", function(){ idz(i); }); min.appendChild(b);
    });
    wst.addEventListener("click", function(){ idz(teraz - 1); }); dal.addEventListener("click", function(){ idz(teraz + 1); }); pow.addEventListener("click", function(){ duza(!g.classList.contains("duza")); });
    var cz = 0; tor.addEventListener("scroll", function(){ clearTimeout(cz); cz = setTimeout(function(){ var i = Math.round(tor.scrollLeft / Math.max(1, tor.clientWidth)); if (i !== teraz && o.zdjecia[i]) stan(i); }, 90); }, { passive: true });
    g.addEventListener("keydown", function(e){ if (e.key === "ArrowLeft") { e.preventDefault(); idz(teraz - 1); } else if (e.key === "ArrowRight") { e.preventDefault(); idz(teraz + 1); } });
    g.zmniejsz = function(){ if (!g.classList.contains("duza")) return false; duza(false); return true; };
    var ram = el("div", "gal-ram"); [tor, wst, dal, pow, pod].forEach(function(x){ ram.appendChild(x); }); g.appendChild(ram); if (n > 1) g.appendChild(min); else { wst.hidden = dal.hidden = true; } stan(0);
    return g;
  }
  function pokaz(o){
    var d = document.getElementById("dlg-oferta"), t = document.getElementById("do-tresc");
    document.getElementById("do-t").textContent = tytul(o);
    t.textContent = "";
    var gora = el("div", "of-gora"), bok = el("div", "of-bok"), glw = el("div", "of-gl"), dolne = el("div", "of-dol"); t.appendChild(gora); t.appendChild(dolne);
    if (o.zdjecia && o.zdjecia.length) gora.appendChild(galeria(o)); else gora.classList.add("bez");
    gora.appendChild(bok); dolne.appendChild(glw);
    if (P) bok.appendChild(el("span", "przyk", jez(P.znak)));
    bok.appendChild(el("p", "cena-d", kwota(o))); if (o.cena_m2) bok.appendChild(el("p", "cena-m", zl.format(o.cena_m2) + " " + T.zl_m2));
    bok.appendChild(el("p", "of-adres", miejsce(o)));
    var E = T.etykiety, dl = el("dl");
    [[E.rodzaj, typ(o) + " · " + tryb(o)], [E.powierzchnia, metraz(o)], [E.pokoje, o.pokoje], [E.pietro, pietro(o, true)], [E.rok, o.rok_budowy], [E.dzialka, o.powierzchnia_dzialki ? zl.format(o.powierzchnia_dzialki) + "\u00a0" + T.m2 : ""], [E.oplaty, o.oplaty_dodatkowe ? zl.format(o.oplaty_dodatkowe) + " " + T.miesiecznie : ""], [E.rynek, rynek(o)], [E.numer, o.numer]].forEach(function(p){
      if (p[1] === null || p[1] === undefined || p[1] === "") return; var w = el("div"); w.appendChild(el("dt", null, p[0])); w.appendChild(el("dd", null, String(p[1]))); dl.appendChild(w);
    });
    bok.appendChild(dl);
    var op = opis(o);
    if (P) glw.appendChild(el("p", "of-uwaga", jez(P.uwaga))); else if (o.zdjecia && o.zdjecia.some(function(z){ return z.ai; })) glw.appendChild(el("p", "ai", T.ai_oferta));
    if (op){ if (JEZYK !== "pl" && T.opis_po_polsku && op === o.opis) glw.appendChild(el("p", "uwaga-jezyk", T.opis_po_polsku)); glw.appendChild(el("h3", null, T.opis)); glw.appendChild(el("p", "opis", op)); }
    if (o.sprawdzone && o.sprawdzone.length){
      glw.appendChild(el("h3", null, T.sprawdzone)); var ul = el("ul", "of-spr");
      o.sprawdzone.forEach(function(x){ var li = el("li", x.uwaga ? "uw" : null); li.appendChild(el("b", null, jez(x.n))); li.appendChild(el("span", null, jez(x.w))); if (x.uwaga) li.appendChild(el("i", "sr", T.do_zalatwienia)); ul.appendChild(li); }); glw.appendChild(ul);
    }
    if (o.szczegoly && o.szczegoly.length){
      var sz = el("div", "of-szcz"), ds = el("dl"); sz.appendChild(el("h3", null, T.szczegoly));
      o.szczegoly.forEach(function(x){ var w = el("div"); w.appendChild(el("dt", null, jez(x.n))); w.appendChild(el("dd", null, jez(x.w))); ds.appendChild(w); }); sz.appendChild(ds); dolne.appendChild(sz);
    }
    if (o.lat && o.lon && D.mapa){ var bn = el("button", "link", T.na_mapie); bn.type = "button"; bn.addEventListener("click", function(){ d.close(); MAPA.pokaz(String(o.numer)); }); var pn = el("p", "of-mapa"); pn.appendChild(bn); bok.appendChild(pn); }
    else if (o.okolica){ var m = el("a", null, T.mapa); m.href = "https://www.openstreetmap.org/?mlat=" + o.okolica.lat + "&mlon=" + o.okolica.lon + "#map=15/" + o.okolica.lat + "/" + o.okolica.lon; m.target = "_blank"; m.rel = "noopener"; var pm = el("p", "muted"); pm.appendChild(m); pm.appendChild(document.createTextNode(". " + T.mapa_nota)); bok.appendChild(pm); }
    var cta = el("div", "cta-row"), b = el("a", "btn", T.zapytaj); b.href = "#kontakt";
    b.addEventListener("click", function(){
      d.close(); selTab("buy"); ofertaZapytanie = o.numer;
      var f = document.getElementById("f-buy"); if (f){ f.elements.kryteria.value = fmt(T.zapytanie_oferta, { numer: o.numer, tytul: tytul(o) }); if (!f.elements.lokalizacja.value) f.elements.lokalizacja.value = miejsce(o); if (T.typy[o.typ] && f.elements.rodzaj.querySelector('option[value="' + o.typ + '"]')) f.elements.rodzaj.value = o.typ; }
    });
    var s = el("button", "btn ghost", T.udostepnij); s.type = "button";
    s.addEventListener("click", function(){
      var u = link(o);
      if (navigator.share){ navigator.share({ title: tytul(o), url: u }).catch(function(){}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(function(){ s.textContent = T.skopiowano; setTimeout(function(){ s.textContent = T.udostepnij; }, 2200); });
    });
    cta.appendChild(b); cta.appendChild(s); bok.appendChild(cta);
    if (history.replaceState) history.replaceState(null, "", "#oferta-" + o.numer);
    if (d.showModal && !d.open) d.showModal(); d.scrollTop = 0;
  }
  var dlg = document.getElementById("dlg-oferta");
  dlg.addEventListener("cancel", function(e){ var g = dlg.querySelector(".gal"); if (g && g.zmniejsz()) e.preventDefault(); });
  dlg.addEventListener("close", function(){ if (/^#oferta-/.test(location.hash) && history.replaceState) history.replaceState(null, "", location.pathname + location.search); });
  function karta(o){
    var k = el("button", "oferta-k"); k.type = "button";
    var f = el("div", "fot"); if (o.zdjecia && o.zdjecia.length){ var im = el("img"); im.src = jez(o.zdjecia[0].url); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.onerror = function(){ im.remove(); }; f.appendChild(im); }
    k.appendChild(f);
    var tr = el("div", "tr"), ro = el("span", "rodz"); ro.appendChild(el("span", null, typ(o) + ", " + tryb(o))); if (P) ro.appendChild(el("b", null, jez(P.znak))); tr.appendChild(ro); tr.appendChild(el("span", "cena", kwota(o))); tr.appendChild(el("span", "tyt", tytul(o)));
    tr.appendChild(el("span", "par", [parametry(o), miejsce(o)].filter(Boolean).join(" · "))); k.appendChild(tr);
    k.addEventListener("click", function(){ pokaz(o); });
    return k;
  }
  function zHasha(){ var m = /^#oferta-(.+)$/.exec(location.hash); if (!m) return; var o = oferty.filter(function(x){ return x.numer === decodeURIComponent(m[1]); })[0]; if (o) pokaz(o); }
  window.addEventListener("hashchange", zHasha);
  function pobierz(zrodlo){ var c = window.AbortController ? new AbortController() : null; if (c) setTimeout(function(){ c.abort(); }, 5000); return fetch(zrodlo, { mode: "cors", credentials: "omit", signal: c ? c.signal : undefined }).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); }
  function wstaw(dane){
    if (!dane || !dane.wlaczona) return;
    var liczby = (dane.statystyki && dane.statystyki.transakcje_w_roku || []).filter(function(x){ return x.liczba > 0; });
    if (liczby.length){
      var p = document.getElementById("oferty-liczby");
      p.textContent = liczby.slice(-3).reverse().map(function(x){ return fmt(T.transakcje_rok, { liczba: x.liczba, forma: odm(x.liczba, T.transakcje), rok: x.rok }); }).join(" · ");
      p.hidden = false;
    }
    if (!dane.oferty || !dane.oferty.length) return;
    oferty = dane.oferty;
    var h = document.getElementById("h-oferty"); h.textContent = P ? jez(P.tytul) : h.dataset.aktualne || h.textContent;
    var op = document.getElementById("oferty-opis"); op.textContent = P ? jez(P.opis) : op.dataset.aktualne || op.textContent;
    oferty.forEach(function(o){ lista.appendChild(karta(o)); });
    lista.hidden = false;
    /* na mapie: dokładny budynek (lat, lon z programu); obrys i wysokość, gdy budynku jeszcze nie ma na mapie */
    MAPA.ustaw(oferty.filter(function(o){ return o.lat && o.lon; }).map(function(o){ return { id: String(o.numer), lat: o.lat, lon: o.lon, obrys: o.obrys, wysokosc: o.wysokosc, znak: P && jez(P.znak), etykieta: kwota(o), opis: tytul(o) + ", " + kwota(o), cena: kwota(o), tytul: tytul(o), parametry: [parametry(o), miejsce(o)].filter(Boolean).join(" · "), zdjecie: o.zdjecia && o.zdjecia[0] && jez(o.zdjecia[0].url), otworz: function(){ pokaz(o); } }; }));
    zHasha();
  }
  /* oferty przykładowe (zrodla/przyklady) tylko wtedy, gdy program biura nie ma jeszcze żadnej prawdziwej */
  pobierz(D.program.oferty).then(function(dane){
    if (!D.przyklady || (dane && dane.wlaczona && dane.oferty && dane.oferty.length)) return wstaw(dane);
    return pobierz(D.przyklady + "oferty.json").then(function(p){ if (!p) return; P = p.przyklad; p.oferty.forEach(function(o){ var A = function(u){ return /^(blob|data|https?):/.test(u) ? u : D.przyklady + "zdjecia/" + u; }; o.zdjecia.forEach(function(z){ if (typeof z.url === "string") z.url = A(z.url); else Object.keys(z.url).forEach(function(k){ z.url[k] = A(z.url[k]); }); }); }); wstaw(p); });
  });
})();

})();
