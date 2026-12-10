/* AM Nieruchomości – panel edycji na żywo.
   Ładuje się tylko po zalogowaniu. Klik w tekst = edycja w miejscu, Enter zapisuje.
   Listy: ↑ ↓ ⧉ ✕ przy elemencie. Reszta (układ, firma, oferty, zapytania,
   wszystkie teksty, historia, ustawienia) w szufladzie z prawej. */
(function () {
"use strict";
var C = JSON.parse(document.getElementById("panel-dane").textContent);
var JEZ = C.jezyk, RAW = null, edytor = null, tryb = true;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
function el(tag, attrs, dzieci) {
  var e = document.createElement(tag);
  for (var k in attrs || {}) {
    if (k === "text") e.textContent = attrs[k];
    else if (k === "html") e.innerHTML = attrs[k];
    else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
    else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
  }
  (dzieci || []).forEach(function (d) { if (d) e.appendChild(typeof d === "string" ? document.createTextNode(d) : d); });
  return e;
}
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

/* ---------- komunikacja ---------- */
function api(a, dane, plik) {
  var opt = { method: "POST", credentials: "same-origin", headers: { "X-Token": C.token } };
  if (plik) { var fd = new FormData(); for (var k in dane) fd.append(k, dane[k]); fd.append("plik", plik); opt.body = fd; }
  else { opt.headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(Object.assign({ jezyk: JEZ }, dane || {})); }
  return fetch(C.api + "?a=" + a, opt).then(function (r) {
    return r.json().catch(function () { return { ok: false, blad: "Błąd serwera (" + r.status + ")" }; }).then(function (j) {
      if (r.status === 401) { komunikat("Sesja wygasła – zaloguj się ponownie.", true); setTimeout(function () { location.href = C.baza + "panel/"; }, 1600); }
      if (!j.ok) throw new Error(j.blad || "Błąd");
      return j;
    });
  });
}
var toastT;
function komunikat(t, blad) {
  var b = $("#ap-toast") || document.body.appendChild(el("div", { id: "ap-toast", role: "status" }));
  b.textContent = t; b.className = blad ? "blad pokaz" : "pokaz";
  clearTimeout(toastT); toastT = setTimeout(function () { b.className = ""; }, blad ? 5000 : 1800);
}
function przeladuj() { try { sessionStorage.setItem("ap-scroll", String(scrollY)); } catch (e) {} location.reload(); }
try { var sy = sessionStorage.getItem("ap-scroll"); if (sy) { sessionStorage.removeItem("ap-scroll"); addEventListener("load", function () { setTimeout(function () { scrollTo(0, +sy); }, 60); }); } } catch (e) {}
function wez(o, p) { return p.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
function ustaw(o, p, v) { var c = p.split("."), k = c.pop(), r = wez(o, c.join(".")) ; if (!c.length) r = o; r[k] = v; }

/* ---------- strona w trybie edycji ---------- */
document.documentElement.classList.add("seen");
document.body.classList.add("ready");
$$(".rv").forEach(function (e) { e.classList.add("in"); });
setTimeout(function () { $$(".rv, .rimg").forEach(function (e) { e.classList.add("in"); }); }, 400);

api("pobierz", { plik: JEZ }).then(function (j) { RAW = j.dane; }).catch(function (e) { komunikat(e.message, true); });

/* edycja tekstu w miejscu */
var pasek = el("div", { id: "ap-edytor", hidden: true }, [
  el("button", { type: "button", "class": "ap-zap", text: "Zapisz", onmousedown: function (e) { e.preventDefault(); }, onclick: function () { zakoncz(true); } }),
  el("button", { type: "button", text: "Anuluj", onmousedown: function (e) { e.preventDefault(); }, onclick: function () { zakoncz(false); } }),
  el("span", { "class": "ap-pom", html: "Enter = zapisz · Esc = anuluj · <b>**słowa**</b> = akcent · [[telefon]] = dane firmy" })
]);
document.body.appendChild(pasek);

function zacznij(e) {
  if (edytor === e) return;
  if (edytor) zakoncz(true);
  if (!RAW) { komunikat("Chwila, wczytuję treść…"); return; }
  var p = e.getAttribute("data-e"), v = wez(RAW, p);
  if (v == null || typeof v === "object") { komunikat("Ten element zmienisz w „Wszystkie teksty”.", true); return; }
  edytor = e;
  e.dataset.oryg = e.innerHTML;
  e.textContent = String(v);
  try { e.contentEditable = "plaintext-only"; } catch (x) { e.contentEditable = "true"; }
  if (e.contentEditable !== "plaintext-only") e.contentEditable = "true";
  e.classList.add("ap-edytuje");
  e.focus();
  var r = document.createRange(); r.selectNodeContents(e); r.collapse(false);
  var s = getSelection(); s.removeAllRanges(); s.addRange(r);
  pozycjaPaska();
  pasek.hidden = false;
}
function pozycjaPaska() {
  if (!edytor) return;
  var b = edytor.getBoundingClientRect();
  var top = b.bottom + 8; if (top > innerHeight - 60) top = Math.max(8, b.top - 52);
  pasek.style.top = top + "px";
  pasek.style.left = Math.max(8, Math.min(b.left, innerWidth - pasek.offsetWidth - 8)) + "px";
}
addEventListener("scroll", pozycjaPaska, { passive: true });
addEventListener("resize", pozycjaPaska);
function zakoncz(zapis) {
  var e = edytor; if (!e) return;
  edytor = null; pasek.hidden = true;
  e.contentEditable = "false"; e.removeAttribute("contenteditable"); e.classList.remove("ap-edytuje");
  var p = e.getAttribute("data-e"), nowa = e.innerText.replace(/ /g, " ").trim(), stara = String(wez(RAW, p));
  if (!zapis || nowa === stara) { e.innerHTML = e.dataset.oryg; return; }
  if (!nowa) { e.innerHTML = e.dataset.oryg; komunikat("Pole nie może być puste. Element można usunąć przyciskiem ✕.", true); return; }
  e.classList.add("ap-zapis");
  api("tekst", { sciezka: p, wartosc: nowa }).then(function (j) {
    ustaw(RAW, p, typeof wez(RAW, p) === "number" ? +nowa : nowa);
    $$('[data-e="' + p + '"]').forEach(function (x) { x.innerHTML = j.html; });
    komunikat("Zapisano");
  }).catch(function (x) { e.innerHTML = e.dataset.oryg; komunikat(x.message, true); })
    .then(function () { e.classList.remove("ap-zapis"); });
}
document.addEventListener("keydown", function (ev) {
  if (!edytor) return;
  if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); zakoncz(true); }
  else if (ev.key === "Escape") { ev.preventDefault(); zakoncz(false); }
});
document.addEventListener("focusout", function (ev) { if (edytor && ev.target === edytor) setTimeout(function () { if (edytor && document.activeElement !== edytor) zakoncz(true); }, 0); });
document.addEventListener("paste", function (ev) {
  if (!edytor || !edytor.contains(ev.target)) return;
  ev.preventDefault();
  document.execCommand("insertText", false, (ev.clipboardData || window.clipboardData).getData("text/plain").replace(/\s*\n\s*/g, " "));
});

/* klik w trybie edycji: tekst → edytor, zdjęcie → podmiana; linki nie przenoszą */
document.addEventListener("click", function (ev) {
  if (!tryb || ev.target.closest("#ap-dok, #ap-szuflada, #ap-edytor, #ap-lista, dialog .x")) return;
  var img = ev.target.closest("[data-img]");
  if (img) { ev.preventDefault(); ev.stopPropagation(); szufladaZdjecie(img.getAttribute("data-img")); return; }
  var e = ev.target.closest("[data-e]");
  if (e) {
    ev.preventDefault(); ev.stopPropagation();
    if (e.tagName === "SUMMARY") e.parentNode.open = true;
    zacznij(e);
  }
}, true);

/* narzędzia list: ↑ ↓ ⧉ ✕ */
var lpas = el("div", { id: "ap-lista", hidden: true }), lcel = null;
[["gora", "↑", "Przesuń wyżej"], ["dol", "↓", "Przesuń niżej"], ["dodaj", "⧉", "Dodaj podobny element pod spodem"], ["usun", "✕", "Usuń ten element"]].forEach(function (b) {
  lpas.appendChild(el("button", { type: "button", title: b[2], "aria-label": b[2], text: b[1], onclick: function () { opLista(b[0]); } }));
});
document.body.appendChild(lpas);
function pokazLista(t) {
  if (!tryb) return;
  var x = t.closest("[data-el]");
  if (!x || x === lcel) return;
  lcel = x; var b = x.getBoundingClientRect();
  lpas.hidden = false;
  lpas.style.top = Math.max(4, b.top - 30) + "px";
  lpas.style.left = Math.min(innerWidth - lpas.offsetWidth - 6, Math.max(6, b.right - lpas.offsetWidth)) + "px";
  $$(".ap-el-akt").forEach(function (y) { y.classList.remove("ap-el-akt"); }); x.classList.add("ap-el-akt");
}
document.addEventListener("mouseover", function (ev) { if (!ev.target.closest("#ap-lista")) pokazLista(ev.target); });
document.addEventListener("touchstart", function (ev) { if (!ev.target.closest("#ap-lista")) { lcel = null; pokazLista(ev.target); } }, { passive: true });
addEventListener("scroll", function () { if (lcel) { var b = lcel.getBoundingClientRect(); lpas.style.top = Math.max(4, b.top - 30) + "px"; } }, { passive: true });
function opLista(op) {
  if (!lcel) return;
  var p = lcel.getAttribute("data-el"), c = p.split("."), i = +c.pop(), lista = c.join(".");
  if (op === "usun" && !confirm("Usunąć ten element? (Można go przywrócić w „Historia”.)")) return;
  api("lista", { sciezka: lista, indeks: i, op: op }).then(function () { komunikat("Zapisano"); przeladuj(); }).catch(function (x) { komunikat(x.message, true); });
}

/* ---------- dok z przyciskami ---------- */
var sz = el("aside", { id: "ap-szuflada", "aria-hidden": "true" }, [el("div", { "class": "ap-sz-g" }, [el("h2", { id: "ap-sz-t" }), el("button", { type: "button", "class": "ap-x", "aria-label": "Zamknij", text: "×", onclick: zamknij })]), el("div", { id: "ap-sz-b" })]);
document.body.appendChild(sz);
function otworz(tytul, tresc) {
  $("#ap-sz-t").textContent = tytul; var b = $("#ap-sz-b"); b.innerHTML = ""; b.appendChild(tresc);
  sz.classList.add("otw"); sz.setAttribute("aria-hidden", "false"); document.body.classList.add("ap-sz-otw");
}
function zamknij() { sz.classList.remove("otw"); sz.setAttribute("aria-hidden", "true"); document.body.classList.remove("ap-sz-otw"); }
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !edytor && sz.classList.contains("otw")) zamknij(); });

