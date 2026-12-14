// ===== UI-MENUE: Dialoge 'menue', 'speichern', 'einstellungen', 'anleitung', 'beenden' (Agent ui-menue, Präfix uimenue_, CSS ks-menue-) =====
// Liest state nur; Änderungen laufen über Kern-, Speicher- und Tutorial-Funktionen. Flüchtiges in UI.sicht.uimenue.

const uimenue_EIGENE = ['menue', 'speichern', 'einstellungen', 'anleitung', 'beenden'];
const uimenue_MAX_DATEI = 3000000;   // größere Dateien sind kein Spielstand

const uimenue_TASTEN = [
  { t: ['Enter'], text: 'Hauptknopf drücken: „Runde beenden“, „Angriff“, „Weiter“' },
  { t: ['Esc'], text: 'Schließen: erst Fenster, dann Befehl, dann Auswahl' },
  { t: ['B'], text: 'Bauen in der gewählten Region' },
  { t: ['S'], text: 'Stab öffnen' },
  { t: ['M'], text: 'Menü öffnen' },
  { t: ['D', 'F', 'G'], text: 'Partner · Forschung · Geheimdienst direkt' },
  { t: ['+', '−'], text: 'Karte größer oder kleiner zoomen' },
  { t: ['←', '→'], text: 'In dieser Anleitung blättern' }
];

// ---------- Hilfen ----------
function uimenue_sicht() {
  if (!UI.sicht.uimenue) UI.sicht.uimenue = { kennung: '', meldung: null, exportText: '', exportZeigen: false, markieren: false, importText: '', seite: 0 };
  return UI.sicht.uimenue;
}

function uimenue_sym(name, groesse) {
  try { return typeof symbol === 'function' ? symbol(name, groesse) : ''; } catch (e) { return ''; }
}

function uimenue_dialog() {
  return (state && state.dialog && typeof state.dialog === 'object') ? state.dialog : {};
}

function uimenue_vomMenue() {
  return uimenue_dialog().von === 'menue' && state.bildschirm === 'spiel';
}

// Läuft ein Spiel, das man speichern könnte?
function uimenue_spielLaeuft() {
  return !!(state && typeof state.szenarioId === 'string' && state.szenarioId !== '' && state.bildschirm !== 'start');
}

// Beim Wechsel des Dialogs flüchtige Hinweise vergessen
function uimenue_neuerDialog(kennung) {
  const s = uimenue_sicht();
  if (s.kennung !== kennung) {
    s.kennung = kennung; s.meldung = null; s.meldungAmFeld = false; s.exportText = ''; s.exportZeigen = false; s.markieren = false; s.importText = '';
  }
  return s;
}

function uimenue_meldungHtml(m) {
  if (!m || !m.text) return '';
  const art = m.art === 'gut' ? 'gut' : (m.art === 'schlecht' ? 'schlecht' : 'neutral');
  const sym = art === 'gut' ? 'haken' : (art === 'schlecht' ? 'warnung' : 'hilfe');
  return '<p class="ks-meldung ks-meldung-' + art + ' ks-menue-meldung" role="status">' + uimenue_sym(sym, 22) + '<span>' + uiEsc(m.text) + '</span></p>';
}

function uimenue_knopf(akt, text, art, daten, gesperrt) {
  let html = '<button type="button" class="ks-knopf' + (art ? ' ks-knopf-' + art : '') + (gesperrt ? ' ks-knopf-zweizeilig' : '') + '" data-akt="' + akt + '"';
  if (daten) for (const k in daten) { if (Object.prototype.hasOwnProperty.call(daten, k)) html += ' data-' + k + '="' + uiEsc(daten[k]) + '"'; }
  if (gesperrt) html += ' aria-disabled="true"';
  html += '>' + uiEsc(text) + (gesperrt ? '<span class="ks-knopf-neben">' + uiEsc(gesperrt) + '</span>' : '') + '</button>';
  return html;
}

