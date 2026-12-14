// ===== UI-PARTNER (Agent ui-partner, Präfix uipartner_, CSS ks-partner-) =====
// Dialog 'partner' (Taste D): Unterstützung des Westens, allgemeine Bitten (DIPLO_AKTIONEN) und,
// falls westhilfe.js geladen ist, reale Systeme (SYSTEME) gruppiert nach Art mit kleiner Zeitleiste.
// Liest state nur; Änderungen laufen über diploAktion / systemAnfragen.

const uipartner_ARTEN = [
  { id: 'flugabwehr', name: 'Flugabwehr', symbol: 'flugabwehr' },
  { id: 'panzerabwehr', name: 'Panzerabwehr', symbol: 'befestigung' },
  { id: 'artillerie', name: 'Artillerie', symbol: 'art' },
  { id: 'panzer', name: 'Panzer', symbol: 'pz' },
  { id: 'fernwaffe', name: 'Fernwaffen', symbol: 'rakete' },
  { id: 'flugzeug', name: 'Flugzeuge', symbol: 'flugabwehr' }
];
const uipartner_MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const uipartner_RANG = { anfragbar: 0, unterwegs: 1, zuWenig: 2, zuFrueh: 3, geliefert: 4 };

function uipartner_sicht() {
  if (!UI.sicht.partner || typeof UI.sicht.partner !== 'object') UI.sicht.partner = { meldung: null };
  return UI.sicht.partner;
}
function uipartner_zahl(w, ersatz) { return (typeof w === 'number' && isFinite(w)) ? w : ersatz; }
function uipartner_sym(name, g) { return typeof symbol === 'function' ? symbol(name, g) : ''; }
function uipartner_runden(n) { return n === 1 ? '1 Runde' : n + ' Runden'; }

// Logik vorhanden?
function uipartner_diploDa() {
  return typeof diploStatus === 'function' && typeof diploAktion === 'function' &&
    typeof DIPLO_AKTIONEN !== 'undefined' && Array.isArray(DIPLO_AKTIONEN);
}
function uipartner_systemeDa() {
  return typeof systemStatus === 'function' && typeof systemAnfragen === 'function' &&
    typeof SYSTEME !== 'undefined' && Array.isArray(SYSTEME) && SYSTEME.length > 0;
}
function uipartner_imSpiel() { return !!state && state.bildschirm === 'spiel' && !!state.ua; }
function uipartner_spielerZug() {
  return uipartner_imSpiel() && state.phase === 'spieler' && !state.ergebnis && !UI.sicht.gegnerzugLaeuft;
}

// ---------- Monate ----------
// Index = Jahr × 12 + Monat − 1 des aktuellen Spielmonats (oder einer Runde)
function uipartner_monatIndex(runde) {
  const sz = typeof szenario === 'function' ? szenario() : null;
  const jahr = Math.floor(uipartner_zahl(sz && sz.startJahr, 2022));
  const monat = Math.min(12, Math.max(1, Math.floor(uipartner_zahl(sz && sz.startMonat, 2))));
  const r = Math.max(1, Math.floor(uipartner_zahl(runde === undefined ? (state && state.runde) : runde, 1)));
  return jahr * 12 + (monat - 1) + (r - 1);
}
function uipartner_textIndex(i) { return uipartner_MONATE[((i % 12) + 12) % 12] + ' ' + Math.floor(i / 12); }
// 'JJJJ-MM' → Index oder null
function uipartner_index(jjjjmm) {
  if (typeof jjjjmm !== 'string' || !/^\d{4}-\d{2}$/.test(jjjjmm)) return null;
  const m = parseInt(jjjjmm.slice(5, 7), 10);
  if (m < 1 || m > 12) return null;
  return parseInt(jjjjmm.slice(0, 4), 10) * 12 + m - 1;
}
function uipartner_monatText(jjjjmm) {
  const i = uipartner_index(jjjjmm);
  return i === null ? '' : uipartner_textIndex(i);
}

