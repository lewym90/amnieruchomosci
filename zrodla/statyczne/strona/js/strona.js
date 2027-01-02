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
var ofertaZapytanie = ""; /* numer oferty przy pytaniu ze strony oferty */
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
var fs = document.getElementById("f-sell"), fb = document.getElementById("f-buy"), fc = document.getElementById("f-ceny-kontakt"), CENY = null;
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
  if (form === fc) return daneCen(form);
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
  var d = document.getElementById(form === fs ? "d-sell" : form === fc ? "d-ceny" : "d-buy");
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
    form.reset(); polaRaportu(); form.hidden = false; d.classList.remove("show"); d.textContent = "";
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
function polaRaportu(){ if (!fb) return; var r = wybrany(fb, "cel") === "raport"; var t = fb.querySelector(".tylko-raport"); if (t) t.hidden = !r; }
if (fb && fb.dataset.oferta) ofertaZapytanie = fb.dataset.oferta;
if (fb){ fb.addEventListener("change", function(e){ if (e.target.name === "cel") polaRaportu(); }); polaRaportu(); }
if (fs) fs.addEventListener("submit", function(e){ e.preventDefault(); wyslij(fs, document.getElementById("e3")); });
if (fb) fb.addEventListener("submit", function(e){ e.preventDefault(); wyslij(fb, document.getElementById("e-buy")); });

/* ---------- ceny mieszkań obok ----------
   D.ceny.adres = program biura (POST, kształt w docs/PRZEKAZANIE-MOJA-AGENCJA.md); pusty = zmyślony przykład. */
