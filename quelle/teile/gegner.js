// ===== GEGNER (Agent gegner, Präfix ge_): russische Eskalations-Zeitlinie und russische Kriegsmoral =====
// Daten: GEGNER_ZEITLINIE, GEGNER_REGELN (daten-gegner.js). Logik fasst kein DOM an; wirkt nur über AUSBAU.
// state.ru.moral (0–100), state.ru.eskalation:[ids] (eingetretene Schritte),
// state.ru.moralLetzte = { runde, d, gruende:[Strings] }, state.ru.geStand = { gefechteVerloren } (Zählerstand für die Rundenbilanz).

// ---------- Hilfen ----------
function ge_zahl(x, ersatz) { return (typeof x === 'number' && isFinite(x)) ? x : ersatz; }
function ge_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function ge_bereit() { return typeof state !== 'undefined' && state !== null && typeof state === 'object' && state.ru !== null && typeof state.ru === 'object'; }
function ge_schwierigkeit() {
  const s = ge_bereit() ? state.schwierigkeit : 'normal';
  return (s === 'leicht' || s === 'schwer') ? s : 'normal';
}
function ge_wirkungFaktor() { return ge_zahl(GEGNER_REGELN.wirkungFaktor[ge_schwierigkeit()], 1); }
function ge_verlustFaktor() { return ge_zahl(GEGNER_REGELN.verlustFaktor[ge_schwierigkeit()], 1); }
function ge_klemme(m) { return Math.max(GEGNER_REGELN.moralMin, Math.min(GEGNER_REGELN.moralMax, Math.round(m))); }

// Schritt der Zeitlinie zu einer id (oder null)
function ge_schritt(id) {
  for (const s of GEGNER_ZEITLINIE) if (s.id === id) return s;
  return null;
}

// Monat einer Runde als 'JJJJ-MM' (ohne Szenario: '')
function ge_monat(runde) {
  if (!ge_bereit() || typeof szenario !== 'function') return '';
  const sz = szenario();
  if (sz === null || typeof sz !== 'object') return '';
  const r = Math.max(1, Math.floor(ge_zahl(runde, ge_zahl(state.runde, 1))));
  const index = Math.max(0, Math.min(11, Math.floor(ge_zahl(sz.startMonat, 1)) - 1)) + (r - 1);
  const jahr = Math.floor(ge_zahl(sz.startJahr, 2022)) + Math.floor(index / 12);
  const monat = (index % 12) + 1;
  return jahr + '-' + (monat < 10 ? '0' : '') + monat;
}

// Felder anlegen bzw. reparieren (auch für ältere Spielstände ohne Gegner-Felder)
function ge_sicher() {
  if (!ge_bereit()) return false;
  const ru = state.ru;
  if (typeof ru.moral !== 'number' || !isFinite(ru.moral)) ru.moral = GEGNER_REGELN.moralStart;
  ru.moral = ge_klemme(ru.moral);
  if (!Array.isArray(ru.eskalation)) ru.eskalation = [];
  ru.eskalation = ru.eskalation.filter(function (id, i, liste) { return typeof id === 'string' && ge_schritt(id) !== null && liste.indexOf(id) === i; });
  if (ru.moralLetzte === null || typeof ru.moralLetzte !== 'object' || !Array.isArray(ru.moralLetzte.gruende)) ru.moralLetzte = { runde: 0, d: 0, gruende: [] };
  if (ru.geStand === null || typeof ru.geStand !== 'object') ru.geStand = { gefechteVerloren: ge_zaehler('gefechteVerloren') };
  ru.geStand.gefechteVerloren = ge_zahl(ru.geStand.gefechteVerloren, 0);
  return true;
}
function ge_zaehler(name) {
  if (!ge_bereit() || state.zaehler === null || typeof state.zaehler !== 'object') return 0;
  return ge_zahl(state.zaehler[name], 0);
}

// Gilt ein Schritt im laufenden Monat noch? (optionales Feld 'bis': 'JJJJ-MM')
function ge_gilt(s) {
  return typeof s.bis !== 'string' || ge_monat(state.runde) <= s.bis;
}
// Eingetretene und noch wirksame Schritte (Objekte)
function ge_aktiveSchritte() {
  if (!ge_bereit() || !Array.isArray(state.ru.eskalation)) return [];
  const aus = [];
  for (const s of GEGNER_ZEITLINIE) if (state.ru.eskalation.indexOf(s.id) >= 0 && ge_gilt(s)) aus.push(s);
  return aus;
}
// Summe eines Wirkungsfelds über alle eingetretenen Schritte (unskaliert)
function ge_summe(feld) {
  let s = 0;
  for (const schritt of ge_aktiveSchritte()) {
    if (schritt.wirkung && ge_hat(schritt.wirkung, feld)) s += ge_zahl(schritt.wirkung[feld], 0);
  }
  return s;
}

