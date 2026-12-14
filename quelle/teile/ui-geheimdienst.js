// ===== UI-GEHEIMDIENST (Agent ui-geheimdienst, Präfix uigeheimdienst_, CSS ks-geheim-…) =====
// Dialog 'geheimdienst' (Taste G): Punkte, Operationen als Karten, laufende Wirkungen, aufgeklärte Regionen.
// Operationen mit Ziel: Dialog schließt, UI.sicht.zielwahl leuchtet auf der Karte, Hinweisband unten mit „Abbrechen“;
// Tipp auf ein Ziel öffnet den kleinen Bestätigungsdialog (state.dialog = {art:'geheimdienst', op, ziel}).
// Liest state nur; Änderungen ausschließlich über operationAusfuehren, oeffneDialog, schliesseDialog, waehleRegion.

const uigeheimdienst_SVG = 'http://www.w3.org/2000/svg';

// ---------- kleine Hilfen ----------
function uigeheimdienst_sicht() {
  if (!UI.sicht.geheimdienst || typeof UI.sicht.geheimdienst !== 'object') UI.sicht.geheimdienst = { bestaetigen: null, ergebnis: null };
  return UI.sicht.geheimdienst;
}
function uigeheimdienst_verfuegbar() {
  return typeof OPERATIONEN !== 'undefined' && Array.isArray(OPERATIONEN) && OPERATIONEN.length > 0 &&
    typeof operationStatus === 'function' && typeof operationAusfuehren === 'function' && typeof operationZiele === 'function';
}
function uigeheimdienst_imSpiel() {
  return !!(state && state.bildschirm === 'spiel' && state.regionen);
}
function uigeheimdienst_op(id) {
  if (typeof id !== 'string' || typeof OPERATIONEN === 'undefined' || !Array.isArray(OPERATIONEN)) return null;
  for (let i = 0; i < OPERATIONEN.length; i++) { if (OPERATIONEN[i] && OPERATIONEN[i].id === id) return OPERATIONEN[i]; }
  return null;
}
function uigeheimdienst_istRegion(id) {
  return typeof id === 'string' && typeof REGIONEN !== 'undefined' && Object.prototype.hasOwnProperty.call(REGIONEN, id);
}
function uigeheimdienst_regel(name, ersatz) {
  if (typeof gd_REGELN !== 'undefined' && gd_REGELN && typeof gd_REGELN[name] === 'number') return gd_REGELN[name];
  return ersatz;
}
function uigeheimdienst_sym(name, groesse) {
  return typeof symbol === 'function' ? symbol(name, groesse) : '';
}
function uigeheimdienst_runden(n) {
  n = Math.max(0, Math.round(Number(n) || 0));
  return n === 1 ? '1 Runde' : n + ' Runden';
}
function uigeheimdienst_status(id, ziel) {
  try {
    const st = operationStatus(id, ziel) || { erlaubt: false, grund: 'Gerade nicht möglich.' };
    // ohne gewähltes Ziel zählt für die Karte, ob die Operation bereit ist (das Ziel wird danach auf der Karte gewählt)
    if (st.erlaubt !== true && st.bereit === true && (ziel === undefined || ziel === null || ziel === '')) return Object.assign({}, st, { erlaubt: true });
    return st;
  } catch (f) { return { erlaubt: false, grund: 'Gerade nicht möglich.' }; }
}
function uigeheimdienst_ziele(id) {
  try { const z = operationZiele(id); return Array.isArray(z) ? z.filter(uigeheimdienst_istRegion) : []; } catch (f) { return []; }
}
// Erfolgsaussicht in Worten
function uigeheimdienst_chanceWort(p) {
  if (p >= 80) return 'sehr gut';
  if (p >= 65) return 'gut';
  if (p >= 50) return 'offen';
  if (p >= 35) return 'riskant';
  return 'gering';
}
function uigeheimdienst_punkte() {
  return (state && state.geheim && typeof state.geheim.punkte === 'number') ? state.geheim.punkte : 0;
}
function uigeheimdienst_opsFrei() {
  const benutzt = (state && state.geheim && typeof state.geheim.benutzt === 'number') ? state.geheim.benutzt : 0;
  return Math.max(0, uigeheimdienst_regel('OPS_JE_RUNDE', 2) - benutzt);
}
function uigeheimdienst_jeRunde() {
  if (typeof geheimPunkteJeRunde !== 'function') return uigeheimdienst_regel('PUNKTE_JE_RUNDE', 2);
  try { return geheimPunkteJeRunde(); } catch (f) { return uigeheimdienst_regel('PUNKTE_JE_RUNDE', 2); }
}

