<?php
require __DIR__ . '/rdzen.php';
$w = wspolne(); $t = czytaj('pl');
header('Content-Type: application/manifest+json; charset=utf-8');
echo json_encode([
    'name' => $w['firma']['marka'], 'short_name' => $w['firma']['marka'], 'description' => $t['meta']['og_opis'],
    'lang' => 'pl', 'start_url' => baza(), 'scope' => baza(), 'display' => 'standalone',
    'background_color' => '#0A0A0B', 'theme_color' => '#0A0A0B',
    'icons' => [
        ['src' => st('img/icon-192.png'), 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'],
        ['src' => st('img/icon-512.png'), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'],
        ['src' => st('img/icon-maskable-512.png'), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'],
    ],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