var nowe = el("b", { "class": "ap-licz", hidden: true });
var przelacznik = el("button", { type: "button", "class": "ap-tryb on", title: "Edycja: klik w tekst go zmienia. Podgląd: strona działa normalnie.", onclick: function () {
  tryb = !tryb; przelacznik.classList.toggle("on", tryb); przelacznik.textContent = tryb ? "Edycja: wł." : "Podgląd"; document.body.classList.toggle("edycja", tryb); lpas.hidden = true;
} }, ["Edycja: wł."]);
var dok = el("nav", { id: "ap-dok", "aria-label": "Panel strony" }, [
  el("span", { "class": "ap-logo", text: "Panel" }),
  przelacznik,
  el("span", { "class": "ap-jez" }, C.jezyki.map(function (j) { return el("a", { href: C.baza + j.sciezka, "class": j.kod === JEZ ? "akt" : "", text: j.skrot, title: "Edytuj wersję: " + j.nazwa }); })),
  el("button", { type: "button", text: "Układ", onclick: szUklad }),
  el("button", { type: "button", text: "Dane firmy", onclick: szFirma }),
  el("button", { type: "button", text: "Oferty", onclick: szOferty }),
  el("button", { type: "button", onclick: szZapytania }, ["Zapytania ", nowe]),
  el("button", { type: "button", text: "Wszystkie teksty", onclick: szTeksty }),
  el("button", { type: "button", text: "Historia", onclick: szHistoria }),
  el("button", { type: "button", text: "Ustawienia", onclick: szUstawienia }),
  el("button", { type: "button", text: "Pomoc", onclick: szPomoc })
]);
document.body.appendChild(dok);
api("zapytania").then(function (j) { var n = j.dane.filter(function (r) { return r.nowe; }).length; if (n) { nowe.textContent = n; nowe.hidden = false; } }).catch(function () {});

