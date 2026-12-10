<?php
/* Oferty dla strony (ten sam format co /publiczne/oferty.json w Mojej Agencji). */
require __DIR__ . '/rdzen.php';
$o = czytaj('oferty', ['oferty' => [], 'statystyki' => ['transakcje_w_roku' => []]]);
$widoczne = array_values(array_filter($o['oferty'], function ($x) { return !empty($x['widoczna']); }));
$wynik = [];
foreach ($widoczne as $x) {
    unset($x['widoczna'], $x['notatka']);
    foreach ($x['zdjecia'] ?? [] as $i => $z) $x['zdjecia'][$i]['url'] = baza() . $z['plik'];
    $wynik[] = $x;
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache');
echo json_encode(['wlaczona' => true, 'oferty' => $wynik, 'statystyki' => $o['statystyki'] ?? ['transakcje_w_roku' => []]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
