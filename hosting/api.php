<?php
/* Panel edycji: wszystkie zapisy. Każde wywołanie wymaga zalogowania i tokenu (X-Token). */
require __DIR__ . '/rdzen.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function ok(array $d = []): void { echo json_encode(['ok' => true] + $d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
function blad(string $m, int $kod = 400): void { http_response_code($kod); echo json_encode(['ok' => false, 'blad' => $m], JSON_UNESCAPED_UNICODE); exit; }

if (!zalogowany()) blad('Sesja wygasła. Proszę zalogować się ponownie.', 401);
$a = $_GET['a'] ?? '';
if ($a === 'eksport') {   // kopia wszystkich danych do pobrania (link w panelu)
    if (!hash_equals(token(), (string)($_GET['t'] ?? ''))) blad('Brak uprawnień', 403);
    $wszystko = [];
    foreach (['wspolne', 'pl', 'en', 'uk', 'oferty', 'zapytania', 'ustawienia'] as $n) $wszystko[$n] = czytaj($n);
    header('Content-Disposition: attachment; filename="am-nieruchomosci-dane-' . date('Y-m-d') . '.json"');
    echo json_encode($wszystko, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') blad('Tylko POST', 405);
if (!hash_equals(token(), (string)($_SERVER['HTTP_X_TOKEN'] ?? ''))) blad('Brak uprawnień (odśwież stronę)', 403);

$wej = $_POST ?: (json_decode(file_get_contents('php://input') ?: '', true) ?: []);
$w = wspolne();
$kody = array_column($w['jezyki'], 'kod');
$jezyk = in_array($wej['jezyk'] ?? '', $kody, true) ? $wej['jezyk'] : 'pl';

function plik_ok(string $p): string {
    if (!in_array($p, ['wspolne', 'pl', 'en', 'uk'], true)) blad('Nieznany plik');
    return $p;
}

/* zdjęcie: sprawdzenie, zmniejszenie (jeśli serwer ma GD), zapis pod losową nazwą */
function wgraj_zdjecie(string $pole, string $katalog, int $max = 2000): array {
    if (empty($_FILES[$pole]) || $_FILES[$pole]['error'] !== UPLOAD_ERR_OK) blad('Nie udało się wgrać pliku (może jest za duży?).');
    $tmp = $_FILES[$pole]['tmp_name'];
    $info = @getimagesize($tmp);
    $typy = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'];
    if (!$info || !isset($typy[$info[2]])) blad('To nie jest zdjęcie JPG, PNG ani WebP.');
    [$sz, $wy] = $info;
    $ext = $typy[$info[2]];
    $kat = KAT . '/uploads/' . $katalog;
    if (!is_dir($kat)) mkdir($kat, 0755, true);
    $nazwa = date('Ymd') . '-' . bin2hex(random_bytes(6));
    $cel = "$kat/$nazwa";
    $zrobione = false;
    if (function_exists('imagecreatetruecolor') && ($sz > $max || $wy > $max || $ext !== 'webp')) {
        $src = $ext === 'jpg' ? @imagecreatefromjpeg($tmp) : ($ext === 'png' ? @imagecreatefrompng($tmp) : (function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmp) : false));
        if ($src) {
            if ($ext === 'jpg' && function_exists('exif_read_data')) {   // obrót z telefonu
                $o = @exif_read_data($tmp)['Orientation'] ?? 1;
                if ($o == 3) $src = imagerotate($src, 180, 0); elseif ($o == 6) $src = imagerotate($src, -90, 0); elseif ($o == 8) $src = imagerotate($src, 90, 0);
                $sz = imagesx($src); $wy = imagesy($src);
            }
            $k = min(1, $max / max($sz, $wy));
            $ns = (int)round($sz * $k); $nw = (int)round($wy * $k);
            $dst = imagecreatetruecolor($ns, $nw);
            imagealphablending($dst, false); imagesavealpha($dst, true);
            imagecopyresampled($dst, $src, 0, 0, 0, 0, $ns, $nw, $sz, $wy);
            if (function_exists('imagewebp')) { imagewebp($dst, "$cel.webp", 82); $ext = 'webp'; }
            elseif ($ext === 'png') imagepng($dst, "$cel.png", 6);
            else { imagejpeg($dst, "$cel.jpg", 84); $ext = 'jpg'; }
            [$sz, $wy] = [$ns, $nw];
            $zrobione = true;   // nowy plik nie ma danych EXIF (np. położenia GPS)
        }
    }
    if (!$zrobione) move_uploaded_file($tmp, "$cel.$ext");
    return ['plik' => "uploads/$katalog/$nazwa.$ext", 'szerokosc' => $sz, 'wysokosc' => $wy];
}

switch ($a) {

case 'tekst': {   // zmiana jednego tekstu na stronie
    $p = (string)($wej['sciezka'] ?? '');
    $t = czytaj($jezyk);
    $stara = wez($t, $p);
    if (!is_string($stara) && !is_int($stara)) blad('Tego pola nie można edytować w ten sposób.');
    $nowa = str_replace(["\r\n", "\r"], "\n", (string)($wej['wartosc'] ?? ''));
    $nowa = trim(preg_replace("/\n{2,}/", "\n", $nowa));
    if (is_int($stara)) { if (!preg_match('/^\d+$/', $nowa)) blad('Tu wpisz liczbę.'); $nowa = (int)$nowa; }
    ustaw($t, $p, $nowa);
    zapisz($jezyk, $t);
    ok(['html' => tekst($nowa, pola_firmy($w, $t))]);
}

case 'lista': {   // dodaj podobny / usuń / przesuń element listy
    $p = (string)($wej['sciezka'] ?? '');
    $t = czytaj($jezyk);
    $lista = wez($t, $p);
    if (!is_array($lista) || !array_is_list_($lista)) blad('To nie jest lista.');
    $i = (int)($wej['indeks'] ?? -1);
    if ($i < 0 || $i >= count($lista)) blad('Nie ma takiego elementu.');
    switch ($wej['op'] ?? '') {
        case 'dodaj': array_splice($lista, $i + 1, 0, [$lista[$i]]); break;
        case 'usun': if (count($lista) < 2) blad('Lista musi mieć co najmniej jeden element.'); array_splice($lista, $i, 1); break;
        case 'gora': if ($i > 0) [$lista[$i - 1], $lista[$i]] = [$lista[$i], $lista[$i - 1]]; break;
        case 'dol': if ($i < count($lista) - 1) [$lista[$i + 1], $lista[$i]] = [$lista[$i], $lista[$i + 1]]; break;
        default: blad('Nieznana operacja');
    }
    ustaw($t, $p, $lista);
    zapisz($jezyk, $t);
    ok();
}

case 'pobierz': {   // cały plik treści (zakładka „Wszystkie teksty”, „Dane firmy”)
    ok(['dane' => czytaj(plik_ok((string)($wej['plik'] ?? '')))]);
}

case 'zapisz': {   // cały plik treści; kształt musi zostać ten sam
    $plik = plik_ok((string)($wej['plik'] ?? ''));
    $nowe = $wej['dane'] ?? null;
    if (is_string($nowe)) $nowe = json_decode($nowe, true);
    $stare = czytaj($plik);
    if (!is_array($nowe)) blad('Nieprawidłowe dane.');
    $braki = array_diff(array_keys($stare), array_keys($nowe));
    if ($braki) blad('Brakuje części: ' . implode(', ', $braki));
    zapisz($plik, $nowe);
    ok();
}

case 'uklad': {
    $u = $wej['uklad'] ?? null;
    if (is_string($u)) $u = json_decode($u, true);
    $znane = array_column($w['uklad'], 'sekcja');
    if (!is_array($u) || count($u) !== count($znane)) blad('Nieprawidłowy układ.');
    $nowy = [];
    foreach ($u as $s) { if (!in_array($s['sekcja'] ?? '', $znane, true)) blad('Nieznana sekcja'); $nowy[] = ['sekcja' => $s['sekcja'], 'widoczna' => !empty($s['widoczna'])]; }
    $w['uklad'] = $nowy;
    zapisz('wspolne', $w);
    ok();
}

case 'zdjecie_strony': {   // podmiana zdjęcia na stronie (raport, zespol)
    $k = (string)($wej['klucz'] ?? '');
    if (!isset($w['zdjecia'][$k])) blad('Nieznane zdjęcie.');
    $z = wgraj_zdjecie('plik', 'strona');
    $w['zdjecia'][$k] = array_merge($w['zdjecia'][$k], ['wlasny' => $z['plik'], 'szerokosc' => $z['szerokosc'], 'wysokosc' => $z['wysokosc'], 'ai' => ($wej['ai'] ?? '') === '1']);
    zapisz('wspolne', $w);
    ok($z);
}

case 'zdjecie_ai': {   // przełącznik podpisu „zdjęcie z AI”
    $k = (string)($wej['klucz'] ?? '');
    if (!isset($w['zdjecia'][$k])) blad('Nieznane zdjęcie.');
    $w['zdjecia'][$k]['ai'] = !empty($wej['ai']);
    zapisz('wspolne', $w);
    ok();
}

case 'oferty': ok(['dane' => czytaj('oferty', ['oferty' => [], 'statystyki' => ['transakcje_w_roku' => []]])]);

case 'oferta_zapisz': {
    $o = $wej['oferta'] ?? null;
    if (is_string($o)) $o = json_decode($o, true);
    if (!is_array($o)) blad('Nieprawidłowa oferta.');
    $d = czytaj('oferty', ['oferty' => [], 'statystyki' => ['transakcje_w_roku' => []], 'licznik' => 0]);
    $czyste = [];
    foreach (['typ', 'tryb', 'rynek_kod', 'tytul', 'ulica', 'miejscowosc', 'opis', 'notatka'] as $k) $czyste[$k] = mb_substr(trim((string)($o[$k] ?? '')), 0, $k === 'opis' ? 8000 : 300);
    foreach (['cena', 'czynsz', 'cena_m2', 'powierzchnia', 'powierzchnia_dzialki', 'oplaty_dodatkowe'] as $k) $czyste[$k] = is_numeric($o[$k] ?? null) ? $o[$k] + 0 : null;
    foreach (['pokoje', 'pietro', 'liczba_pieter', 'rok_budowy'] as $k) $czyste[$k] = is_numeric($o[$k] ?? null) ? (int)$o[$k] : null;
    if ($czyste['cena'] && $czyste['powierzchnia'] && !$czyste['cena_m2']) $czyste['cena_m2'] = round($czyste['cena'] / $czyste['powierzchnia']);
    $czyste['tytuly'] = array_map('strval', (array)($o['tytuly'] ?? []));
    $czyste['opisy'] = array_map('strval', (array)($o['opisy'] ?? []));
    $czyste['widoczna'] = !empty($o['widoczna']);
    $czyste['zdjecia'] = array_values(array_filter(array_map(function ($z) { return ['plik' => (string)($z['plik'] ?? ''), 'ai' => !empty($z['ai'])]; }, (array)($o['zdjecia'] ?? [])), function ($z) { return preg_match('#^uploads/oferty/[\w\-]+\.(jpg|png|webp)$#', $z['plik']); }));
    $lat = $o['okolica']['lat'] ?? ''; $lon = $o['okolica']['lon'] ?? '';
    $czyste['okolica'] = (is_numeric($lat) && is_numeric($lon)) ? ['lat' => round((float)$lat, 3), 'lon' => round((float)$lon, 3)] : null;
    $numer = (string)($o['numer'] ?? '');
    $znaleziono = false;
    foreach ($d['oferty'] as $i => $x) if ($x['numer'] === $numer) { $d['oferty'][$i] = ['numer' => $numer] + $czyste; $znaleziono = true; }
    if (!$znaleziono) { $d['licznik'] = ($d['licznik'] ?? count($d['oferty'])) + 1; $numer = 'AM-' . $d['licznik']; array_unshift($d['oferty'], ['numer' => $numer] + $czyste); }
    zapisz('oferty', $d);
    ok(['numer' => $numer]);
}

case 'oferta_usun': {
    $d = czytaj('oferty', ['oferty' => []]);
    $d['oferty'] = array_values(array_filter($d['oferty'], function ($x) use ($wej) { return $x['numer'] !== ($wej['numer'] ?? ''); }));
    zapisz('oferty', $d);
    ok();
}

case 'oferta_zdjecie': ok(wgraj_zdjecie('plik', 'oferty', 2000));

case 'statystyki': {
    $s = $wej['transakcje'] ?? [];
    if (is_string($s)) $s = json_decode($s, true);
    $d = czytaj('oferty', ['oferty' => []]);
    $d['statystyki'] = ['transakcje_w_roku' => array_values(array_map(function ($x) { return ['rok' => (int)$x['rok'], 'liczba' => (int)$x['liczba']]; }, array_filter((array)$s, function ($x) { return !empty($x['rok']); })))];
    zapisz('oferty', $d);
    ok();
}

case 'zapytania': {
    $l = czytaj('zapytania', []);
    ok(['dane' => $l]);
}
case 'zapytanie': {   // przeczytane / usuń
    $l = czytaj('zapytania', []);
    $id = (string)($wej['id'] ?? '');
    if (($wej['op'] ?? '') === 'usun') $l = array_values(array_filter($l, function ($r) use ($id) { return $r['id'] !== $id; }));
    else foreach ($l as $i => $r) if ($r['id'] === $id) $l[$i]['nowe'] = false;
    zapisz('zapytania', $l, false);
    ok();
}

case 'ustawienia': {
    if (isset($wej['indeksowanie'])) { $w['strona']['indeksowanie'] = !empty($wej['indeksowanie']) && $wej['indeksowanie'] !== '0'; zapisz('wspolne', $w); }
    $u = czytaj('ustawienia', []);
    if (isset($wej['przechowywanie_miesiace'])) { $u['przechowywanie_miesiace'] = max(1, min(60, (int)$wej['przechowywanie_miesiace'])); zapisz('ustawienia', $u); }
    ok(['indeksowanie' => !empty($w['strona']['indeksowanie']), 'przechowywanie_miesiace' => $u['przechowywanie_miesiace'] ?? 12]);
}

case 'kopie': {
    $l = [];
    foreach (glob(DANE . '/kopie/*.json.php') ?: [] as $p) { $b = basename($p, '.json.php'); if (preg_match('/^(\w+)-(\d{8})-(\d{6})/', $b, $m)) $l[] = ['plik' => $b, 'co' => $m[1], 'kiedy' => DateTime::createFromFormat('Ymd His', "$m[2] $m[3]")->format('d.m.Y H:i:s')]; }
    usort($l, function ($x, $y) { return strcmp($y['plik'], $x['plik']); });
    ok(['dane' => $l]);
}
case 'przywroc': {
    $b = (string)($wej['plik'] ?? '');
    if (!preg_match('/^(wspolne|pl|en|uk|oferty)-\d{8}-\d{6}-\w+$/', $b, $m)) blad('Nieznana kopia.');
    $p = DANE . "/kopie/$b.json.php";
    if (!is_file($p)) blad('Nie ma takiej kopii.');
    $s = file_get_contents($p);
    $d = json_decode(substr($s, strpos($s, "\n") + 1), true);
    if (!is_array($d)) blad('Kopia jest uszkodzona.');
    zapisz($m[1], $d);
    ok();
}

case 'haslo': {
    $h = czytaj('haslo', []);
    if (!password_verify((string)($wej['stare'] ?? ''), $h['hash'] ?? '')) blad('Obecne hasło jest nieprawidłowe.');
    $n = (string)($wej['nowe'] ?? '');
    if (mb_strlen($n) < 10) blad('Nowe hasło musi mieć co najmniej 10 znaków.');
    zapisz('haslo', ['hash' => password_hash($n, PASSWORD_DEFAULT)], false);
    ok();
}

case 'wyloguj': {
    $_SESSION = [];
    session_destroy();
    setcookie('am_panel', '', ['expires' => 1, 'path' => baza(), 'secure' => https(), 'httponly' => true, 'samesite' => 'Lax']);
    ok();
}

default: blad('Nieznane polecenie');
}