function pole(etyk, input, opis) { return el("label", { "class": "ap-pole" }, [el("span", { text: etyk }), input, opis ? el("small", { text: opis }) : null]); }
function wej(v, attrs) { return el("input", Object.assign({ value: v == null ? "" : v }, attrs || {})); }
function przycisk(t, f, kl) { return el("button", { type: "button", "class": "ap-btn " + (kl || ""), text: t, onclick: f }); }

/* ---------- Układ ---------- */
var NAZWY = { hero: "Początek strony", zasady: "Trzy zasady", pasek: "Przesuwany pasek", porownanie: "Ogłoszenie a dokumenty", uslugi: "Usługi", raport: "Raport Weryfikacyjny", krakow: "Kraków i okolice", proces: "Jak pracujemy", sprawy: "Sprawy trudne", o_nas: "O nas", motto: "Hasło", obszar: "Obszar działania", faq: "Formalności (pytania)", oferty: "Nieruchomości (oferty)", kontakt: "Kontakt i formularz" };
function szUklad() {
  api("pobierz", { plik: "wspolne" }).then(function (j) {
    var u = j.dane.uklad, box = el("div");
    function rysuj() {
      box.innerHTML = "";
      box.appendChild(el("p", { "class": "ap-opis", text: "Kolejność i widoczność sekcji. Ukryta sekcja zostaje w danych i można ją przywrócić." }));
      u.forEach(function (s, i) {
        var ch = el("input", { type: "checkbox", checked: s.widoczna, onchange: function () { s.widoczna = ch.checked; } });
        box.appendChild(el("div", { "class": "ap-wiersz" }, [el("label", {}, [ch, " " + (NAZWY[s.sekcja] || s.sekcja)]),
          el("span", {}, [przycisk("↑", function () { if (i) { u.splice(i - 1, 0, u.splice(i, 1)[0]); rysuj(); } }, "maly"), przycisk("↓", function () { if (i < u.length - 1) { u.splice(i + 1, 0, u.splice(i, 1)[0]); rysuj(); } }, "maly")])]));
      });
      box.appendChild(przycisk("Zapisz układ", function () { api("uklad", { uklad: u }).then(function () { komunikat("Zapisano"); przeladuj(); }).catch(function (x) { komunikat(x.message, true); }); }, "gl"));
    }
    rysuj(); otworz("Układ strony", box);
  }).catch(function (x) { komunikat(x.message, true); });
}

