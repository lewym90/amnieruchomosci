<section class="sec" id="dokumenty" aria-labelledby="h-widac"<?= sek('porownanie') ?>>
  <div class="wrap split-h">
    <div>
      <span class="kicker"<?= ed('porownanie.kicker') ?>><?= hx('porownanie.kicker') ?></span>
      <h2 id="h-widac"<?= ed('porownanie.tytul') ?>><?= tx('porownanie.tytul') ?></h2>
      <p class="lede odstep"<?= ed('porownanie.lede') ?>><?= tx('porownanie.lede') ?></p>
      <p class="muted"<?= ed('porownanie.wskazowka') ?>><?= tx('porownanie.wskazowka') ?></p>
    </div>
    <div>
      <div class="compare" id="compare" style="--cut:55%">
        <div class="layer ad" aria-hidden="true">
          <span class="tag"<?= ed('porownanie.ogloszenie.etykieta') ?>><?= hx('porownanie.ogloszenie.etykieta') ?></span>
          <h3<?= ed('porownanie.ogloszenie.tytul') ?>><?= tx('porownanie.ogloszenie.tytul') ?></h3>
          <div class="price"<?= ed('porownanie.ogloszenie.cena') ?>><?= hx('porownanie.ogloszenie.cena') ?></div>
          <ul<?= li('porownanie.ogloszenie.cechy') ?>><?php foreach ($t['porownanie']['ogloszenie']['cechy'] as $i => $c): ?><li<?= el("porownanie.ogloszenie.cechy.$i") ?><?= ed("porownanie.ogloszenie.cechy.$i") ?>><?= h($c) ?></li><?php endforeach; ?></ul>
          <p<?= ed('porownanie.ogloszenie.opis') ?>><?= tx('porownanie.ogloszenie.opis') ?></p>
          <div class="rooms"><i></i><i></i><i></i></div>
        </div>
        <div class="layer docs" id="docs">
          <span class="tag"<?= ed('porownanie.dokumenty.etykieta') ?>><?= hx('porownanie.dokumenty.etykieta') ?></span>
          <dl<?= li('porownanie.dokumenty.wiersze') ?>>
            <?php foreach ($t['porownanie']['dokumenty']['wiersze'] as $i => $r): ?><div class="r"<?= el("porownanie.dokumenty.wiersze.$i") ?>><dt<?= ed("porownanie.dokumenty.wiersze.$i.nazwa") ?>><?= tx("porownanie.dokumenty.wiersze.$i.nazwa") ?></dt><dd<?= ed("porownanie.dokumenty.wiersze.$i.wartosc") ?>><?= tx("porownanie.dokumenty.wiersze.$i.wartosc") ?></dd></div>
            <?php endforeach; ?></dl>
        </div>
        <div class="handle" aria-hidden="true"><span><svg viewBox="0 0 24 24" fill="none" stroke="#0B0B0D" stroke-width="1.8"><path d="M9 6l-5 6 5 6M15 6l5 6-5 6"/></svg></span></div>
        <label class="sr" for="cmp"><?= hx('porownanie.suwak') ?></label>
        <input type="range" id="cmp" min="4" max="96" value="55">
      </div>
      <p class="caption"<?= ed('porownanie.podpis') ?>><?= tx('porownanie.podpis') ?></p>
    </div>
  </div>
</section>
