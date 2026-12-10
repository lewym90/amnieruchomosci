<section class="sec report" id="raport" aria-labelledby="h-raport"<?= sek('raport') ?>>
  <div class="wrap report-grid">
    <div>
      <span class="kicker"<?= ed('raport.kicker') ?>><?= hx('raport.kicker') ?></span>
      <h2 id="h-raport"<?= ed('raport.tytul') ?>><?= tx('raport.tytul') ?></h2>
      <p class="lede odstep"<?= ed('raport.lede') ?>><?= tx('raport.lede') ?></p>
      <ul class="nots" aria-label="<?= hx('raport.czym_nie_jest_aria') ?>"<?= li('raport.czym_nie_jest') ?>>
        <?php foreach ($t['raport']['czym_nie_jest'] as $i => $x): ?><li<?= el("raport.czym_nie_jest.$i") ?><?= ed("raport.czym_nie_jest.$i") ?>><?= tx("raport.czym_nie_jest.$i") ?></li>
        <?php endforeach; ?></ul>
      <div class="cta-row"><a class="btn" href="#kontakt" data-tab="buy" data-raport="1"<?= ed('raport.przycisk') ?>><?= hx('raport.przycisk') ?></a></div>
      <figure class="photo rimg">
        <img src="<?= h($obrazy['raport']['src']) ?>"<?= $obrazy['raport']['srcset'] ? ' srcset="' . h($obrazy['raport']['srcset']) . '" sizes="(max-width: 980px) 100vw, 560px"' : '' ?> alt="<?= hx('raport.zdjecie_alt') ?>" loading="lazy" decoding="async" width="<?= (int)$obrazy['raport']['szerokosc'] ?>" height="<?= (int)$obrazy['raport']['wysokosc'] ?>"<?= $ed ? ' data-img="raport"' : '' ?>>
        <figcaption><span<?= ed('raport.zdjecie_podpis') ?>><?= tx('raport.zdjecie_podpis') ?></span><?php if ($obrazy['raport']['ai']): ?> <span class="ai-nota"><?= hx('wspolne.ai_zdjecie') ?></span><?php endif; ?></figcaption>
      </figure>
    </div>
    <div class="sheet" aria-label="<?= hx('raport.arkusz_aria') ?>">
      <div class="top"><img src="<?= st('img/znak.webp') ?>" alt="<?= h($w['firma']['marka']) ?>" width="63" height="40"><div><?php foreach ($t['raport']['arkusz_naglowek'] as $i => $l): ?><span<?= ed("raport.arkusz_naglowek.$i") ?>><?= h($l) ?></span><?= $i < count($t['raport']['arkusz_naglowek']) - 1 ? '<br>' : '' ?><?php endforeach; ?></div></div>
      <h3<?= ed('raport.arkusz_tytul') ?>><?= hx('raport.arkusz_tytul') ?></h3>
      <p class="sub"<?= ed('raport.arkusz_podtytul') ?>><?= tx('raport.arkusz_podtytul') ?></p>
      <ol class="toc" id="toc"<?= li('raport.sekcje') ?>>
        <?php foreach ($t['raport']['sekcje'] as $i => $s): ?><li<?= $i >= 5 ? ' class="x"' : '' ?><?= el("raport.sekcje.$i") ?>><div><b<?= ed("raport.sekcje.$i.tytul") ?>><?= h($s['tytul']) ?></b><span<?= ed("raport.sekcje.$i.opis") ?>><?= tx("raport.sekcje.$i.opis") ?></span></div></li>
        <?php endforeach; ?><li class="last x"><div><b<?= ed('raport.sekcja_zrodla.tytul') ?>><?= hx('raport.sekcja_zrodla.tytul') ?></b><span<?= ed('raport.sekcja_zrodla.opis') ?>><?= tx('raport.sekcja_zrodla.opis') ?></span></div></li>
      </ol>
      <button type="button" class="toc-more" id="tocMore" aria-expanded="false" aria-controls="toc"><?= hx('raport.przycisk_wiecej') ?></button>
      <div class="clause"><p<?= ed('raport.klauzula') ?>><?= tx('raport.klauzula') ?></p></div>
    </div>
  </div>
</section>