// Statuszeile für Stab-Karte oder Leiste: „6 Punkte · 2 Operationen möglich“
function uigeheimdienst_statusZeile() {
  if (!uigeheimdienst_verfuegbar() || !uigeheimdienst_imSpiel()) return '';
  let moeglich = 0;
  for (let i = 0; i < OPERATIONEN.length; i++) { if (uigeheimdienst_status(OPERATIONEN[i].id).erlaubt) moeglich++; }
  const frei = uigeheimdienst_opsFrei();
  if (frei === 0) return uigeheimdienst_punkte() + ' Punkte · für diese Runde erledigt';
  return uigeheimdienst_punkte() + ' Punkte · ' + (moeglich === 0 ? 'keine Operation bezahlbar' : moeglich + (moeglich === 1 ? ' Operation' : ' Operationen') + ' möglich');
}

// laufende Wirkungen [{text, rest, ziel, gut}]
function uigeheimdienst_wirkungen() {
  let liste = [];
  if (typeof gd_aktiveEffekte === 'function') { try { liste = gd_aktiveEffekte() || []; } catch (f) { liste = []; } }
  else if (state && Array.isArray(state.effekte)) liste = state.effekte;
  const faktorArten = ['geld', 'rekruten', 'angriffAus', 'verteidigungIn', 'angriff', 'verteidigung'];
  const aus = [];
  for (let i = 0; i < liste.length; i++) {
    const e = liste[i];
    if (!e || typeof e !== 'object' || !(Number(e.rest) > 0)) continue;
    const w = Number(e.wert) || 0;
    let gut;
    if (faktorArten.indexOf(e.art) >= 0) gut = e.seite === 'ru' ? w < 1 : w > 1;
    else if (e.art === 'raketen') gut = w < 0;
    else if (e.art === 'kiSchwelle') gut = w > 0;
    else gut = e.seite === 'ru' ? w < 0 : w > 0;
    aus.push({ text: String(e.text || e.art || ''), rest: Number(e.rest), ziel: uigeheimdienst_istRegion(e.ziel) ? e.ziel : null, gut: gut });
  }
  return aus;
}
// aufgeklärte Regionen [{id, rest}]
function uigeheimdienst_aufgeklaerte() {
  const a = (state && state.geheim && state.geheim.aufklaerung && typeof state.geheim.aufklaerung === 'object') ? state.geheim.aufklaerung : {};
  const aus = [];
  const ids = Object.keys(a);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!uigeheimdienst_istRegion(id)) continue;
    const ok = typeof aufgeklaert === 'function' ? aufgeklaert(id) : Number(a[id]) > 0;
    if (ok) aus.push({ id: id, rest: Number(a[id]) || 0 });
  }
  return aus;
}

// ---------- Dialog ----------
function uigeheimdienst_dialog() {
  if (!uigeheimdienst_verfuegbar()) {
    return {
      titel: 'Geheimdienst', klasse: 'ks-geheim-dialog', kennung: 'fehlt',
      html: '<p class="ks-text">Der Geheimdienst ist in dieser Fassung des Spiels noch nicht verfügbar.</p>' +
        '<p class="ks-leise">Alles andere funktioniert wie gewohnt: Truppen bewegen, bauen und Partner um Hilfe bitten.</p>',
      fuss: '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uigeheimdienst-zu">Schließen</button>'
    };
  }
  const d = state.dialog || {};
  if (uigeheimdienst_op(d.op) && uigeheimdienst_istRegion(d.ziel)) return uigeheimdienst_zielDialog(d.op, d.ziel);
  return uigeheimdienst_hauptDialog();
}

