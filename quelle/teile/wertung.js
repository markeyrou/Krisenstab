// ===== LOGIK: WERTUNG (Agent ereignisse, Präfix wer_) =====
// Moral am Rundenende (BAUPLAN C5), Kyjiw-Zähler, Verlauf, Spielende und Punkte (C8). Verändert nur state.

const WER_PROZENT_MAX = 100;                 // Obergrenze der Moral
const WER_NOTEN = ['S', 'A', 'B', 'C'];      // darunter: 'D'
const WER_NOTE_NIEDERLAGE = 'D';             // eine Niederlage wird nie besser benotet
const WER_ZAEHLER = ['gefechteGewonnen', 'gefechteVerloren', 'abgewehrt', 'befreit', 'verloren', 'einheitenVerloren', 'einheitenZerschlagen'];

function wer_hat(obj, schluessel) {
  return !!obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}

function wer_ganz(wert) {
  return (typeof wert === 'number' && isFinite(wert)) ? Math.round(wert) : 0;
}

function wer_vorzeichen(d) {
  return d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : '±0';
}

// Nur echte Regions-ids aus einer Merkerliste
function wer_regionsListe(liste) {
  if (!Array.isArray(liste)) return [];
  return liste.filter(id => typeof id === 'string' && wer_hat(REGIONEN, id));
}

function wer_hauptstadtBesetzt() {
  const h = REGELN.HAUPTSTADT;
  return wer_hat(state.regionen, h) && state.regionen[h].kontrolle === 'ru';
}

function wer_hauptstadtName() {
  return wer_hat(REGIONEN, REGELN.HAUPTSTADT) ? REGIONEN[REGELN.HAUPTSTADT].name : 'Die Hauptstadt';
}

// Anzahl der Regionen mit Land 'ua' (für „alle befreit“)
function wer_anzahlHeimat() {
  return REGION_IDS.filter(id => REGIONEN[id].land === 'ua').length;
}

function wer_mehrzahl(n, eins, viele) {
  return n + ' ' + (n === 1 ? eins : viele);
}

// Zeile in den laufenden Lagebericht und ins Log
function wer_melde(text, art) {
  if (typeof logge === 'function') logge('system', text);
  const b = state.bericht;
  if (b && Array.isArray(b.zeilen)) b.zeilen.push({ art: art, text: text });
}

// Zähler dürfen nie fehlen oder ungültig sein (gepflegt werden sie vom Gefecht)
function wer_zaehlerPruefen() {
  if (!state.zaehler || typeof state.zaehler !== 'object' || Array.isArray(state.zaehler)) state.zaehler = {};
  for (const name of WER_ZAEHLER) {
    state.zaehler[name] = Math.max(0, wer_ganz(state.zaehler[name]));
  }
}