// ---------- Öffentliche Abfragen ----------
function ruMoral() {
  if (!ge_bereit()) return GEGNER_REGELN.moralStart;
  return ge_klemme(ge_zahl(state.ru.moral, GEGNER_REGELN.moralStart));
}
// Drohnenstufe Russlands (0, 1, 2 …) nach der Zeitlinie
function ruDrohnenstufe() {
  return Math.max(0, Math.round(ge_summe('drohnen')));
}
// Moralstufe { ab, name, einkommen, kiSchwelle }
function ge_moralStufe(moral) {
  const m = ge_klemme(ge_zahl(moral, ruMoral()));
  for (const st of GEGNER_REGELN.stufen) if (m >= st.ab) return st;
  return GEGNER_REGELN.stufen[GEGNER_REGELN.stufen.length - 1];
}
// Nächster noch nicht eingetretener Schritt (oder null)
function ge_naechsterSchritt() {
  if (!ge_bereit()) return null;
  for (const s of GEGNER_ZEITLINIE) {
    if (state.ru.eskalation.indexOf(s.id) < 0 && s.ab >= ge_monat(state.runde)) return s;
  }
  return null;
}
// 'JJJJ-MM' → „September 2022“
function ge_monatName(jjjjmm) {
  const teile = String(jjjjmm).split('-');
  const namen = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const m = parseInt(teile[1], 10);
  return (m >= 1 && m <= 12 ? namen[m - 1] + ' ' : '') + teile[0];
}
// Zusammenfassung für die Anzeige
function ge_info() {
  const moral = ruMoral();
  const stufe = ge_moralStufe(moral);
  const aktiv = ge_aktiveSchritte();
  return {
    moral: moral,
    stufe: stufe.name,
    drohnen: ruDrohnenstufe(),
    greiftAn: stufe.kiSchwelle < 50,
    schritte: aktiv.map(function (s) { return { id: s.id, name: s.name, text: s.text, ab: s.ab, monat: ge_monatName(s.ab) }; }),
    letzte: ge_bereit() && state.ru.moralLetzte ? state.ru.moralLetzte : { runde: 0, d: 0, gruende: [] }
  };
}
// Ein Satz für die Anzeige
function gegnerStatus() {
  if (!ge_bereit()) return '';
  const i = ge_info();
  let t = 'Russlands Kriegsmoral: ' + i.moral + ' – ' + i.stufe + '.';
  if (!i.greiftAn) t += ' Russland kann nicht mehr angreifen.';
  else if (i.moral < 40) t += ' Russland greift vorsichtiger an und nimmt weniger ein.';
  if (i.drohnen > 0) t += ' Russische Drohnenstufe ' + i.drohnen + ': angreifende Panzer sind verwundbarer.';
  if (i.schritte.length > 0) t += ' Zuletzt: ' + i.schritte[i.schritte.length - 1].name + '.';
  return t;
}

// Andere Module (z. B. Geheimdienst) dürfen die Moral direkt ändern
function ge_moralAendern(d, grund) {
  if (!ge_sicher()) return 0;
  const vorher = state.ru.moral;
  state.ru.moral = ge_klemme(vorher + ge_zahl(d, 0));
  const diff = state.ru.moral - vorher;
  if (diff !== 0 && typeof grund === 'string' && grund !== '') {
    const l = state.ru.moralLetzte;
    if (l.runde !== state.runde) { l.runde = state.runde; l.d = 0; l.gruende = []; }
    l.d += diff;
    l.gruende.push(grund + ' (' + (diff > 0 ? '+' : '−') + Math.abs(diff) + ')');
  }
  return diff;
}

// ---------- Meldungen ----------
function ge_zeile(text, art) {
  const b = state.bericht;
  if (b !== null && typeof b === 'object' && b.runde === state.runde && Array.isArray(b.zeilen)) b.zeilen.push({ art: art, text: text });
  if (typeof logge === 'function') logge('gegner', text);
}

