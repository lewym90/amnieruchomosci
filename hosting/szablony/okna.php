<dialog id="dlg-oferta" class="dlg-oferta" aria-labelledby="do-t">
  <div class="dh"><h2 id="do-t"><?= hx('js.oferta') ?></h2><button class="x" type="button" data-close aria-label="<?= hx('wspolne.zamknij') ?>">×</button></div>
  <div class="db" id="do-tresc"></div>
</dialog>
<?php foreach ($t['okna'] as $k => $okno): if (!is_array($okno) || !isset($okno['tresc'])) continue; ?><dialog id="dlg-<?= h($k) ?>" aria-labelledby="dlg-<?= h($k) ?>-t">
  <div class="dh"><h2 id="dlg-<?= h($k) ?>-t"<?= ed("okna.$k.tytul") ?>><?= h($okno['tytul']) ?></h2><button class="x" type="button" data-close aria-label="<?= hx('wspolne.zamknij') ?>">×</button></div>
  <div class="db"<?= li("okna.$k.tresc") ?>>
    <?php foreach ($okno['tresc'] as $i => $b): $p = "okna.$k.tresc.$i"; ?><?php if (isset($b['naglowek'])): ?><h3<?= el($p) ?><?= ed("$p.naglowek") ?>><?= h($b['naglowek']) ?></h3>
    <?php elseif (isset($b['lista'])): ?><ul<?= el($p) ?>><?php foreach ($b['lista'] as $n => $l): ?><li<?= ed("$p.lista.$n") ?>><?= tx("$p.lista.$n") ?></li><?php endforeach; ?></ul>
    <?php else: ?><p<?= el($p) ?><?= ed("$p.akapit") ?>><?= tx("$p.akapit") ?></p>
    <?php endif; ?><?php endforeach; ?></div>
</dialog>
<?php endforeach; ?>
