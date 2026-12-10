<!doctype html>
<html lang="<?= h($jezyk) ?>">
<head>
<meta charset="utf-8">
<?php if (!$indeksowanie): ?><meta name="robots" content="noindex, nofollow, noarchive">
<?php endif; ?><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0A0A0B">
<title><?= hx('meta.tytul') ?></title>
<meta name="description" content="<?= hx('meta.opis') ?>">
<link rel="canonical" href="<?= h($biezacy['adres']) ?>">
<?php foreach ($jezyki as $j): ?><link rel="alternate" hreflang="<?= h($j['kod']) ?>" href="<?= h($j['adres']) ?>">
<?php endforeach; ?><link rel="alternate" hreflang="x-default" href="<?= h($jezyki[0]['adres']) ?>">
<meta property="og:type" content="website">
<meta property="og:site_name" content="<?= h($w['firma']['marka']) ?>">
<meta property="og:locale" content="<?= hx('meta.lokalizacja_og') ?>">
<meta property="og:title" content="<?= hx('meta.og_tytul') ?>">
<meta property="og:description" content="<?= hx('meta.og_opis') ?>">
<meta property="og:url" content="<?= h($biezacy['adres']) ?>">
<meta property="og:image" content="<?= h($adres . 'static/strona/img/og.jpg') ?>">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="<?= st('img/favicon.png') ?>">
<link rel="apple-touch-icon" href="<?= st('img/apple-touch-icon.png') ?>">
<link rel="manifest" href="<?= baza() ?>manifest.php">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="<?= h($w['firma']['marka']) ?>">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="format-detection" content="telephone=no">
<link rel="preload" href="<?= st('fonty/cormorant-garamond-latin-500-normal.woff2') ?>" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="<?= st('fonty/archivo-latin-400-normal.woff2') ?>" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="<?= st('css/strona.css') ?>?v=<?= $wersja ?>">
<?php if ($ed): ?><link rel="stylesheet" href="<?= baza() ?>panel/panel.css?v=<?= $wersja ?>">
<?php endif; ?>
<script>document.documentElement.classList.add("js");try{if(sessionStorage.getItem("am-seen"))document.documentElement.classList.add("seen");else sessionStorage.setItem("am-seen","1")}catch(e){}</script>
<script type="application/ld+json"><?= dane_strukturalne($w, $t, $biezacy['adres']) ?></script>
</head>
<body<?= $ed ? ' class="edycja"' : '' ?>>
<a class="skip" href="#main"<?= ed('nawigacja.przejscie') ?>><?= hx('nawigacja.przejscie') ?></a>

<div id="intro" aria-hidden="true"><img class="mark" src="<?= st('img/znak.webp') ?>" alt="" width="240" height="152"><i class="rule"></i></div>
<div id="progress" aria-hidden="true"></div>

<header class="nav" id="nav">
  <div class="wrap nav-in">
    <a class="brand" href="#top" aria-label="<?= hx('nawigacja.marka_aria') ?>"><img src="<?= st('img/znak.webp') ?>" alt="" width="47" height="30"><span><?= h($w['firma']['marka']) ?></span></a>
    <button class="burger" id="burger" type="button" aria-label="<?= hx('nawigacja.menu_aria') ?>" aria-expanded="false" aria-controls="menu"><i></i><i></i><i></i></button>
    <ul class="menu" id="menu"<?= li('nawigacja.linki') ?>>
      <?php foreach ($t['nawigacja']['linki'] as $i => $l): ?><li<?= el("nawigacja.linki.$i") ?>><a href="#<?= h($l['cel']) ?>"<?= ed("nawigacja.linki.$i.tekst") ?>><?= h($l['tekst']) ?></a></li>
      <?php endforeach; ?><li class="jezyki" aria-label="<?= hx('wspolne.jezyk') ?>"><?php foreach ($jezyki as $j): ?><a href="<?= h($j['href']) ?>" hreflang="<?= h($j['kod']) ?>" lang="<?= h($j['kod']) ?>" title="<?= h($j['nazwa']) ?>"<?= $j['kod'] === $jezyk ? ' aria-current="true"' : '' ?>><?= h($j['skrot']) ?></a><?php endforeach; ?></li>
      <li><a class="btn" href="#kontakt" data-tab="sell"<?= ed('nawigacja.cta') ?>><?= hx('nawigacja.cta') ?></a></li>
    </ul>
  </div>
</header>

<main id="main">
<?php foreach ($w['uklad'] as $s):
    if (empty($s['widoczna']) && !$ed) continue;
    $plik = KAT . '/szablony/sekcje/' . basename($s['sekcja']) . '.php';
    if (!is_file($plik)) continue;
    if ($ed && empty($s['widoczna'])) echo '<div class="ukryta-sekcja" data-ukryta="' . h($s['sekcja']) . '">';
    include $plik;
    if ($ed && empty($s['widoczna'])) echo '</div>';
endforeach; ?>
</main>

<div class="mcta<?= empty($w['firma']['telefon']) ? ' jeden' : '' ?>" id="mcta"><a class="btn" href="#kontakt" data-tab="sell"><?= hx('nawigacja.cta') ?></a><?php if (!empty($w['firma']['telefon'])): ?><a class="btn ghost" href="tel:<?= h(tel($w['firma']['telefon'])) ?>"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6.6 3.5h3l1.4 4.2-2 1.3a11 11 0 0 0 6 6l1.3-2 4.2 1.4v3A1.6 1.6 0 0 1 18.9 19 15.5 15.5 0 0 1 5 5.1a1.6 1.6 0 0 1 1.6-1.6Z" stroke-linejoin="round"/></svg><?= hx('kontakt.przycisk_telefon') ?></a><?php endif; ?></div>

<?php include KAT . '/szablony/stopka.php'; ?>
<?php include KAT . '/szablony/okna.php'; ?>

<script id="dane-strony" type="application/json"><?= str_replace('<', '<', json_encode($dane_js, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) ?></script>
<script src="<?= st('js/strona.js') ?>?v=<?= $wersja ?>" defer></script>
<?php if ($ed): ?>
<script id="panel-dane" type="application/json"><?= str_replace('<', '<', json_encode(['jezyk' => $jezyk, 'token' => token(), 'api' => baza() . 'api.php', 'baza' => baza(), 'jezyki' => $w['jezyki']], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) ?></script>
<script src="<?= baza() ?>panel/panel.js?v=<?= $wersja ?>" defer></script>
<?php endif; ?>
</body>
</html>