/* ---------- Dane firmy ---------- */
function szFirma() {
  api("pobierz", { plik: "wspolne" }).then(function (j) {
    var w = j.dane, f = w.firma, box = el("div");
    box.appendChild(el("p", { "class": "ap-opis", text: "Te dane trafiają w wiele miejsc strony (stopka, kontakt, okna prawne) we wszystkich językach. Puste pole = na stronie widać „[do uzupełnienia]”." }));
    var defs = [["marka", "Nazwa marki"], ["nazwa_pelna", "Pełna nazwa spółki"], ["nip", "NIP"], ["regon", "REGON"], ["adres", "Adres"], ["telefon", "Telefon", "Pojawi się przycisk „Zadzwoń”."], ["email", "E-mail", "Na ten adres przychodzą też powiadomienia o zapytaniach z formularza."], ["stawka", "Stawka wynagrodzenia (tekst)"], ["okres_przechowywania_zapytan", "Okres przechowywania zapytań (tekst do RODO)", "np. 12 miesięcy"]];
    defs.forEach(function (d) { var i = wej(f[d[0]]); i.oninput = function () { f[d[0]] = i.value; }; box.appendChild(pole(d[1], i, d[2])); });
    var cm = wej(f.cena_raportu.mieszkanie, { type: "number", min: 0 }), cd = wej(f.cena_raportu.dom, { type: "number", min: 0 });
    cm.oninput = function () { f.cena_raportu.mieszkanie = cm.value ? +cm.value : null; }; cd.oninput = function () { f.cena_raportu.dom = cd.value ? +cd.value : null; };
    box.appendChild(el("div", { "class": "ap-2" }, [pole("Cena raportu – mieszkanie (zł)", cm), pole("Cena raportu – dom (zł)", cd)]));
    f.wspolnicy.forEach(function (s, n) {
      box.appendChild(el("h3", { text: "Wspólnik " + (n + 1) }));
      [["imie_nazwisko", "Imię i nazwisko"], ["polisa_oc", "Numer polisy OC"], ["ubezpieczyciel", "Towarzystwo ubezpieczeń"]].forEach(function (d) { var i = wej(s[d[0]]); i.oninput = function () { s[d[0]] = i.value; }; box.appendChild(pole(d[1], i)); });
    });
    box.appendChild(przycisk("Zapisz dane firmy", function () { api("zapisz", { plik: "wspolne", dane: w }).then(function () { komunikat("Zapisano"); przeladuj(); }).catch(function (x) { komunikat(x.message, true); }); }, "gl"));
    otworz("Dane firmy", box);
  }).catch(function (x) { komunikat(x.message, true); });
}

/* ---------- Zdjęcia strony ---------- */
function szufladaZdjecie(klucz) {
  var img = $('[data-img="' + klucz + '"]'), box = el("div"), ai = el("input", { type: "checkbox" }), plik = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp" });
  api("pobierz", { plik: "wspolne" }).then(function (j) { ai.checked = !!j.dane.zdjecia[klucz].ai; });
  box.appendChild(el("img", { src: img.currentSrc || img.src, "class": "ap-podglad", alt: "" }));
  box.appendChild(pole("Nowe zdjęcie (JPG, PNG lub WebP)", plik, "Serwer sam zmniejszy duże zdjęcie i usunie z niego dane o lokalizacji."));
  box.appendChild(el("label", { "class": "ap-check" }, [ai, " Zdjęcie wygenerowane lub zmienione z użyciem AI (pod zdjęciem pojawi się podpis)"]));
  box.appendChild(przycisk("Zapisz", function () {
    if (plik.files[0]) api("zdjecie_strony", { klucz: klucz, ai: ai.checked ? "1" : "0" }, plik.files[0]).then(function () { komunikat("Zapisano"); przeladuj(); }).catch(function (x) { komunikat(x.message, true); });
    else api("zdjecie_ai", { klucz: klucz, ai: ai.checked }).then(function () { komunikat("Zapisano"); przeladuj(); }).catch(function (x) { komunikat(x.message, true); });
  }, "gl"));
  box.appendChild(el("p", { "class": "ap-opis", text: "Opis zdjęcia dla niewidomych i podpis zmienisz w „Wszystkie teksty” (pole zdjecie_alt)." }));
  otworz("Zdjęcie", box);
}