function uigeheimdienst_hauptDialog() {
  const s = uigeheimdienst_sicht();
  if (s.bestaetigen && !uigeheimdienst_op(s.bestaetigen)) s.bestaetigen = null;
  const punkte = uigeheimdienst_punkte();
  const frei = uigeheimdienst_opsFrei();
  const max = uigeheimdienst_regel('PUNKTE_MAX', 8);
  let h = '';
  // Ergebnis der letzten Operation aus diesem Dialog
  if (s.ergebnis && s.ergebnis.text) {
    h += '<p class="ks-meldung ' + (s.ergebnis.erfolg ? 'ks-meldung-gut' : 'ks-meldung-schlecht') + ' ks-geheim-ergebnis" role="status">' +
      uigeheimdienst_sym(s.ergebnis.erfolg ? 'haken' : 'warnung', 22) + '<span>' + uiEsc(s.ergebnis.text) + '</span></p>';
  }
  // Kopf: Punkte und verbleibende Operationen
  h += '<div class="ks-geheim-kopf">' +
    '<div class="ks-geheim-punkte"><span class="ks-geheim-zahl">' + uiZahl(punkte) + '</span><span class="ks-geheim-wort">' + (punkte === 1 ? 'Punkt' : 'Punkte') + '</span></div>' +
    '<div class="ks-geheim-kopftext"><span class="ks-text">' + uiEsc(uiVz(uigeheimdienst_jeRunde())) + ' je Runde</span>' +
    '<span class="ks-leise">höchstens ' + uiEsc(max) + ' ansparbar</span></div>' +
    '<span class="ks-chip ' + (frei > 0 ? 'ks-chip-gold' : 'ks-chip-leer') + ' ks-geheim-frei">' +
    (frei > 0 ? 'noch ' + frei + (frei === 1 ? ' Operation' : ' Operationen') + ' diese Runde' : 'Für diese Runde erledigt') + '</span></div>';
  // Operationen
  h += '<h3 class="ks-untertitel ks-geheim-abschnitt">Operationen</h3><div class="ks-geheim-raster">';
  for (let i = 0; i < OPERATIONEN.length; i++) h += uigeheimdienst_karte(OPERATIONEN[i]);
  h += '</div>';
  // laufende Wirkungen
  const wirk = uigeheimdienst_wirkungen();
  h += '<h3 class="ks-untertitel ks-geheim-abschnitt">Laufende Wirkungen</h3>';
  if (wirk.length === 0) h += '<p class="ks-leise">Keine laufenden Wirkungen.</p>';
  else {
    h += '<ul class="ks-geheim-liste">';
    for (let i = 0; i < wirk.length; i++) {
      const w = wirk[i];
      h += '<li class="ks-geheim-zeile"><span class="ks-chip ' + (w.gut ? 'ks-chip-gut' : 'ks-chip-schlecht') + '">' +
        uigeheimdienst_sym(w.gut ? 'haken' : 'warnung', 18) + uiEsc(w.text) + '</span>' +
        '<span class="ks-geheim-rest">noch ' + uiEsc(uigeheimdienst_runden(w.rest)) + '</span></li>';
    }
    h += '</ul>';
  }
  // aufgeklärte Regionen
  const aufk = uigeheimdienst_aufgeklaerte();
  if (aufk.length) {
    h += '<h3 class="ks-untertitel ks-geheim-abschnitt">Aufgeklärte Regionen</h3><ul class="ks-geheim-liste">';
    for (let i = 0; i < aufk.length; i++) h += uigeheimdienst_aufklaerungZeile(aufk[i]);
    h += '</ul>';
  }
  // letzte Operationen
  const verlauf = (state.geheim && Array.isArray(state.geheim.verlauf)) ? state.geheim.verlauf.slice(-4).reverse() : [];
  if (verlauf.length) {
    h += '<h3 class="ks-untertitel ks-geheim-abschnitt">Zuletzt</h3><ul class="ks-geheim-liste ks-geheim-verlauf">';
    for (let i = 0; i < verlauf.length; i++) {
      const v = verlauf[i] || {};
      const op = uigeheimdienst_op(v.op);
      h += '<li class="ks-geheim-nebentext">Runde ' + uiEsc(v.runde) + ' · ' + uiEsc(op ? op.name : v.op) +
        (uigeheimdienst_istRegion(v.ziel) ? ' · ' + uiEsc(uiRegionName(v.ziel)) : '') + ' · ' +
        '<span class="' + (v.erfolg ? 'ks-plus' : 'ks-minus') + '">' + (v.erfolg ? 'gelungen' : 'gescheitert') + '</span></li>';
    }
    h += '</ul>';
  }
  return {
    titel: 'Geheimdienst', klasse: 'ks-dialog-breit ks-geheim-dialog', kennung: 'haupt',
    html: h,
    fuss: '<button type="button" class="ks-knopf ' + (s.bestaetigen ? 'ks-knopf-ruhig' : 'ks-knopf-haupt') + '" data-akt="uigeheimdienst-zu">Schließen</button>'
  };
}

