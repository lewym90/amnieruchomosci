<?php $n = count($t['uslugi']['lista']); ?><section class="sec bez-gory" id="uslugi" aria-labelledby="h-uslugi"<?= sek('uslugi') ?>>
  <div class="wrap">
    <div class="svc-head">
      <div><span class="kicker"<?= ed('uslugi.kicker') ?>><?= hx('uslugi.kicker') ?></span><h2 id="h-uslugi"<?= ed('uslugi.tytul') ?>><?= tx('uslugi.tytul') ?></h2></div>
    </div>
    <div class="svc"<?= li('uslugi.lista') ?>>
      <?php foreach ($t['uslugi']['lista'] as $i => $u): $b = "uslugi.lista.$i"; ?><article class="svc-row" aria-label="<?= formatuj($t['uslugi']['licznik'], ['n' => $i + 1, 'm' => $n]) ?>"<?= el($b) ?>>
        <span class="svc-n"><?= sprintf('%02d', $i + 1) ?> / <?= sprintf('%02d', $n) ?></span><h3><span<?= ed("$b.tytul") ?>><?= h($u['tytul']) ?></span><small<?= ed("$b.podtytul") ?>><?= tx("$b.podtytul") ?></small></h3>
        <div>
          <?php foreach ($u['akapity'] as $k => $a): ?><p<?= ed("$b.akapity.$k") ?>><?= tx("$b.akapity.$k") ?></p>
          <?php endforeach; ?><?php if (!empty($u['link'])): ?><p><a class="more" href="#<?= h($u['link']['cel']) ?>"<?= ed("$b.link.tekst") ?>><?= h($u['link']['tekst']) ?></a></p><?php endif; ?>
        </div>
        <div class="meta"><div><b<?= ed('uslugi.dla_kogo') ?>><?= hx('uslugi.dla_kogo') ?></b><span<?= ed("$b.dla_kogo") ?>><?= tx("$b.dla_kogo") ?></span></div><div><b<?= ed('uslugi.wynagrodzenie') ?>><?= hx('uslugi.wynagrodzenie') ?></b><span<?= ed("$b.wynagrodzenie") ?>><?= tx("$b.wynagrodzenie") ?></span></div></div>
      </article>
      <?php endforeach; ?></div>
    <div class="svc-nav" aria-hidden="true"><div class="svc-dots"><?php for ($i = 0; $i < $n; $i++): ?><button type="button" tabindex="-1"<?= $i === 0 ? ' aria-current="true"' : '' ?>></button><?php endfor; ?></div><span class="svc-count"><?= formatuj($t['uslugi']['licznik'], ['n' => 1, 'm' => $n]) ?></span></div>
  </div>
</section>
