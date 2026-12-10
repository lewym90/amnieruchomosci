<?php
/* AM Nieruchomości – rdzeń wersji na hosting (PHP 7.4+, bez bazy danych).
   Dane: katalog dane/ (pliki *.json.php – PHP ich nie wyświetla, więc są bezpieczne
   także na serwerach bez .htaccess). Strona renderuje się z tych danych przy każdym
   wejściu, a zalogowany właściciel edytuje je bezpośrednio na stronie. */

declare(strict_types=1);
define('KAT', __DIR__);
define('DANE', KAT . '/dane');
define('NBSP', "\u{00A0}");
mb_internal_encoding('UTF-8');

/* ---------- adresy ---------- */
function baza(): string {
    // ścieżka katalogu strony w adresie, np. "/" albo "/strona/"
    static $b = null;
    if ($b !== null) return $b;
    $plik = realpath($_SERVER['SCRIPT_FILENAME'] ?? '') ?: '';
    $wzgl = str_replace('\\', '/', substr($plik, strlen(realpath(KAT))));
    $skrypt = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '/index.php');
    $b = substr($skrypt, 0, strlen($skrypt) - strlen($wzgl));
    return $b = rtrim($b, '/') . '/';
}
function adres_strony(): string {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    if (!preg_match('/^[a-z0-9.\-:\[\]]+$/i', $host)) $host = 'localhost';
    return ($https ? 'https://' : 'http://') . $host . baza();
}
function https(): bool {
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

/* ---------- pliki danych ---------- */
const STRAZ = "<?php http_response_code(404); exit; ?>\n";

function czytaj(string $nazwa, $domyslne = null) {
    $p = DANE . "/$nazwa.json.php";
    if (!is_file($p)) return $domyslne;
    $s = file_get_contents($p);
    if (strncmp($s, '<?php', 5) === 0) $s = substr($s, strpos($s, "\n") + 1);
    $d = json_decode($s, true);
    return $d === null ? $domyslne : $d;
}

function zapisz(string $nazwa, $dane, bool $kopia = true): void {
    if (!is_dir(DANE)) mkdir(DANE, 0750, true);
    $p = DANE . "/$nazwa.json.php";
    if ($kopia && is_file($p)) {
        $k = DANE . '/kopie';
        if (!is_dir($k)) mkdir($k, 0750, true);
        copy($p, $k . '/' . $nazwa . '-' . date('Ymd-His') . '-' . substr(bin2hex(random_bytes(2)), 0, 4) . '.json.php');
        $stare = glob($k . '/' . $nazwa . '-*.json.php') ?: [];
        sort($stare);
        foreach (array_slice($stare, 0, max(0, count($stare) - 60)) as $s) @unlink($s);
    }
    $tmp = $p . '.tmp' . bin2hex(random_bytes(3));
    $json = json_encode($dane, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($json === false) throw new RuntimeException('Nie udało się zapisać danych.');
    file_put_contents($tmp, STRAZ . $json, LOCK_EX);
    rename($tmp, $p);
}

/* ---------- ścieżki w danych: "faq.pytania.2.pytanie" ---------- */
function wez($dane, string $sciezka) {
    if ($sciezka === '') return $dane;
    foreach (explode('.', $sciezka) as $k) {
        if (is_array($dane) && array_key_exists($k, $dane)) $dane = $dane[$k];
        elseif (is_array($dane) && ctype_digit($k) && array_key_exists((int)$k, $dane)) $dane = $dane[(int)$k];
        else return null;
    }
    return $dane;
}
function ustaw(array &$dane, string $sciezka, $wartosc): bool {
    $czesci = explode('.', $sciezka);
    $ref = &$dane;
    foreach ($czesci as $i => $k) {
        if (!is_array($ref)) return false;
        $klucz = ctype_digit($k) && array_is_list_($ref) ? (int)$k : $k;
        if ($i === count($czesci) - 1) {
            if (!array_key_exists($klucz, $ref)) return false;
            $ref[$klucz] = $wartosc;
            return true;
        }
        if (!array_key_exists($klucz, $ref)) return false;
        $ref = &$ref[$klucz];
    }
    return false;
}
function array_is_list_(array $a): bool {
    $i = 0;
    foreach ($a as $k => $_) { if ($k !== $i++) return false; }
    return true;
}

/* ---------- lekki zapis w treściach (jak filtr „tekst” w wersji Django) ----------
   ==tekst== wyróżnienie, **tekst** akcent, [tekst](#kotwica|okno:id|https://…), [[pole]] */
const SIEROTKI = [
    'pl' => '[aiouwzAIOUWZ]|na|do|od|po|za|ze|we|że|ku|to|nr|art\.|ust\.|lit\.|§',
    'en' => '[aAI]|an|of|to|in|on|at|by|No\.|Art\.|§',
    'uk' => '[авзійоуАВЗІЙОУ]|до|на|за|від|та|що|не|№|ст\.|§',
];
const JEDNOSTKI = 'm²|zł|%|r\.|km|min|dni|lat|PLN|м²|зл|р\.';

function h($s): string { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

function sierotki(string $t, string $j): string {
    $w = SIEROTKI[$j] ?? SIEROTKI['pl'];
    $t = preg_replace('/(?<![\w.])(' . $w . ') /u', '$1' . NBSP, $t);
    $t = preg_replace('/(\d) (' . JEDNOSTKI . ')(?!\w)/u', '$1' . NBSP . '$2', $t);
    $t = preg_replace('/(\d) (\d{3})(?!\d)/u', '$1' . NBSP . '$2', $t);
    return $t;
}

function tekst($wartosc, array $pola): string {
    if ($wartosc === null) return '';
    $w = sierotki(h($wartosc), $pola['_jezyk'] ?? 'pl');
    $w = preg_replace_callback('/\[\[(\w+)\]\]/u', function ($m) use ($pola) { return array_key_exists($m[1], $pola) ? (string)$pola[$m[1]] : $m[0]; }, $w);
    $w = preg_replace('/==(.+?)==/u', '<mark>$1</mark>', $w);
    $w = preg_replace('/\*\*(.+?)\*\*/u', '<b>$1</b>', $w);
    $w = preg_replace_callback('/\[([^\]]+)\]\(((?:#|okno:|https?:\/\/)[^)\s]*)\)/u', function ($m) {
        [$t, $cel] = [$m[1], $m[2]];
        if (strncmp($cel, 'okno:', 5) === 0) return '<button type="button" class="link" data-open="dlg-' . h(substr($cel, 5)) . '">' . $t . '</button>';
        if (strncmp($cel, 'http', 4) === 0) return '<a href="' . $cel . '" rel="noopener" target="_blank">' . $t . '</a>';
        return '<a href="' . $cel . '">' . $t . '</a>';
    }, $w);
    return $w;
}
function formatuj(string $szablon, array $w): string {
    $s = h($szablon);
    foreach ($w as $k => $v) $s = str_replace('{' . $k . '}', h($v), $s);
    return $s;
}
function tel($n): string { return preg_replace('/[^\d+]/', '', (string)$n); }

/* ---------- logowanie ---------- */
function sesja(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('am_panel');
    session_set_cookie_params(['lifetime' => 0, 'path' => baza(), 'secure' => https(), 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
}
function zalogowany(): bool {
    if (empty($_COOKIE['am_panel'])) return false;   // gość nie dostaje sesji (strona szybsza i bez ciasteczek)
    sesja();
    if (empty($_SESSION['zalogowany'])) return false;
    if (time() - ($_SESSION['ostatnio'] ?? 0) > 8 * 3600) { $_SESSION = []; return false; }
    $_SESSION['ostatnio'] = time();
    return true;
}
function token(): string {
    sesja();
    if (empty($_SESSION['token'])) $_SESSION['token'] = bin2hex(random_bytes(24));
    return $_SESSION['token'];
}

/* ---------- kontekst strony (odpowiednik zbuduj.py) ---------- */
function wspolne(): array { return czytaj('wspolne', []); }

function pola_firmy(array $w, array $t): array {
    $firma = $w['firma']; $napisy = $t['wspolne']; $puste = $napisy['puste'];
    $ph = function ($opis) use ($napisy) { return '<span class="ph" title="' . h($napisy['do_uzupelnienia']) . '">[' . h($opis) . ']</span>'; };
    $pole = function ($k, $opis) use ($firma, $ph) { return !empty($firma[$k]) ? h($firma[$k]) : $ph($opis); };
    $ceny = $firma['cena_raportu'] ?? [];
    $cena = (!empty($ceny['mieszkanie']) && !empty($ceny['dom']))
        ? h(str_replace(['{mieszkanie}', '{dom}'], [$ceny['mieszkanie'], $ceny['dom']], $napisy['cena_raportu_wzor']))
        : $ph($puste['cena_raportu']);
    $polisy = [];
    foreach ($firma['wspolnicy'] as $wsp) {
        $polisy[] = h($wsp['imie_nazwisko']) . ' – ' . h($napisy['polisa_nr']) . ' ' . ($wsp['polisa_oc'] !== '' ? h($wsp['polisa_oc']) : $ph($puste['numer'])) . ', ' . ($wsp['ubezpieczyciel'] !== '' ? h($wsp['ubezpieczyciel']) : $ph($puste['towarzystwo']));
    }
    $okna = $t['okna']['rodo'];
    return [
        '_jezyk' => $t['jezyk'],
        'nazwa_pelna' => $pole('nazwa_pelna', $firma['marka']),
        'adres' => $pole('adres', $puste['adres']),
        'nip' => $pole('nip', $puste['numer']),
        'regon' => $pole('regon', $puste['numer']),
        'telefon' => $pole('telefon', $puste['telefon']),
        'email' => $pole('email', $puste['email']),
        'stawka' => $pole('stawka', $puste['stawka']),
        'cena_raportu' => $cena,
        'okres_przechowywania_zapytan' => $pole('okres_przechowywania_zapytan', $puste['okres']),
        'polisy' => implode('; ', $polisy),
        'rok' => date('Y'),
        'formularz_dane' => $okna['formularz_strona'] ?? $okna['formularz_program'],   // formularz zapisuje zapytania na serwerze strony
        'poza_eog' => $ph($okna['poza_eog']),
    ];
}

function st(string $plik): string { return baza() . 'static/strona/' . $plik; }

function obrazy(array $w): array {
    $wynik = [];
    foreach ($w['zdjecia'] as $klucz => $z) {
        if (!empty($z['wlasny'])) {   // zdjęcie wgrane w panelu
            $wynik[$klucz] = ['src' => baza() . $z['wlasny'], 'srcset' => '', 'szerokosc' => $z['szerokosc'] ?? 1200, 'wysokosc' => $z['wysokosc'] ?? 800, 'ai' => !empty($z['ai'])];
            continue;
        }
        $szer = $z['szerokosci']; $najw = end($szer);
        $adr = []; foreach ($szer as $s) $adr[$s] = st("img/{$z['plik']}-$s.webp");
        $wynik[$klucz] = [
            'src' => $adr[$szer[0]],
            'srcset' => implode(', ', array_map(function ($s) use ($adr) { return $adr[$s] . " {$s}w"; }, $szer)),
            'szerokosc' => $najw, 'wysokosc' => $z["wysokosc_$najw"], 'ai' => !empty($z['ai']),
        ];
    }
    return $wynik;
}

function dane_strukturalne(array $w, array $t, string $adres): string {
    $f = $w['firma'];
    $d = [
        '@context' => 'https://schema.org', '@type' => 'RealEstateAgent', 'name' => $f['marka'], 'url' => $adres,
        'description' => $t['meta']['opis'], 'image' => adres_strony() . 'static/strona/img/og.jpg', 'logo' => adres_strony() . 'static/strona/img/logo.webp',
        'areaServed' => array_merge([['@type' => 'City', 'name' => 'Kraków']], array_map(function ($g) { return ['@type' => 'AdministrativeArea', 'name' => $g['nazwa']]; }, array_slice($t['obszar']['grupy'], 1))),
        'knowsLanguage' => array_column($w['jezyki'], 'kod'),
    ];
    if (!empty($f['telefon'])) $d['telephone'] = $f['telefon'];
    if (!empty($f['email'])) $d['email'] = $f['email'];
    return str_replace('<', '<', json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
}

function wersja(): string {
    $p = KAT . '/static/strona/css/strona.css';
    return substr(md5((string)@filemtime($p) . (string)@filemtime(KAT . '/static/strona/js/strona.js')), 0, 10);
}