// eine Operationskarte
function uigeheimdienst_karte(op) {
  const s = uigeheimdienst_sicht();
  const st = uigeheimdienst_status(op.id);
  const chance = Math.round(Number(st.chance) || Number(op.chance) || 0);
  const zielNoetig = op.ziel !== 'keins';
  const zielart = (typeof gd_ZIELARTEN !== 'undefined' && gd_ZIELARTEN && gd_ZIELARTEN[op.ziel]) ? gd_ZIELARTEN[op.ziel] : '';
  const nw = (op.nebenwirkung && typeof op.nebenwirkung === 'object') ? op.nebenwirkung : {};
  let nebentext;
  if (st.warnung) nebentext = '<p class="ks-geheim-neben ks-geheim-neben-aktiv">' + uigeheimdienst_sym('warnung', 18) + '<span>Nebenwirkung: ' + uiEsc(st.warnung) + '</span></p>';
  else if (nw.text) nebentext = '<p class="ks-geheim-neben">Nebenwirkung: derzeit keine.</p>';
  else nebentext = '<p class="ks-geheim-neben">Nebenwirkung: keine.</p>';

  let h = '<article class="ks-kachel ks-geheim-karte' + (st.erlaubt ? '' : ' ks-geheim-gesperrt') + '" data-op="' + uiEsc(op.id) + '">' +
    '<div class="ks-geheim-kartenkopf"><span class="ks-geheim-symbol">' + uigeheimdienst_sym(op.symbol || 'stern', 24) + '</span>' +
    '<h4 class="ks-kachel-titel">' + uiEsc(op.name) + '</h4></div>' +
    '<p class="ks-geheim-text">' + uiEsc(op.text) + '</p>' +
    '<div class="ks-reihe ks-reihe-eng ks-geheim-chips">' +
    '<span class="ks-chip">Kosten ' + uiEsc(op.punkte) + (op.punkte === 1 ? ' Punkt' : ' Punkte') + '</span>' +
    '<span class="ks-chip ' + (chance >= 65 ? 'ks-chip-gut' : (chance < 50 ? 'ks-chip-schlecht' : '')) + '">Erfolg: ' + uiEsc(uigeheimdienst_chanceWort(chance)) + ', ' + chance + ' %</span>' +
    '</div>' +
    (zielNoetig && zielart ? '<p class="ks-geheim-zielart">Ziel: ' + uiEsc(zielart) + '</p>' : '') +
    nebentext;

  if (!st.erlaubt) {
    h += '<button type="button" class="ks-knopf ks-knopf-block ks-knopf-zweizeilig ks-geheim-knopf" aria-disabled="true">' +
      '<span>' + (zielNoetig ? 'Ziel wählen' : 'Ausführen') + '</span><span class="ks-knopf-neben">' + uiEsc(st.grund || 'Gerade nicht möglich.') + '</span></button>';
  } else if (!zielNoetig && s.bestaetigen === op.id) {
    h += '<div class="ks-geheim-bestaetigung" role="group" aria-label="Bestätigen">' +
      '<p class="ks-text">Jetzt ausführen? Kosten ' + uiEsc(op.punkte) + (op.punkte === 1 ? ' Punkt.' : ' Punkte.') + '</p>' +
      '<div class="ks-reihe ks-reihe-eng">' +
      '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uigeheimdienst-abbrechen">Abbrechen</button>' +
      '<button type="button" class="ks-knopf ks-knopf-haupt ks-fuellt" data-akt="uigeheimdienst-ausfuehren" data-op="' + uiEsc(op.id) + '">Ausführen</button>' +
      '</div></div>';
  } else if (zielNoetig) {
    const n = st.ziele || uigeheimdienst_ziele(op.id).length;
    h += '<button type="button" class="ks-knopf ks-knopf-block ks-knopf-zweizeilig ks-geheim-knopf" data-akt="uigeheimdienst-op" data-op="' + uiEsc(op.id) + '">' +
      '<span>Ziel wählen</span><span class="ks-knopf-neben">' + n + (n === 1 ? ' mögliches Ziel' : ' mögliche Ziele') + ' auf der Karte</span></button>';
  } else {
    h += '<button type="button" class="ks-knopf ks-knopf-block ks-geheim-knopf" data-akt="uigeheimdienst-op" data-op="' + uiEsc(op.id) + '">Ausführen …</button>';
  }
  return h + '</article>';
}

function uigeheimdienst_aufklaerungZeile(a) {
  let info = null;
  if (typeof gd_aufklaerungInfo === 'function') { try { info = gd_aufklaerungInfo(a.id); } catch (f) { info = null; } }
  let t = '';
  if (info) {
    const n = Array.isArray(info.einheiten) ? info.einheiten.length : 0;
    t = n === 0 ? 'Keine Truppen erkannt.' : (n === 1 ? '1 Einheit' : n + ' Einheiten') + ', Stärke ' + uiZahl(info.staerke) + '.';
    if (info.richtung && info.richtung.name) t += ' Wahrscheinliche Stoßrichtung: ' + info.richtung.name + '.';
  }
  return '<li class="ks-geheim-zeile ks-geheim-aufkl">' +
    '<span class="ks-geheim-aufkl-name">' + uigeheimdienst_sym('zoom_plus', 20) + '<strong>' + uiEsc(uiRegionName(a.id)) + '</strong>' +
    '<span class="ks-geheim-rest">noch ' + uiEsc(uigeheimdienst_runden(a.rest)) + '</span></span>' +
    (t ? '<span class="ks-geheim-nebentext">' + uiEsc(t) + '</span>' : '') +
    '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uigeheimdienst-zeigen" data-region="' + uiEsc(a.id) + '">Auf der Karte zeigen</button></li>';
}

