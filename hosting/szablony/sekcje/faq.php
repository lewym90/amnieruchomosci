<?php $wid = (int)$t['faq']['widoczne']; $pyt = $t['faq']['pytania'];
$pytanie = function ($i, $p) { ?><details<?= el("faq.pytania.$i") ?>><summary<?= ed("faq.pytania.$i.pytanie") ?>><?= tx("faq.pytania.$i.pytanie") ?></summary><div class="a"><?php foreach ($p['odpowiedz'] as $k => $a): ?><p<?= ed("faq.pytania.$i.odpowiedz.$k") ?>><?= tx("faq.pytania.$i.odpowiedz.$k") ?></p><?php endforeach; ?></div></details><?php };
?><section class="sec bez-gory jasna" id="formalnosci" aria-labelledby="h-faq"<?= sek('faq') ?>>
  <div class="wrap faq">
    <div>
      <span class="kicker"<?= ed('faq.kicker') ?>><?= hx('faq.kicker') ?></span>
      <h2 id="h-faq"<?= ed('faq.tytul') ?>><?= tx('faq.tytul') ?></h2>
      <p class="lede odstep"<?= ed('faq.lede') ?>><?= tx('faq.lede') ?></p>
    </div>
    <div<?= li('faq.pytania') ?>>
      <?php foreach (array_slice($pyt, 0, $wid, true) as $i => $p) $pytanie($i, $p); ?>
      <?php $reszta = array_slice($pyt, $wid, null, true); if ($reszta): ?><details class="more-faq"<?= $ed ? ' open' : '' ?>><summary><?= formatuj($t['faq']['wiecej'], ['n' => count($reszta)]) ?></summary><div class="mf">
      <?php foreach ($reszta as $i => $p) $pytanie($i, $p); ?>
      </div></details><?php endif; ?>
    </div>
  </div>
</section>