// ---------- Daten für die Anzeige ----------
function uipartner_diploStatus(id) {
  try { return diploStatus(id) || { erlaubt: false, grund: '' }; } catch (e) { return { erlaubt: false, grund: 'Gerade nicht möglich.' }; }
}
function uipartner_systemStatus(id) {
  try { return systemStatus(id) || { zustand: 'zuFrueh', grund: '' }; } catch (e) { return { zustand: 'zuFrueh', grund: 'Gerade nicht möglich.' }; }
}
function uipartner_wirkung(s) {
  let teile = [];
  if (typeof wh_wirkungText === 'function') { try { teile = wh_wirkungText(s.id) || []; } catch (e) { teile = []; } }
  if (teile.length) return teile.join(', ') + '.';
  if (typeof WH_ARTEN !== 'undefined' && WH_ARTEN && Object.prototype.hasOwnProperty.call(WH_ARTEN, s.art)) return String(WH_ARTEN[s.art].text || '');
  return '';
}
function uipartner_geber(s) {
  const g = Array.isArray(s.geber) ? s.geber.slice() : [];
  const weitere = g.indexOf('weitere') >= 0;
  const namen = g.filter(function (x) { return x !== 'weitere'; }).map(geberAus);
  if (!namen.length) return '';
  let t = namen.length === 1 ? namen[0] : namen.slice(0, -1).join(', ') + ' und ' + namen[namen.length - 1];
  if (weitere) t = namen.join(', ') + ' und ' + geberAus('weitere');
  return 'Aus ' + t;
}
// Alle Systeme samt Status
function uipartner_liste() {
  const aus = [];
  for (const s of SYSTEME) {
    if (!s || typeof s.id !== 'string') continue;
    aus.push({ s: s, st: uipartner_systemStatus(s.id), idx: uipartner_index(s.fruehestens) });
  }
  return aus;
}

// ---------- Bausteine ----------
function uipartner_kopfHtml() {
  const u = Math.max(0, Math.min(100, Math.round(uipartner_zahl(state.ua.unterstuetzung, 0))));
  const frei = state.ua.diploFrei === true && uipartner_spielerZug();
  const warn = u < 25;
  let h = '<div class="ks-kachel ks-kachel-2 ks-partner-kopf">' +
    '<div class="ks-partner-kopf-zeile">' +
    '<span class="ks-partner-kopf-symbol">' + uipartner_sym('unterstuetzung', 30) + '</span>' +
    '<span class="ks-fuellt"><span class="ks-partner-kopf-satz">Unterstützung des Westens</span>' +
    '<span class="ks-partner-kopf-zahl' + (warn ? ' ks-minus' : '') + '">' + u + '<span class="ks-partner-von"> von 100</span></span></span>' +
    (frei
      ? '<span class="ks-chip ks-chip-gold ks-partner-aktion">' + uipartner_sym('haken', 18) + '1 Bitte frei</span>'
      : '<span class="ks-chip ks-chip-leer ks-partner-aktion">verbraucht</span>') +
    '</div>' +
    '<span class="ks-balken ks-balken-hoch ks-balken-ua" style="--ks-wert:' + u + '" role="img" aria-label="Unterstützung ' + u + ' von 100"></span>' +
    '<p class="ks-partner-hinweis">' + (frei
      ? 'Eine Bitte je Runde. Wähle eine Karte – die Unterstützung ist dabei die Währung.'
      : (uipartner_spielerZug() ? 'Für diese Runde verbraucht. Nächste Runde kannst du wieder bitten.' : 'Bitten sind nur in deinem Zug möglich.')) + '</p>';
  const m = uipartner_sicht().meldung;
  if (m && m.text) h += '<p class="ks-partner-meldung' + (m.ok ? '' : ' ks-partner-meldung-schlecht') + '" role="status">' + uiEsc(m.text) + '</p>';
  return h + '</div>';
}

function uipartner_allgemeinHtml(mitSystemen) {
  let h = '<h3 class="ks-partner-abschnitt">Allgemein</h3><div class="ks-partner-raster">';
  for (const a of DIPLO_AKTIONEN) {
    if (!a || typeof a.id !== 'string') continue;
    // Mit realen Systemen ersetzt die Systemliste die allgemeine Waffenbitte (UX 6)
    if (mitSystemen && a.id === 'waffen') continue;
    const st = uipartner_diploStatus(a.id);
    const gesperrt = st.erlaubt !== true;
    h += '<button type="button" class="ks-wahl ks-partner-karte" data-akt="uipartner-diplo" data-id="' + uiEsc(a.id) + '"' +
      (gesperrt ? ' aria-disabled="true"' : '') + '>' +
      '<span class="ks-partner-karte-kopf">' + uipartner_sym('diplomatie', 26) + '<span class="ks-wahl-titel">' + uiEsc(a.name) + '</span></span>' +
      '<span class="ks-wahl-text ks-partner-satz">' + uiEsc(a.text) + '</span>' +
      (gesperrt ? '<span class="ks-partner-grund">' + uiEsc(st.grund) + '</span>' : '<span class="ks-partner-preis">Wählen</span>') +
      '</button>';
  }
  return h + '</div>';
}