// kleiner Dialog nach der Zielwahl
function uigeheimdienst_zielDialog(opId, ziel) {
  const op = uigeheimdienst_op(opId);
  const st = uigeheimdienst_status(opId, ziel);
  const chance = Math.round(Number(st.chance) || 0);
  const r = REGIONEN[ziel];
  const landText = r.land === 'ua' ? 'Besetztes ukrainisches Gebiet' : (r.land === 'by' ? 'Belarus' : 'Russland');
  let h = '<div class="ks-geheim-zielkopf">' + uigeheimdienst_sym(op.symbol || 'stern', 30) +
    '<div><p class="ks-geheim-zielname">' + uiEsc(r.name) + '</p><p class="ks-leise">' + uiEsc(landText) + '</p></div></div>' +
    '<p class="ks-geheim-text">' + uiEsc(op.text) + '</p>' +
    '<div class="ks-reihe ks-reihe-eng ks-geheim-chips">' +
    '<span class="ks-chip">Kosten ' + uiEsc(op.punkte) + (op.punkte === 1 ? ' Punkt' : ' Punkte') + '</span>' +
    '<span class="ks-chip ' + (chance >= 65 ? 'ks-chip-gut' : (chance < 50 ? 'ks-chip-schlecht' : '')) + '">Erfolg: ' + uiEsc(uigeheimdienst_chanceWort(chance)) + ', ' + chance + ' %</span>' +
    '<span class="ks-chip">Du hast ' + uiZahl(uigeheimdienst_punkte()) + ' Punkte</span></div>';
  if (st.warnung) h += '<p class="ks-geheim-neben ks-geheim-neben-aktiv">' + uigeheimdienst_sym('warnung', 18) + '<span>Nebenwirkung: ' + uiEsc(st.warnung) + '</span></p>';
  if (typeof aufgeklaert === 'function' && aufgeklaert(ziel)) h += '<p class="ks-geheim-zielart">' + uigeheimdienst_sym('zoom_plus', 18) + ' Diese Region ist aufgeklärt.</p>';
  if (!st.erlaubt) h += '<p class="ks-meldung ks-meldung-schlecht">' + uiEsc(st.grund || 'Gerade nicht möglich.') + '</p>';
  const fuss = '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uigeheimdienst-zu">Abbrechen</button>' +
    '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uigeheimdienst-anderes" data-op="' + uiEsc(opId) + '">Anderes Ziel</button>' +
    (st.erlaubt
      ? '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uigeheimdienst-ausfuehren" data-op="' + uiEsc(opId) + '" data-ziel="' + uiEsc(ziel) + '">Ausführen</button>'
      : '<button type="button" class="ks-knopf ks-knopf-zweizeilig" aria-disabled="true"><span>Ausführen</span><span class="ks-knopf-neben">' + uiEsc(st.grund || 'Gerade nicht möglich.') + '</span></button>');
  return { titel: op.name, klasse: 'ks-geheim-dialog ks-geheim-klein', kennung: 'ziel-' + opId + '-' + ziel, html: h, fuss: fuss };
}

// ---------- Zielwahl ----------
function uigeheimdienst_zielwahlMeins() {
  const z = UI.sicht.zielwahl;
  return !!(z && typeof z === 'object' && z.quelle === 'geheimdienst');
}
function uigeheimdienst_zielwahlEnde() {
  if (uigeheimdienst_zielwahlMeins()) delete UI.sicht.zielwahl;
}
function uigeheimdienst_starteZielwahl(opId) {
  const op = uigeheimdienst_op(opId);
  if (!op) return;
  const ziele = uigeheimdienst_ziele(opId);
  uigeheimdienst_sicht().bestaetigen = null;
  if (typeof schliesseDialog === 'function') schliesseDialog();
  if (ziele.length === 0) return;
  UI.sicht.zielwahl = {
    ziele: ziele, quelle: 'geheimdienst', op: opId, name: op.name,
    text: op.name + ': Tippe eine markierte Region an.',
    fn: function (id) { uigeheimdienst_zielGewaehlt(opId, id); }
  };
  uiTon('auswahl');
  // ein einzelnes Ziel gleich ins Bild holen
  if (ziele.length === 1 && typeof uiKarteZeige === 'function') { try { uiKarteZeige(ziele[0]); } catch (f) { /* nur Anzeige */ } }
}
function uigeheimdienst_zielGewaehlt(opId, id) {
  if (!uigeheimdienst_op(opId) || !uigeheimdienst_istRegion(id)) return;
  if (uigeheimdienst_zielwahlMeins()) delete UI.sicht.zielwahl;
  if (typeof oeffneDialog === 'function') oeffneDialog('geheimdienst', { op: opId, ziel: id });
  uiTon('klick');
}