// Rundenende: Moral nach C5 aus state.rundenMerker, Kyjiw-Zähler, Verlaufseintrag. Liefert { delta, teile }.
function wertung_rundenende() {
  if (!state || !state.ua) return null;
  const m = (state.rundenMerker && typeof state.rundenMerker === 'object') ? state.rundenMerker : {};
  const verloren = wer_regionsListe(m.verloren).length;
  const befreit = wer_regionsListe(m.befreit).length;
  const abgewehrt = Math.max(0, wer_ganz(m.abgewehrt));
  const treffer = Math.max(0, wer_ganz(m.treffer));
  const teile = [];

  if (verloren > 0) teile.push({ text: wer_mehrzahl(verloren, 'Region', 'Regionen') + ' verloren', wert: verloren * REGELN.MORAL_VERLOREN });
  if (befreit > 0) teile.push({ text: wer_mehrzahl(befreit, 'Region', 'Regionen') + ' befreit', wert: befreit * REGELN.MORAL_BEFREIT });
  if (abgewehrt > 0) teile.push({ text: wer_mehrzahl(abgewehrt, 'Angriff', 'Angriffe') + ' abgewehrt', wert: Math.min(abgewehrt * REGELN.MORAL_ABGEWEHRT, REGELN.MORAL_ABGEWEHRT_MAX) });
  if (treffer > 0) teile.push({ text: wer_mehrzahl(treffer, 'Raketentreffer', 'Raketentreffer'), wert: Math.max(treffer * REGELN.MORAL_TREFFER, (typeof REGELN.MORAL_TREFFER_MAX === 'number' ? REGELN.MORAL_TREFFER_MAX : -99)) });

  // Erholung: hält die Front eine ganze Runde (keine Region verloren, Hauptstadt frei), fasst das Land wieder Mut – nur bis zu einer Obergrenze
  const erholung = Math.max(0, wer_ganz(REGELN.MORAL_ERHOLUNG));
  if (erholung > 0 && verloren === 0 && !wer_hauptstadtBesetzt() && wer_ganz(state.ua.moral) < wer_ganz(REGELN.MORAL_ERHOLUNG_BIS)) {
    teile.push({ text: 'Front gehalten', wert: erholung });
  }

  // Kyjiw: Rundenenden in Folge in russischer Hand
  const name = wer_hauptstadtName();
  const vorher = Math.max(0, wer_ganz(state.kyjiwVerlorenSeit));
  let hinweis = null;
  if (wer_hauptstadtBesetzt()) {
    state.kyjiwVerlorenSeit = vorher + 1;
    const rest = REGELN.KYJIW_NIEDERLAGE_NACH - state.kyjiwVerlorenSeit;
    if (vorher === 0) teile.push({ text: name + ' ist gefallen', wert: REGELN.MORAL_KYJIW_FAELLT });
    else teile.push({ text: name + ' bleibt besetzt', wert: REGELN.MORAL_KYJIW_BESETZT });
    if (rest > 0) {
      hinweis = { art: 'schlecht', text: name + ' ist in russischer Hand. Befreie die Hauptstadt in ' + (rest === 1 ? 'der nächsten Runde' : 'den nächsten ' + rest + ' Runden') + ', sonst ist die Partie verloren.' };
    }
  } else {
    if (vorher > 0) hinweis = { art: 'gut', text: name + ' ist wieder frei.' };
    state.kyjiwVerlorenSeit = 0;
  }

  let delta = 0;
  for (const t of teile) delta += t.wert;
  const alt = wer_ganz(state.ua.moral);
  state.ua.moral = Math.min(WER_PROZENT_MAX, Math.max(0, alt + delta));
  const echt = state.ua.moral - alt;

  if (teile.length > 0) {
    const text = 'Moral ' + wer_vorzeichen(echt) + ': ' + teile.map(t => t.text + ' (' + wer_vorzeichen(t.wert) + ')').join(', ') + '.';
    wer_melde(text, delta > 0 ? 'gut' : delta < 0 ? 'schlecht' : 'neutral');
  }
  if (hinweis) wer_melde(hinweis.text, hinweis.art);

  wer_zaehlerPruefen();
  if (typeof clampAll === 'function') clampAll();

  // Verlauf: ein Eintrag je Runde
  if (!Array.isArray(state.verlauf)) state.verlauf = [];
  const eintrag = {
    runde: wer_ganz(state.runde), geld: wer_ganz(state.ua.geld), moral: wer_ganz(state.ua.moral),
    unterstuetzung: wer_ganz(state.ua.unterstuetzung), regionenUa: wer_ganz(anzahlUaRegionen()),
    staerkeUa: wer_ganz(staerkeSumme('ua')), staerkeRu: wer_ganz(staerkeSumme('ru'))
  };
  const letzter = state.verlauf.length ? state.verlauf[state.verlauf.length - 1] : null;
  if (letzter && letzter.runde === eintrag.runde) state.verlauf[state.verlauf.length - 1] = eintrag;
  else state.verlauf.push(eintrag);

  return { delta: echt, teile: teile };
}

// Note nach den Schwellen des Szenarios
function wer_note(punkte) {
  const sz = szenario();
  const noten = (sz && sz.noten && typeof sz.noten === 'object') ? sz.noten : {};
  for (const n of WER_NOTEN) {
    if (wer_hat(noten, n) && typeof noten[n] === 'number' && punkte >= noten[n]) return n;
  }
  return 'D';
}