// Fuß für Unterdialoge: „Zum Menü“ (nur vom Menü aus) + Hauptknopf
function uimenue_fuss(haupt) {
  return (uimenue_vomMenue() ? uimenue_knopf('uimenue-zum-menue', 'Zum Menü', 'ruhig') : '') + haupt;
}

function uimenue_segment(name, optionen, aktuell, beschriftung) {
  let html = '<div class="ks-segment ks-menue-segment" role="group" aria-label="' + uiEsc(beschriftung) + '">';
  for (const o of optionen) {
    html += '<button type="button" data-akt="uimenue-einst" data-name="' + name + '" data-wert="' + o.wert + '" aria-pressed="' + (o.wert === aktuell ? 'true' : 'false') + '">' + uiEsc(o.text) + '</button>';
  }
  return html + '</div>';
}

// ---------- Dialog 'menue' ----------
function uimenue_zeichneMenue() {
  uimenue_neuerDialog('menue');
  const laeuft = uimenue_spielLaeuft();
  const statistikDa = !!UI.dialoge.statistik;
  const kacheln = [
    { ziel: 'speichern', modus: 'speichern', titel: 'Speichern', text: 'Spiel auf einem Platz sichern', sym: 'speichern', gesperrt: laeuft ? '' : 'Es läuft kein Spiel.' },
    { ziel: 'speichern', modus: 'laden', titel: 'Laden', text: 'Gesichertes Spiel fortsetzen', sym: 'laden', gesperrt: '' },
    { ziel: 'einstellungen', titel: 'Einstellungen', text: 'Schriftgröße, Ton, Animationen', sym: 'einstellungen', gesperrt: '' },
    { ziel: 'anleitung', titel: 'Anleitung', text: 'So funktioniert das Spiel', sym: 'hilfe', gesperrt: '' },
    { ziel: 'statistik', titel: 'Statistik', text: 'Verlauf und Protokoll', sym: 'statistik', gesperrt: (laeuft && statistikDa) ? '' : 'Gerade nicht verfügbar.' },
    { ziel: 'beenden', titel: 'Spiel beenden', text: 'Zurück zum Startbildschirm', sym: 'schliessen', gesperrt: laeuft ? '' : 'Es läuft kein Spiel.' }
  ];
  // Chronik (Dialog von ui-kampagne): eigene Kachel vor „Spiel beenden“, falls das Modul da ist
  if (UI.dialoge.chronik) {
    kacheln.splice(kacheln.length - 1, 0, { ziel: 'chronik', titel: 'Chronik', text: 'Dein Verlauf und die Realität', sym: 'runde', gesperrt: laeuft ? '' : 'Es läuft kein Spiel.' });
  }
  let html = '';
  if (laeuft && typeof rundeText === 'function') html += '<p class="ks-text ks-menue-stand">' + uiEsc(rundeText()) + '</p>';
  html += '<div class="ks-menue-raster">';
  for (const k of kacheln) {
    html += '<button type="button" class="ks-wahl ks-menue-kachel' + (kacheln.length % 2 === 1 && k.ziel === 'beenden' ? ' ks-menue-kachel-breit' : '') + '" data-akt="uimenue-oeffne" data-ziel="' + k.ziel + '"' +
      (k.modus ? ' data-modus="' + k.modus + '"' : '') + (k.gesperrt ? ' aria-disabled="true"' : '') + '>' +
      '<span class="ks-menue-kachel-symbol" aria-hidden="true">' + uimenue_sym(k.sym, 30) + '</span>' +
      '<span class="ks-menue-kachel-text"><span class="ks-wahl-titel">' + uiEsc(k.titel) + '</span>' +
      '<span class="ks-wahl-text">' + uiEsc(k.gesperrt || k.text) + '</span></span></button>';
  }
  html += '</div>';
  return {
    titel: 'Menü', klasse: 'ks-menue-dialog', html: html,
    fuss: '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="uimenue-schliessen">Zurück zum Spiel</button>'
  };
}