// Hinweisband über der Befehlszeile
function uigeheimdienst_zeichneBand() {
  const band = uiEl('ks-geheim-band');
  if (!band) return;
  const z = UI.sicht.zielwahl;
  if (!uigeheimdienst_zielwahlMeins() || uiDialogArt()) { uiSetze(band, ''); band.hidden = true; return; }
  let h = '<div class="ks-geheim-bandtext">' + uigeheimdienst_sym('zoom_plus', 24) +
    '<div><p class="ks-geheim-bandtitel">Ziel wählen: ' + uiEsc(z.name || '') + '</p>' +
    '<p class="ks-geheim-nebentext">Tippe eine markierte Region an (' + z.ziele.length + (z.ziele.length === 1 ? ' Ziel' : ' Ziele') + ').</p></div></div>';
  // Ohne Karte oder Kartensteuerung (ui-karte/ui-panel) die Ziele als Knöpfe anbieten
  if (typeof uiRegionGeklickt !== 'function' || typeof uiKarteEbene !== 'function') {
    h += '<div class="ks-geheim-bandziele">';
    for (let i = 0; i < z.ziele.length; i++) {
      h += '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uigeheimdienst-ziel" data-ziel="' + uiEsc(z.ziele[i]) + '">' + uiEsc(uiRegionName(z.ziele[i])) + '</button>';
    }
    h += '</div>';
  }
  h += '<button type="button" class="ks-knopf ks-geheim-bandknopf" data-akt="uigeheimdienst-zielabbruch">Abbrechen</button>';
  band.hidden = false;
  uiSetze(band, h);
}

// ---------- Karte: Zeichen an betroffenen Regionen, kurzer Effekt nach einer Operation ----------
function uigeheimdienst_ebene() {
  if (typeof uiKarteEbene !== 'function') return null;
  try { return uiKarteEbene('effekte') || null; } catch (f) { return null; }
}
function uigeheimdienst_punkt(id) {
  let p = null;
  if (typeof uiKartePunkt === 'function') { try { p = uiKartePunkt(id); } catch (f) { p = null; } }
  if ((!p || p.length < 2) && typeof GEO !== 'undefined' && GEO.regionen && GEO.regionen[id]) p = GEO.regionen[id].mitte;
  return (p && isFinite(p[0]) && isFinite(p[1])) ? p : null;
}
// Karteneinheiten je Bildschirmpixel (damit die Zeichen bei jedem Zoom gleich groß bleiben)
function uigeheimdienst_einheitJePx() {
  if (typeof uiKarteBildschirm === 'function') {
    try {
      const a = uiKarteBildschirm(0, 0), b = uiKarteBildschirm(1000, 0);
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (isFinite(d) && d > 0.5) return 1000 / d;
    } catch (f) { /* Ersatz unten */ }
  }
  const k = uiEl('ks-karte');
  const vb = (typeof GEO !== 'undefined' && Array.isArray(GEO.viewBox)) ? GEO.viewBox : [0, 0, 2400, 1700];
  const w = k && k.clientWidth ? k.clientWidth : 1200, hh = k && k.clientHeight ? k.clientHeight : 700;
  let m = 1;
  if (typeof uiKarteMassstab === 'function') { try { m = Number(uiKarteMassstab()) || 1; } catch (f) { m = 1; } }
  return Math.max(vb[2] / w, vb[3] / hh) / m;
}
function uigeheimdienst_zeichneZeichen() {
  const ebene = uigeheimdienst_ebene();
  if (!ebene) return;
  let g = null;
  for (let i = 0; i < ebene.childNodes.length; i++) {
    const c = ebene.childNodes[i];
    if (c.nodeType === 1 && c.getAttribute('class') === 'ks-geheim-zeichen') { g = c; break; }
  }
  if (!g) {
    g = document.createElementNS(uigeheimdienst_SVG, 'g');
    g.setAttribute('class', 'ks-geheim-zeichen');
    g.setAttribute('aria-hidden', 'true');
    ebene.insertBefore(g, ebene.firstChild);
    g.__uiSig = '';
  }
  // Daten je Region
  const daten = {};
  if (uigeheimdienst_imSpiel()) {
    const aufk = uigeheimdienst_aufgeklaerte();
    for (let i = 0; i < aufk.length; i++) { daten[aufk[i].id] = daten[aufk[i].id] || { a: 0, w: [] }; daten[aufk[i].id].a = aufk[i].rest; }
    const wirk = uigeheimdienst_wirkungen();
    for (let i = 0; i < wirk.length; i++) {
      if (!wirk[i].ziel) continue;
      daten[wirk[i].ziel] = daten[wirk[i].ziel] || { a: 0, w: [] };
      daten[wirk[i].ziel].w.push(wirk[i].text + ', noch ' + uigeheimdienst_runden(wirk[i].rest));
    }
  }
  const k = uigeheimdienst_einheitJePx();
  const sig = JSON.stringify(daten) + '|' + k.toFixed(4);
  if (g.__uiSig === sig) return;
  g.__uiSig = sig;
  let h = '';
  const ids = Object.keys(daten);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], d = daten[id], p = uigeheimdienst_punkt(id);
    if (!p) continue;
    // Maße in Bildschirmpixeln, per scale in Karteneinheiten umgerechnet
    const teile = [];
    if (d.a > 0) teile.push({ sym: 'zoom_plus', zahl: String(d.a), klasse: 'ks-geheim-z-aufkl', titel: uiRegionName(id) + ': aufgeklärt, noch ' + uigeheimdienst_runden(d.a) });
    if (d.w.length) teile.push({ sym: 'minus', zahl: d.w.length > 1 ? String(d.w.length) : '', klasse: 'ks-geheim-z-wirk', titel: uiRegionName(id) + ': ' + d.w.join('; ') });
    let x = 6, inner = '';
    for (let j = 0; j < teile.length; j++) {
      const t = teile[j];
      inner += '<g class="' + t.klasse + '" transform="translate(' + x + ',4)"><title>' + uiEsc(t.titel) + '</title>' +
        '<g class="ks-geheim-z-sym">' + uigeheimdienst_sym(t.sym, 18) + '</g>' +
        (t.zahl ? '<text class="ks-geheim-z-zahl" x="21" y="15" font-size="15">' + uiEsc(t.zahl) + '</text>' : '') + '</g>';
      x += 20 + (t.zahl ? 11 : 0) + 6;
    }
    const breite = x;
    h += '<g class="ks-geheim-z" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ') scale(' + k.toFixed(4) + ') translate(' + (-breite / 2).toFixed(1) + ',-62)">' +
      '<rect class="ks-geheim-z-grund" x="0" y="0" width="' + breite + '" height="26" rx="13"></rect>' + inner + '</g>';
  }
  g.innerHTML = h;
}
// kurzer, dezenter Effekt an der Zielregion (rein kosmetisch)
function uigeheimdienst_blitz(ziel, erfolg) {
  if (!state || !state.einstellungen || state.einstellungen.animation === false) return;
  const ebene = uigeheimdienst_ebene(), p = uigeheimdienst_punkt(ziel);
  if (!ebene || !p) return;
  const k = uigeheimdienst_einheitJePx();
  const g = document.createElementNS(uigeheimdienst_SVG, 'g');
  g.setAttribute('class', 'ks-geheim-blitz ' + (erfolg ? 'ks-geheim-blitz-gut' : 'ks-geheim-blitz-schlecht'));
  g.setAttribute('aria-hidden', 'true');
  g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ') scale(' + k.toFixed(4) + ')');
  g.innerHTML = '<circle class="ks-geheim-blitz-ring" r="30"></circle><circle class="ks-geheim-blitz-ring ks-geheim-blitz-ring2" r="30"></circle>' +
    '<g transform="translate(-14,-14)">' + uigeheimdienst_sym(erfolg ? 'haken' : 'schliessen', 28) + '</g>';
  ebene.appendChild(g);
  setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 1700);
}