/* ---------- Oferty ---------- */
var TYPY = { mieszkanie: "Mieszkanie", dom: "Dom", dzialka: "Działka", lokal_uzytkowy: "Lokal użytkowy", garaz: "Garaż", inne: "Inne" };
function szOferty() {
  api("oferty").then(function (j) {
    var d = j.dane, box = el("div");
    box.appendChild(el("p", { "class": "ap-opis", text: "Oferty widoczne na stronie w sekcji „Nieruchomości”. Oferta pojawia się dopiero po zaznaczeniu „Pokaż na stronie”." }));
    box.appendChild(przycisk("+ Nowa oferta", function () { edytujOferte({ typ: "mieszkanie", tryb: "sprzedaz", rynek_kod: "wtorny", zdjecia: [], widoczna: false, tytuly: {}, opisy: {} }); }, "gl"));
    (d.oferty || []).forEach(function (o) {
      box.appendChild(el("div", { "class": "ap-karta" }, [
        o.zdjecia && o.zdjecia[0] ? el("img", { src: C.baza + o.zdjecia[0].plik, alt: "" }) : el("i"),
        el("div", {}, [el("b", { text: (o.tytul || TYPY[o.typ] || "Oferta") + " · " + o.numer }), el("small", { text: [o.cena ? o.cena.toLocaleString("pl-PL") + " zł" : o.czynsz ? o.czynsz + " zł/mies." : "", o.miejscowosc, o.widoczna ? "na stronie" : "ukryta"].filter(Boolean).join(" · ") })]),
        przycisk("Edytuj", function () { edytujOferte(o); }, "maly")
      ]));
    });
    var st = (d.statystyki && d.statystyki.transakcje_w_roku) || [];
    box.appendChild(el("h3", { text: "Transakcje doprowadzone do końca" }));
    box.appendChild(el("p", { "class": "ap-opis", text: "Liczby pokazują się nad ofertami (np. „12 transakcji w 2027 r.”). Wpisz rok i liczbę." }));
    var wiersze = el("div"); function rys() { wiersze.innerHTML = ""; st.forEach(function (x, i) { var r = wej(x.rok, { type: "number" }), l = wej(x.liczba, { type: "number", min: 0 }); r.oninput = function () { x.rok = +r.value; }; l.oninput = function () { x.liczba = +l.value; }; wiersze.appendChild(el("div", { "class": "ap-2" }, [pole("Rok", r), pole("Liczba", l)])); }); }
    rys(); box.appendChild(wiersze);
    box.appendChild(el("div", { "class": "ap-rzad" }, [przycisk("+ Rok", function () { st.push({ rok: new Date().getFullYear(), liczba: 0 }); rys(); }, "maly"), przycisk("Zapisz liczby", function () { api("statystyki", { transakcje: st }).then(function () { komunikat("Zapisano"); }).catch(function (x) { komunikat(x.message, true); }); }, "maly")]));
    otworz("Oferty", box);
  }).catch(function (x) { komunikat(x.message, true); });
}
function edytujOferte(o) {
  o = JSON.parse(JSON.stringify(o)); o.tytuly = o.tytuly && !Array.isArray(o.tytuly) ? o.tytuly : {}; o.opisy = o.opisy && !Array.isArray(o.opisy) ? o.opisy : {};
  var box = el("div");
  function sel(k, opcje) { var s = el("select", { onchange: function () { o[k] = s.value; } }, Object.keys(opcje).map(function (x) { return el("option", { value: x, selected: o[k] === x, text: opcje[x] }); })); return s; }
  function txt(k, a) { var i = wej(o[k], a); i.oninput = function () { o[k] = i.type === "number" ? (i.value === "" ? null : +i.value) : i.value; }; return i; }
  var widoczna = el("input", { type: "checkbox", checked: !!o.widoczna, onchange: function () { o.widoczna = widoczna.checked; } });
  box.appendChild(el("label", { "class": "ap-check mocny" }, [widoczna, " Pokaż na stronie"]));
  box.appendChild(el("div", { "class": "ap-2" }, [pole("Rodzaj", sel("typ", TYPY)), pole("Transakcja", sel("tryb", { sprzedaz: "Sprzedaż", najem: "Najem" }))]));
  box.appendChild(pole("Rynek", sel("rynek_kod", { wtorny: "Wtórny", pierwotny: "Pierwotny" })));
  box.appendChild(pole("Tytuł (po polsku)", txt("tytul"), "Puste = tytuł złoży się sam, np. „Mieszkanie, 61 m²”."));
  box.appendChild(el("div", { "class": "ap-2" }, [pole("Cena (zł)", txt("cena", { type: "number", min: 0 })), pole("Czynsz najmu (zł/mies.)", txt("czynsz", { type: "number", min: 0 }))]));
  box.appendChild(el("div", { "class": "ap-2" }, [pole("Powierzchnia (m²)", txt("powierzchnia", { type: "number", min: 0, step: "0.01" })), pole("Pokoje", txt("pokoje", { type: "number", min: 0 }))]));
  box.appendChild(el("div", { "class": "ap-2" }, [pole("Piętro (0 = parter)", txt("pietro", { type: "number", min: -1 })), pole("Liczba pięter", txt("liczba_pieter", { type: "number", min: 0 }))]));
  box.appendChild(el("div", { "class": "ap-2" }, [pole("Rok budowy", txt("rok_budowy", { type: "number" })), pole("Działka (m²)", txt("powierzchnia_dzialki", { type: "number", min: 0 }))]));
  box.appendChild(pole("Opłaty dodatkowe (zł/mies.)", txt("oplaty_dodatkowe", { type: "number", min: 0 })));
  box.appendChild(el("div", { "class": "ap-2" }, [pole("Ulica (bez numeru)", txt("ulica")), pole("Miejscowość / dzielnica", txt("miejscowosc"))]));
  var op = el("textarea", { rows: 8 }); op.value = o.opis || ""; op.oninput = function () { o.opis = op.value; };
  box.appendChild(pole("Opis (po polsku)", op));
  ["en", "uk"].forEach(function (k) {
    var t = wej(o.tytuly[k]), a = el("textarea", { rows: 4 }); a.value = o.opisy[k] || "";
    t.oninput = function () { o.tytuly[k] = t.value; }; a.oninput = function () { o.opisy[k] = a.value; };
    box.appendChild(el("details", { "class": "ap-det" }, [el("summary", { text: "Tłumaczenie " + (k === "en" ? "angielskie" : "ukraińskie") + " (opcjonalnie)" }), pole("Tytuł", t), pole("Opis", a, "Puste = strona pokaże opis po polsku z adnotacją.")]));
  });
  var lat = wej(o.okolica ? o.okolica.lat : ""), lon = wej(o.okolica ? o.okolica.lon : "");
  var upd = function () { o.okolica = lat.value && lon.value ? { lat: lat.value, lon: lon.value } : null; }; lat.oninput = upd; lon.oninput = upd;
  box.appendChild(el("details", { "class": "ap-det" }, [el("summary", { text: "Okolica na mapie (opcjonalnie)" }), el("div", { "class": "ap-2" }, [pole("Szerokość (np. 50.061)", lat), pole("Długość (np. 19.937)", lon)]), el("small", { text: "Wystarczą 3 miejsca po przecinku – to przybliżona okolica, nie dokładny adres." })]));
  box.appendChild(el("h3", { text: "Zdjęcia" }));
  var galeria = el("div", { "class": "ap-gal" });
  function rysGal() {
    galeria.innerHTML = "";
    o.zdjecia.forEach(function (z, i) {
      var ai = el("input", { type: "checkbox", checked: !!z.ai, onchange: function () { z.ai = ai.checked; } });
      galeria.appendChild(el("div", {}, [el("img", { src: C.baza + z.plik, alt: "" }), el("label", { "class": "ap-check" }, [ai, " AI"]),
        el("span", {}, [przycisk("←", function () { if (i) { o.zdjecia.splice(i - 1, 0, o.zdjecia.splice(i, 1)[0]); rysGal(); } }, "maly"), przycisk("✕", function () { o.zdjecia.splice(i, 1); rysGal(); }, "maly")])]));
    });
  }
  rysGal(); box.appendChild(galeria);
  var pl = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, onchange: function () {
    var pliki = [].slice.call(pl.files); if (!pliki.length) return; komunikat("Wgrywam " + pliki.length + "…");
    pliki.reduce(function (p, f) { return p.then(function () { return api("oferta_zdjecie", {}, f).then(function (j) { o.zdjecia.push({ plik: j.plik, ai: false }); rysGal(); }); }); }, Promise.resolve())
      .then(function () { komunikat("Zdjęcia wgrane – pamiętaj zapisać ofertę"); pl.value = ""; }).catch(function (x) { komunikat(x.message, true); });
  } });
  box.appendChild(pole("Dodaj zdjęcia", pl, "Pierwsze zdjęcie jest okładką. Zaznacz „AI”, jeśli zdjęcie zmieniono z użyciem AI."));
  var nota = el("textarea", { rows: 2 }); nota.value = o.notatka || ""; nota.oninput = function () { o.notatka = nota.value; };
  box.appendChild(pole("Notatka wewnętrzna (niewidoczna na stronie)", nota));
  box.appendChild(el("div", { "class": "ap-rzad" }, [
    przycisk("Zapisz ofertę", function () { api("oferta_zapisz", { oferta: o }).then(function (j) { komunikat("Zapisano: " + j.numer); szOferty(); }).catch(function (x) { komunikat(x.message, true); }); }, "gl"),
    o.numer ? przycisk("Usuń ofertę", function () { if (confirm("Usunąć ofertę " + o.numer + "?")) api("oferta_usun", { numer: o.numer }).then(function () { komunikat("Usunięto"); szOferty(); }); }, "uwaga") : null,
    przycisk("Wróć", szOferty)
  ]));
  otworz(o.numer ? "Oferta " + o.numer : "Nowa oferta", box);
}