// Zeitleiste: die nächsten Monate, in denen neue Systeme verfügbar werden
function uipartner_zeitleisteHtml(liste) {
  const jetzt = uipartner_monatIndex();
  const nachMonat = {};
  for (const x of liste) {
    if (x.st.zustand !== 'zuFrueh' || x.idx === null || x.idx <= jetzt) continue;
    if (!nachMonat[x.idx]) nachMonat[x.idx] = [];
    nachMonat[x.idx].push(x.s.name);
  }
  const monate = Object.keys(nachMonat).map(Number).sort(function (a, b) { return a - b; }).slice(0, 4);
  if (!monate.length) return '';
  const rundeMax = Math.floor(uipartner_zahl(state.rundenMax, 0));
  const letzte = rundeMax > 0 ? uipartner_monatIndex(rundeMax) : Infinity;
  let h = '<div class="ks-partner-zeit" aria-label="Demnächst verfügbar"><p class="ks-partner-zeit-titel">Demnächst verfügbar</p><ol class="ks-partner-zeit-liste">' +
    '<li class="ks-partner-zeit-punkt ks-partner-zeit-jetzt"><span class="ks-partner-zeit-marke" aria-hidden="true"></span>' +
    '<span class="ks-partner-zeit-monat">Jetzt</span><span class="ks-partner-zeit-text">' + uiEsc(uipartner_textIndex(jetzt)) + '</span></li>';
  for (const i of monate) {
    const d = i - jetzt;
    const spaet = i > letzte;
    h += '<li class="ks-partner-zeit-punkt' + (spaet ? ' ks-partner-zeit-spaet' : '') + '"><span class="ks-partner-zeit-marke" aria-hidden="true"></span>' +
      '<span class="ks-partner-zeit-monat">' + uiEsc(uipartner_textIndex(i)) + '</span>' +
      '<span class="ks-partner-zeit-text">' + uiEsc(nachMonat[i].join(', ')) + '</span>' +
      '<span class="ks-partner-zeit-abstand">' + (spaet ? 'nach Spielende' : 'in ' + uipartner_runden(d)) + '</span></li>';
  }
  return h + '</ol></div>';
}

function uipartner_karteHtml(x) {
  const s = x.s, st = x.st, z = st.zustand;
  const anfragbar = z === 'anfragbar';
  const erlaubt = anfragbar && st.erlaubt === true;
  let chip = '', fuss = '';
  if (z === 'unterwegs') {
    const r = Math.max(1, Math.floor(uipartner_zahl(st.rest, 1)));
    chip = '<span class="ks-chip ks-chip-gut">' + uipartner_sym('bewegen', 18) + 'unterwegs</span>';
    fuss = '<span class="ks-partner-unterwegs">' + (r <= 1 ? 'Kommt nächste Runde.' : 'Kommt in ' + uipartner_runden(r) + '.') + '</span>';
  } else if (z === 'zuFrueh') {
    const d = x.idx === null ? 0 : x.idx - uipartner_monatIndex();
    chip = '<span class="ks-chip ks-chip-leer">noch gesperrt</span>';
    fuss = '<span class="ks-partner-grund">Anfragbar frühestens ' + uiEsc(uipartner_monatText(s.fruehestens)) +
      (d > 0 ? ' (in ' + uipartner_runden(d) + ')' : '') + '.</span>';
  } else if (z === 'zuWenig') {
    chip = '<span class="ks-chip ks-chip-leer">ab Unterstützung ' + uiEsc(uipartner_zahl(s.abUnterstuetzung, 0)) + '</span>';
    fuss = '<span class="ks-partner-grund">' + uiEsc(st.grund) + '</span>';
  } else if (erlaubt) {
    chip = '<span class="ks-chip ks-chip-gold">verfügbar</span>';
    fuss = '<span class="ks-partner-preis">Anfragen · ' + uiEsc(uipartner_zahl(s.kosten, 0)) + ' Unterstützung</span>';
  } else {
    chip = '<span class="ks-chip ks-chip-gold">verfügbar</span>';
    fuss = '<span class="ks-partner-grund">' + uiEsc(st.grund) + '</span>';
  }
  const lz = Math.max(1, Math.floor(uipartner_zahl(s.lieferzeit, 1)));
  // Eckdaten: bei gesperrten Karten steht der Monat schon unten
  const daten = (z === 'zuFrueh' ? '' : 'frühestens ' + uipartner_monatText(s.fruehestens) + ' · ') +
    'ab Unterstützung ' + uipartner_zahl(s.abUnterstuetzung, 0) + ' · kostet ' + uipartner_zahl(s.kosten, 0) + ' · Lieferung in ' + uipartner_runden(lz);
  const klasse = 'ks-wahl ks-partner-karte ks-partner-system ks-partner-z-' + uiEsc(z);
  return '<button type="button" class="' + klasse + '" data-akt="uipartner-system" data-id="' + uiEsc(s.id) + '"' +
    (erlaubt ? '' : ' aria-disabled="true"') + '>' +
    '<span class="ks-partner-karte-kopf"><span class="ks-wahl-titel">' + uiEsc(s.name) + '</span>' + chip + '</span>' +
    (uipartner_geber(s) ? '<span class="ks-partner-geber">' + uiEsc(uipartner_geber(s)) + '</span>' : '') +
    '<span class="ks-wahl-text ks-partner-satz">' + uiEsc(uipartner_wirkung(s)) + '</span>' +
    '<span class="ks-partner-daten">' + uiEsc(daten) + '</span>' + fuss + '</button>';
}