// Punkte nach C8: Regionen × 10 + Moral + Unterstützung + gewonnene Gefechte × 2
function berechnePunkte() {
  if (!state || !state.ua) return { punkte: 0, note: 'D', teile: [] };
  const regionen = Math.max(0, wer_ganz(anzahlUaRegionen()));
  const moral = Math.max(0, wer_ganz(state.ua.moral));
  const hilfe = Math.max(0, wer_ganz(state.ua.unterstuetzung));
  const siege = Math.max(0, wer_ganz(state.zaehler && state.zaehler.gefechteGewonnen));
  const teile = [
    { text: wer_mehrzahl(regionen, 'Region', 'Regionen') + ' gehalten', punkte: regionen * REGELN.PUNKTE_JE_REGION },
    { text: 'Moral', punkte: moral },
    { text: 'Unterstützung des Westens', punkte: hilfe },
    { text: wer_mehrzahl(siege, 'gewonnenes Gefecht', 'gewonnene Gefechte'), punkte: siege * REGELN.PUNKTE_JE_GEFECHT }
  ];
  let punkte = 0;
  for (const t of teile) punkte += t.punkte;
  return { punkte: punkte, note: wer_note(punkte), teile: teile };
}

// Stufe aus den Szenariodaten: höchste Schwelle, die erreicht ist
function wer_siegstufe(regionen) {
  const sz = szenario();
  const stufen = (sz && Array.isArray(sz.siegstufen)) ? sz.siegstufen.filter(s => s && typeof s.ab === 'number') : [];
  stufen.sort((a, b) => b.ab - a.ab);
  for (const s of stufen) {
    if (regionen >= s.ab) return s;
  }
  return { ab: 0, stufe: 'verloren', titel: 'Zu viel verloren', art: 'niederlage' };
}

// Prüft das Spielende am Rundenende und setzt state.ergebnis. Liefert das Ergebnis oder null.
function pruefeEnde() {
  if (!state || !state.ua) return null;
  if (state.ergebnis) return state.ergebnis;
  const regionen = wer_ganz(anzahlUaRegionen());
  const heimat = wer_anzahlHeimat();
  const name = wer_hauptstadtName();
  let art = null, stufe = '', titel = '', grund = '';

  if (wer_ganz(state.ua.moral) <= 0) {
    art = 'niederlage'; stufe = 'moral'; titel = 'Die Moral ist gebrochen';
    grund = 'Die Moral ist auf 0 gefallen.';
  } else if (wer_hauptstadtBesetzt() && wer_ganz(state.kyjiwVerlorenSeit) >= REGELN.KYJIW_NIEDERLAGE_NACH) {
    art = 'niederlage'; stufe = 'hauptstadt'; titel = name + ' ist verloren';
    grund = name + ' war ' + REGELN.KYJIW_NIEDERLAGE_NACH + ' Runden in Folge in russischer Hand.';
  } else if (regionen >= heimat) {
    const s = wer_siegstufe(regionen);
    art = 'sieg'; stufe = String(s.stufe); titel = String(s.titel);
    grund = 'Alle ' + heimat + ' ukrainischen Regionen sind unter ukrainischer Kontrolle.';
  } else if (wer_ganz(state.runde) >= wer_ganz(state.rundenMax)) {
    const s = wer_siegstufe(regionen);
    art = s.art === 'sieg' ? 'sieg' : 'niederlage'; stufe = String(s.stufe); titel = String(s.titel);
    grund = 'Nach ' + wer_mehrzahl(wer_ganz(state.rundenMax), 'Runde', 'Runden') + ' hältst du ' + regionen + ' von ' + heimat + ' ukrainischen Regionen.';
  }
  if (!art) return null;

  const p = berechnePunkte();
  state.ergebnis = {
    art: art, stufe: stufe, titel: titel, grund: grund, punkte: p.punkte,
    note: art === 'niederlage' ? WER_NOTE_NIEDERLAGE : p.note, teile: p.teile
  };
  if (typeof logge === 'function') logge('system', 'Spielende: ' + titel + '. ' + grund);
  return state.ergebnis;
}