var NF = new Intl.NumberFormat(JEZYK === "en" ? "en-GB" : JEZYK, { maximumFractionDigits: 0, useGrouping: true });
function kwota(x){ return NF.format(x).replace(/ /g, "\u00a0"); }
function daneCen(form){
  var E = form.elements, C = D.ceny.teksty, zg = E.zgoda_kontakt.checked, q = CENY || {};
  var dane = {
    rodzaj: "sprzedaz_najem", sprawa: "sprzedaz", cel: "ceny_okolicy", nieruchomosc: "mieszkanie", jezyk: JEZYK,
    imie: E.imie.value.trim(), telefon: E.telefon.value.trim(), email: E.email.value.trim(),
    lokalizacja: q.adres + ", " + q.miejscowosc, metraz: String(q.metraz), wiadomosc: q.zakres ? C.pole_przedzial + ": " + q.zakres : "",
    zgoda_kontakt: zg, zgoda_kontakt_tekst: zg ? D.ceny.zgoda : "",
    strona_www: E.strona_www.value, czas_wypelniania_ms: Date.now() - CZAS_START, zrodlo: location.href.split("#")[0], temat: fmt(T.temat, { opis: C.temat })
  };
  var linie = [[T.pola.lokalizacja, dane.lokalizacja], [T.pola.metraz, dane.metraz.replace(".", JEZYK === "en" ? "." : ",") + " " + T.m2]];
  if (q.zakres) linie.push([C.pole_przedzial, q.zakres]);
  linie.push([T.pola.imie, dane.imie]);
  if (dane.telefon) linie.push([T.pola.telefon, dane.telefon]);
  if (dane.email) linie.push([T.pola.email, dane.email]);
  linie.push([C.pole_zgoda, zg ? C.tak : C.nie]);
  return { dane: dane, tekst: linie.map(function(l){ return l.join(": "); }).join("\n") };
}
(function(){
  var f = document.getElementById("f-ceny"); if (!f || !D.ceny) return;
  var C = D.ceny.teksty, E = f.elements, err = document.getElementById("e-ceny"), sek = document.getElementById("ceny-wynik"), kon = document.getElementById("ceny-kontakt"), nr = 0;
  var g = function(id){ return document.getElementById(id); };
  /* kwota dolicza do wyniku razem z przelotem nad miastem */
  function licz(e, od, ddo){
    var koniec = fmt(C.zakres, { od: kwota(od), do: kwota(ddo) }).replace(/ (?=(zł|зл)$)|(PLN) /g, function(m, a, b){ return (b || "") + "\u00a0"; }), t0 = 0, moje = nr; e.textContent = koniec; if (RM) return koniec;
    e.setAttribute("aria-label", koniec); var krok = function(t){ if (moje !== nr) return; if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 1500), q = 1 - Math.pow(1 - k, 4), z = function(v){ return kwota(Math.round(v * (.72 + .28 * q) / 1000) * 1000); }; e.textContent = k < 1 ? koniec.replace(kwota(od), z(od)).replace(kwota(ddo), z(ddo)) : koniec; if (k < 1) requestAnimationFrame(krok); }; requestAnimationFrame(krok); return koniec;
  }
  function fakty(w){
    var F = C.fakty, dl = g("ceny-fakty"); dl.textContent = "";
    [[String(w.ile), odm(w.ile, F.transakcje) + "\n" + fmt(F.okres, { okres: w.okres })], [fmt(F.promien, { x: kwota(w.promien) }), F.promien_opis], [fmt(F.m2, { od: kwota(w.m2_od), do: kwota(w.m2_do) }), F.m2_opis]].forEach(function(x){ var d = el("div"), t = el("dt"); x[1].split("\n").forEach(function(s, i){ if (i) t.appendChild(el("br")); t.appendChild(document.createTextNode(s)); }); d.appendChild(t); d.appendChild(el("dd", null, x[0])); dl.appendChild(d); });
  }
  /* mapa 3D nocą: świecą tylko budynki ze sprzedanymi mieszkaniami i złoty krąg wokół adresu */
  var M = null, rusza = null, skala = 0, pole = g("mapa-pole"), wyb = g("ceny-wybor"), teraz = null;
  function miesiac(k){ var d = k.split("-"); return new Intl.DateTimeFormat(JEZYK === "en" ? "en-GB" : JEZYK, { month: "long", year: "numeric" }).format(new Date(+d[0], +d[1] - 1, 15)); }
  function ulamek(x){ return new Intl.NumberFormat(JEZYK === "en" ? "en-GB" : JEZYK, { maximumFractionDigits: 1 }).format(x); }
  function wybrane(o){
    if (M) przerzedz(true); wyb.textContent = ""; var t = o && teraz.transakcje[+o.id]; if (!t){ wyb.textContent = wyb.dataset.start; return; }
    wyb.appendChild(el("b", null, fmt(C.szczegoly, { m2: ulamek(t.m2), cena: kwota(Math.round(t.m2 * t.cena_m2 / 1000) * 1000), zlm2: kwota(t.cena_m2) }))); wyb.appendChild(document.createTextNode(fmt(C.sprzedane, { kiedy: miesiac(t.kiedy) })));
  }
  /* cały krąg w kadrze */
  function widok(){ var s = metry(teraz.lat, teraz.lon), waski = pole.clientWidth < 700, p = waski ? 52 : 40, a = -24, d = Math.max(teraz.promien * 2.3 / pole.clientWidth, teraz.promien * 2.5 * Math.sin(p * Math.PI / 180) / pole.clientHeight) / M.pxNaM, w = d * -.045; return { x: s[0] + Math.sin(a * Math.PI / 180) * w, y: s[1] + Math.cos(a * Math.PI / 180) * w, d: d, a: a, p: p }; }
  /* kwoty nigdy na sobie: przy tym zbliżeniu widać tyle, ile się mieści, od najbliższych adresu; reszta budynków świeci i pokazuje kwotę po zbliżeniu albo stuknięciu */
  function przerzedz(mus){
    var v = M.v, m = v.d * M.pxNaM; if (!teraz || !mus && Math.abs(m / skala - 1) < .12) return; skala = m;
    var s = metry(teraz.lat, teraz.lon), A = v.a * Math.PI / 180, sp = Math.max(.35, Math.sin(v.p * Math.PI / 180)), W = [[0, 0, 62, 40]], wybr = M.wybrana;
    M.oferty.slice().sort(function(a, b){ return (b.id === wybr) - (a.id === wybr) || Math.hypot(a.x - s[0], a.y - s[1]) - Math.hypot(b.x - s[0], b.y - s[1]); }).forEach(function(o){
      var x = o.x - s[0], y = o.y - s[1], u = (x * Math.cos(A) - y * Math.sin(A)) / m, w = (x * Math.sin(A) + y * Math.cos(A)) * sp / m, cicha = o.id !== wybr && W.some(function(q){ return Math.abs(q[0] - u) < q[2] && Math.abs(q[1] - w) < q[3]; });
      if (!cicha) W.push([u, w, 104, 58]); o.el.classList.toggle("cicha", cicha); o.el.tabIndex = cicha ? -1 : 0; o.sz = cicha ? .1 : 0; }); M.brudne = true; M.obudz();
  }
  function punkt(x, y){ var n = null, d = 45; M.oferty.forEach(function(o){ var q = Math.hypot(o.x - x, o.y - y); if (q < d){ d = q; n = o; } }); M.wybierz(n && n.id, false); }
  function ustawMape(pierwszy){
    var s = metry(teraz.lat, teraz.lon), K = []; for (var i = 0; i < 72; i++){ var a = i * Math.PI / 36; K.push(s[0] + Math.cos(a) * teraz.promien, s[1] + Math.sin(a) * teraz.promien); }
    M.wybrana = null; wybrane(null); M.ustawOferty(teraz.transakcje.map(function(t, i){ var q = metry(t.lat, t.lon), c = Math.round(t.m2 * t.cena_m2 / 1000); return { id: i, x: q[0], y: q[1], etykieta: fmt(C.cena_na_mapie, { x: kwota(c) }), opis: fmt(C.szczegoly, { m2: ulamek(t.m2), cena: kwota(c * 1000), zlm2: kwota(t.cena_m2) }) }; }));
    M.ustawZnak(s[0], s[1]); M.reczne = false; var W = widok();
    if (RM){ M.v = W; M.c = Object.assign({}, W); M.auto = false; M.granica(K); przerzedz(true); return; }
    if (pierwszy){ M.v = { x: W.x - 500, y: W.y + 900, d: W.d * 3.2, a: W.a - 46, p: 30 }; M.c = Object.assign({}, M.v); M.auto = false; } else M.lec(W, 2.4); przerzedz(true);
    if (!pierwszy) M.granica(K); return function(){ M.granica(K); M.lec(widok(), 4.4); };
  }
  function mapa(w){
    if (!pole || !D.mapa) return; teraz = w; if (M){ ustawMape(false); return; } if (rusza) return;
    var rama = pole.parentNode, tr = trybMapy(rama); rusza = silnik(pole, { naRuch: function(){ if (M){ tr(M); przerzedz(); pole.style.setProperty("--opad", Math.round(.052 * Math.cos(M.c.p * Math.PI / 180) / M.pxNaM) + "px"); } }, naPunkt: punkt, naWybor: wybrane }).then(function(m){
      M = m; var lot = ustawMape(true); omijaj(M, pole, [rama.querySelector(".mapa-ster")]); odslon(M, pole, 5, lot, true);
      rama.addEventListener("click", function(e){ var b = e.target.closest("[data-ster]"); if (!b) return; if (b.dataset.ster === "start") M.wybierz(null, false); ster(M, b.dataset.ster, widok); });
    }).catch(function(x){ pole.classList.add("bez-3d"); wyb.hidden = true; if (window.console) console.warn("mapa:", x); });
  }
  function pokaz(w, q){
    var ok = w.stan === "ok", M2 = String(q.metraz).replace(".", JEZYK === "en" ? "." : ","); kon.hidden = true; CENY = q;
    if (fc.hidden){ fc.hidden = false; var d = g("d-ceny"); d.classList.remove("show"); d.textContent = ""; }
    g("ceny-przyklad").hidden = !w.przyklad; g("ceny-przyklad").textContent = w.przyklad ? C.przyklad : "";
    g("ceny-dla").textContent = fmt(C.wynik_dla, { adres: q.adres, metraz: M2 }) + (ok && !w.dokladnie ? ". " + C.wynik_ulica : "");
    sek.hidden = false; g("ceny-pelny").hidden = !ok; g("ceny-zakres").textContent = "";
    if (ok){
      var z = function(v){ return Math.round(v * q.metraz / 10000) * 10000; };
      g("ceny-tytul").textContent = C.wynik_tytul; q.zakres = licz(g("ceny-zakres"), z(w.m2_od), z(w.m2_do)); fakty(w); mapa(w);
    } else g("ceny-tytul").textContent = fmt(C[w.stan] || C.brak_danych, { promien: kwota(w.promien || 1500) });
    sek.querySelector(".ceny-dol p").hidden = !ok; g("ceny-dalej").hidden = w.stan === "nie_znaleziono"; g("h-wynik").focus({ preventScroll: true });
    sek.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "start" });
  }
  f.addEventListener("submit", function(e){
    e.preventDefault();
    var m = E.metraz.value.trim().replace(/\s*m(2|²)?$/i, "").replace(",", "."), M = /^\d{1,3}(\.\d{1,2})?$/.test(m) ? +m : 0, okA = req(E.adres), okM = M >= 12 && M <= 250;
    E.metraz.setAttribute("aria-invalid", String(!okM)); err.textContent = !okA ? C.blad_adres : !okM ? C.blad_metraz : "";
    if (!okA || !okM){ (okA ? E.metraz : E.adres).focus(); return; }
    var q = { adres: E.adres.value.trim(), miejscowosc: E.miejscowosc.value.trim() || E.miejscowosc.defaultValue, metraz: M }, moje = ++nr;
    if (!D.ceny.adres){ pokaz(D.ceny.przyklad, q); return; }
    var p = f.querySelector('[type="submit"]'), napis = p.dataset.napis || (p.dataset.napis = p.textContent); p.setAttribute("aria-busy", "true"); p.textContent = C.szukam;
    fetch(D.ceny.adres, { method: "POST", mode: "cors", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify(q) })
      .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function(){ return { stan: "brak_danych" }; })
      .then(function(w){ if (moje !== nr) return; p.removeAttribute("aria-busy"); p.textContent = napis; pokaz(w, q); });
  });
  g("ceny-dalej").addEventListener("click", function(){ kon.hidden = false; kon.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "start" }); (fc.hidden ? g("d-ceny") : fc.elements.imie).focus({ preventScroll: true }); });
  fc.addEventListener("submit", function(e){ e.preventDefault(); wyslij(fc, g("e-ceny-kontakt")); });
})();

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
    var m = function(){ tickM = false; var vh = innerHeight; var past = hero.getBoundingClientRect().bottom < vh * 0.35; var nearK = kon.getBoundingClientRect().top < vh, mp = document.getElementById("mapa"), mr = mp && mp.getBoundingClientRect(), nadMapa = mr && mr.top < vh * .7 && mr.bottom > vh * .25;
      mc.classList.toggle("show", past && !nearK && !nadMapa && !menu.classList.contains("open")); };
    addEventListener("scroll", function(){ if (!tickM){ tickM = true; requestAnimationFrame(m); } }, { passive: true });
    m();
    mc.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", function(){ mc.classList.remove("show"); }); });
  }
})();

