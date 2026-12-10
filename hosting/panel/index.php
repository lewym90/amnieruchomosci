<?php
/* Logowanie do panelu edycji. Po zalogowaniu wracamy na stronę w trybie edycji. */
require dirname(__DIR__) . '/rdzen.php';
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');

$blad = '';
$haslo = czytaj('haslo', []);
if (empty($haslo['hash'])) { http_response_code(500); exit('Brak hasła w danych strony (plik dane/haslo.json.php).'); }

if (zalogowany()) { header('Location: ' . baza() . '#panel'); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // ochrona przed zgadywaniem: 5 prób na 15 minut z jednego adresu
    $ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . 'panel');
    $proby = czytaj('proby_logowania', []);
    $teraz = time();
    foreach ($proby as $k => $v) { $proby[$k] = array_values(array_filter($v, function ($t) use ($teraz) { return $t > $teraz - 900; })); if (!$proby[$k]) unset($proby[$k]); }
    if (count($proby[$ip] ?? []) >= 5) {
        $blad = 'Za dużo nieudanych prób. Spróbuj ponownie za 15 minut.';
    } elseif (password_verify((string)($_POST['haslo'] ?? ''), $haslo['hash'])) {
        unset($proby[$ip]);
        zapisz('proby_logowania', $proby, false);
        sesja();
        session_regenerate_id(true);
        $_SESSION['zalogowany'] = true;
        $_SESSION['ostatnio'] = time();
        token();
        header('Location: ' . baza() . '#panel');
        exit;
    } else {
        $proby[$ip][] = $teraz;
        zapisz('proby_logowania', $proby, false);
        usleep(600000);
        $blad = 'Nieprawidłowe hasło.';
    }
}
?><!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Panel – AM Nieruchomości</title>
<link rel="icon" type="image/png" href="<?= st('img/favicon.png') ?>">
<link rel="stylesheet" href="<?= st('css/strona.css') ?>">
<style>
body{min-height:100svh;display:grid;place-items:center;padding:24px}
.log{width:min(100%,400px);border:1px solid rgba(237,232,223,.12);background:var(--graphite);padding:40px 34px}
.log img{width:64px;margin-bottom:26px}
.log h1{font-size:2.2rem;margin-bottom:8px}
.log p{color:var(--ash);font-size:.92rem;margin-bottom:26px}
.log .btn{width:100%}
.log .err{margin-top:-4px}
.log a{color:var(--ash);font-size:.86rem;display:inline-block;margin-top:22px}
</style>
</head>
<body>
<form class="log" method="post" autocomplete="on">
  <img src="<?= st('img/znak.webp') ?>" alt="AM Nieruchomości" width="240" height="152">
  <h1>Panel strony</h1>
  <p>Po zalogowaniu wrócisz na stronę i każdy tekst będzie można kliknąć i poprawić.</p>
  <label class="field"><span>Hasło</span><input type="password" name="haslo" autocomplete="current-password" required autofocus></label>
  <?php if ($blad): ?><p class="err" role="alert"><?= h($blad) ?></p><?php endif; ?>
  <button class="btn" type="submit">Zaloguj</button>
  <a href="<?= baza() ?>">← Wróć na stronę</a>
</form>
</body>
</html>