// ---------- Zeitlinie ----------
// Schritt eintreten lassen; einmalig = einmalige Wirkungen anwenden (nicht bei Szenariobeginn)
function ge_tritt_ein(s, einmalig) {
  if (state.ru.eskalation.indexOf(s.id) >= 0) return;
  state.ru.eskalation.push(s.id);
  if (!einmalig) return;
  const w = s.wirkung || {};
  if (ge_hat(w, 'rekrutenEinmal')) state.ru.rekruten = Math.max(0, Math.round(ge_zahl(state.ru.rekruten, 0) + ge_zahl(w.rekrutenEinmal, 0) * ge_wirkungFaktor()));
  if (ge_hat(w, 'moralEinmal')) ge_moralAendern(ge_zahl(w.moralEinmal, 0), s.name);
  ge_zeile('Russland eskaliert – ' + s.name + ': ' + s.text, 'schlecht');
}
// Alle Schritte bis einschließlich Monat 'bis' eintreten lassen
function ge_zeitlinieBis(bis, einmalig) {
  if (typeof bis !== 'string' || bis === '') return;
  for (const s of GEGNER_ZEITLINIE) {
    if (s.ab > bis) continue;
    if (typeof s.bis === 'string' && s.bis < bis) continue;   // schon vorbei
    ge_tritt_ein(s, einmalig);
  }
}

// ---------- Andockstellen ----------
// Spielbeginn: Felder anlegen, frühere Schritte gelten bereits (ohne Einmalwirkung)
function ge_init() {
  if (!ge_bereit()) return;
  state.ru.moral = GEGNER_REGELN.moralStart;
  state.ru.eskalation = [];
  state.ru.moralLetzte = { runde: 0, d: 0, gruende: [] };
  state.ru.geStand = { gefechteVerloren: ge_zaehler('gefechteVerloren') };
  ge_sicher();
  ge_zeitlinieBis(ge_monat(ge_zahl(state.runde, 1)), false);
}

// Rundenbeginn: Felder sichern (Gefechte der Spielerphase zählen in die Bilanz am Rundenende)
function ge_rundenbeginn() {
  ge_sicher();
}

