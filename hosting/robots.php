<?php
require __DIR__ . '/rdzen.php';
$w = wspolne();
header('Content-Type: text/plain; charset=utf-8');
if (empty($w['strona']['indeksowanie'])) { echo "User-agent: *\nDisallow: /\n"; exit; }
echo "User-agent: *\nDisallow: /panel/\nDisallow: /api.php\nAllow: /\n";