function uipartner_systemeHtml() {
  const liste = uipartner_liste();
  let h = '<h3 class="ks-partner-abschnitt">Systeme</h3>' +
    '<p class="ks-partner-hinweis">Reale Waffensysteme, frühestens ab dem Monat ihrer ersten echten Lieferung. Eine Anfrage verbraucht die Bitte dieser Runde.</p>' +
    uipartner_zeitleisteHtml(liste);
  // Bekannte Arten in fester Reihenfolge, unbekannte hinten
  const arten = uipartner_ARTEN.slice();
  for (const x of liste) {
    if (!arten.some(function (a) { return a.id === x.s.art; })) {
      const n = (typeof WH_ARTEN !== 'undefined' && WH_ARTEN && Object.prototype.hasOwnProperty.call(WH_ARTEN, x.s.art)) ? WH_ARTEN[x.s.art].name : String(x.s.art || 'Weitere');
      arten.push({ id: x.s.art, name: n, symbol: 'diplomatie' });
    }
  }
  // Systeme, die erst nach dem Ende des Szenarios kommen, nur in der Zeitleiste und als Zahl
  const rundeMax = Math.floor(uipartner_zahl(state.rundenMax, 0));
  const letzte = rundeMax > 0 ? uipartner_monatIndex(rundeMax) : Infinity;
  const spaet = function (x) { return x.st.zustand === 'zuFrueh' && x.idx !== null && x.idx > letzte; };
  const anzahlSpaet = liste.filter(spaet).length;
  for (const art of arten) {
    const gruppe = liste.filter(function (x) { return x.s.art === art.id && x.st.zustand !== 'geliefert' && !spaet(x); });
    if (!gruppe.length) continue;
    gruppe.sort(function (a, b) {
      const ra = uipartner_zahl(uipartner_RANG[a.st.zustand], 5), rb = uipartner_zahl(uipartner_RANG[b.st.zustand], 5);
      if (ra !== rb) return ra - rb;
      return uipartner_zahl(a.idx, 0) - uipartner_zahl(b.idx, 0);
    });
    h += '<h4 class="ks-partner-gruppe">' + uipartner_sym(art.symbol, 22) + '<span>' + uiEsc(art.name) + '</span></h4><div class="ks-partner-raster">';
    for (const x of gruppe) h += uipartner_karteHtml(x);
    h += '</div>';
  }
  if (anzahlSpaet > 0) {
    h += '<p class="ks-partner-hinweis">' + (anzahlSpaet === liste.length ? 'Alle ' + anzahlSpaet + ' Systeme' : (anzahlSpaet === 1 ? '1 weiteres System kommt' : anzahlSpaet + ' weitere Systeme kommen')) +
      (anzahlSpaet === liste.length ? ' kamen in der Realität erst nach dem Ende dieses Szenarios.' : ' in der Realität erst nach dem Ende dieses Szenarios.') + '</p>';
  }
  const geliefert = liste.filter(function (x) { return x.st.zustand === 'geliefert'; });
  h += '<div class="ks-partner-geliefert"><span class="ks-partner-geliefert-wort">Geliefert:</span>';
  if (geliefert.length) {
    for (const x of geliefert) h += '<span class="ks-chip ks-chip-gut">' + uipartner_sym('haken', 18) + uiEsc(x.s.name) + '</span>';
  } else {
    h += '<span class="ks-partner-leise">noch nichts</span>';
  }
  return h + '</div>';
}