/* ---------- mapa 3D (zrodla/mapa, opis w docs/MAPA-3D.md) ----------
   Silnik wczytuje się dopiero, gdy mapa jest blisko ekranu. Bez WebGL zostaje obraz, a przyciski dalej pokazują opisy.
   Ten sam silnik działa na stronie głównej, na liście ofert i na stronie jednej oferty. */
/* współrzędne geograficzne → metry od Rynku Głównego (ta sama projekcja co dane mapy) */
function metry(lat, lon){
  var a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), R = Math.PI / 180, p = lat * R, l = (lon - 19.9373) * R, ep = e2 / (1 - e2), s = Math.sin(p), c = Math.cos(p), N = a / Math.sqrt(1 - e2 * s * s), T2 = Math.pow(s / c, 2), C = ep * c * c, A = l * c;
  var m = function(q){ return a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * Math.pow(e2, 3) / 256) * q - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(2 * q) + (15 * e2 * e2 / 256 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(4 * q) - 35 * Math.pow(e2, 3) / 3072 * Math.sin(6 * q)); };
  return [N * (A + (1 - T2 + C) * Math.pow(A, 3) / 6), m(p) - m(50.0617 * R) + N * s / c * (A * A / 2 + (5 - T2 + 9 * C) * Math.pow(A, 4) / 24)];
}

