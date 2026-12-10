<?php $F = "kontakt.formularz"; ?><section class="sec report" id="kontakt" aria-labelledby="h-kontakt"<?= sek("kontakt") ?>>
  <div class="wrap contact">
    <div>
      <span class="kicker"<?= ed("kontakt.kicker") ?>><?= hx("kontakt.kicker") ?></span>
      <h2 id="h-kontakt"<?= ed("kontakt.tytul") ?>><?= tx("kontakt.tytul") ?></h2>
      <p class="lede odstep"<?= ed("kontakt.lede") ?>><?= tx("kontakt.lede") ?></p>
      <?php if (!empty($w["firma"]["telefon"]) || !empty($w["firma"]["email"])): ?><div class="quick"><?php if (!empty($w["firma"]["telefon"])): ?><a class="btn" href="tel:<?= h(tel($w["firma"]["telefon"])) ?>"><?= hx("kontakt.przycisk_telefon") ?></a><?php endif; ?><?php if (!empty($w["firma"]["email"])): ?><a class="btn ghost" href="mailto:<?= h($w["firma"]["email"]) ?>"><?= hx("kontakt.przycisk_email") ?></a><?php endif; ?></div><?php endif; ?>
      <div class="cdata">
        <div><span><?= hx("kontakt.etykiety.telefon") ?></span><?php if (!empty($w["firma"]["telefon"])): ?><a href="tel:<?= h(tel($w["firma"]["telefon"])) ?>"><?= h($w["firma"]["telefon"]) ?></a><?php else: ?><b><?= $pola["telefon"] ?></b><?php endif; ?></div>
        <div><span><?= hx("kontakt.etykiety.email") ?></span><?php if (!empty($w["firma"]["email"])): ?><a href="mailto:<?= h($w["firma"]["email"]) ?>"><?= h($w["firma"]["email"]) ?></a><?php else: ?><b><?= $pola["email"] ?></b><?php endif; ?></div>
        <div><span><?= hx("kontakt.etykiety.adres") ?></span><b><?= $pola["adres"] ?></b></div>
        <div><span><?= hx("kontakt.etykiety.obszar") ?></span><b><a href="#obszar"><?= hx("kontakt.obszar") ?></a></b></div>
        <div><span><?= hx("kontakt.etykiety.spotkania") ?></span><b><?= tx("kontakt.spotkania") ?></b></div>
      </div>
    </div>

    <div class="formcard">
      <div class="tabs" role="tablist" aria-label="<?= hx("kontakt.formularz.zakladki_aria") ?>">
        <button type="button" role="tab" id="t-sell" aria-selected="true" aria-controls="p-sell"><?= hx("kontakt.formularz.zakladka_sprzedaz") ?></button>
        <button type="button" role="tab" id="t-buy" aria-selected="false" aria-controls="p-buy" tabindex="-1"><?= hx("kontakt.formularz.zakladka_kupno") ?></button>
      </div>

      <div role="tabpanel" id="p-sell" aria-labelledby="t-sell">
        <form id="f-sell" novalidate>
          <div class="stepper" aria-hidden="true"><i class="done"></i><i></i><i></i></div>
          <p class="sr" aria-live="polite" id="sell-live"><?= formatuj(t("kontakt.formularz.krok"), ["n" => 1]) ?></p>
          <fieldset class="fstep cur" data-step="1">
            <legend class="sr"><?= hx("kontakt.formularz.krok1") ?></legend>
            <span class="field"><span><?= hx("kontakt.formularz.sprawa") ?></span></span>
            <div class="chips" role="radiogroup" aria-label="<?= hx("kontakt.formularz.sprawa") ?>">
              <?php foreach (t("kontakt.formularz.sprawy") as $i => $o): ?><label><input type="radio" name="sprawa" value="<?= h($o["wartosc"]) ?>"<?= $i === 0 ? " checked" : "" ?>><span><?= h($o["tekst"]) ?></span></label>
              <?php endforeach; ?></div>
            <span class="field"><span><?= hx("kontakt.formularz.rodzaj") ?></span></span>
            <div class="chips" role="radiogroup" aria-label="<?= hx("kontakt.formularz.rodzaj") ?>">
              <?php foreach (t("kontakt.formularz.rodzaje") as $i => $o): ?><label><input type="radio" name="rodzaj" value="<?= h($o["wartosc"]) ?>"<?= $i === 0 ? " checked" : "" ?>><span><?= h($o["tekst"]) ?></span></label>
              <?php endforeach; ?></div>
            <div class="fnav"><span></span><button class="btn" type="button" data-next><?= hx("kontakt.formularz.dalej") ?></button></div>
          </fieldset>

          <fieldset class="fstep" data-step="2">
            <legend class="sr"><?= hx("kontakt.formularz.krok2") ?></legend>
            <div class="grid2">
              <label class="field"><span><?= hx("kontakt.formularz.lokalizacja") ?></span><input name="lokalizacja" required autocomplete="off" maxlength="160" placeholder="<?= hx("kontakt.formularz.lokalizacja_przyklad") ?>"></label>
              <label class="field"><span><?= hx("kontakt.formularz.metraz") ?></span><input name="metraz" inputmode="decimal" maxlength="12" placeholder="<?= hx("kontakt.formularz.metraz_przyklad") ?>"></label>
            </div>
            <label class="field"><span><?= hx("kontakt.formularz.sytuacja") ?></span>
              <select name="sytuacja">
                <?php foreach (t("kontakt.formularz.sytuacje") as $i => $o): ?><option value="<?= h($o["wartosc"]) ?>"><?= h($o["tekst"]) ?></option>
                <?php endforeach; ?></select>
            </label>
            <p class="hint"><?= tx("kontakt.formularz.uwaga") ?></p>
            <p class="err" id="e2" role="alert"></p>
            <div class="fnav"><button class="btn ghost" type="button" data-prev><?= hx("kontakt.formularz.wstecz") ?></button><button class="btn" type="button" data-next><?= hx("kontakt.formularz.dalej") ?></button></div>
          </fieldset>

          <fieldset class="fstep" data-step="3">
            <legend class="sr"><?= hx("kontakt.formularz.krok3") ?></legend>
            <label class="field"><span><?= hx("kontakt.formularz.imie") ?></span><input name="imie" required autocomplete="given-name" maxlength="80"></label>
            <div class="grid2">
              <label class="field"><span><?= hx("kontakt.formularz.telefon") ?></span><input name="telefon" type="tel" inputmode="tel" autocomplete="tel" maxlength="30"></label>
              <label class="field"><span><?= hx("kontakt.formularz.email") ?></span><input name="email" type="email" inputmode="email" autocomplete="email" maxlength="120" spellcheck="false"></label>
            </div>
            <p class="hint"><?= hx("kontakt.formularz.kontakt_nota") ?></p>
            <label class="field"><span><?= hx("kontakt.formularz.wiadomosc") ?></span><textarea name="wiadomosc" maxlength="1200"></textarea></label>
            <label class="hp" aria-hidden="true">Strona www<input name="strona_www" tabindex="-1" autocomplete="off"></label>
            <label class="consent"><input type="checkbox" name="zgoda" required><span><?= tx("kontakt.formularz.zgoda") ?></span></label>
            <p class="err" id="e3" role="alert"></p>
            <div class="fnav"><button class="btn ghost" type="button" data-prev><?= hx("kontakt.formularz.wstecz") ?></button><button class="btn" type="submit"><?= hx("kontakt.formularz.wyslij") ?></button></div>
          </fieldset>
        </form>
        <div class="done-box" id="d-sell" tabindex="-1"></div>
      </div>

      <div role="tabpanel" id="p-buy" aria-labelledby="t-buy" hidden>
        <form id="f-buy" novalidate>
          <span class="field"><span><?= hx("kontakt.formularz.cel") ?></span></span>
          <div class="chips" role="radiogroup" aria-label="<?= hx("kontakt.formularz.cel") ?>">
            <?php foreach (t("kontakt.formularz.cele") as $i => $o): ?><label><input type="radio" name="cel" value="<?= h($o["wartosc"]) ?>"<?= $i === 0 ? " checked" : "" ?>><span><?= h($o["tekst"]) ?></span></label>
            <?php endforeach; ?></div>
          <div class="grid2">
            <label class="field"><span><?= hx("kontakt.formularz.rodzaj") ?></span><select name="rodzaj"><?php foreach (t("kontakt.formularz.rodzaje") as $i => $o): ?><option value="<?= h($o["wartosc"]) ?>"><?= h($o["tekst"]) ?></option><?php endforeach; ?></select></label>
            <label class="field"><span><?= hx("kontakt.formularz.lokalizacja_kupno") ?></span><input name="lokalizacja" maxlength="160" placeholder="<?= hx("kontakt.formularz.lokalizacja_kupno_przyklad") ?>"></label>
          </div>
          <div class="grid2 tylko-raport" hidden>
            <label class="field"><span><?= hx("kontakt.formularz.raport_link") ?></span><input name="link" maxlength="300" autocomplete="off"></label>
            <label class="field"><span><?= hx("kontakt.formularz.raport_termin") ?></span><input name="termin_zadatku" type="date"></label>
          </div>
          <label class="field"><span><?= hx("kontakt.formularz.kryteria") ?></span><textarea name="kryteria" maxlength="1200"></textarea></label>
          <label class="field"><span><?= hx("kontakt.formularz.imie") ?></span><input name="imie" required autocomplete="given-name" maxlength="80"></label>
          <div class="grid2">
            <label class="field"><span><?= hx("kontakt.formularz.telefon") ?></span><input name="telefon" type="tel" inputmode="tel" autocomplete="tel" maxlength="30"></label>
            <label class="field"><span><?= hx("kontakt.formularz.email") ?></span><input name="email" type="email" inputmode="email" autocomplete="email" maxlength="120" spellcheck="false"></label>
          </div>
          <p class="hint"><?= hx("kontakt.formularz.kontakt_nota") ?></p>
          <label class="hp" aria-hidden="true">Strona www<input name="strona_www" tabindex="-1" autocomplete="off"></label>
          <label class="consent"><input type="checkbox" name="zgoda" required><span><?= tx("kontakt.formularz.zgoda") ?></span></label>
          <p class="err" id="e-buy" role="alert"></p>
          <button class="btn" type="submit"><?= hx("kontakt.formularz.wyslij") ?></button>
        </form>
        <div class="done-box" id="d-buy" tabindex="-1"></div>
      </div>
    </div>
  </div>
</section>
