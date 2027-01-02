/* Wygląd mapy: światło i barwy w jednym miejscu. „wieczor” jest na stronie (decyzja autora 2.01.2027), „onyks” to wersja dzienna w zapasie (opcja `styl` silnika).
   az, el: kierunek i wysokość słońca; sk, ni: siła słońca i nieba; tlo: kolor mgły; lam: światła miasta (0 = dzień); of: budynki z ofertami.
   C: 0 bruk miasta, 1 trawa, 2 las, 3 pola, 4-5 tynki, 6 dach ciemny, 7 dach z dachówki, 8-9 korony drzew, 10 woda, 11 ulice, 12 kreski na krawędziach, 13 niebo w górze.
   G: nasycenie, kontrast, naświetlenie, blask głównych ulic. K: gdzie gaśnie światło sceny (początek i koniec w odległościach kamery, ile zostaje).
   U: krycie ulic i kresek. F: poświata, odbicia w wodzie, winieta. */
export const STYLE = {
  onyks: { az: 250, el: 17, sk: [3.95, 3.05, 2.02], ni: [.290, .305, .325], tlo: [.039, .039, .042], lam: 0., of: [1.0, .68, .20],
    C: [[.047, .053, .060], [.038, .074, .046], [.018, .042, .028], [.044, .060, .042], [.760, .695, .590], [.690, .615, .505], [.520, .475, .405], [.455, .370, .270], [.026, .056, .036], [.058, .100, .058], [.008, .012, .015], [.82, .61, .31], [.96, .76, .42], [.045, .043, .042]], G: [.95, .06, 1., .50], K: [1.5, 4.4, .28], U: [.78, .34] },
  wieczor: { az: 292, el: 22, sk: [.30, .29, .32], ni: [.205, .262, .375], tlo: [.040, .041, .046], lam: 1., of: [.85, .60, .32],
    C: [[.150, .142, .132], [.098, .120, .080], [.050, .070, .052], [.112, .118, .088], [.560, .500, .420], [.480, .420, .345], [.128, .132, .146], [.205, .125, .088], [.056, .086, .056], [.108, .138, .080], [.014, .028, .048], [1., .56, .20], [.98, .74, .38], [.045, .060, .100]], G: [1.04, .05, 1.35, .60], K: [2.3, 7., .42], U: [.90, .22], F: [.66, 1.15, .22] },
};
