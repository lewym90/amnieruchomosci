<section class="sec krakow jasna" id="krakow" aria-labelledby="h-krakow"<?= sek('krakow') ?>>
  <div class="wrap">
    <div class="krakow-head">
      <span class="kicker"<?= ed('krakow.kicker') ?>><?= hx('krakow.kicker') ?></span>
      <h2 id="h-krakow"<?= ed('krakow.tytul') ?>><?= tx('krakow.tytul') ?></h2>
      <p class="lede odstep"<?= ed('krakow.lede') ?>><?= tx('krakow.lede') ?></p>
    </div>
    <ul class="krakow-karty"<?= li('krakow.karty') ?>>
      <?php foreach ($t['krakow']['karty'] as $i => $k): ?><li<?= el("krakow.karty.$i") ?>><span class="krakow-n"><?= sprintf('%02d', $i + 1) ?></span><h3<?= ed("krakow.karty.$i.tytul") ?>><?= tx("krakow.karty.$i.tytul") ?></h3><p<?= ed("krakow.karty.$i.tekst") ?>><?= tx("krakow.karty.$i.tekst") ?></p></li>
      <?php endforeach; ?></ul>
  </div>
</section>