/* ---------- Zapytania ---------- */
var POLA_Z = { rodzaj: "Rodzaj", sprawa: "Sprawa", nieruchomosc: "Nieruchomość", lokalizacja: "Lokalizacja", metraz: "Metraż", sytuacja: "Sytuacja", cel: "Cel", kryteria: "Kryteria", oferta: "Oferta", link: "Link", termin_zadatku: "Termin zadatku", wiadomosc: "Wiadomość", jezyk: "Język", zrodlo: "Strona" };
function szZapytania() {
  api("zapytania").then(function (j) {
    var box = el("div");
    if (!j.dane.length) box.appendChild(el("p", { "class": "ap-opis", text: "Nie ma jeszcze zapytań z formularza." }));
    j.dane.forEach(function (r) {
      var dl = el("dl"); Object.keys(POLA_Z).forEach(function (k) { if (r[k]) { dl.appendChild(el("dt", { text: POLA_Z[k] })); dl.appendChild(el("dd", { text: r[k] })); } });
      var k = el("div", { "class": "ap-zap" + (r.nowe ? " nowe" : "") }, [
        el("div", { "class": "ap-zap-g" }, [el("b", { text: r.imie }), el("small", { text: new Date(r.data).toLocaleString("pl-PL") })]),
        el("p", {}, [r.telefon ? el("a", { href: "tel:" + r.telefon, text: r.telefon }) : null, r.telefon && r.email ? " · " : "", r.email ? el("a", { href: "mailto:" + r.email, text: r.email }) : null]),
        dl,
        el("div", { "class": "ap-rzad" }, [r.nowe ? przycisk("Przeczytane", function () { api("zapytanie", { id: r.id, op: "czytaj" }).then(szZapytania); }, "maly") : null, przycisk("Usuń", function () { if (confirm("Usunąć zapytanie od: " + r.imie + "?")) api("zapytanie", { id: r.id, op: "usun" }).then(szZapytania); }, "maly uwaga")])
      ]);
      box.appendChild(k);
    });
    var n = j.dane.filter(function (r) { return r.nowe; }).length; nowe.textContent = n; nowe.hidden = !n;
    otworz("Zapytania z formularza", box);
  }).catch(function (x) { komunikat(x.message, true); });
}