// ---------- Aktionen ----------
function uigeheimdienst_oeffnen() {
  if (!state || state.bildschirm !== 'spiel') return false;
  uigeheimdienst_zielwahlEnde();
  const s = uigeheimdienst_sicht();
  s.bestaetigen = null; s.ergebnis = null;
  oeffneDialog('geheimdienst');
  uiTon('klick');
  return true;
}
function uigeheimdienst_ausfuehren(opId, ziel) {
  const op = uigeheimdienst_op(opId);
  if (!op || !uigeheimdienst_verfuegbar()) return;
  const s = uigeheimdienst_sicht();
  s.bestaetigen = null;
  let r;
  try { r = operationAusfuehren(opId, op.ziel === 'keins' ? null : ziel); } catch (f) { r = { ok: false, erfolg: false, text: 'Die Operation ließ sich nicht ausführen.' }; }
  r = r || { ok: false, erfolg: false, text: '' };
  uiTon(r.ok && r.erfolg ? 'kaufen' : 'fehler');
  if (op.ziel === 'keins') {
    // Dialog bleibt offen und zeigt das Ergebnis oben
    s.ergebnis = { text: r.text || '', erfolg: !!(r.ok && r.erfolg) };
    return;
  }
  s.ergebnis = null;
  schliesseDialog();
  if (r.ok) {
    if (typeof uiKarteZeige === 'function') { try { uiKarteZeige(ziel); } catch (f) { /* nur Anzeige */ } }
    const erfolg = !!r.erfolg;
    // nach dem Zeichnen der Karte anfügen
    setTimeout(function () { uigeheimdienst_blitz(ziel, erfolg); }, 30);
  }
}