var STRZALKA = '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M2 12h27M20 4l9 8-9 8"/></svg>';
/* podgląd propozycji wyglądu mapy: adres z ?mapa=1…4 włącza nowy silnik i przełącznik; bez tego strona działa jak dotąd */
var PROBY = [["onyks", "Onyks i złoto"], ["zielony", "Zielony Kraków"], ["kosc", "Kość słoniowa"], ["wieczor", "Złoty wieczór"]], STYL = null;
try { var qm = new URLSearchParams(location.search).get("mapa"); if (qm === "0") sessionStorage.removeItem("am-mapa"); else if (PROBY[+qm - 1]) sessionStorage.setItem("am-mapa", qm); STYL = PROBY[+sessionStorage.getItem("am-mapa") - 1] || null; } catch (x) {}
if (STYL) document.documentElement.dataset.mapa = STYL[0];
function proby(pole, M){
  var b = document.createElement("div"), op = document.createElement("span"); b.className = "mapa-proby"; b.setAttribute("role", "group"); b.setAttribute("aria-label", "Wygląd mapy");
  PROBY.forEach(function(q, i){ if (i === 1 || i === 2) return; var g = document.createElement("button"); g.type = "button"; g.textContent = i + 1; g.dataset.nr = i; g.setAttribute("aria-label", (i + 1) + ". " + q[1]); g.addEventListener("click", function(){ ustaw(i); }); b.appendChild(g); }); b.appendChild(op);
  function ustaw(i){ STYL = PROBY[i]; try { sessionStorage.setItem("am-mapa", i + 1); } catch (x) {} document.documentElement.dataset.mapa = STYL[0]; M.ustawStyl(STYL[0]); op.textContent = STYL[1]; [].forEach.call(b.querySelectorAll("button"), function(g){ g.setAttribute("aria-pressed", String(+g.dataset.nr === i)); }); }
  if (!document.getElementById("mapa")) return; pole.appendChild(b); ["pointerdown", "click", "touchstart", "wheel"].forEach(function(n){ b.addEventListener(n, function(e){ e.stopPropagation(); }, { passive: true }); }); ustaw(PROBY.indexOf(STYL));
}
function silnik(pole, opcje){
  var gl = null; try { gl = document.createElement("canvas").getContext("webgl2"); } catch (x) {}
  if (!gl || typeof DecompressionStream === "undefined") return Promise.reject(new Error("brak WebGL 2"));
  var z = gl.getExtension("WEBGL_lose_context"); if (z) z.loseContext();
  var inny = function(a){ return STYL ? a.replace(/\/mapa\/(mapa|kafel)\.js/, "/mapa/p/$1.js") : a; };
  return import(inny(D.mapa.skrypt)).then(function(m){ var M = new m.Mapa(pole, Object.assign({ dane: D.mapa.dane, pracownik: inny(D.mapa.pracownik), ruch: !RM, teksty: D.mapa.etykiety, styl: STYL && STYL[0] }, opcje)); window.__mapa = M; if (STYL) proby(pole, M); return M.gotowa; });
}
/* mapa gotowa, gdy najbliższe kwartały już stoją: obraz startowy znika, a nad miastem wstaje złota godzina */
function odslon(M, pole, ile, potem, noc){
  var t0 = Date.now(); (function czekaj(){ var n = 0; M.kafle.forEach(function(k){ if (k.stan === 2) n++; }); if (n < ile && Date.now() - t0 < 9000) return setTimeout(czekaj, 120);
    pole.classList.add("gotowa"); var wstan = function(){ setTimeout(function(){ if (!noc) M.zaswiec(); if (potem) potem(); }, 350); };
    if (!("IntersectionObserver" in window)) return wstan(); var ob = new IntersectionObserver(function(en){ if (en.some(function(x){ return x.isIntersecting; })){ ob.disconnect(); wstan(); } }, { threshold: .3 }); ob.observe(pole); })();
}
function gdyBlisko(e, f){ if (!("IntersectionObserver" in window)) return f(); var ob = new IntersectionObserver(function(en){ if (en.some(function(x){ return x.isIntersecting; })){ ob.disconnect(); f(); } }, { rootMargin: "60% 0px" }); if (document.readyState === "complete") ob.observe(e); else window.addEventListener("load", function(){ ob.observe(e); }); }
function naMape(L){ return L.map(function(o){ var q = metry(o.lat, o.lon); return { id: o.id, x: q[0], y: q[1], etykieta: o.etykieta, opis: o.opis, obrys: o.obrys, wysokosc: o.wysokosc }; }); }
/* widok, w którym mieszczą się wszystkie oferty; bez ofert Stare Miasto z Wawelem */
function widokOfert(M, L, pole){
  var waski = pole.clientWidth < pole.clientHeight * 1.1; if (!L.length) return waski ? { x: 60, y: -330, d: 2500, a: -28, p: 40 } : { x: 200, y: -180, d: 2350, a: -28, p: 31 };
  return M.obejmij(L.map(function(o){ return metry(o.lat, o.lon); }), -22, waski ? 42 : 34, waski);
}
/* nazwy miejsc i ceny omijają przyciski stojące na mapie */
function omijaj(M, pole, E){ var f = function(){ var R = pole.getBoundingClientRect(), L = []; E.forEach(function(e){ var q = e.getBoundingClientRect(); if (q.width && q.top < R.bottom && q.bottom > R.top) L.push([q.left - R.left - 14, q.top - R.top - 10, q.right - R.left + 14, q.bottom - R.top + 10]); }); M.ustawKadr(0, L, 0); }; f(); window.addEventListener("resize", f); }
/* przyciski + i -, 2D, widok początkowy: wspólne dla każdej mapy. Zwraca true, gdy przycisk był jednym z nich */
function ster(M, s, start){
  if (s === "przybliz" || s === "oddal") M.przybliz(s === "przybliz" ? .58 : 1.72);
  else if (s === "gora"){ var g = M.zGory(); M.reczne = true; M.lec(g ? { p: 44 } : { p: 89, a: 0 }, .9); }
  else if (s === "start"){ M.reczne = false; M.lec(start()); }
  else return false; return true;
}
function trybMapy(rama){ var zg = false; return function(M){ var g = M.zGory(); if (g === zg) return; zg = g; var b = rama.querySelector('[data-ster="gora"]'), t = g ? b.dataset.trzy : b.dataset.gora; b.textContent = g ? "3D" : "2D"; b.setAttribute("aria-label", b.textContent + ", " + t); b.title = t; }; }
/* miejsce pod mapą: duży przycisk, wybrana oferta albo sprawdzony punkt. Zawsze jedna z tych rzeczy, zmiana jest płynna */
function Slot(box){
  if (!box) return null; var tor = box.firstElementChild, teraz = "start", zeg = 0;
  function pokaz(id){ [].forEach.call(tor.children, function(e){ e.classList.toggle("wid", e.dataset.slot === id); }); }
  return { box: box, co: function(){ return teraz; }, el: function(id){ return tor.querySelector('[data-slot="' + id + '"]'); },
    ustaw: function(id){
      var h0 = box.offsetHeight, ten = teraz === id; teraz = id; box.dataset.co = id; box.parentNode.classList.toggle("slot-zajety", id !== "start"); pokaz(id); if (RM) return;
      clearTimeout(zeg); box.style.height = "auto"; var h1 = box.offsetHeight, w = this.el(id); if (w && !ten) { w.classList.remove("wjazd"); void w.offsetWidth; w.classList.add("wjazd"); }
      if (Math.abs(h1 - h0) < 2){ box.style.height = ""; return; } box.style.height = h0 + "px"; void box.offsetWidth; box.style.height = h1 + "px"; zeg = setTimeout(function(){ box.style.height = ""; }, 560);
    } };
}
/* wybrana oferta pod mapą: zdjęcie, cena, parametry i wejście na stronę oferty */
function belkaOferty(slot, q, zamknij){
  var e = slot.el("oferta"); e.textContent = "";
  var a = el("a", "slot-foto"); a.href = q.adres; a.tabIndex = -1; a.setAttribute("aria-hidden", "true"); if (q.zdjecie){ var im = el("img"); im.src = q.zdjecie; im.alt = ""; im.width = 720; im.height = 540; a.appendChild(im); } e.appendChild(a);
  var t = el("div", "slot-tekst"); if (q.znak) t.appendChild(el("span", "przyk", q.znak)); t.appendChild(el("span", "cena", q.etykieta)); t.appendChild(el("b", null, q.tytul)); t.appendChild(el("p", null, q.krotko)); t.appendChild(el("p", "gdzie", q.miejsce)); e.appendChild(t);
  var b = el("a", "btn", e.dataset.zobacz); b.href = q.adres; e.appendChild(b);
  var x = el("button", "mapa-x"); x.type = "button"; x.setAttribute("aria-label", e.dataset.zamknij); x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; x.addEventListener("click", zamknij); e.appendChild(x); slot.ustaw("oferta");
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
function wpiszWiersze(dl, w){ dl.textContent = ""; wiersze(w).forEach(function(r){ var d = el("div", r[2] > 1 ? "tak" : r[2] ? "obok" : null); d.appendChild(el("dt", null, r[0])); d.appendChild(el("dd", null, r[1])); dl.appendChild(d); }); }

/* ---------- mapa na stronie głównej ---------- */
var MAPA = { metry: metry };
(function(){
  var rama = document.getElementById("mapa"); if (!rama || !D.mapa) return;
  var pole = document.getElementById("mapa-pole"), karta = document.getElementById("mapa-karta"), podp = document.getElementById("mapa-podp"), leg = document.getElementById("mapa-leg"), miejsca = document.getElementById("obszar"), slot = Slot(document.getElementById("mapa-slot"));
  var M = null, poStarcie = null, stan = "", obrysy = null, oferty = D.oferty || [], tel = window.matchMedia("(max-width: 760px), (max-height: 500px)"), palec = window.matchMedia("(pointer: coarse)").matches;
  var WIDOK = { zabytki: { x: 150, y: -250, d: 2700, a: -12, p: 40 }, powodz: { x: 2600, y: -1200, d: 11500, a: -14, p: 44 }, lotnisko: { x: -12000, y: 300, d: 18000, a: 0, p: 50 }, grunt: { x: 8300, y: -9700, d: 8600, a: 0, p: 50 }, linie: { x: 1500, y: -4200, d: 17000, a: 0, p: 50 } }, WIDOK_TEL = { zabytki: { x: 100, y: -150, d: 3300, a: -12, p: 48 }, powodz: { x: 3600, y: -900, d: 17500, a: 0, p: 56 }, lotnisko: { x: -10600, y: 1500, d: 21000, a: 0, p: 58 }, grunt: { x: 8600, y: -9300, d: 9800, a: 0, p: 56 }, linie: { x: 2500, y: -3500, d: 21000, a: 0, p: 58 } };
  var WARSTWY = ["zabytki", "powodz", "lotnisko", "grunt", "linie"];
  var START = function(){ return widokOfert(M, oferty, pole); };
  /* opis warstwy albo miejsca: pod przyciskami, nigdy na mapie */
  function opis(id){
    var byl = karta.dataset.co || ""; if (byl === (id || "")) { legenda(); return; }
    var h0 = karta.classList.contains("wid") ? karta.offsetHeight : 0; [].forEach.call(karta.querySelectorAll(".mapa-opis"), function(e){ e.classList.toggle("wid", e.dataset.opis === id); }); karta.dataset.co = id || "";
    var zw = function(h1){ if (RM) return; karta.style.height = h0 + "px"; void karta.offsetWidth; karta.style.height = h1 + "px"; clearTimeout(karta._z); karta._z = setTimeout(function(){ karta.style.height = ""; if (!karta.dataset.co) karta.classList.remove("wid"); }, 480); };
    if (id){ clearTimeout(karta._z); karta.classList.add("wid"); karta.style.height = ""; zw(karta.offsetHeight); } else if (RM) karta.classList.remove("wid"); else zw(0);
    legenda();
  }
  /* kolory włączonej warstwy na mapie: tylko w pełnym ekranie i na telefonie, gdzie opis jest niżej */
  function legenda(){ var e = stan && karta.querySelector('[data-opis="' + stan + '"] .legenda'); leg.innerHTML = e ? e.innerHTML : ""; leg.classList.toggle("wid", !!e); setTimeout(kadr, 60); }
  /* nazwy miejsc i ceny omijają przyciski oraz legendę */
  function kadr(){ if (!M) return; var R = pole.getBoundingClientRect(), L = []; [leg, rama.querySelector(".mapa-ster")].forEach(function(e){ var q = e.getBoundingClientRect(); if (q.width) L.push([q.left - R.left - 14, q.top - R.top - 10, q.right - R.left + 14, q.bottom - R.top + 10]); }); M.ustawKadr(0, L, 0); }
  function guzik(id){ return rama.querySelector('[data-warstwa="' + id + '"]'); }
  /* warstwa zostaje w miejscu, które ktoś sam wybrał; gdy w kadrze nic z tej warstwy nie ma, mapa oddala się tylko tyle, żeby było widać najbliższą strefę */
  function warstwa(id, zostan){
    WARSTWY.forEach(function(w){ var tak = w === id; guzik(w).setAttribute("aria-pressed", String(tak)); if (M) M.warstwa(w, tak); });
    stan = id || ""; if (!id) return legenda(); opis(id); granica(null); if (!M || zostan) return;
    var leci = function(){ M.lec((pole.clientWidth < pole.clientHeight * 1.05 ? WIDOK_TEL : WIDOK)[id]); }; if (!M.reczne) return leci();
    M.blisko(id).then(function(d){ if (stan !== id) return; if (!d) leci(); else if (d > M.v.d * 1.02) M.lec({ d: Math.min(d, 40000), p: Math.max(M.v.p, 46) }); });
  }
  function panel(o, cofnij){ miejsca.classList.toggle("wid", o); rama.classList.toggle("panel", o); guzik("miejsca").setAttribute("aria-expanded", String(o)); if (o) miejsca.querySelector(".mapa-x").focus({ preventScroll: true }); else if (cofnij) guzik("miejsca").focus({ preventScroll: true }); }
  function granica(n){
    [].forEach.call(miejsca.querySelectorAll("[data-miejsce]"), function(b){ if (b.dataset.miejsce === n) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    if (!M) return; if (!n){ M.granica(null); return; }
    (obrysy || (obrysy = fetch(D.mapa.dane + "obrysy.json").then(function(r){ return r.json(); }))).then(function(O){ var g = O[n]; if (!g) return; M.granica(g[3]); M.lec({ x: g[0], y: g[1] - g[2] * .06, d: g[2] * (tel.matches ? 2.2 : 1.32), a: 0, p: 46 }); }).catch(function(){ obrysy = null; });
  }
  function doMapy(){ if (rama.classList.contains("pelna")) return; var r = pole.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight) window.scrollTo({ top: scrollY + r.top - nav.offsetHeight, behavior: RM ? "auto" : "smooth" }); }
  function miejsce(b){
    var n = b.dataset.miejsce, e = karta.querySelector('[data-opis="miejsce"]'), a = e.querySelector("a"); warstwa(null); panel(false);
    e.querySelector("h3").textContent = n; a.hidden = !b.dataset.adres; if (b.dataset.adres) a.href = b.dataset.adres; opis("miejsce"); granica(n); doMapy();
  }
  /* oferta albo punkt pod mapą; gdy to miejsce jest poza ekranem, strona dosuwa się tak, żeby było widać i mapę, i ofertę */
  function wMiejscu(){ if (rama.classList.contains("pelna")) return; setTimeout(function(){ var r = slot.box.getBoundingClientRect(), m = pole.getBoundingClientRect(), o = r.bottom + 14 - innerHeight; if (o > 0) window.scrollBy({ top: Math.min(o, Math.max(0, m.top - nav.offsetHeight) + m.height * .45), behavior: RM ? "auto" : "smooth" }); }, RM ? 0 : 600); }
  function puste(){ if (M) { M.wybierz(null); M.ustawZnak(); } slot.ustaw("start"); }
  function pelny(o){
    var zmien = function(){ rama.classList.toggle("pelna", o); body.classList.toggle("mapa-pelna", o); var b = rama.querySelector('[data-ster="pelny"]'), t = o ? b.dataset.tak : b.dataset.nie; b.setAttribute("aria-label", t); b.title = t; if (M){ M.ustawPelny(o); if (!M.reczne && !stan) M.lec(START(), .9); } if (!o) panel(false); kadr(); };
    if (!RM && document.startViewTransition) document.startViewTransition(zmien); else zmien();
  }
  rama.addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.miejsce) return miejsce(b);
    var w = b.dataset.warstwa, s = b.dataset.ster;
    if (w === "miejsca") return panel(!miejsca.classList.contains("wid"));
    if (w === "oferty"){ var tak = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(tak)); if (M){ M.pokazOferty = tak; M.swBrudne = M.brudne = true; if (!tak && slot.co() === "oferta") puste(); M.obudz(); } return; }
    if (w){ if (stan === w){ warstwa(null); opis(null); } else warstwa(w); return; }
    if (s === "zamknij"){ var g = stan && guzik(stan); warstwa(null); opis(null); granica(null); if (g) g.focus({ preventScroll: true }); return; }
    if (s === "zamknij-slot") return puste();
    if (s === "zamknij-miejsca") return panel(false, true);
    if (s === "pelny") return pelny(!rama.classList.contains("pelna"));
    if (!M || !s) return;
    if (s === "do-punktu"){ if (M.znak) M.lec({ x: M.znak.x, y: M.znak.y, d: Math.min(M.v.d * .5, 900) }); return; }
    if (s === "start"){ warstwa(null); opis(null); granica(null); puste(); }
    ster(M, s, START);
  });
  document.addEventListener("keydown", function(e){ if (e.key !== "Escape") return; if (miejsca.classList.contains("wid")) panel(false, true); else if (rama.classList.contains("pelna")) pelny(false); });
  document.addEventListener("click", function(e){ if (!miejsca.classList.contains("wid")) { var a = e.target.closest('a[href="#obszar"]'); if (a){ e.preventDefault(); rama.scrollIntoView({ behavior: RM ? "auto" : "smooth" }); panel(true); } return; } if (!miejsca.contains(e.target) && !e.target.closest('[data-warstwa="miejsca"]') && !e.target.closest('a[href="#obszar"]')) panel(false); });
  var pt = 0; function podpowiedz(t){ podp.textContent = t; podp.classList.add("wid"); clearTimeout(pt); pt = setTimeout(function(){ podp.classList.remove("wid"); }, 3200); }
  /* wejście z podstrony dzielnicy: #miejsce-krowodrza */
  MAPA.miejsce = function(adres){ var m = /^#miejsce-([a-z-]+)$/.exec(adres); if (!m) return; var b = [].filter.call(miejsca.querySelectorAll("[data-adres]"), function(x){ return x.dataset.adres.indexOf("/" + m[1] + "/") > 0; })[0]; if (!b) return; var f = function(){ rama.scrollIntoView({ behavior: "instant" }); }; f(); window.addEventListener("load", function(){ setTimeout(f, 60); }); if (M) miejsce(b); else poStarcie = function(){ miejsce(b); }; }; MAPA.miejsce(location.hash);

  function wybrana(o){
    if (!o) return; M.reczne = true; M.ustawZnak(); var q = oferty.filter(function(x){ return x.id === o.id; })[0]; if (!q) return;
    granica(null); belkaOferty(slot, q, puste); wMiejscu();
  }
  var nrP = 0;
  function punkt(x, y){
    var e = slot.el("punkt"), dl = e.querySelector("dl"), st = e.querySelector(".stan"), nr = ++nrP; if (M.wybrana) M.wybierz(null); dl.textContent = ""; st.textContent = D.mapa.punkt.wczytuje; M.reczne = true; M.ustawZnak(x, y);
    M.sprawdz(x, y).then(function(w){ if (nr !== nrP) return; st.textContent = w.obszar ? "" : D.mapa.punkt.poza_obszarem; if (w.obszar) wpiszWiersze(dl, w); slot.ustaw("punkt"); wMiejscu(); });
  }
  /* jedna podpowiedź, gdy mapa jest na ekranie: jak nią ruszać */
  function zacheta(){ if (M.reczne) return; if (palec) podpowiedz(podp.dataset.palec); else pole.addEventListener("mouseenter", function(){ if (!M.reczne) podpowiedz(podp.dataset.mysz); }, { once: true }); }
  gdyBlisko(rama, function(){
    var tr = trybMapy(rama);
    silnik(pole, { naWybor: wybrana, naPunkt: punkt, naCiag: function(){ podp.classList.remove("wid"); }, naRuch: function(){ if (M) tr(M); } }).then(function(m){
      M = m; M.v = START(); M.c = START(); M.lec(START()); M.auto = !RM; kadr(); window.addEventListener("resize", kadr); if (oferty.length) M.ustawOferty(naMape(oferty)); if (stan){ var s = stan; stan = ""; warstwa(s); }
      fetch(D.mapa.dane + "miejsca.json").then(function(r){ return r.json(); }).then(function(L){ M.ustawMiejsca(L); }); if (poStarcie) poStarcie();
      odslon(M, rama, tel.matches ? 5 : 8, function(){ setTimeout(zacheta, RM ? 300 : 2600); });
    }).catch(function(x){ rama.classList.add("bez-3d"); if (window.console) console.warn("mapa:", x); });
  });
})();