// ---------- Dialog 'speichern' (modus 'speichern' | 'laden') ----------
function uimenue_modus() {
  const m = uimenue_dialog().modus;
  if (m === 'speichern' && uimenue_spielLaeuft()) return 'speichern';
  if (m === 'laden') return 'laden';
  return uimenue_spielLaeuft() ? 'speichern' : 'laden';
}

function uimenue_slots() {
  try { const s = typeof speicherSlots === 'function' ? speicherSlots() : []; return Array.isArray(s) ? s : []; } catch (e) { return []; }
}

function uimenue_hatAuto() {
  try { return typeof hatAutosave === 'function' && hatAutosave() === true; } catch (e) { return false; }
}

function uimenue_zeile(titel, text, knopf, leer) {
  return '<div class="ks-kachel ks-menue-platz' + (leer ? ' ks-menue-platz-leer' : '') + '">' +
    '<div class="ks-menue-platz-text"><span class="ks-menue-platz-titel">' + uiEsc(titel) + '</span>' +
    '<span class="ks-menue-platz-info">' + uiEsc(text) + '</span></div>' + knopf + '</div>';
}

function uimenue_zeichneSpeichern() {
  const modus = uimenue_modus();
  const s = uimenue_neuerDialog('speichern#' + modus);
  const laeuft = uimenue_spielLaeuft();
  const slots = uimenue_slots();
  const lagerDa = slots.some(function (x) { return x && x.verfuegbar; });
  let html = '<div class="ks-segment ks-menue-segment ks-menue-umschalter" role="group" aria-label="Speichern oder Laden">' +
    '<button type="button" data-akt="uimenue-modus" data-modus="speichern" aria-pressed="' + (modus === 'speichern') + '"' + (laeuft ? '' : ' aria-disabled="true"') + '>Speichern</button>' +
    '<button type="button" data-akt="uimenue-modus" data-modus="laden" aria-pressed="' + (modus === 'laden') + '">Laden</button></div>';
  if (!laeuft) html += '<p class="ks-text ks-menue-hinweis">Speichern geht, sobald ein Spiel läuft.</p>';
  if (!s.meldungAmFeld) html += uimenue_meldungHtml(s.meldung);
  if (!lagerDa) {
    html += uimenue_meldungHtml({ art: 'neutral', text: modus === 'speichern'
      ? 'Speichern im Browser ist hier nicht möglich. Sichere den Spielstand unten als Text.'
      : 'Laden aus dem Browser ist hier nicht möglich. Füge unten einen als Text gesicherten Spielstand ein.' });
  }

  if (modus === 'speichern') {
    html += '<h3 class="ks-untertitel ks-menue-abschnitt">Speicherplätze</h3><div class="ks-stapel">';
    for (const x of slots) {
      const grund = x.verfuegbar ? '' : 'nicht verfügbar';
      html += uimenue_zeile('Platz ' + x.nr, x.belegt ? x.text + ' · wird überschrieben' : x.text,
        uimenue_knopf('uimenue-slot-speichern', 'Hier speichern', '', { nr: x.nr }, grund), !x.belegt);
    }
    html += '</div>';
    html += '<h3 class="ks-untertitel ks-menue-abschnitt">Als Text sichern</h3>' +
      '<p class="ks-text">Der Text enthält das ganze Spiel. Bewahre ihn in einer Notiz auf und lade ihn später unter „Laden“.</p>' +
      '<div class="ks-reihe">' + uimenue_knopf('uimenue-kopieren', 'Kopieren', '', null, laeuft ? '' : 'Es läuft kein Spiel.') + '</div>';
    if (s.exportZeigen && s.exportText) {
      html += '<label class="ks-menue-feldname" for="ks-menue-export">Spielstand als Text</label>' +
        '<textarea id="ks-menue-export" class="ks-eingabe ks-menue-textfeld" readonly rows="4" spellcheck="false">' + uiEsc(s.exportText) + '</textarea>';
    }
  } else {
    html += '<h3 class="ks-untertitel ks-menue-abschnitt">Gesicherte Spiele</h3><div class="ks-stapel">';
    if (lagerDa || uimenue_hatAuto()) {
      const auto = uimenue_hatAuto();
      let autoText = 'Stand vom Beginn der letzten Runde';
      try { if (auto && typeof sp_autosaveText === 'function') { const t = sp_autosaveText(); if (t) autoText = t; } } catch (e) { /* dann der einfache Text */ }
      html += uimenue_zeile('Automatische Sicherung', auto ? autoText : 'keine vorhanden',
        uimenue_knopf('uimenue-auto-laden', 'Laden', '', null, auto ? '' : 'leer'), !auto);
    }
    for (const x of slots) {
      const grund = !x.verfuegbar ? 'nicht verfügbar' : (x.belegt ? '' : 'leer');
      html += uimenue_zeile('Platz ' + x.nr, x.text, uimenue_knopf('uimenue-slot-laden', 'Laden', '', { nr: x.nr }, grund), !x.belegt);
    }
    html += '</div>';
    html += '<h3 class="ks-untertitel ks-menue-abschnitt">Aus Text laden</h3>' +
      '<label class="ks-menue-feldname" for="ks-menue-import">Gesicherten Spielstand hier einfügen</label>' +
      '<textarea id="ks-menue-import" class="ks-eingabe ks-menue-textfeld" rows="4" spellcheck="false" placeholder="{&quot;spiel&quot;:&quot;krisenstab-europa&quot; …">' + uiEsc(s.importText) + '</textarea>' +
      '<div class="ks-reihe ks-menue-importzeile">' + uimenue_knopf('uimenue-import', 'Einfügen und laden', '') +
      '<label class="ks-knopf ks-knopf-ruhig ks-menue-datei">' + uimenue_sym('laden', 22) + '<span>Aus Datei laden</span>' +
      '<input type="file" class="ks-menue-datei-feld" data-uimenue-datei="1" accept=".txt,.json,text/plain,application/json"></label></div>';
    if (s.meldungAmFeld) html += uimenue_meldungHtml(s.meldung);   // Fehler beim Laden aus Text direkt am Textfeld
  }
  return {
    titel: modus === 'speichern' ? 'Speichern' : 'Laden', klasse: 'ks-menue-dialog', html: html, kennung: modus,
    fuss: uimenue_fuss('<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uimenue-schliessen">Fertig</button>')
  };
}

