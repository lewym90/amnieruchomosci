"""Składa wersję strony do wgrania na zwykły hosting (PHP, bez bazy danych).

    python zbuduj_hosting.py                 # nowe losowe hasło do panelu
    python zbuduj_hosting.py --haslo "…"     # własne hasło (min. 10 znaków)

Wynik: dist/am-nieruchomosci-hosting.zip (i rozpakowany katalog dist/hosting/).
Zawartość ZIP-a wgrywa się do katalogu domeny (np. public_html). Treść startowa
pochodzi z zrodla/tresc/*.json; potem żyje już na serwerze i zmienia się w panelu
(adres-strony/panel/). Hasło do panelu skrypt wypisuje na końcu – nie trafia do repozytorium.
"""

import json
import secrets
import shutil
import string
import subprocess
import sys
import zipfile
from pathlib import Path

KAT = Path(__file__).resolve().parent
ZRODLA = KAT / "zrodla"
CEL = KAT / "dist" / "hosting"
ZIP = KAT / "dist" / "am-nieruchomosci-hosting.zip"
STRAZ = "<?php http_response_code(404); exit; ?>\n"


def haslo_losowe():
    znaki = string.ascii_letters + string.digits
    znaki = "".join(c for c in znaki if c not in "Il1O0o")
    return "-".join("".join(secrets.choice(znaki) for _ in range(5)) for _ in range(3))


def main():
    haslo = None
    if "--haslo" in sys.argv:
        haslo = sys.argv[sys.argv.index("--haslo") + 1]
        if len(haslo) < 10:
            sys.exit("Hasło musi mieć co najmniej 10 znaków.")
    haslo = haslo or haslo_losowe()

    if CEL.exists():
        shutil.rmtree(CEL)
    shutil.copytree(KAT / "hosting", CEL)
    shutil.copytree(ZRODLA / "statyczne", CEL / "static")
    shutil.copy(ZRODLA / "szablony" / "strona" / "sekcje" / "_fasada.html", CEL / "szablony" / "sekcje" / "_fasada.html")
    for k in ("strona", "oferty"):
        (CEL / "uploads" / k).mkdir(parents=True, exist_ok=True)
        (CEL / "uploads" / k / "index.html").write_text("", encoding="utf-8")

    dane = CEL / "dane"
    dane.mkdir(exist_ok=True)
    for nazwa in ("wspolne", "pl", "en", "uk"):
        tresc = json.loads((ZRODLA / "tresc" / f"{nazwa}.json").read_text(encoding="utf-8"))
        (dane / f"{nazwa}.json.php").write_text(STRAZ + json.dumps(tresc, ensure_ascii=False, indent=1), encoding="utf-8")
    (dane / "oferty.json.php").write_text(STRAZ + json.dumps({"oferty": [], "statystyki": {"transakcje_w_roku": []}, "licznik": 0}), encoding="utf-8")
    hash_ = subprocess.run(["php", "-r", "echo password_hash($argv[1], PASSWORD_DEFAULT);", haslo], capture_output=True, text=True, check=True).stdout
    (dane / "haslo.json.php").write_text(STRAZ + json.dumps({"hash": hash_}), encoding="utf-8")

    for p in CEL.rglob("*.php"):
        wynik = subprocess.run(["php", "-l", str(p)], capture_output=True, text=True)
        if wynik.returncode:
            sys.exit(wynik.stdout + wynik.stderr)

    if ZIP.exists():
        ZIP.unlink()
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(CEL.rglob("*")):
            if p.is_file():
                z.write(p, p.relative_to(CEL).as_posix())
    print(f"{ZIP.relative_to(KAT)}: {ZIP.stat().st_size // 1024} KB")
    print(f"hasło do panelu: {haslo}")


if __name__ == "__main__":
    main()