uiAktion('uigeheimdienst-oeffnen', function () { uigeheimdienst_oeffnen(); });
uiAktion('uigeheimdienst-zu', function () { uigeheimdienst_sicht().bestaetigen = null; uigeheimdienst_sicht().ergebnis = null; schliesseDialog(); });
uiAktion('uigeheimdienst-op', function (d) {
  const op = uigeheimdienst_op(d.op);
  if (!op) return;
  uigeheimdienst_sicht().ergebnis = null;
  if (op.ziel === 'keins') { uigeheimdienst_sicht().bestaetigen = op.id; uiTon('auswahl'); }
  else uigeheimdienst_starteZielwahl(op.id);
});
uiAktion('uigeheimdienst-abbrechen', function () { uigeheimdienst_sicht().bestaetigen = null; });
uiAktion('uigeheimdienst-ausfuehren', function (d) { uigeheimdienst_ausfuehren(d.op, d.ziel || null); });
uiAktion('uigeheimdienst-anderes', function (d) { uigeheimdienst_starteZielwahl(d.op); });
uiAktion('uigeheimdienst-ziel', function (d) {
  const z = UI.sicht.zielwahl;
  if (uigeheimdienst_zielwahlMeins() && z.ziele.indexOf(d.ziel) >= 0) z.fn(d.ziel);
});
uiAktion('uigeheimdienst-zielabbruch', function () { uigeheimdienst_zielwahlEnde(); uiTon('klick'); });
uiAktion('uigeheimdienst-zeigen', function (d) {
  if (!uigeheimdienst_istRegion(d.region)) return;
  schliesseDialog();
  if (typeof waehleRegion === 'function') waehleRegion(d.region);
  if (typeof uiKarteZeige === 'function') { try { uiKarteZeige(d.region); } catch (f) { /* nur Anzeige */ } }
});

// ---------- Tasten ----------
uiTaste('g', function (ev, dialog) {
  if (!state || state.bildschirm !== 'spiel' || state.phase !== 'spieler') return false;
  if (dialog && dialog !== 'stab') return false;
  return uigeheimdienst_oeffnen();
}, { auchImDialog: true });
uiTaste('Escape', function (ev, dialog) {
  if (dialog === 'geheimdienst' && uigeheimdienst_sicht().bestaetigen) { uigeheimdienst_sicht().bestaetigen = null; return true; }
  if (dialog || !uigeheimdienst_zielwahlMeins()) return false;
  uigeheimdienst_zielwahlEnde();
  return true;
}, { auchImDialog: true });
uiTaste('Enter', function (ev, dialog) {
  if (dialog !== 'geheimdienst') return false;
  const d = state.dialog || {};
  if (uigeheimdienst_op(d.op) && uigeheimdienst_istRegion(d.ziel)) {
    if (!uigeheimdienst_status(d.op, d.ziel).erlaubt) return false;
    uigeheimdienst_ausfuehren(d.op, d.ziel);
    return true;
  }
  const b = uigeheimdienst_sicht().bestaetigen;
  if (b && uigeheimdienst_status(b).erlaubt) { uigeheimdienst_ausfuehren(b, null); return true; }
  uigeheimdienst_sicht().ergebnis = null;
  schliesseDialog();
  return true;
}, { auchImDialog: true });

// ---------- Modul ----------
uiDialog('geheimdienst', uigeheimdienst_dialog);
uiModul({
  id: 'geheimdienst',
  init: function () {
    const unten = uiEl('ks-unten');
    if (unten && !uiEl('ks-geheim-band')) {
      const band = document.createElement('div');
      band.id = 'ks-geheim-band';
      band.className = 'ks-geheim-band';
      band.setAttribute('role', 'status');
      band.hidden = true;
      unten.insertBefore(band, unten.firstChild);
    }
    // Zoom/Verschieben ohne render(): Zeichen in der Größe nachführen
    const karte = uiEl('ks-karte');
    if (karte) {
      let wartet = false;
      const nach = function () {
        if (wartet) return;
        wartet = true;
        requestAnimationFrame(function () { wartet = false; if (UI.bereit && state) uigeheimdienst_zeichneZeichen(); });
      };
      karte.addEventListener('wheel', nach, { passive: true });
      karte.addEventListener('pointerup', nach, { passive: true });
      karte.addEventListener('touchend', nach, { passive: true });
    }
  },
  zeichne: function () {
    // Zielwahl beenden, wenn sie nicht mehr passt (Rundenende, anderer Bildschirm, Operation nicht mehr möglich)
    if (uigeheimdienst_zielwahlMeins()) {
      const z = UI.sicht.zielwahl;
      if (!uigeheimdienst_imSpiel() || state.phase !== 'spieler' || !uigeheimdienst_verfuegbar() || !uigeheimdienst_status(z.op).erlaubt) delete UI.sicht.zielwahl;
    }
    if (uiDialogArt() !== 'geheimdienst') { const s = uigeheimdienst_sicht(); s.bestaetigen = null; s.ergebnis = null; }
    else if (!(state.dialog && state.dialog.ziel)) uigeheimdienst_zielwahlEnde();   // Hauptdialog offen (auch über Stab/Taste G eines anderen Moduls)
    uigeheimdienst_zeichneBand();
    uigeheimdienst_zeichneZeichen();
  }
});
