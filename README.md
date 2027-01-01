# AM Nieruchomości – strona www

Strona biura nieruchomości (Kraków i okolice) w trzech językach: polskim, angielskim i ukraińskim.

- Treść: `zrodla/tresc/*.json` (jeden plik na język, dane firmy i układ w `wspolne.json`).
- Poradniki: `zrodla/poradniki/pl/*.md`, dzielnice: `zrodla/dzielnice/pl.json`.
- Oferty przykładowe (zmyślone): folder `zrodla/przyklady/`, wyłącznik `oferty_przykladowe` w `zrodla/tresc/wspolne.json`.
- Poradniki i strony dzielnic są gotowe, ale schowane do startu biura: przełączniki `podstrony` w `zrodla/tresc/wspolne.json`.
- Mapa 3D: [docs/MAPA-3D.md](docs/MAPA-3D.md), wyłącznik w `wspolne.json` → `mapa.wlaczona`.
- Wygląd: szablony Django w `zrodla/szablony/`, CSS, JS, zdjęcia i czcionki w `zrodla/statyczne/`.
- Budowanie: `pip install -r zrodla/requirements.txt`, potem `python zbuduj.py`.
- Podgląd całej strony w jednym pliku, bez publikowania: `python narzedzia/podglad.py` → `dist/Podglad-strony-AM.html` (tylko polska wersja, mapa bez dalszych okolic).
  Wynik (`index.html`, `uslugi/`, `poradniki/`, `obszar/`, `en/`, `uk/`, `static/`) serwuje GitHub Pages. Nie edytuj go ręcznie.

Strona przechodzi do programu Moja Agencja (panel „Strona www”). Opis przeniesienia:
[docs/PRZEKAZANIE-MOJA-AGENCJA.md](docs/PRZEKAZANIE-MOJA-AGENCJA.md).
