# AM Nieruchomości – strona www

Strona biura nieruchomości (Kraków i okolice) w trzech językach: polskim, angielskim i ukraińskim.

- Treść: `zrodla/tresc/*.json` (jeden plik na język, dane firmy i układ w `wspolne.json`).
- Wygląd: szablony Django w `zrodla/szablony/`, CSS, JS, zdjęcia i czcionki w `zrodla/statyczne/`.
- Budowanie: `pip install -r zrodla/requirements.txt`, potem `python zbuduj.py`.
  Wynik (`index.html`, `en/`, `uk/`, `static/`) serwuje GitHub Pages. Nie edytuj go ręcznie.

Strona przechodzi do programu Moja Agencja (panel „Strona www”). Opis przeniesienia:
[docs/PRZEKAZANIE-MOJA-AGENCJA.md](docs/PRZEKAZANIE-MOJA-AGENCJA.md).

## Wersja na zwykły hosting (PHP, panel edycji na stronie)

`python zbuduj_hosting.py` składa `dist/am-nieruchomosci-hosting.zip`: stronę w PHP (bez bazy danych),
która renderuje się z plików `dane/*.json.php` i ma panel edycji na żywo (`/panel/`).
Kod: katalog `hosting/` (szablony PHP odpowiadają szablonom Django 1:1, CSS i JS są wspólne).
Hasło do panelu skrypt losuje przy budowaniu i wypisuje na końcu (albo `--haslo "…"`); nie trafia do repozytorium.
Instrukcja wgrania: `hosting/INSTRUKCJA.txt` (jest też w ZIP-ie).
Po wgraniu treść żyje na serwerze; pliki `zrodla/tresc/*.json` to tylko treść startowa.