// ---------- Dialog ----------
function uipartner_dialog() {
  const zurueck = UI.dialoge.stab ? '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uipartner-stab">Zurück zum Stab</button>' : '';
  const fertig = '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="dialog-zu">Fertig <span class="ks-partner-taste">Enter</span></button>';
  if (!uipartner_imSpiel()) return { titel: 'Partner', html: '', fuss: fertig };
  if (!uipartner_diploDa()) {
    return { titel: 'Partner', klasse: 'ks-dialog-breit ks-partner-dialog', kennung: 'leer',
      html: '<p class="ks-partner-hinweis">Die Verbindung zu den Partnern steht noch nicht. In dieser Fassung des Spiels gibt es hier noch nichts zu tun.</p>',
      fuss: zurueck + fertig };
  }
  const mitSystemen = uipartner_systemeDa();
  // Die allgemeine Waffenbitte entfällt nur, wenn im Szenario überhaupt ein System erreichbar ist (z. B. nicht 2014)
  let ersetzt = false;
  if (mitSystemen) {
    const rundeMax = Math.floor(uipartner_zahl(state.rundenMax, 0));
    const letzte = rundeMax > 0 ? uipartner_monatIndex(rundeMax) : Infinity;
    ersetzt = SYSTEME.some(function (s) { const i = s ? uipartner_index(s.fruehestens) : null; return i !== null && i <= letzte; });
  }
  const html = uipartner_kopfHtml() + uipartner_allgemeinHtml(ersetzt) + (mitSystemen ? uipartner_systemeHtml() : '');
  return { titel: 'Partner', klasse: 'ks-dialog-breit ks-partner-dialog', kennung: 'partner', html: html, fuss: zurueck + fertig };
}

function uipartner_oeffnen() {
  if (!uipartner_spielerZug() || typeof oeffneDialog !== 'function') return false;
  uipartner_sicht().meldung = null;
  oeffneDialog('partner');
  uiTon('klick');
  return true;
}

// Ergebnis einer Bitte: bei Erfolg schließt der Dialog (Meldung kommt über state.meldung), sonst bleibt der Grund sichtbar
function uipartner_ergebnis(erg) {
  erg = erg || { ok: false, text: '' };
  if (erg.ok) {
    uipartner_sicht().meldung = null;
    if (typeof schliesseDialog === 'function') schliesseDialog();
    uiTon('kaufen');
  } else {
    uipartner_sicht().meldung = { ok: false, text: String(erg.text || 'Das geht gerade nicht.') };
    uiTon('fehler');
  }
}

uiModul({
  id: 'partner',
  init: function () {
    uiDialog('partner', uipartner_dialog);
    uiAktion('uipartner-diplo', function (d) {
      if (!uipartner_diploDa()) return;
      const id = String(d.id || '');
      if (!DIPLO_AKTIONEN.some(function (a) { return a && a.id === id; })) return;
      let erg;
      try { erg = diploAktion(id); } catch (e) { erg = { ok: false, text: 'Das hat nicht geklappt.' }; }
      uipartner_ergebnis(erg);
    });
    uiAktion('uipartner-system', function (d) {
      if (!uipartner_systemeDa()) return;
      const id = String(d.id || '');
      if (!SYSTEME.some(function (s) { return s && s.id === id; })) return;
      let erg;
      try { erg = systemAnfragen(id); } catch (e) { erg = { ok: false, text: 'Das hat nicht geklappt.' }; }
      uipartner_ergebnis(erg);
    });
    uiAktion('uipartner-stab', function () { if (typeof oeffneDialog === 'function') oeffneDialog('stab'); });
    // Taste D: ohne Dialog oder aus dem Stab heraus
    uiTaste('d', function (ev, dialog) {
      if (dialog && dialog !== 'stab') return false;
      return uipartner_oeffnen();
    }, { auchImDialog: true });
    // Enter = „Fertig“
    uiTaste('Enter', function (ev, dialog) {
      if (dialog !== 'partner') return false;
      if (typeof schliesseDialog === 'function') schliesseDialog();
      return true;
    }, { auchImDialog: true });
  },
  zeichne: function () {
    // Meldung im Dialog vergessen, sobald er zu ist
    const s = UI.sicht.partner;
    if (s && s.meldung && !(state && state.dialog && state.dialog.art === 'partner')) s.meldung = null;
  }
});
