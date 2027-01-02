# Mapa 3D Krakowa i czterech powiatów

Sekcja `mapa` na stronie głównej: oferty na konkretnych budynkach, pięć warstw (zabytki, powódź,
strefa lotniska, osuwiska i wyrobiska, wysokie napięcie), sprawdzanie dowolnego punktu i wybór miejsca
z panelu „Gdzie działamy”. Własny silnik, bez Google Maps, bez kluczy
i bez opłat. Wszystkie pliki leżą na serwerze strony.

## Jak wyłączyć mapę (powrót do zwykłych ofert)

W `zrodla/tresc/wspolne.json` ustawić `"mapa": {"wlaczona": false}` i uruchomić `python zbuduj.py`.
Wracają wtedy sekcje: zwykła lista ofert, „Kraków i okolice” z sześcioma kartami i „Obszar działania”.
Nic się nie kasuje: `true` włącza mapę z powrotem. Cała strona sprzed mapy jest w gałęzi
`wersja-bez-mapy`.

Pojedyncze pozycje w `uklad` mogą mieć `"gdy_mapa": true` (tylko z mapą) albo `false` (tylko bez mapy).

## Sterowanie (1.01.2027)

- **Palcami**: jeden przesuwa, dwa przybliżają i obracają, dwa prowadzone razem w górę lub w dół pochylają.
  Dwa stuknięcia przybliżają to miejsce, drugie przytrzymane i ruch w pionie to lupa jedną ręką.
- **Myszką**: przeciąganie przesuwa, kółko przybliża miejsce pod kursorem, prawy przycisk obraca.
- **Stuknięcie** w dowolne miejsce pokazuje, w jakich strefach leży. Przyciski + i − działają na zaznaczone miejsce.
- Gdy strona właśnie się przewija, palec i kółko przewijają ją dalej, żeby nikt nie utknął na mapie.
- Włączenie warstwy nie zabiera z wybranego miejsca. Gdy w kadrze nic z niej nie ma, mapa tylko się oddala do najbliższej strefy.
- Nic nie może leżeć nad mapą i zabierać dotknięć: obraz startowy `.mapa-plakat` ma `pointer-events: none`.

## Złoty wieczór (2.01.2027)

Decyzja autora: wersja 4 „Złoty wieczór”, czyli Kraków po zmierzchu w czerni i złocie, oraz jeden duży przycisk pod mapą. Na mapie są tylko
ceny, nazwy miejsc i małe przyciski. Napis stoi nad nią, a przyciski warstw, opisy i wybrana oferta pod nią.

- **Wygląd w jednym miejscu**: `zrodla/mapa/style.js`. Na stronie jest `wieczor`. W zapasie zostaje dzienny `onyks` (opcja `styl` silnika).
- **Otwarcie** (raz na wizytę): nisko nad Wisłą z widokiem na Wawel, światła zapalają się falą od Rynku (`zaswiec()`, `uWl`), potem kamera wznosi się do ofert
  (`NISKO`, `wstep` w `strona.js`). Dotknięcie mapy przerywa przelot. Przy `prefers-reduced-motion` mapa od razu pokazuje oferty.
- **Latarnie** stoją wzdłuż ulic i alejek z OpenStreetMap w stałych odstępach (`ulice()` w `kafel.js`). Najpierw rysują plamy światła na mapie z góry (`uLampy`, razem z `cienie()`),
  a z niej biorą światło ziemia, fasady i drzewa.
- **Budynki** mają rodzaj (0 dom, 1 kamienica, 2 blok, 3 biurowiec, 4 garaż, 5 hala, 6 kościół, 7 zabytek), od którego zależą okna, sklepy na parterze i podświetlenie.
- **Dachy** są policzone z obrysów (CGAL, `dane-skrypty/dachy.py`, `dach.cpp`, `licz.py`, `zapisz.py` → `dane/x_i_j.bin`): ściany przy sąsiedzie pionowe, połacie od ulicy i podwórka.
  To przybliżenie, nie pomiar. Mówi o tym podpis pod mapą.
- **Ziemia i drzewa**: zdjęcia satelitarne Copernicus Sentinel-2 z lat 2025–2026 (`zloz.py`, `kafle_z.py` → `dane/z_i_j.webp`, `ziemia.webp`; drzewa w mieście `drzewa.py` → `dane/d_i_j.bin`).
- **Obraz końcowy** (`obraz()`): kadr z wygładzonymi krawędziami, poświata i odbicia świateł w wodzie. Kanał alfa kadru oznacza, gdzie jest woda.
- **Płynność**: dalekie kafle wczytują się lżejsze (`lekki`) i są podmieniane z bliska. Gdy klatki trwają za długo, `jakosc()` zmniejsza liczbę próbek, potem rozdzielczość w ruchu. W spoczynku obraz jest zawsze ostry.
- Włączona warstwa gasi miasto do szarości (`uPrzyg`), wybrana oferta przygasza otoczenie (`uSnop`) i dostaje złoty krąg na ziemi. Z daleka sąsiednie ceny łączą się w plakietkę „5 ofert”.
- `obejmij()` dobiera widok startowy tak, żeby zmieściły się w nim wszystkie oferty ze swoimi cenami.
- Ten sam silnik działa na stronie głównej, na stronie „Oferty” i na stronie każdej oferty (`strona.js`, `silnik()`).

## Gdzie co zmienić