/* ---------- Wszystkie teksty (każde pole w wybranym języku) ---------- */
var GRUPY = { meta: "Wyszukiwarki i udostępnianie", wspolne: "Wspólne napisy", nawigacja: "Menu", hero: "Początek strony", zasady: "Trzy zasady", pasek: "Przesuwany pasek", porownanie: "Ogłoszenie a dokumenty", uslugi: "Usługi", raport: "Raport Weryfikacyjny", krakow: "Kraków i okolice", proces: "Jak pracujemy", sprawy: "Sprawy trudne", o_nas: "O nas", motto: "Hasło", obszar: "Obszar działania", faq: "Formalności", oferty: "Nieruchomości", kontakt: "Kontakt i formularz", stopka: "Stopka", okna: "Okna prawne (RODO, AML…)", js: "Napisy w ofertach i formularzu" };
function szTeksty() {
  api("pobierz", { plik: JEZ }).then(function (j) {
    var dane = j.dane, box = el("div");
    box.appendChild(el("p", { "class": "ap-opis", html: "Wersja: <b>" + esc(C.jezyki.filter(function (x) { return x.kod === JEZ; })[0].nazwa) + "</b>. Tu są wszystkie napisy, także te niewidoczne od razu (opisy dla wyszukiwarek, komunikaty formularza, okna prawne). Zapis: przycisk na dole." }));
    var szukaj = wej("", { type: "search", placeholder: "Szukaj tekstu…" }); box.appendChild(szukaj);
    var drzewo = el("div", { "class": "ap-drzewo" }); box.appendChild(drzewo);
    function wezel(rodzic, obj, klucz, sciezka, glebokosc) {
      var v = obj[klucz];
      if (v !== null && typeof v === "object") {
        var d = el("details", { "class": "ap-g" + glebokosc }), s = el("summary", { text: glebokosc === 0 ? (GRUPY[klucz] || klucz) : (Array.isArray(obj) ? "#" + (+klucz + 1) : klucz) });
        d.appendChild(s);
        if (Array.isArray(v) && v.length) {
          d.appendChild(el("div", { "class": "ap-rzad" }, [przycisk("+ dodaj kopię ostatniego", function () { v.push(JSON.parse(JSON.stringify(v[v.length - 1]))); d.innerHTML = ""; d.appendChild(s); wypelnij(); d.open = true; }, "maly")]));
        }
        function wypelnij() {
          Object.keys(v).forEach(function (k) {
            wezel(d, v, k, sciezka ? sciezka + "." + k : k, glebokosc + 1);
          });
          if (Array.isArray(v)) d.appendChild(el("div", { "class": "ap-rzad" }, [przycisk("− usuń ostatni", function () { if (v.length > 1 && confirm("Usunąć ostatni element tej listy?")) { v.pop(); d.innerHTML = ""; d.appendChild(s); wypelnij(); d.open = true; } }, "maly uwaga")]));
        }
        wypelnij();
        rodzic.appendChild(d); return;
      }
      var etyk = Array.isArray(obj) ? "#" + (+klucz + 1) : klucz, input;
      if (typeof v === "boolean") { input = el("input", { type: "checkbox", checked: v, onchange: function () { obj[klucz] = input.checked; } }); }
      else if (typeof v === "number") { input = wej(v, { type: "number", oninput: function () { obj[klucz] = +input.value; } }); }
      else { input = el("textarea", { rows: String(v).length > 90 ? 3 : 1 }); input.value = v == null ? "" : v; input.oninput = function () { obj[klucz] = input.value; }; }
      var p = pole(etyk, input); p.dataset.szuk = (sciezka + " " + (v == null ? "" : v)).toLowerCase(); rodzic.appendChild(p);
    }
    Object.keys(dane).forEach(function (k) { if (k !== "jezyk") wezel(drzewo, dane, k, k, 0); });
    szukaj.oninput = function () {
      var q = szukaj.value.trim().toLowerCase();
      $$(".ap-pole", drzewo).forEach(function (p) { p.hidden = q && p.dataset.szuk.indexOf(q) < 0; });
      if (q) $$("details", drzewo).forEach(function (d) { d.open = !!$(".ap-pole:not([hidden])", d); });
    };
    box.appendChild(el("div", { "class": "ap-stopka" }, [przycisk("Zapisz wszystkie teksty", function () { api("zapisz", { plik: JEZ, dane: dane }).then(function () { komunikat("Zapisano"); przeladuj(); }).catch(function (x) { komunikat(x.message, true); }); }, "gl")]));
    otworz("Wszystkie teksty", box);
  }).catch(function (x) { komunikat(x.message, true); });
}

/* ---------- Historia ---------- */
var CO = { wspolne: "Dane firmy / układ / zdjęcia", pl: "Teksty – polski", en: "Teksty – angielski", uk: "Teksty – ukraiński", oferty: "Oferty" };
function szHistoria() {
  api("kopie").then(function (j) {
    var box = el("div");
    box.appendChild(el("p", { "class": "ap-opis", text: "Przed każdą zmianą strona zapisuje kopię (ostatnie 60 na każdy rodzaj). „Przywróć” wraca do stanu sprzed tej zmiany – obecny stan też zostaje w historii." }));
    if (!j.dane.length) box.appendChild(el("p", { "class": "ap-opis", text: "Historia jest pusta – pojawi się po pierwszej zmianie." }));
    j.dane.slice(0, 150).forEach(function (k) {
      box.appendChild(el("div", { "class": "ap-wiersz" }, [el("span", {}, [el("b", { text: k.kiedy }), el("br"), el("small", { text: CO[k.co] || k.co })]), przycisk("Przywróć", function () { if (confirm("Przywrócić stan z " + k.kiedy + "?")) api("przywroc", { plik: k.plik }).then(function () { komunikat("Przywrócono"); przeladuj(); }).catch(function (x) { komunikat(x.message, true); }); }, "maly")]));
    });
    otworz("Historia zmian", box);
  }).catch(function (x) { komunikat(x.message, true); });
}

