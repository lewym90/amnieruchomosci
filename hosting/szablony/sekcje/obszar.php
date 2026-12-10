<section class="sec jasna" id="obszar" aria-labelledby="h-obszar"<?= sek('obszar') ?>>
  <div class="wrap obszar">
    <div>
      <span class="kicker"<?= ed('obszar.kicker') ?>><?= hx('obszar.kicker') ?></span>
      <h2 id="h-obszar"<?= ed('obszar.tytul') ?>><?= tx('obszar.tytul') ?></h2>
      <p class="lede odstep"<?= ed('obszar.lede') ?>><?= tx('obszar.lede') ?></p>
      <p class="muted"<?= ed('obszar.nota') ?>><?= tx('obszar.nota') ?></p>
    </div>
    <div class="obszar-grupy"<?= li('obszar.grupy') ?>>
      <?php foreach ($t['obszar']['grupy'] as $i => $g): ?><div class="obszar-g"<?= el("obszar.grupy.$i") ?>>
        <h3<?= ed("obszar.grupy.$i.nazwa") ?>><?= h($g['nazwa']) ?></h3>
        <ul<?= li("obszar.grupy.$i.miejsca") ?>><?php foreach ($g['miejsca'] as $k => $m): ?><li<?= el("obszar.grupy.$i.miejsca.$k") ?><?= ed("obszar.grupy.$i.miejsca.$k") ?>><?= h($m) ?></li><?php endforeach; ?></ul>
      </div>
      <?php endforeach; ?></div>
  </div>
</section>