// ---------- Dialog 'einstellungen' ----------
function uimenue_zeichneEinstellungen() {
  const s = uimenue_neuerDialog('einstellungen');
  const e = (state && state.einstellungen) || {};
  const tutorialGrund = typeof tutorialNeu !== 'function' ? 'Gerade nicht verfügbar.' : (state.bildschirm !== 'spiel' ? 'Nur während eines Spiels.' : '');
  let html = uimenue_meldungHtml(s.meldung);
  html += '<div class="ks-stapel ks-stapel-weit">';
  html += '<div class="ks-menue-einstellung"><h3 class="ks-untertitel">Schriftgröße</h3>' +
    uimenue_segment('schrift', [{ wert: 'mittel', text: 'Mittel' }, { wert: 'gross', text: 'Groß' }, { wert: 'riesig', text: 'Riesig' }], e.schrift || 'mittel', 'Schriftgröße') +
    '<p class="ks-text">So groß ist die Schrift im ganzen Spiel.</p></div>';
  html += '<div class="ks-menue-einstellung"><h3 class="ks-untertitel">Ton</h3>' +
    uimenue_segment('ton', [{ wert: 'an', text: 'An' }, { wert: 'aus', text: 'Aus' }], e.ton === true ? 'an' : 'aus', 'Ton') +
    '<p class="ks-text">Beim Einschalten hörst du einen kurzen Testklang.</p></div>';
  html += '<div class="ks-menue-einstellung"><h3 class="ks-untertitel">Animationen</h3>' +
    uimenue_segment('animation', [{ wert: 'an', text: 'An' }, { wert: 'aus', text: 'Aus' }], e.animation === false ? 'aus' : 'an', 'Animationen') +
    '<p class="ks-text">Aus: Truppen und Gefechte erscheinen sofort, ohne Bewegung.</p></div>';
  html += '<div class="ks-menue-einstellung"><h3 class="ks-untertitel">Tutorial</h3>' +
    '<div class="ks-reihe">' + uimenue_knopf('uimenue-tutorial', 'Tutorial neu starten', '', null, tutorialGrund) + '</div>' +
    '<p class="ks-text">Zeigt die Erklärungen der ersten Runde noch einmal.</p></div>';
  html += '</div>';
  return {
    titel: 'Einstellungen', klasse: 'ks-menue-dialog', html: html,
    fuss: uimenue_fuss('<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uimenue-schliessen">Fertig</button>')
  };
}

