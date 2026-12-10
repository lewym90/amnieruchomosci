<footer>
  <div class="wrap">
    <div class="foot">
      <div>
        <img src="<?= st('img/logo.webp') ?>" alt="<?= h($w['firma']['marka']) ?>" width="600" height="423" loading="lazy" decoding="async">
        <p<?= ed('stopka.opis') ?>><?= tx('stopka.opis') ?></p>
        <p class="foot-haslo"<?= ed('stopka.haslo') ?>><?= hx('stopka.haslo') ?></p>
      </div>
      <div>
        <ul>
          <?php foreach ($t['nawigacja']['linki'] as $i => $l): ?><li><a href="#<?= h($l['cel']) ?>"<?= ed("nawigacja.linki.$i.stopka") ?>><?= h($l['stopka']) ?></a></li>
          <?php endforeach; ?><li><a href="#kontakt"<?= ed('stopka.kontakt') ?>><?= hx('stopka.kontakt') ?></a></li>
        </ul>
      </div>
      <div>
        <ul>
          <?php foreach (['rodo', 'aml', 'cookies', 'nota'] as $k): ?><li><button class="link" type="button" data-open="dlg-<?= $k ?>"<?= ed("stopka.prawne.$k") ?>><?= hx("stopka.prawne.$k") ?></button></li>
          <?php endforeach; ?></ul>
        <p class="foot-jezyki"><?php foreach ($jezyki as $j): ?><a href="<?= h($j['href']) ?>" hreflang="<?= h($j['kod']) ?>" lang="<?= h($j['kod']) ?>"<?= $j['kod'] === $jezyk ? ' aria-current="true"' : '' ?>><?= h($j['nazwa']) ?></a><?php endforeach; ?></p>
      </div>
    </div>
    <div class="legal">
      <p<?= ed('stopka.firma') ?>><?= tx('stopka.firma') ?></p>
      <p<?= ed('stopka.oc') ?>><?= tx('stopka.oc') ?></p>
      <p<?= ed('stopka.prawa') ?>><?= tx('stopka.prawa') ?></p>
    </div>
  </div>
  <p class="foot-mark" aria-hidden="true"><?= h($w['firma']['marka']) ?></p>
</footer>