/* ---------- strona „Oferty”: lista obok mapy, na telefonie lista z przyciskiem „Mapa” ---------- */
(function(){
  var str = document.getElementById("of-strona"); if (!str) return;
  var box = document.getElementById("of-mapa"), prz = document.getElementById("of-przelacz"); if (!box || !D.mapa) return;
  var pole = document.getElementById("mapa-pole"), slot = Slot(document.getElementById("mapa-slot")), M = null, oferty = D.oferty || [], waski = window.matchMedia("(max-width: 1000px)"), zacz = false;
  var START = function(){ return widokOfert(M, oferty, pole); };
  function karta(id){ return str.querySelector('.oferta-k[data-id="' + CSS.escape(id) + '"]'); }
  function zaznacz(id){ [].forEach.call(str.querySelectorAll(".oferta-k"), function(k){ k.classList.toggle("wyb", k.dataset.id === id); }); }
  function wybrana(o){
    zaznacz(o ? o.id : ""); if (!o) return; M.reczne = true;
    if (waski.matches){ var q = oferty.filter(function(x){ return x.id === o.id; })[0]; if (q) belkaOferty(slot, q, function(){ M.wybierz(null); slot.ustaw("start"); }); }
    else { var k = karta(o.id); if (k) k.scrollIntoView({ block: "center", behavior: RM ? "auto" : "smooth" }); }
  }
  function wczytaj(){
    if (zacz) return; zacz = true; var tr = trybMapy(box);
    silnik(pole, { naWybor: wybrana, naPunkt: function(){ M.wybierz(null); slot.ustaw("start"); }, naRuch: function(){ if (M) tr(M); } }).then(function(m){
      M = m; M.v = START(); M.c = START(); M.auto = false; M.ustawOferty(naMape(oferty)); if (waski.matches) M.ustawPelny(true); fetch(D.mapa.dane + "miejsca.json").then(function(r){ return r.json(); }).then(function(L){ M.ustawMiejsca(L); });
      omijaj(M, pole, [box.querySelector(".mapa-ster"), prz]);
      odslon(M, pole, 5);
    }).catch(function(x){ pole.classList.add("bez-3d"); if (window.console) console.warn("mapa:", x); });
  }
  box.addEventListener("click", function(e){ var b = e.target.closest("[data-ster]"); if (!b || !M) return; if (b.dataset.ster === "start"){ M.wybierz(null); slot.ustaw("start"); } ster(M, b.dataset.ster, START); });
  /* najechanie na kartę podświetla cenę na mapie */
  if (window.matchMedia("(hover: hover)").matches) [].forEach.call(str.querySelectorAll(".oferta-k"), function(k){ ["mouseenter", "focus"].forEach(function(n){ k.addEventListener(n, function(){ if (M) M.podswietl(k.dataset.id); }); }); ["mouseleave", "blur"].forEach(function(n){ k.addEventListener(n, function(){ if (M) M.podswietl(null); }); }); });
  function otworz(o){
    str.classList.toggle("na-mapie", o); body.classList.toggle("mapa-pelna", o); prz.setAttribute("aria-pressed", String(o)); prz.querySelector("span").textContent = o ? prz.dataset.lista : prz.dataset.mapa; if (o) wczytaj(); if (M) M.ustawPelny(o);
  }
  prz.addEventListener("click", function(){ var o = !str.classList.contains("na-mapie"); if (!RM && document.startViewTransition) document.startViewTransition(function(){ otworz(o); }); else otworz(o); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && str.classList.contains("na-mapie")) otworz(false); });
  waski.addEventListener("change", function(){ if (!waski.matches){ otworz(false); wczytaj(); } });
  if (!waski.matches) gdyBlisko(box, wczytaj);
})();

