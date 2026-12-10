<?php
/* Renderowanie strony z danych. Wołane przez index.php, en/index.php, uk/index.php. */
require_once __DIR__ . '/rdzen.php';

/* pomocniki szablonów: T = treść języka, P = pola firmy, ED = tryb edycji */
function t(string $p) { return wez($GLOBALS['T'], $p); }
function tx(string $p): string { return tekst(t($p), $GLOBALS['P']); }          // tekst z lekkim zapisem
function hx(string $p): string { return h(t($p)); }                              // zwykły tekst
function ed(string $p): string { return $GLOBALS['ED'] ? ' data-e="' . h($p) . '"' : ''; }           // pole edytowalne
function el(string $p): string { return $GLOBALS['ED'] ? ' data-el="' . h($p) . '"' : ''; }          // element listy
function li(string $p): string { return $GLOBALS['ED'] ? ' data-lista="' . h($p) . '"' : ''; }       // lista
function sek(string $s): string { return $GLOBALS['ED'] ? ' data-sekcja="' . h($s) . '"' : ''; }     // sekcja

function pokaz_strone(string $jezyk): void {
    $w = wspolne();
    $kody = array_column($w['jezyki'], 'kod');
    if (!in_array($jezyk, $kody, true)) $jezyk = $kody[0];
    $t = czytaj($jezyk);
    if (!$t) { http_response_code(500); echo 'Brak treści strony.'; return; }
    $ed = zalogowany();

    $GLOBALS['T'] = $t; $GLOBALS['W'] = $w; $GLOBALS['ED'] = $ed;
    $pola = pola_firmy($w, $t);
    $GLOBALS['P'] = $pola;

    $adres = adres_strony();
    $jezyki = [];
    foreach ($w['jezyki'] as $j) { $j['adres'] = $adres . $j['sciezka']; $j['href'] = baza() . $j['sciezka']; $jezyki[] = $j; }
    $biezacy = $jezyki[array_search($jezyk, $kody, true)];
    $obrazy = obrazy($w);
    $f = $t['kontakt']['formularz'];
    $mapa = function ($l) { $o = []; foreach ($l as $x) $o[$x['wartosc']] = $x['tekst']; return $o; };
    $dane_js = [
        'jezyk' => $jezyk,
        'program' => ['oferty' => baza() . 'oferty.php', 'zapytania' => baza() . 'zapytanie.php'],
        'email' => $w['firma']['email'],
        'teksty' => $t['js'],
        'formularz' => ['sprawy' => $mapa($f['sprawy']), 'rodzaje' => $mapa($f['rodzaje']), 'sytuacje' => $mapa($f['sytuacje']), 'cele' => $mapa($f['cele'])],
        'raport' => ['wiecej' => $t['raport']['przycisk_wiecej'], 'zwin' => $t['raport']['przycisk_zwin']],
        'uslugi_licznik' => $t['uslugi']['licznik'],
    ];
    $indeksowanie = !empty($w['strona']['indeksowanie']);
    $wersja = wersja();

    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    if (!$indeksowanie) header('X-Robots-Tag: noindex, nofollow');
    if ($ed) header('Cache-Control: no-store');
    include KAT . '/szablony/glowna.php';
}