| Co | Gdzie |
|---|---|
| Teksty, legendy, źródła | `zrodla/tresc/*.json` → `mapa` |
| Układ sekcji | `zrodla/szablony/strona/sekcje/mapa.html` |
| Wygląd przycisków, kart i nazw | `strona.css`, część „mapa 3D” |
| Widoki startowe i widoki warstw | `strona.js`, `widokOfert`, `WIDOK`, `WIDOK_TEL` |
| Światło i kolory miasta | `zrodla/mapa/style.js` |
| Kolory warstw, wygląd fasad, ulic i drzew | `zrodla/mapa/mapa.js`, shadery na górze pliku |
| Obraz widoczny przed wczytaniem | `zrodla/statyczne/strona/mapa/plakat*.webp` |

Po zmianie w `zrodla/mapa/*.js`: `cd zrodla/mapa && npm install && npm run build`, potem `python zbuduj.py`.

## Oferty na mapie

Oferta trafia na mapę, gdy ma współrzędne (kontrakt w `PRZEKAZANIE-MOJA-AGENCJA.md`):

- `lat`, `lon`: punkt w środku budynku (WGS 84, 6 miejsc po przecinku). Mapa podświetla budynek, w którym leży punkt.
- `obrys` (opcjonalnie): lista `[x, y]` w metrach od punktu, x na wschód, y na północ. Dla budynku, którego
  jeszcze nie ma na mapie. Razem z `wysokosc` (metry, domyślnie 9).

Mapa pokazuje dokładny budynek (decyzja z 31.12.2026). Umowa pośrednictwa powinna zawierać zgodę właściciela
na podanie dokładnego położenia. Oferta bez `lat` i `lon` jest tylko na liście.

## Oferty przykładowe (zmyślone) i jak je usunąć

Pięć zmyślonych ofert leży w całości w folderze `zrodla/przyklady/` (`oferty.json` i `zdjecia/`). Budynki stoją
na miejskich placach i łąkach, gdzie naprawdę nic nie ma, a ulice nie istnieją, więc nie trafiają na niczyją nieruchomość.

Usunięcie: `zrodla/tresc/wspolne.json` → `"oferty_przykladowe": {"wlaczone": false}` i `python zbuduj.py`.
Na stałe: skasować folder `zrodla/przyklady/` i zbudować stronę. Znikają ceny na mapie, strona „Oferty” i strony wszystkich pięciu nieruchomości,
a pod mapą wraca zaproszenie do zostawienia kryteriów. Znikają też same, gdy w `zrodla/oferty/oferty.json` jest pierwsza prawdziwa oferta.
Strony przykładów mają na stałe `noindex`, także po włączeniu strony w Google.

## Źródła danych

| Dane | Źródło | Stan |
|---|---|---|
| Budynki, drogi, woda, zieleń, granice | OpenStreetMap (ODbL, wymagany podpis © autorzy OpenStreetMap) | grudzień 2026 |
| Wysokości budynków | GUGiK BDOT10k przez EUBUCCO (ODbL) | EUBUCCO 0.2 |
| Rzeźba terenu | Mapterhorn (numeryczny model terenu GUGiK) | 2026 |
| Zieleń, pokrycie terenu, drzewa w mieście | Copernicus Sentinel-2, mediana pięciu bezchmurnych dni (wymagany podpis) | 2025–2026 |
| Alejki w parkach, rodzaje budynków | OpenStreetMap przez Overture Maps | grudzień 2026 |
| Powódź: 1%, 0,2%, zniszczenie wału | Wody Polskie, mapy zagrożenia powodziowego (WFS) | wersja 7.09.2022 |
| Rejestr zabytków, zasięg kopalni soli w Wieliczce (wpis A-580) | Narodowy Instytut Dziedzictwa | pobrano w grudniu 2026 |
| Osuwiska (12 156) i tereny zagrożone ruchami ziemi (13 346) | Państwowy Instytut Geologiczny, SOPO, usługa pobierania INSPIRE (WFS) | pobrano 1.01.2027 |
| Linie 110, 220 i 400 kV ze słupami | OpenStreetMap | grudzień 2026 |
| Obszar ograniczonego użytkowania | uchwała nr XXXII/470/09 Sejmiku Województwa Małopolskiego z 25.05.2009, załącznik ze współrzędnymi | obowiązuje |

Świadomie nie ma: gminnej ewidencji zabytków, granic parków kulturowych, planów miejscowych i granic wyrobisk w Bochni
(w rejestrze zabytków nie ma ich obrysu, na mapie jest tylko położenie kopalni).
Urzędowe dane nie były dostępne w postaci, którą da się pokazać bez błędów. Opisy mówią o tym wprost.

Raz w roku warto odświeżyć dane i daty w podpisach źródeł. Mapa jest poglądowa: w raporcie zawsze sprawdza się
źródło z dnia sprawdzenia.

## Technika w skrócie

three.js (budowany do jednego pliku `mapa.js`), kafle 2 × 2 km (`dane/i_j.bin`) i pola warstw (`dane/<warstwa>_i_j.bin`:
odległość każdego punktu od granicy strefy, dlatego brzeg jest gładki przy każdym zbliżeniu; `dane/<warstwa>.bin` to widok z daleka),
skompresowane gzipem, wczytywane w miarę potrzeby w osobnym wątku (`kafel.js`). Skrypty, które robią te dane, leżą w `zrodla/mapa/dane-skrypty/`. Układ współrzędnych: metry
od Rynku Głównego (odwzorowanie poprzeczne Merkatora, 50,0617° N, 19,9373° E). Gdy przeglądarka nie ma WebGL 2,
zostaje obraz, a przyciski dalej pokazują opisy. `prefers-reduced-motion` wyłącza obrót i przeloty.
Strony dzielnic (`obszar/…`) używają obrazów z tej samej mapy i liczb policzonych z tych samych danych.
