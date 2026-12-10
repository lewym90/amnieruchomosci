<section class="rules" aria-label="<?= hx('zasady.aria') ?>"<?= sek('zasady') ?>>
  <div class="wrap"<?= li('zasady.lista') ?>>
    <?php foreach ($t['zasady']['lista'] as $i => $z): ?><div class="rule-i"<?= el("zasady.lista.$i") ?>><strong<?= ed("zasady.lista.$i.tytul") ?>><?= tx("zasady.lista.$i.tytul") ?></strong><span<?= ed("zasady.lista.$i.tekst") ?>><?= tx("zasady.lista.$i.tekst") ?></span></div>
    <?php endforeach; ?></div>
</section>
