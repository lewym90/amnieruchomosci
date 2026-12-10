<section class="sec band" id="nieruchomosci" aria-labelledby="h-oferty"<?= sek('oferty') ?>>
  <div class="wrap">
    <div class="band-in">
      <div>
        <span class="eyebrow"<?= ed('oferty.etykieta') ?>><?= hx('oferty.etykieta') ?></span>
        <h2 id="h-oferty" data-aktualne="<?= hx('oferty.tytul_aktualne') ?>"<?= ed('oferty.tytul_pusty') ?>><?= tx('oferty.tytul_pusty') ?></h2>
        <p class="oferty-liczby" id="oferty-liczby" hidden></p>
        <p class="muted" id="oferty-opis" data-aktualne="<?= hx('oferty.opis_aktualne') ?>"<?= ed('oferty.opis_pusty') ?>><?= tx('oferty.opis_pusty') ?></p>
      </div>
      <a class="btn" href="#kontakt" data-tab="buy"<?= ed('oferty.przycisk') ?>><?= hx('oferty.przycisk') ?></a>
    </div>
    <div class="oferty-siatka" id="oferty-lista" hidden></div>
  </div>
</section>