// Rundenende (nach dem russischen Zug): Moralbilanz der Runde, dann Eskalationen des kommenden Monats
function ge_rundenende() {
  if (!ge_sicher()) return;
  const R = GEGNER_REGELN, vf = ge_verlustFaktor();
  const m = (state.rundenMerker !== null && typeof state.rundenMerker === 'object') ? state.rundenMerker : {};
  const verloren = Array.isArray(m.verloren) ? m.verloren.length : 0;
  const befreit = Array.isArray(m.befreit) ? m.befreit.length : 0;
  const fremd = Math.max(0, ge_zahl(m.fremdErobert, 0));
  const abgewehrt = Math.max(0, ge_zahl(m.abgewehrt, 0));
  const gvJetzt = ge_zaehler('gefechteVerloren');
  // weitere russische Erfolge: gescheiterte ukrainische Angriffe, Rückeroberung eigenen Gebiets
  const ruErfolge = Math.max(0, gvJetzt - ge_zahl(state.ru.geStand.gefechteVerloren, 0) - verloren);
  state.ru.geStand.gefechteVerloren = gvJetzt;

  const posten = [];
  if (verloren > 0) posten.push([verloren * R.jeEroberung, 'Eroberungen']);
  if (ruErfolge > 0) posten.push([Math.min(R.uaFehlschlagMax, ruErfolge * R.jeUaFehlschlag), 'Abwehrerfolge']);
  if (befreit > 0) posten.push([befreit * R.jeBefreiung * vf, 'befreite Regionen']);
  if (fremd > 0) posten.push([fremd * R.jeFremdEroberung * vf, 'Kämpfe auf russischem Gebiet']);
  if (abgewehrt > 0) posten.push([Math.max(R.abgewehrtMax, abgewehrt * R.jeAbgewehrt) * vf, 'gescheiterte Angriffe']);
  if (ge_zahl(state.runde, 1) >= R.kriegsdauerAbRunde) posten.push([R.kriegsdauerJeRunde * vf, 'langer Krieg']);
  // Sanktionen drücken die Moral in jeder Runde, in der sie das Einkommen gekürzt haben (wirtschaft.js merkt es vor dem Herunterzählen)
  const sanktioniert = typeof state.ru.sanktionenWirkten === 'boolean' ? state.ru.sanktionenWirkten : ge_zahl(state.ru.sanktionenRest, 0) > 0;
  if (sanktioniert) posten.push([R.sanktionenJeRunde * vf, 'Sanktionen']);
  let schlaege = 0;
  if (Array.isArray(state.effekte)) {
    for (const e of state.effekte) {
      if (e !== null && typeof e === 'object' && e.seite === 'ru' && ge_zahl(e.rest, 0) > 0) schlaege += 1;
    }
  }
  if (schlaege > 0) posten.push([Math.max(R.fernschlagMax, schlaege * R.fernschlagJeEffekt) * vf, 'Schläge im Hinterland']);
  if (verloren === 0 && state.ru.moral < R.erholungUnter && befreit === 0 && fremd === 0) posten.push([R.erholungJeRunde, 'Erholung']);

  const stufeVorher = ge_moralStufe(state.ru.moral);
  const vorher = state.ru.moral;
  for (const p of posten) {
    const d = Math.round(p[0]);
    if (d !== 0) ge_moralAendern(d, p[1]);
  }
  const diff = state.ru.moral - vorher;
  if (diff !== 0) {
    ge_zeile('Russlands Kriegsmoral ' + (diff > 0 ? 'steigt' : 'sinkt') + ' auf ' + state.ru.moral + ' (' + (diff > 0 ? '+' : '−') + Math.abs(diff) + ').', diff > 0 ? 'schlecht' : 'gut');
  }
  const stufeNachher = ge_moralStufe(state.ru.moral);
  if (stufeNachher !== stufeVorher) {
    let t = 'Russlands Kriegsmoral ist jetzt „' + stufeNachher.name + '“.';
    if (stufeNachher.kiSchwelle >= 50) t += ' Russland kann vorerst nicht mehr angreifen.';
    else if (stufeNachher.einkommen < 1) t += ' Russland verdient weniger und greift vorsichtiger an.';
    ge_zeile(t, stufeNachher.ab < stufeVorher.ab ? 'gut' : 'schlecht');
  }
  // Eskalationen, die im kommenden Monat beginnen
  ge_zeitlinieBis(ge_monat(ge_zahl(state.runde, 1) + 1), true);
}

// Benannte Werte: Einkommen, Rekruten, Luftangriffe, KI-Schwelle
function ge_wert(name, seite, wert) {
  if (!ge_bereit() || typeof wert !== 'number' || !isFinite(wert)) return undefined;
  if (!Array.isArray(state.ru.eskalation) && typeof state.ru.moral !== 'number') return undefined;   // Modul nicht initialisiert
  const f = ge_wirkungFaktor();
  const stufe = ge_moralStufe(ruMoral());
  if (seite === 'ru') {
    if (name === 'geld') return Math.max(0, Math.round(wert * stufe.einkommen * (1 + ge_summe('geldProzent') * f / 100)));
    if (name === 'rekruten') return Math.max(0, Math.round(wert * stufe.einkommen + ge_summe('rekruten') * f));
    if (name === 'raketen') return Math.max(0, wert + Math.round(ge_summe('raketen') * f));
    if (name === 'kiSchwelle') return wert + stufe.kiSchwelle + ge_summe('kiSchwelle') * f;
  }
  if (seite === 'ua' && name === 'geld') {
    const p = ge_summe('uaGeldProzent') * f;
    if (p !== 0) return Math.max(0, Math.round(wert * (1 + p / 100)));
  }
  return undefined;
}

// Gefechtsfaktor: russischer Angriff durch Eskalation (Gleitbomben, Munition …)
function ge_faktor(art, k) {
  if (art !== 'angriff' || k === null || typeof k !== 'object' || k.seite !== 'ru' || !ge_bereit()) return null;
  const bonus = ge_summe('angriff') * ge_wirkungFaktor();
  if (!(bonus > 0)) return null;
  return { faktor: 1 + bonus, text: 'Russische Eskalation +' + Math.round(bonus * 100) + ' %' };
}

if (typeof AUSBAU === 'object' && AUSBAU !== null) {
  AUSBAU.init.push(ge_init);
  AUSBAU.rundenbeginn.push(ge_rundenbeginn);
  AUSBAU.rundenende.push(ge_rundenende);
  AUSBAU.wert.push(ge_wert);
  AUSBAU.faktor.push(ge_faktor);
}