// ---------- Dialog 'anleitung' ----------
function uimenue_seiten() {
  const liste = [];
  if (typeof ANLEITUNG !== 'undefined' && Array.isArray(ANLEITUNG)) {
    for (const s of ANLEITUNG) {
      if (s && typeof s.titel === 'string') liste.push({ titel: s.titel, absaetze: Array.isArray(s.absaetze) ? s.absaetze : [] });
    }
  }
  liste.push({ titel: 'Tastenkürzel', tasten: true });
  return liste;
}

function uimenue_zeichneAnleitung() {
  const s = uimenue_neuerDialog('anleitung');
  const seiten = uimenue_seiten();
  if (!(s.seite >= 0 && s.seite < seiten.length)) s.seite = 0;
  const nr = s.seite, seite = seiten[nr];
  let html = '<nav class="ks-menue-chips" aria-label="Inhalt">';
  for (let i = 0; i < seiten.length; i++) {
    html += '<button type="button" class="ks-chip ks-menue-chip' + (i === nr ? ' ks-chip-gold' : '') + '" data-akt="uimenue-seite" data-seite="' + i + '"' +
      (i === nr ? ' aria-current="page"' : '') + '>' + uiEsc(seiten[i].titel) + '</button>';
  }
  html += '</nav>';
  html += '<h3 class="ks-untertitel ks-menue-seitentitel">' + uiEsc(seite.titel) + '<span class="ks-leise ks-menue-seitenzahl"> · ' + (nr + 1) + ' von ' + seiten.length + '</span></h3>';
  if (seite.tasten) {
    html += '<ul class="ks-menue-tasten">';
    for (const t of uimenue_TASTEN) {
      html += '<li><span class="ks-menue-tastengruppe">' + t.t.map(function (k) { return '<kbd class="ks-menue-taste">' + uiEsc(k) + '</kbd>'; }).join('') +
        '</span><span>' + uiEsc(t.text) + '</span></li>';
    }
    html += '</ul><p class="ks-text">Mit der Maus: Das Mausrad zoomt die Karte, Ziehen verschiebt sie. Am Handy: mit einem Finger wischen, mit zwei Fingern zoomen.</p>';
  } else {
    html += '<ul class="ks-menue-absaetze">';
    for (const a of seite.absaetze) html += '<li>' + uiEsc(a) + '</li>';
    html += '</ul>';
  }
  if (nr === 0 && typeof tutorialNeu === 'function' && state.bildschirm === 'spiel') {
    html += '<div class="ks-kachel ks-menue-platz"><div class="ks-menue-platz-text"><span class="ks-menue-platz-titel">Lieber Schritt für Schritt?</span>' +
      '<span class="ks-menue-platz-info">Das Tutorial zeigt dir die erste Runde.</span></div>' + uimenue_knopf('uimenue-tutorial', 'Tutorial neu starten', 'ruhig') + '</div>';
  }
  const letzte = nr === seiten.length - 1;
  const fuss = uimenue_fuss(
    uimenue_knopf('uimenue-blaettern', 'Zurück', 'ruhig', { schritt: -1 }, nr === 0 ? 'erste Seite' : '') +
    (letzte ? '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uimenue-schliessen">Fertig</button>'
      : '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uimenue-blaettern" data-schritt="1">Weiter</button>'));
  return { titel: 'Anleitung', klasse: 'ks-menue-dialog', html: html, fuss: fuss, kennung: 'seite' + nr };
}

