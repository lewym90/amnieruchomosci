<section class="hero" id="top" aria-labelledby="h1"<?= sek('hero') ?>>
  <div class="wrap hero-in">
    <div class="hero-tekst">
      <p class="area"><span class="pkt" aria-hidden="true"></span><span<?= ed('hero.obszar') ?>><?= tx('hero.obszar') ?></span></p>
      <h1 id="h1"<?= ed('hero.tytul') ?>><?= tx('hero.tytul') ?></h1>
      <p class="lede"<?= ed('hero.lede') ?>><?= tx('hero.lede') ?></p>
      <div class="ctas">
        <a class="btn strz" href="#kontakt" data-tab="sell"<?= ed('hero.przycisk_sprzedaje') ?>><?= hx('hero.przycisk_sprzedaje') ?></a>
        <a class="btn ghost" href="#kontakt" data-tab="buy"<?= ed('hero.przycisk_kupuje') ?>><?= hx('hero.przycisk_kupuje') ?></a>
      </div>
    </div>
    <div class="hero-rys" id="hero-rys">
      <?php include KAT . '/szablony/sekcje/_fasada.html'; ?>
      <aside class="check" aria-label="<?= hx('hero.lista_tytul') ?>">
        <h2<?= ed('hero.lista_tytul') ?>><?= hx('hero.lista_tytul') ?></h2>
        <ol id="checklist"<?= li('hero.lista') ?>>
          <?php foreach ($t['hero']['lista'] as $i => $p): ?><li<?= el("hero.lista.$i") ?>><b<?= ed("hero.lista.$i") ?>><?= tx("hero.lista.$i") ?></b><svg viewBox="0 0 20 20" fill="none" stroke="#C6A15B" stroke-width="1.6" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg></li>
          <?php endforeach; ?></ol>
        <p class="note"<?= ed('hero.lista_nota') ?>><?= tx('hero.lista_nota') ?></p>
      </aside>
    </div>
  </div>
  <div class="wrap hero-dol" aria-hidden="true"><span>50°03′N&nbsp;&nbsp;19°56′E</span><i></i></div>
</section>