/* ---------- strona oferty: zdjęcia, udostępnianie, położenie ---------- */
(function(){
  var art = document.querySelector("article.oferta"); if (!art) return;
  /* zdjęcia: na telefonie przesuwane palcem, po dotknięciu na cały ekran */
  var tor = document.getElementById("of-tor"), dlg = document.getElementById("dlg-zdjecia");
  if (tor && dlg && dlg.showModal){
    var L = [].slice.call(tor.querySelectorAll("a")), zt = document.getElementById("zd-tor"), zm = document.getElementById("zd-min"), pod = dlg.querySelector(".zd-pod"), wst = dlg.querySelector(".wst"), dal = dlg.querySelector(".dal"), teraz = 0, licz = document.querySelector(".of-licz b"), zbud = false;
    var zbuduj = function(){ if (zbud) return; zbud = true; L.forEach(function(a, i){ var im = a.querySelector("img"), f = el("figure", a.classList.contains("rzut") ? "rzut" : null), x = el("img"); x.src = a.href; x.alt = im.alt; x.decoding = "async"; if (i > 1) x.loading = "lazy"; f.appendChild(x); zt.appendChild(f);
      var b = el("button"), m = el("img"); b.type = "button"; b.setAttribute("aria-label", a.dataset.opis); m.src = im.currentSrc || im.src; m.alt = ""; b.appendChild(m); b.addEventListener("click", function(){ idz(i); }); zm.appendChild(b); }); };
    var stan = function(i){ teraz = i; pod.firstChild.textContent = L[i].dataset.opis; pod.lastChild.textContent = (i + 1) + " / " + L.length; [].forEach.call(zm.children, function(b, k){ b.setAttribute("aria-current", String(k === i)); }); wst.disabled = i === 0; dal.disabled = i === L.length - 1; dlg.classList.toggle("na-rzucie", L[i].classList.contains("rzut")); };
    var idz = function(i, nagle){ i = Math.max(0, Math.min(L.length - 1, i)); zt.scrollTo({ left: i * zt.clientWidth, behavior: nagle || RM ? "instant" : "smooth" }); stan(i); };
    /* zdjęcie ze strony rośnie do pełnego ekranu i wraca na swoje miejsce */
    var przejdz = function(i, f, otwiera){ var maly = L[i].querySelector("img"), r = maly.getBoundingClientRect(), widac = r.width && r.right > 0 && r.left < innerWidth && r.bottom > 0; if (RM || !document.startViewTransition || !widac) return f();
      var duze = function(){ return zt.children[i] && zt.children[i].firstChild; }; var A = otwiera ? maly : duze(); if (A) A.style.viewTransitionName = "powiekszenie"; var t = document.startViewTransition(function(){ if (A) A.style.viewTransitionName = ""; f(); var B = otwiera ? duze() : maly; if (B) B.style.viewTransitionName = "powiekszenie"; }); t.finished.finally(function(){ [maly, duze()].forEach(function(x){ if (x) x.style.viewTransitionName = ""; }); }); };
    var otworz = function(i){ zbuduj(); przejdz(i, function(){ dlg.showModal(); dlg.focus({ preventScroll: true }); idz(i, true); }, true); };
    var zamknij = function(){ var i = teraz; if (tor.scrollWidth > tor.clientWidth + 4) tor.scrollTo({ left: i * tor.clientWidth, behavior: "instant" }); przejdz(i, function(){ dlg.close(); }, false); };
    L.forEach(function(a, i){ a.addEventListener("click", function(e){ e.preventDefault(); otworz(i); }); });
    document.getElementById("of-wszystkie").addEventListener("click", function(){ otworz(0); });
    wst.addEventListener("click", function(){ idz(teraz - 1); }); dal.addEventListener("click", function(){ idz(teraz + 1); }); dlg.querySelector(".zam").addEventListener("click", zamknij);
    dlg.addEventListener("cancel", function(e){ e.preventDefault(); zamknij(); });
    dlg.addEventListener("keydown", function(e){ if (e.key === "ArrowLeft"){ e.preventDefault(); idz(teraz - 1); } if (e.key === "ArrowRight"){ e.preventDefault(); idz(teraz + 1); } });
    var c1 = 0, c2 = 0; zt.addEventListener("scroll", function(){ clearTimeout(c1); c1 = setTimeout(function(){ var i = Math.round(zt.scrollLeft / Math.max(1, zt.clientWidth)); if (i !== teraz && L[i]) stan(i); }, 80); }, { passive: true });
    tor.addEventListener("scroll", function(){ if (c2) return; c2 = requestAnimationFrame(function(){ c2 = 0; licz.textContent = Math.min(L.length, Math.round(tor.scrollLeft / Math.max(1, tor.clientWidth)) + 1); }); }, { passive: true });
  }
  var ud = document.getElementById("of-udostepnij"); if (ud) ud.addEventListener("click", function(){
    var u = document.querySelector('link[rel="canonical"]').href; if (location.hostname === "127.0.0.1" || location.hostname === "localhost") u = location.href.split("#")[0];
    if (navigator.share){ navigator.share({ title: ud.dataset.tytul, url: u }).catch(function(){}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(function(){ ud.textContent = T.skopiowano; setTimeout(function(){ ud.textContent = T.udostepnij; }, 2200); });
  });
  /* pasek z ceną na telefonie: od faktów do formularza */
  var belka = document.getElementById("of-belka"), pyt = document.getElementById("pytanie"), fakty = art.querySelector(".of-fakty"), tk = false;
  var bel = function(){ tk = false; belka.classList.toggle("wid", fakty.getBoundingClientRect().top < innerHeight * .5 && pyt.getBoundingClientRect().top > innerHeight * .85); }; addEventListener("scroll", function(){ if (!tk){ tk = true; requestAnimationFrame(bel); } }, { passive: true }); bel();
  document.addEventListener("click", function(e){ var a = e.target.closest('a[href="#pytanie"]'); if (!a) return; e.preventDefault(); var n = 0, jedz = function(){ pyt.scrollIntoView({ behavior: RM ? "auto" : "smooth" }); setTimeout(function(){ if (n++ < 3 && Math.abs(pyt.getBoundingClientRect().top - nav.offsetHeight) > 14) jedz(); }, 1100); }; jedz(); }); /* po drodze dorysowuje się wynik sprawdzenia pod mapą, więc na końcu poprawka */
  /* położenie: mapa 3D leci z miasta prosto do budynku, pod nią wynik sprawdzenia tego miejsca */
  var pole = document.getElementById("mapa-pole"), o = D.oferty && D.oferty[0]; if (!pole || !o || !D.mapa) return;
  var rama = pole.parentNode, M = null, q = metry(o.lat, o.lon), BLISKO = function(){ return { x: q[0], y: q[1], d: pole.clientWidth < 700 ? 560 : 470, a: -34, p: 32 }; };
  gdyBlisko(rama, function(){ var tr = trybMapy(rama);
    silnik(pole, { naRuch: function(){ if (M) tr(M); }, naPunkt: function(){} }).then(function(m){
      M = m; var z = { x: q[0] - 260, y: q[1] - 520, d: RM ? 470 : 2100, a: -64, p: 38 }; M.v = RM ? BLISKO() : z; M.c = Object.assign({}, M.v); M.auto = false; M.ustawOferty(naMape([o])); omijaj(M, pole, [rama.querySelector(".mapa-ster")]); fetch(D.mapa.dane + "miejsca.json").then(function(r){ return r.json(); }).then(function(L){ M.ustawMiejsca(L); });
      odslon(M, pole, 5, function(){ M.wybierz(o.id, false); setTimeout(function(){ if (!M.reczne) M.lec(BLISKO(), RM ? 0 : 4.2); }, RM ? 0 : 900); });
      M.sprawdz(q[0], q[1]).then(function(w){ var p = document.getElementById("of-punkt"); if (w.obszar) wpiszWiersze(p.querySelector("dl"), w); else p.querySelector(".stan").textContent = D.mapa.punkt.poza_obszarem; p.classList.add("wid"); });
    }).catch(function(x){ pole.classList.add("bez-3d"); if (window.console) console.warn("mapa:", x); });
  });
  rama.addEventListener("click", function(e){ var b = e.target.closest("[data-ster]"); if (b && M) ster(M, b.dataset.ster, BLISKO); });
})();

/* ---------- przejścia między stronami ----------
   Zdjęcie klikniętej oferty rośnie do zdjęcia na jej stronie, a przy powrocie wraca do karty.
   Działa samo w przeglądarkach z View Transitions (Safari 18.2+, Chrome 126+), w pozostałych strona po prostu się otwiera. */
(function(){
  if (RM || !("onpagereveal" in window)) return; var NAZWA = "zdjecie-oferty", bez = function(u){ try { return new URL(u, location.href).pathname; } catch (x) { return ""; } };
  function zdjecie(sciezka){ var g = document.querySelector("article.oferta .of-tor .glowne img"); if (g && bez(location.href) === sciezka) return g; var k = [].filter.call(document.querySelectorAll(".oferta-k, .slot-foto"), function(a){ return bez(a.href) === sciezka; })[0]; return k && k.querySelector("img"); }
  function nazwij(e, vt){ if (!e) return; var r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return; e.style.viewTransitionName = NAZWA; (vt ? vt.finished : Promise.resolve()).finally(function(){ e.style.viewTransitionName = ""; }); }
  window.addEventListener("pageswap", function(e){ if (!e.viewTransition || !e.activation || !e.activation.entry) return; var cel = bez(e.activation.entry.url); nazwij(document.querySelector("article.oferta") && !zdjecie(cel) ? zdjecie(bez(location.href)) : zdjecie(cel), e.viewTransition); });
  window.addEventListener("pagereveal", function(e){ if (!e.viewTransition) return; var skad = window.navigation && navigation.activation && navigation.activation.from ? bez(navigation.activation.from.url) : ""; nazwij(document.querySelector("article.oferta") ? zdjecie(bez(location.href)) : skad && zdjecie(skad), e.viewTransition); });
})();

})();