// ---------- Dialog 'beenden' ----------
function uimenue_zeichneBeenden() {
  uimenue_neuerDialog('beenden');
  const auto = uimenue_hatAuto();
  let html = '<p class="ks-untertitel">Du kehrst zum Startbildschirm zurück.</p>';
  if (auto) {
    html += '<p class="ks-text">Der Stand vom Beginn dieser Runde bleibt automatisch gesichert. Mit „Weiterspielen“ auf dem Startbildschirm geht es dort weiter.</p>';
  } else {
    html += '<p class="ks-text">Es gibt keine automatische Sicherung. Speichere vorher, wenn du später weiterspielen willst.</p>' +
      '<div class="ks-reihe">' + uimenue_knopf('uimenue-oeffne', 'Vorher speichern', 'ruhig', { ziel: 'speichern', modus: 'speichern' }) + '</div>';
  }
  return {
    titel: 'Spiel beenden?', klasse: 'ks-menue-dialog ks-menue-klein', html: html,
    fuss: uimenue_knopf('uimenue-schliessen', 'Weiterspielen', 'ruhig') +
      '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uimenue-beenden">Ja, beenden</button>'
  };
}

// ---------- Aktionen ----------
function uimenue_oeffne(ziel, modus) {
  if (ziel === 'speichern') oeffneDialog('speichern', { modus: modus === 'laden' ? 'laden' : 'speichern', von: 'menue' });
  else if (ziel === 'statistik') { if (UI.dialoge.statistik) oeffneDialog('statistik', { von: 'menue' }); }
  else if (ziel === 'chronik') { if (UI.dialoge.chronik) oeffneDialog('chronik', { von: 'menue' }); }
  else if (uimenue_EIGENE.indexOf(ziel) >= 0) oeffneDialog(ziel, { von: 'menue' });
}

function uimenue_zumMenue() {
  if (uimenue_vomMenue()) oeffneDialog('menue'); else schliesseDialog();
}

function uimenue_geladen(r) {
  if (r && r.ok) { uiTon('auswahl'); UI.sicht.uimenue = null; return; }
  uimenue_sicht().meldung = { art: 'schlecht', text: (r && r.fehler) || 'Der Spielstand konnte nicht geladen werden.' };
  uiTon('fehler');
  uimenue_zurMeldungSpaeter();
}

// Nach dem Zeichnen die Meldung ins Bild holen (der Dialog kann weiter unten gescrollt sein)
function uimenue_zurMeldungSpaeter() {
  requestAnimationFrame(function () {
    const m = document.querySelector('.ks-menue-meldung.ks-meldung-schlecht');
    if (m && m.scrollIntoView) { try { m.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* nur Hilfe */ } }
  });
}

function uimenue_lade(fn, arg) {
  let r = null;
  try { r = typeof fn === 'function' ? fn(arg) : { ok: false, fehler: 'Laden ist gerade nicht möglich.' }; } catch (e) { r = { ok: false, fehler: 'Der Spielstand konnte nicht geladen werden.' }; }
  uimenue_geladen(r);
}

function uimenue_blaettern(schritt) {
  const s = uimenue_sicht(), n = uimenue_seiten().length;
  s.seite = Math.max(0, Math.min(n - 1, s.seite + schritt));
}

// Nach dem Zeichnen den Text zum Kopieren markieren (wenn die Zwischenablage nicht ging)
function uimenue_markiereSpaeter() {
  requestAnimationFrame(function () {
    const feld = uiEl('ks-menue-export');
    if (!feld) return;
    try { feld.focus({ preventScroll: false }); feld.select(); } catch (e) { /* Markieren ist nur Hilfe */ }
  });
}

