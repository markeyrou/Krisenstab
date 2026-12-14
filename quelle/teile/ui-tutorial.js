// ===== UI-TUTORIAL (Agent ui-tutorial): Sprechblase der geführten ersten Runde in #ks-tutorial =====
// Liest state nur. Vorrücken (tutorialPruefe) geschieht nach dem Zeichnen in einem requestAnimationFrame, danach render().

const uitutorial_SCHLUESSEL = 'krisenstab-europa-tutorial';

function uitutorial_sicht() {
  if (!UI.sicht.tutorial) UI.sicht.tutorial = { geplant: false, liefVorher: false, html: '', anker: null };
  return UI.sicht.tutorial;
}

// „Schon gesehen“-Marke (nur mit localStorage; ohne läuft das Tutorial einfach jedes Mal)
function uitutorial_gesehen() {
  try { return window.localStorage.getItem(uitutorial_SCHLUESSEL) === 'gesehen'; } catch (e) { return false; }
}
function uitutorial_merke(gesehen) {
  try {
    if (gesehen) window.localStorage.setItem(uitutorial_SCHLUESSEL, 'gesehen');
    else window.localStorage.removeItem(uitutorial_SCHLUESSEL);
  } catch (e) { /* ohne Speicher kein Problem */ }
}

// Knopf, dessen sichtbarer Text mit „wort“ beginnt (Tastenhinweise dahinter stören nicht)
function uitutorial_knopf(bereich, wort) {
  const wurzel = typeof bereich === 'string' ? uiEl(bereich) : bereich;
  if (!wurzel) return null;
  const kandidaten = wurzel.querySelectorAll('button, [role="button"], [data-akt]');
  const ziel = wort.toLowerCase();
  let treffer = null;
  for (let i = 0; i < kandidaten.length; i++) {
    const el = kandidaten[i];
    const t = String(el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (t.indexOf(ziel) !== 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    // das innerste passende Element bevorzugen
    if (!treffer || treffer.contains(el)) treffer = el;
  }
  return treffer;
}

// Wohin zeigt die Blase? → { el, art:'knopf'|'dialog' } oder null (frei oben auf der Karte)
function uitutorial_anker(schritt, dialogArt) {
  const id = schritt.id;
  if (id === 'bewegen') return { el: uitutorial_knopf('ks-unten', 'Bewegen'), art: 'knopf' };
  if (id === 'angriff') return { el: uitutorial_knopf('ks-unten', 'Angreifen'), art: 'knopf' };
  if (id === 'kaufen') return { el: uitutorial_knopf('ks-unten', 'Bauen'), art: 'knopf' };
  if (id === 'diplomatie') {
    if (dialogArt === 'stab') return { el: uitutorial_knopf('ks-dialoge', 'Partner'), art: 'knopf' };
    return { el: uitutorial_knopf('ks-unten', 'Stab'), art: 'knopf' };
  }
  if (id === 'rundeBeenden') return { el: uitutorial_knopf('ks-unten', 'Runde beenden'), art: 'knopf' };
  if (id === 'bericht') {
    const schicht = uiEl('ks-dialoge');
    return { el: schicht ? schicht.querySelector('.ks-dialog') : null, art: 'dialog' };
  }
  return null;
}

// Soll die Blase gerade zu sehen sein? (bei offenem Dialog nur Bericht bzw. Stab-Auswahl)
function uitutorial_sichtbar(schritt) {
  if (!schritt || state.bildschirm !== 'spiel' || UI.sicht.gegnerzugLaeuft) return false;
  const art = uiDialogArt();
  if (!art) return schritt.id !== 'bericht';
  if (schritt.id === 'bericht' && art === 'bericht') return true;
  if (schritt.id === 'diplomatie' && art === 'stab') return true;
  return false;
}

function uitutorial_zeichne() {
  const box = uiEl('ks-tutorial');
  if (!box) return;
  const s = (typeof tutorialSchritt === 'function') ? tutorialSchritt() : null;
  const sichtbar = !!s && uitutorial_sichtbar(s);
  let html = '';
  // Während der Zielwahl nur eine schmale Zeile, damit die Karte frei bleibt
  const knapp = sichtbar && s.id === 'bewegen' && state.auswahl && state.auswahl.modus === 'bewegen';
  if (knapp) {
    html = '<section class="uitutorial-blase uitutorial-knapp uitutorial-wartet" aria-live="polite">' +
      '<div class="uitutorial-kopf"><h2 class="uitutorial-titel">Tippe jetzt eine leuchtende Region an.</h2>' +
      '<span class="uitutorial-nr">' + uiEsc(s.nr + ' von ' + s.anzahl) + '</span></div></section>';
  } else if (sichtbar) {
    html = '<section class="uitutorial-blase uitutorial-wartet" aria-labelledby="uitutorial-titel" aria-live="polite">' +
      '<div class="uitutorial-kopf"><h2 class="uitutorial-titel" id="uitutorial-titel">' + uiEsc(s.titel) + '</h2>' +
      '<span class="uitutorial-nr">' + uiEsc(s.nr + ' von ' + s.anzahl) + '</span></div>' +
      '<p class="uitutorial-text">' + uiEsc(s.text) + '</p>' +
      (s.warteAuf === 'weiter' ? '' : '<p class="uitutorial-hinweis">Es geht weiter, sobald du es gemacht hast.</p>') +
      '<div class="uitutorial-knoepfe">' +
      '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uitutorial-beenden">Tutorial beenden</button>' +
      (s.warteAuf === 'weiter' ? '<button type="button" class="ks-knopf uitutorial-weiter" data-akt="uitutorial-weiter">' + (s.nr === s.anzahl ? 'Fertig' : 'Weiter') + '</button>' : '') +
      '</div></section><div class="uitutorial-ring" aria-hidden="true" hidden></div>';
  }
  uiSetze(box, html);
  box.classList.toggle('uitutorial-ueber-dialog', sichtbar && !!uiDialogArt());
  // nach dem Zeichnen aller Module: Logik prüfen und Blase anlegen
  const v = uitutorial_sicht();
  if (!v.geplant) {
    v.geplant = true;
    window.requestAnimationFrame(uitutorial_nachZeichnen);
  }
}

function uitutorial_nachZeichnen() {
  const v = uitutorial_sicht();
  v.geplant = false;
  if (!state) return;
  // „Tutorial neu starten“ löscht die Gesehen-Marke
  if (typeof tut_neuGewuenscht !== 'undefined' && tut_neuGewuenscht === true) {
    tut_neuGewuenscht = false;
    uitutorial_merke(false);
  }
  const t = state.tutorial;
  const laeuft = typeof tutorialSchritt === 'function' && tutorialSchritt() !== null;
  // Nur beim ersten Spiel: frische Partie (noch nie geprüft) und Marke vorhanden → still aus
  if (laeuft && t && t.schritt === 0 && t.erzwungen !== true && !t.basis && state.runde === 1 && uitutorial_gesehen()) {
    if (typeof tutorialBeenden === 'function') tutorialBeenden();
    v.liefVorher = false;
    render();
    return;
  }
  let geaendert = false;
  if (laeuft && typeof tutorialPruefe === 'function') geaendert = tutorialPruefe() === true;
  const laeuftJetzt = typeof tutorialSchritt === 'function' && tutorialSchritt() !== null;
  if (v.liefVorher && !laeuftJetzt && state.bildschirm === 'spiel') uitutorial_merke(true);
  v.liefVorher = laeuftJetzt;
  if (geaendert) { render(); return; }
  uitutorial_platziere();
}

// Blase neben den Anker setzen, ohne ihn zu verdecken
function uitutorial_platziere(zweiterVersuch) {
  const box = uiEl('ks-tutorial');
  const blase = box ? box.querySelector('.uitutorial-blase') : null;
  const ring = box ? box.querySelector('.uitutorial-ring') : null;
  if (!blase) return;
  const s = (typeof tutorialSchritt === 'function') ? tutorialSchritt() : null;
  if (!s) return;
  const vw = window.innerWidth, vh = window.innerHeight, rand = 10, luft = 16;
  const a = blase.classList.contains('uitutorial-knapp') ? null : uitutorial_anker(s, uiDialogArt());
  const ziel = a && a.el ? a.el.getBoundingClientRect() : null;
  if (!zweiterVersuch) { blase.classList.remove('uitutorial-eng', 'uitutorial-flach'); blase.style.width = ''; }
  const w = blase.offsetWidth, h = blase.offsetHeight;
  let x, y, pfeil = '', pfeilX = 0;
  blase.classList.remove('uitutorial-pfeil-unten', 'uitutorial-pfeil-oben');
  if (ziel && a.art === 'knopf') {
    const mitte = ziel.left + ziel.width / 2;
    x = Math.max(rand, Math.min(vw - w - rand, mitte - w / 2));
    if (ziel.top - h - luft >= rand) { y = ziel.top - h - luft; pfeil = 'uitutorial-pfeil-unten'; }
    else if (ziel.bottom + luft + h <= vh - rand) { y = ziel.bottom + luft; pfeil = 'uitutorial-pfeil-oben'; }
    else {
      // weder oben noch unten Platz: seitlich oder in eine Ecke, wo der Anker am wenigsten verdeckt wird
      const ym = Math.max(rand, Math.min(vh - h - rand, ziel.top + ziel.height / 2 - h / 2));
      const plaetze = [[ziel.left - w - luft, ym], [ziel.right + luft, ym], [rand, rand], [vw - w - rand, rand], [rand, vh - h - rand], [vw - w - rand, vh - h - rand]];
      let beste = null, besteFlaeche = Infinity;
      for (const p of plaetze) {
        const px = Math.max(rand, Math.min(vw - w - rand, p[0])), py = Math.max(rand, Math.min(vh - h - rand, p[1]));
        const fl = Math.max(0, Math.min(px + w, ziel.right) - Math.max(px, ziel.left)) * Math.max(0, Math.min(py + h, ziel.bottom) - Math.max(py, ziel.top));
        if (fl < besteFlaeche) { besteFlaeche = fl; beste = [px, py]; }
      }
      x = beste[0]; y = beste[1];
      // Fenster zu klein: Text ausblenden und noch einmal versuchen
      if (besteFlaeche > 0 && !zweiterVersuch) { blase.classList.add('uitutorial-eng'); uitutorial_platziere(true); return; }
    }
    pfeilX = Math.max(22, Math.min(w - 22, mitte - x));
  } else if (ziel && a.art === 'dialog') {
    // über dem Lagebericht; sonst daneben; sonst ganz oben (der Fuß mit „Weiter“ bleibt frei)
    const links = ziel.left - luft - rand, rechts = vw - ziel.right - luft - rand;
    if (ziel.top - h - luft >= rand) { y = ziel.top - h - luft; x = Math.max(rand, Math.min(vw - w - rand, ziel.left + ziel.width / 2 - w / 2)); }
    else if (Math.max(links, rechts) >= 200) {
      // schmaler daneben
      const breite = Math.min(w, Math.max(links, rechts));
      blase.style.width = Math.floor(breite) + 'px';
      x = links >= rechts ? ziel.left - luft - breite : ziel.right + luft;
      y = Math.max(rand, Math.min(vh - blase.offsetHeight - rand, ziel.top));
    } else if (!zweiterVersuch) { blase.classList.add('uitutorial-eng', 'uitutorial-flach'); uitutorial_platziere(true); return; }   // flache Zeile ganz oben
    else { x = Math.max(rand, vw - w - rand); y = Math.max(rand, Math.min(ziel.top - h - luft, rand)); }   // rechts oben: der Titel des Berichts bleibt lesbar
  } else if (blase.classList.contains('uitutorial-knapp')) {
    // knapp: unten links auf der Karte, über der Befehlszeile
    const unten = uiEl('ks-unten');
    const u = unten ? unten.getBoundingClientRect() : { top: vh };
    x = rand;
    y = Math.max(rand, u.top - h - rand);
  } else {
    // frei oben auf der Karte
    const karte = uiEl('ks-karte');
    const k = karte ? karte.getBoundingClientRect() : { left: 0, top: 0, width: vw };
    x = Math.max(rand, Math.min(vw - w - rand, k.left + (vw < 700 ? (k.width - w) / 2 : luft)));
    y = Math.max(rand, k.top + luft);
  }
  blase.style.left = Math.round(x) + 'px';
  blase.style.top = Math.round(y) + 'px';
  if (pfeil) { blase.classList.add(pfeil); blase.style.setProperty('--uitutorial-pfeil-x', Math.round(pfeilX) + 'px'); }
  blase.classList.remove('uitutorial-wartet');
  if (ring) {
    if (ziel && a.art === 'knopf') {
      ring.hidden = false;
      ring.style.left = Math.round(ziel.left - 5) + 'px';
      ring.style.top = Math.round(ziel.top - 5) + 'px';
      ring.style.width = Math.round(ziel.width + 10) + 'px';
      ring.style.height = Math.round(ziel.height + 10) + 'px';
    } else ring.hidden = true;
  }
}

uiAktion('uitutorial-weiter', function () {
  if (typeof tutorialWeiter === 'function') tutorialWeiter();
  uiTon('klick');
});
uiAktion('uitutorial-beenden', function () {
  if (typeof tutorialBeenden === 'function') tutorialBeenden();
  uitutorial_merke(true);
  uitutorial_sicht().liefVorher = false;
});

uiModul({
  id: 'tutorial',
  init: function () {
    let wartet = 0;
    window.addEventListener('resize', function () { if (UI.bereit) uitutorial_platziere(false); });
    // verspätete Layoutänderungen anderer Module (Bottom-Sheet, Dialoge) nachführen
    document.addEventListener('transitionend', function () {
      if (wartet) return;
      wartet = window.setTimeout(function () { wartet = 0; if (UI.bereit) uitutorial_platziere(); }, 60);
    }, true);
  },
  zeichne: uitutorial_zeichne
});
