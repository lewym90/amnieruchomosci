<?php
/* Formularz kontaktowy strony: zapisuje zapytanie (widoczne w panelu) i wysyła e-mail do biura.
   Kontrakt jak w docs/PRZEKAZANIE-MOJA-AGENCJA.md, sekcja 7. */
require __DIR__ . '/rdzen.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function odpowiedz(int $kod, array $d): void { http_response_code($kod); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Allow: POST'); odpowiedz(405, ['blad' => 'Tylko POST']); }
$z = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($z)) odpowiedz(400, ['bledy' => ['_' => 'Nieprawidłowe dane']]);

// pułapka na boty: odpowiadamy „ok”, ale nic nie zapisujemy
if (!empty($z['strona_www']) || (int)($z['czas_wypelniania_ms'] ?? 0) < 3000) odpowiedz(201, ['ok' => true]);

// limit: 5 zapytań na godzinę z jednego adresu
$ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . 'am');
$lim = czytaj('limity_zapytan', []);
$teraz = time();
foreach ($lim as $k => $v) { $lim[$k] = array_values(array_filter($v, function ($t) use ($teraz) { return $t > $teraz - 3600; })); if (!$lim[$k]) unset($lim[$k]); }
if (count($lim[$ip] ?? []) >= 5) odpowiedz(429, ['blad' => 'Za dużo zapytań. Prosimy spróbować za godzinę.']);

$dl = ['imie' => 80, 'telefon' => 30, 'email' => 120];
$bledy = [];
$s = function ($k, $max = 1200) use ($z) { return mb_substr(trim((string)($z[$k] ?? '')), 0, $max); };
$imie = $s('imie', 80); $telefon = $s('telefon', 30); $email = $s('email', 120);
if ($imie === '') $bledy['imie'] = 'Wymagane';
if ($telefon === '' && $email === '') $bledy['telefon'] = 'Telefon albo e-mail';
if ($telefon !== '' && strlen(preg_replace('/\D/', '', $telefon)) < 9) $bledy['telefon'] = 'Co najmniej 9 cyfr';
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $bledy['email'] = 'Nieprawidłowy adres';
if (($z['zgoda'] ?? false) !== true) $bledy['zgoda'] = 'Wymagana zgoda';
if ($bledy) odpowiedz(400, ['bledy' => $bledy]);

$pola = ['rodzaj', 'jezyk', 'sprawa', 'nieruchomosc', 'lokalizacja', 'metraz', 'sytuacja', 'wiadomosc', 'cel', 'kryteria', 'oferta', 'link', 'termin_zadatku', 'temat', 'zrodlo', 'zgoda_tekst'];
$rek = ['id' => bin2hex(random_bytes(6)), 'data' => date('c'), 'imie' => $imie, 'telefon' => $telefon, 'email' => $email, 'nowe' => true];
foreach ($pola as $p) { $v = $s($p, 1200); if ($v !== '') $rek[$p] = $v; }

$lista = czytaj('zapytania', []);
$miesiace = (int)(czytaj('ustawienia', [])['przechowywanie_miesiace'] ?? 12);
$granica = strtotime("-$miesiace months");
$lista = array_values(array_filter($lista, function ($r) use ($granica) { return strtotime($r['data']) > $granica; }));
array_unshift($lista, $rek);
zapisz('zapytania', $lista, false);
$lim[$ip][] = $teraz;
zapisz('limity_zapytan', $lim, false);

// powiadomienie e-mail do biura (gdy adres jest w danych firmy)
$w = wspolne();
if (!empty($w['firma']['email']) && function_exists('mail')) {
    $linie = [];
    foreach ($rek as $k => $v) if (!in_array($k, ['id', 'nowe'], true)) $linie[] = "$k: $v";
    $temat = '=?UTF-8?B?' . base64_encode($rek['temat'] ?? 'Nowe zapytanie ze strony') . '?=';
    $host = preg_replace('/[^a-z0-9.\-]/i', '', $_SERVER['HTTP_HOST'] ?? 'localhost');
    $nagl = "Content-Type: text/plain; charset=UTF-8\r\nFrom: strona@$host";
    if ($email !== '') $nagl .= "\r\nReply-To: " . str_replace(["\r", "\n"], '', $email);
    @mail($w['firma']['email'], $temat, implode("\n", $linie) . "\n\nWszystkie zapytania: panel strony → Zapytania.", $nagl);
}
odpowiedz(201, ['ok' => true]);
