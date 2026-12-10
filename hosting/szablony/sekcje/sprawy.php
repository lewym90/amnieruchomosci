<section class="sec hard" id="sprawy-trudne" aria-labelledby="h-hard"<?= sek('sprawy') ?>>
  <div class="wrap">
    <div>
      <span class="kicker"<?= ed('sprawy.kicker') ?>><?= hx('sprawy.kicker') ?></span>
      <h2 id="h-hard"<?= ed('sprawy.tytul') ?>><?= tx('sprawy.tytul') ?></h2>
      <p class="lede odstep"<?= ed('sprawy.lede') ?>><?= tx('sprawy.lede') ?></p>
      <div<?= li('sprawy.akapity') ?>><?php foreach ($t['sprawy']['akapity'] as $i => $a): ?><p<?= el("sprawy.akapity.$i") ?><?= ed("sprawy.akapity.$i") ?>><?= tx("sprawy.akapity.$i") ?></p>
      <?php endforeach; ?></div><p class="muted"<?= ed('sprawy.uwaga') ?>><?= tx('sprawy.uwaga') ?></p>
      <div class="cta-row"><a class="btn" href="#kontakt" data-tab="sell" data-hard="1"<?= ed('sprawy.przycisk') ?>><?= hx('sprawy.przycisk') ?></a></div>
    </div>
    <ul class="cases" aria-label="<?= hx('sprawy.przyklady_aria') ?>"<?= li('sprawy.przyklady') ?>>
      <?php foreach ($t['sprawy']['przyklady'] as $i => $p): ?><li<?= el("sprawy.przyklady.$i") ?><?= ed("sprawy.przyklady.$i") ?>><?= tx("sprawy.przyklady.$i") ?></li>
      <?php endforeach; ?></ul>
  </div>
</section>