function uimenue_kopieren() {
  const s = uimenue_sicht();
  let text = '';
  try { text = typeof speicherExport === 'function' ? speicherExport() : ''; } catch (e) { text = ''; }
  if (!text) { s.meldung = { art: 'schlecht', text: 'Der Spielstand konnte nicht als Text erstellt werden.' }; uiTon('fehler'); return; }
  s.exportText = text; s.exportZeigen = true;
  const fehlschlag = function () {
    s.meldung = { art: 'neutral', text: 'Kopieren ging hier nicht automatisch. Der Text unten ist markiert: kopiere ihn mit Strg+C (am Handy lange tippen).' };
    render(); uimenue_markiereSpaeter();
  };
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      s.meldung = { art: 'neutral', text: 'Kopiere …' };
      navigator.clipboard.writeText(text).then(function () {
        s.meldung = { art: 'gut', text: 'Kopiert. Füge den Text zum Beispiel in eine Notiz ein.' };
        uiTon('kaufen'); render();
      }).catch(fehlschlag);
      return;
    }
  } catch (e) { /* dann von Hand */ }
  s.meldung = { art: 'neutral', text: 'Kopieren ging hier nicht automatisch. Der Text unten ist markiert: kopiere ihn mit Strg+C (am Handy lange tippen).' };
  uimenue_markiereSpaeter();
}

function uimenue_import() {
  const s = uimenue_sicht();
  const feld = uiEl('ks-menue-import');
  const text = feld ? String(feld.value || '') : '';
  s.importText = text;
  s.meldungAmFeld = true;
  if (text.trim() === '') { s.meldung = { art: 'schlecht', text: 'Das Textfeld ist leer. Füge zuerst einen gesicherten Spielstand ein.' }; uiTon('fehler'); uimenue_zurMeldungSpaeter(); return; }
  uimenue_lade(typeof speicherImport === 'function' ? speicherImport : null, text.trim());
}

// Datei gewählt: lesen und laden (kein Klick-Ereignis, daher eigener Lauscher)
function uimenue_dateiGewaehlt(ev) {
  const feld = ev.target;
  if (!feld || !feld.getAttribute || feld.getAttribute('data-uimenue-datei') !== '1') return;
  const datei = feld.files && feld.files[0];
  if (!datei) return;
  const s = uimenue_sicht();
  s.meldungAmFeld = true;
  const fertig = function () { try { feld.value = ''; } catch (e) { /* egal */ } render(); };
  if (datei.size > uimenue_MAX_DATEI) { s.meldung = { art: 'schlecht', text: 'Diese Datei ist zu groß für einen Spielstand.' }; uiTon('fehler'); fertig(); return; }
  try {
    const leser = new FileReader();
    leser.onload = function () { uimenue_lade(typeof speicherImport === 'function' ? speicherImport : null, String(leser.result || '').trim()); fertig(); };
    leser.onerror = function () { s.meldung = { art: 'schlecht', text: 'Die Datei konnte nicht gelesen werden.' }; uiTon('fehler'); fertig(); };
    leser.readAsText(datei);
  } catch (e) {
    s.meldung = { art: 'schlecht', text: 'Die Datei konnte nicht gelesen werden.' }; fertig();
  }
}

function uimenue_einstellung(name, wert) {
  if (name === 'schrift') setzeEinstellung('schrift', wert);
  else if (name === 'ton' || name === 'animation') {
    setzeEinstellung(name, wert === 'an');
    if (name === 'ton' && wert === 'an') uiTon('auswahl');
  }
}

function uimenue_tutorial() {
  if (typeof tutorialNeu !== 'function' || state.bildschirm !== 'spiel') return;
  try { tutorialNeu(); } catch (e) { return; }
  schliesseDialog();
  uiTon('klick');
}