/* ---------- Ustawienia ---------- */
function szUstawienia() {
  api("ustawienia").then(function (j) {
    var box = el("div");
    var idx = el("input", { type: "checkbox", checked: j.indeksowanie });
    box.appendChild(el("h3", { text: "Widoczność w Google" }));
    box.appendChild(el("label", { "class": "ap-check mocny" }, [idx, " Strona publiczna (Google może ją pokazywać)"]));
    box.appendChild(el("p", { "class": "ap-opis", text: "Włącz dopiero po rejestracji firmy i uzupełnieniu danych firmy. Do tego czasu wyszukiwarki dostają zakaz indeksowania." }));
    var mies = wej(j.przechowywanie_miesiace, { type: "number", min: 1, max: 60 });
    box.appendChild(pole("Ile miesięcy przechowywać zapytania z formularza", mies, "Starsze usuwają się same (RODO). Wpisz to samo w „Dane firmy” → okres przechowywania."));
    box.appendChild(przycisk("Zapisz ustawienia", function () { api("ustawienia", { indeksowanie: idx.checked ? 1 : 0, przechowywanie_miesiace: +mies.value }).then(function () { komunikat("Zapisano"); }).catch(function (x) { komunikat(x.message, true); }); }, "gl"));
    box.appendChild(el("h3", { text: "Zmiana hasła" }));
    var s = wej("", { type: "password", autocomplete: "current-password" }), n = wej("", { type: "password", autocomplete: "new-password" });
    box.appendChild(pole("Obecne hasło", s)); box.appendChild(pole("Nowe hasło (min. 10 znaków)", n));
    box.appendChild(przycisk("Zmień hasło", function () { api("haslo", { stare: s.value, nowe: n.value }).then(function () { komunikat("Hasło zmienione"); s.value = n.value = ""; }).catch(function (x) { komunikat(x.message, true); }); }));
    box.appendChild(el("h3", { text: "Kopia danych" }));
    box.appendChild(el("p", { "class": "ap-opis", text: "Plik ze wszystkimi tekstami, danymi firmy, ofertami i zapytaniami. Warto pobrać raz w miesiącu i trzymać u siebie." }));
    box.appendChild(el("a", { "class": "ap-btn", href: C.api + "?a=eksport&t=" + encodeURIComponent(C.token), text: "Pobierz kopię danych" }));
    box.appendChild(el("h3", { text: "Konto" }));
    box.appendChild(przycisk("Wyloguj", function () { api("wyloguj").then(function () { location.href = C.baza; }); }, "uwaga"));
    otworz("Ustawienia", box);
  }).catch(function (x) { komunikat(x.message, true); });
}

/* ---------- Pomoc ---------- */
function szPomoc() {
  otworz("Jak edytować", el("div", { "class": "ap-pomoc", html:
    "<p><b>Tekst:</b> kliknij dowolny tekst na stronie (podświetla się złotą ramką), popraw i naciśnij <b>Enter</b> albo kliknij obok. <b>Esc</b> anuluje.</p>" +
    "<p><b>Listy</b> (usługi, pytania, karty, kroki, miejscowości…): najedź na element – w jego rogu pojawią się przyciski <b>↑ ↓</b> (kolejność), <b>⧉</b> (dodaj podobny pod spodem, potem popraw jego teksty) i <b>✕</b> (usuń).</p>" +
    "<p><b>Zdjęcie:</b> kliknij zdjęcie na stronie.</p>" +
    "<p><b>Inny język:</b> przełącz PL / EN / UA na dole. Każdy język edytujesz osobno.</p>" +
    "<p><b>Niewidoczne napisy</b> (opisy dla Google, komunikaty formularza, okna RODO): „Wszystkie teksty”.</p>" +
    "<p><b>Zapis specjalny w tekstach:</b><br><code>**słowa**</code> – w tytułach kursywa w złocie<br><code>==słowa==</code> – podkreślenie (w ilustracji dokumentów)<br><code>[tekst](#kontakt)</code> – link do części strony<br><code>[tekst](okno:rodo)</code> – przycisk otwierający okno RODO (też aml, cookies, nota)<br><code>[[telefon]]</code> – dane firmy: telefon, email, adres, nip, regon, nazwa_pelna, stawka, cena_raportu, polisy, rok</p>" +
    "<p><b>Pomyłka?</b> „Historia” przywraca każdy wcześniejszy stan.</p>" +
    "<p><b>Podgląd:</b> przycisk „Edycja: wł.” przełącza na zwykłe działanie strony (linki, formularz).</p>" }));
}
if (location.hash === "#panel") { history.replaceState(null, "", location.pathname); try { if (!localStorage.getItem("ap-pomoc")) { localStorage.setItem("ap-pomoc", "1"); setTimeout(szPomoc, 500); } } catch (e) {} }
})();
