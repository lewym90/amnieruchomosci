<?php $tg = 'proces.tygodniowy'; ?><section class="sec" id="proces" aria-labelledby="h-proces"<?= sek('proces') ?>>
  <div class="wrap proc">
    <div class="proc-sticky">
      <span class="kicker"<?= ed('proces.kicker') ?>><?= hx('proces.kicker') ?></span>
      <h2 id="h-proces"<?= ed('proces.tytul') ?>><?= tx('proces.tytul') ?></h2>
      <p class="lede odstep"<?= ed('proces.lede') ?>><?= tx('proces.lede') ?></p>
    </div>
    <div>
      <ol class="steps" id="steps"<?= li('proces.kroki') ?>>
        <?php foreach ($t['proces']['kroki'] as $i => $k): ?><li<?= el("proces.kroki.$i") ?>><span class="dot"><?= $i + 1 ?></span><h3<?= ed("proces.kroki.$i.tytul") ?>><?= tx("proces.kroki.$i.tytul") ?></h3><p<?= ed("proces.kroki.$i.tekst") ?>><?= tx("proces.kroki.$i.tekst") ?></p></li>
        <?php endforeach; ?></ol>
      <details class="wk" id="wk" open><summary<?= ed("$tg.przycisk") ?>><?= hx("$tg.przycisk") ?></summary>
      <div class="weekly" aria-label="<?= hx("$tg.aria") ?>">
        <div class="bar"><span><b<?= ed("$tg.naglowek") ?>><?= hx("$tg.naglowek") ?></b>, <span<?= ed("$tg.naglowek_dopisek") ?>><?= hx("$tg.naglowek_dopisek") ?></span></span><span class="example"<?= ed("$tg.etykieta") ?>><?= hx("$tg.etykieta") ?></span></div>
        <div class="body">
          <div class="kpis"<?= li("$tg.liczby") ?>>
            <?php foreach ($t['proces']['tygodniowy']['liczby'] as $i => $k): ?><div<?= el("$tg.liczby.$i") ?>><b data-count="<?= (int)$k['liczba'] ?>" style="--to:<?= (int)$k['liczba'] ?>"<?= ed("$tg.liczby.$i.liczba") ?>><span class="num"><?= (int)$k['liczba'] ?></span></b><span<?= ed("$tg.liczby.$i.opis") ?>><?= h($k['opis']) ?></span></div>
            <?php endforeach; ?></div>
          <dl<?= li("$tg.wiersze") ?>>
            <?php foreach ($t['proces']['tygodniowy']['wiersze'] as $i => $r): ?><dt<?= ed("$tg.wiersze.$i.nazwa") ?>><?= h($r['nazwa']) ?></dt><dd<?= ed("$tg.wiersze.$i.wartosc") ?>><?= tx("$tg.wiersze.$i.wartosc") ?></dd>
            <?php endforeach; ?></dl>
        </div>
      </div>
      </details>
    </div>
  </div>
</section>