uiAktion('uimenue-oeffne', function (d) { uiTon('klick'); uimenue_oeffne(d.ziel, d.modus); });
uiAktion('uimenue-schliessen', function () { schliesseDialog(); });
uiAktion('uimenue-zum-menue', function () { uimenue_zumMenue(); });
uiAktion('uimenue-modus', function (d) { oeffneDialog('speichern', { modus: d.modus === 'laden' ? 'laden' : 'speichern', von: uimenue_dialog().von || '' }); });
uiAktion('uimenue-slot-speichern', function (d) {
  const s = uimenue_sicht();
  let r = null;
  try { r = typeof speichereSlot === 'function' ? speichereSlot(Number(d.nr)) : null; } catch (e) { r = null; }
  s.meldungAmFeld = false;
  if (r && r.ok) { s.meldung = { art: 'gut', text: r.text || 'Gespeichert.' }; uiTon('kaufen'); }
  else { s.meldung = { art: 'schlecht', text: (r && r.fehler) || 'Das Speichern hat nicht geklappt.' }; uiTon('fehler'); }
});
uiAktion('uimenue-slot-laden', function (d) { uimenue_sicht().meldungAmFeld = false; uimenue_lade(typeof ladeSlot === 'function' ? ladeSlot : null, Number(d.nr)); });
uiAktion('uimenue-auto-laden', function () { uimenue_lade(typeof ladeAutosave === 'function' ? ladeAutosave : null); });
uiAktion('uimenue-kopieren', function () { uimenue_kopieren(); });
uiAktion('uimenue-import', function () { uimenue_import(); });
uiAktion('uimenue-einst', function (d) { uimenue_einstellung(d.name, d.wert); });
uiAktion('uimenue-tutorial', function () { uimenue_tutorial(); });
uiAktion('uimenue-seite', function (d) { const n = Number(d.seite); if (n >= 0 && n < uimenue_seiten().length) uimenue_sicht().seite = n; });
uiAktion('uimenue-blaettern', function (d) { uimenue_blaettern(Number(d.schritt) < 0 ? -1 : 1); });
uiAktion('uimenue-beenden', function () { uiTon('klick'); UI.sicht.uimenue = null; zurueckZumStart(); });

// ---------- Tasten ----------
// Enter = Hauptknopf des offenen eigenen Dialogs
uiTaste('Enter', function (ev, dialog) {
  if (uimenue_EIGENE.indexOf(dialog) < 0) return false;
  if (dialog === 'beenden') { UI.sicht.uimenue = null; zurueckZumStart(); return true; }
  if (dialog === 'anleitung') {
    const s = uimenue_sicht();
    if (s.seite < uimenue_seiten().length - 1) uimenue_blaettern(1); else schliesseDialog();
    return true;
  }
  schliesseDialog();
  return true;
}, { auchImDialog: true });
// Esc in Unterdialogen führt zurück ins Menü (sonst schließt der Kern)
uiTaste('Escape', function (ev, dialog) {
  if (dialog === 'menue' || uimenue_EIGENE.indexOf(dialog) < 0 || !uimenue_vomMenue()) return false;
  oeffneDialog('menue');
  return true;
}, { auchImDialog: true });
uiTaste('ArrowRight', function (ev, dialog) { if (dialog !== 'anleitung') return false; uimenue_blaettern(1); return true; }, { auchImDialog: true });
uiTaste('ArrowLeft', function (ev, dialog) { if (dialog !== 'anleitung') return false; uimenue_blaettern(-1); return true; }, { auchImDialog: true });

// ---------- Anmeldung ----------
uiDialog('menue', uimenue_zeichneMenue);
uiDialog('speichern', uimenue_zeichneSpeichern);
uiDialog('einstellungen', uimenue_zeichneEinstellungen);
uiDialog('anleitung', uimenue_zeichneAnleitung);
uiDialog('beenden', uimenue_zeichneBeenden);

uiModul({
  id: 'menue',
  init: function () { document.addEventListener('change', uimenue_dateiGewaehlt); },
  // Einstellung „Animationen“ für das Stilblatt sichtbar machen (html[data-animation="aus"])
  zeichne: function () {
    const aus = !!(state && state.einstellungen && state.einstellungen.animation === false);
    const el = document.documentElement;
    if (el.getAttribute('data-animation') !== (aus ? 'aus' : 'an')) el.setAttribute('data-animation', aus ? 'aus' : 'an');
  }
});
