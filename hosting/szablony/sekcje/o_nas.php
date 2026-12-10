<section class="sec report" id="o-nas" aria-labelledby="h-onas"<?= sek('o_nas') ?>>
  <div class="wrap about">
    <figure class="rimg">
      <img src="<?= h($obrazy['zespol']['src']) ?>"<?= $obrazy['zespol']['srcset'] ? ' srcset="' . h($obrazy['zespol']['srcset']) . '" sizes="(max-width: 900px) 100vw, 480px"' : '' ?> alt="<?= hx('o_nas.zdjecie_alt') ?>" loading="lazy" decoding="async" width="<?= (int)$obrazy['zespol']['szerokosc'] ?>" height="<?= (int)$obrazy['zespol']['wysokosc'] ?>"<?= $ed ? ' data-img="zespol"' : '' ?>>
      <?php if ($obrazy['zespol']['ai']): ?><figcaption class="ai-nota"><?= hx('wspolne.ai_zdjecie') ?></figcaption><?php endif; ?>
    </figure>
    <div>
      <span class="kicker"<?= ed('o_nas.kicker') ?>><?= hx('o_nas.kicker') ?></span>
      <h2 id="h-onas"<?= ed('o_nas.tytul') ?>><?= tx('o_nas.tytul') ?></h2>
      <p class="lede odstep"<?= ed('o_nas.lede') ?>><?= tx('o_nas.lede') ?></p>
      <div class="people"<?= li('o_nas.osoby') ?>>
        <?php foreach ($t['o_nas']['osoby'] as $i => $o): ?><div<?= el("o_nas.osoby.$i") ?>>
          <h3<?= ed("o_nas.osoby.$i.imie") ?>><?= h($o['imie']) ?></h3>
          <span class="role"<?= ed("o_nas.osoby.$i.rola") ?>><?= h($o['rola']) ?></span>
          <p<?= ed("o_nas.osoby.$i.opis") ?>><?= tx("o_nas.osoby.$i.opis") ?></p>
        </div>
        <?php endforeach; ?></div>
      <div class="never" aria-label="<?= hx('o_nas.czego_nie_robimy_aria') ?>"<?= li('o_nas.czego_nie_robimy') ?>>
        <?php foreach ($t['o_nas']['czego_nie_robimy'] as $i => $n): ?><div<?= el("o_nas.czego_nie_robimy.$i") ?>><b<?= ed("o_nas.czego_nie_robimy.$i.tytul") ?>><?= tx("o_nas.czego_nie_robimy.$i.tytul") ?></b><span<?= ed("o_nas.czego_nie_robimy.$i.tekst") ?>><?= tx("o_nas.czego_nie_robimy.$i.tekst") ?></span></div>
        <?php endforeach; ?></div>
    </div>
  </div>
</section>
