// ===== KERN: Spielzustand, Seed-Zufall, Rundenablauf, Auswahl (Agent kern, Präfix kern_) =====
// Reine Logik: verändert nur state, fasst document/window nie an.

let state = null;

const kern_ARTEN_LOG = ['spieler', 'gegner', 'ereignis', 'system'];
const kern_SCHRIFTEN = ['mittel', 'gross', 'riesig'];
const kern_SEITEN = ['ua', 'ru'];
const kern_MODI = ['bewegen', 'angreifen'];
const kern_PHASEN = ['ereignis', 'spieler', 'bericht'];
const kern_MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const kern_LOG_MAX = 400;          // älteste Logzeilen fallen weg (technische Grenze, keine Spielregel)
const kern_SEED_MAX = 4294967295;
const kern_fehler = [];            // abgefangene Fehler fremder Module (nur Diagnose, nicht Teil von state)

// ---------- kleine Hilfen ----------
function kern_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && typeof schluessel === 'string' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}

// ganze Zahl im Bereich; Unsinn (NaN, Text, undefined) wird zum Ersatzwert
function kern_zahl(wert, min, max, ersatz) {
  if (typeof wert !== 'number' || !isFinite(wert)) {
    wert = (typeof ersatz === 'number') ? ersatz : min;
  }
  wert = Math.round(wert);
  if (wert < min) wert = min;
  if (wert > max) wert = max;
  return wert;
}

function kern_merkeFehler(wo, fehler) {
  const text = wo + ': ' + (fehler && fehler.message ? fehler.message : String(fehler));
  if (kern_fehler.length < 50) kern_fehler.push(text);
}

// ruft ein fremdes Modul auf; ein Fehler dort darf die Runde nicht einfrieren
function kern_ruf(name, fn, argument) {
  if (typeof fn !== 'function') { kern_merkeFehler(name, 'Funktion fehlt'); return undefined; }
  try { return fn(argument); } catch (fehler) { kern_merkeFehler(name, fehler); return undefined; }
}

// Andockstellen der Ausbau-Module (ausbau.js): 'init' | 'rundenbeginn' | 'rundenende'
function kern_ausbau(name) {
  if (typeof ausbauRufe !== 'function') return;
  kern_ruf('ausbau ' + name, ausbauRufe, name);
}

function kern_laeuft() {
  return state !== null && typeof state === 'object' && state.bildschirm === 'spiel' && kern_hat(state, 'regionen');
}

function kern_leereAuswahl() {
  return { region: null, einheiten: [], modus: null };
}

function kern_leererMerker() {
  return { verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 };
}

function kern_einstellungen(alt) {
  const e = { ton: false, schrift: 'mittel', animation: true };
  if (alt !== null && typeof alt === 'object') {
    if (typeof alt.ton === 'boolean') e.ton = alt.ton;
    if (kern_SCHRIFTEN.includes(alt.schrift)) e.schrift = alt.schrift;
    if (typeof alt.animation === 'boolean') e.animation = alt.animation;
  }
  return e;
}

function kern_szenarioMitId(id) {
  if (typeof id !== 'string') return null;
  for (const s of SZENARIEN) { if (s && s.id === id) return s; }
  return null;
}

// ---------- Zufall (Seed-Generator, Zustand liegt in state.rng) ----------
// liefert [wert in 0..1, neuer Zustand]
function mulberry32(z) {
  const neu = ((z >>> 0) + 0x6D2B79F5) >>> 0;
  let t = neu;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, neu];
}

function rngNaechste() {
  if (state === null || typeof state !== 'object') return 0.5;
  const paar = mulberry32(kern_zahl(state.rng, 0, kern_SEED_MAX, 0));
  state.rng = paar[1];
  return paar[0];
}

// ganze Zahl von min bis max (beide eingeschlossen)
function rngGanz(min, max) {
  let a = kern_zahl(min, -1e9, 1e9, 0), b = kern_zahl(max, -1e9, 1e9, 0);
  if (b < a) { const t = a; a = b; b = t; }
  return a + Math.floor(rngNaechste() * (b - a + 1));
}

function rngChance(prozent) {
  return rngNaechste() * 100 < prozent;
}

function rngWahl(liste) {
  if (!Array.isArray(liste) || liste.length === 0) return null;
  return liste[Math.floor(rngNaechste() * liste.length)];
}

// Eingabe (Zahl, Text oder leer) -> Seed 0..4294967295. Ganze Zahlen bleiben, Text wird gestreut, leer = Uhrzeit.
function seedAusEingabe(e) {
  if (typeof e === 'number' && isFinite(e) && Math.floor(e) === e && e >= 0 && e <= kern_SEED_MAX) return e;
  let text = (typeof e === 'string' || typeof e === 'number') ? String(e).trim() : '';
  if (text === '') text = 'zeit-' + Date.now();
  if (/^[0-9]{1,10}$/.test(text)) {
    const n = Number(text);
    if (n <= kern_SEED_MAX) return n;
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}

// ---------- Zustand anlegen ----------
// Zustand vor Spielbeginn (wird nur zurückgegeben, nicht gesetzt)
function erzeugeStartState() {
  return {
    version: REGELN.VERSION,
    bildschirm: 'start',
    dialog: null,
    einstellungen: kern_einstellungen(null)
  };
}

// baut den vollständigen Spielzustand aus den Szenariodaten
function kern_baueSpiel(sz, schwierigkeit, seed, einstellungen) {
  const stufe = SCHWIERIGKEITEN[schwierigkeit];
  const start = sz.start || {};
  const sUa = start.ua || {}, sRu = start.ru || {};
  const s = {
    version: REGELN.VERSION,
    bildschirm: 'spiel',
    dialog: null,
    einstellungen: einstellungen,
    szenarioId: sz.id,
    seed: seed,
    rng: seed,
    schwierigkeit: schwierigkeit,
    runde: 1,
    rundenMax: kern_zahl(sz.rundenMax, 1, 999, 24),
    phase: 'spieler',
    ua: {
      // Startgeld: Grundwert mal Stufenfaktor; ein Szenario darf je Stufe einen festen Betrag vorgeben (start.ua.geldJeStufe)
      geld: (sUa.geldJeStufe !== null && typeof sUa.geldJeStufe === 'object' && Object.prototype.hasOwnProperty.call(sUa.geldJeStufe, schwierigkeit)
        && typeof sUa.geldJeStufe[schwierigkeit] === 'number')
        ? kern_zahl(sUa.geldJeStufe[schwierigkeit], 0, 9999, 0)
        : kern_zahl(kern_zahl(sUa.geld, 0, 1e9, 0) * stufe.uaGeldFaktor, 0, 1e9, 0),
      rekruten: kern_zahl(sUa.rekruten, 0, 1e9, 0),
      moral: kern_zahl(sUa.moral, 0, 100, 50),
      unterstuetzung: kern_zahl(sUa.unterstuetzung, 0, 100, 0),
      diploFrei: true,
      letzteMobilisierung: -99
    },
    ru: {
      geld: kern_zahl(sRu.geld, 0, 1e9, 0),
      rekruten: kern_zahl(sRu.rekruten, 0, 1e9, 0),
      sanktionenRest: 0
    },
    regionen: {},
    einheiten: [],
    naechsteNr: 1,
    bau: [],
    auswahl: kern_leereAuswahl(),
    kyjiwVerlorenSeit: 0,
    ereignis: null,
    ereignisLog: {},
    meldung: null,
    gefecht: null,
    bericht: null,
    log: [],
    verlauf: [],
    zaehler: { gefechteGewonnen: 0, gefechteVerloren: 0, abgewehrt: 0, befreit: 0, verloren: 0, einheitenVerloren: 0, einheitenZerschlagen: 0 },
    rundenMerker: kern_leererMerker(),
    tutorial: { aktiv: true, schritt: 0 },
    ergebnis: null
  };
  // Regionen: alles ukrainisch, außer den im Szenario genannten
  const ruListe = Array.isArray(sz.kontrolleRu) ? sz.kontrolleRu : [];
  const bef = (sz.befestigung !== null && typeof sz.befestigung === 'object') ? sz.befestigung : {};
  const fla = (sz.flugabwehr !== null && typeof sz.flugabwehr === 'object') ? sz.flugabwehr : {};   // optional
  for (const id of REGION_IDS) {
    s.regionen[id] = {
      kontrolle: ruListe.includes(id) ? 'ru' : 'ua',
      befestigung: kern_hat(bef, id) ? kern_zahl(bef[id], 0, REGELN.BEFESTIGUNG_MAX, 0) : 0,
      flugabwehr: kern_hat(fla, id) ? kern_zahl(fla[id], 0, REGELN.FLUGABWEHR_MAX, 0) : 0,
      fabriken: 0,
      schaden: 0,
      schadenRest: 0,
      angegriffenVon: []
    };
  }
  // Einheiten mit fortlaufenden ids e1, e2, …
  const liste = Array.isArray(sz.einheiten) ? sz.einheiten : [];
  for (const v of liste) {
    if (v === null || typeof v !== 'object') continue;
    if (!kern_SEITEN.includes(v.seite) || !kern_hat(TYPEN, v.typ) || !istRegion(v.region)) continue;
    s.einheiten.push({
      id: 'e' + s.naechsteNr,
      seite: v.seite,
      typ: v.typ,
      name: (typeof v.name === 'string' && v.name !== '') ? v.name : TYPEN[v.typ].name + ' ' + s.naechsteNr,
      staerke: kern_zahl(v.staerke, 1, REGELN.STAERKE_MAX, REGELN.STAERKE_NEU),
      erfahrung: kern_zahl(v.erfahrung, 0, REGELN.ERFAHRUNG_MAX, 0),
      region: v.region,
      fertig: false,
      gekaempft: false
    });
    s.naechsteNr += 1;
  }
  return s;
}

// startet eine Partie; liefert true, bei unbekanntem Szenario/Schwierigkeitsgrad false (state bleibt dann unverändert)
function neuesSpiel(szenarioId, schwierigkeit, seedEingabe) {
  if (!Array.isArray(SZENARIEN) || SZENARIEN.length === 0) return false;
  const sz = (szenarioId === undefined || szenarioId === null || szenarioId === '') ? SZENARIEN[0] : kern_szenarioMitId(szenarioId);
  if (sz === null || typeof sz !== 'object') return false;
  if (schwierigkeit === undefined || schwierigkeit === null || schwierigkeit === '') schwierigkeit = 'normal';
  if (!kern_hat(SCHWIERIGKEITEN, schwierigkeit)) return false;
  const einstellungen = kern_einstellungen(state !== null && typeof state === 'object' ? state.einstellungen : null);
  state = kern_baueSpiel(sz, schwierigkeit, seedAusEingabe(seedEingabe), einstellungen);
  if (typeof sz.startText === 'string' && sz.startText !== '') logge('system', sz.startText);
  kern_ausbau('init');
  kern_rundenbeginn(false);
  return true;
}

function zurueckZumStart() {
  const neu = erzeugeStartState();
  if (state !== null && typeof state === 'object') neu.einstellungen = kern_einstellungen(state.einstellungen);
  state = neu;
  return true;
}

// ---------- Rundenablauf ----------
function kern_schnappschuss() {
  return {
    geld: state.ua.geld,
    rekruten: state.ua.rekruten,
    moral: state.ua.moral,
    unterstuetzung: state.ua.unterstuetzung,
    regionen: anzahlUaRegionen()
  };
}

// Rundenbeginn; in Runde 1 (neuesSpiel) ohne Einkommen und ohne Ereignis
function kern_rundenbeginn(mitEinkommenUndEreignis) {
  state.rundenMerker = kern_leererMerker();
  for (const id of REGION_IDS) {
    const r = state.regionen[id];
    r.angegriffenVon = [];
    // Schaden-Laufzeit: zählt hier herunter …
    if (typeof r.schadenRest === 'number' && r.schadenRest > 0) r.schadenRest -= 1;
  }
  if (mitEinkommenUndEreignis) {
    kern_ruf('wirtschaft_rundenbeginn', typeof wirtschaft_rundenbeginn === 'function' ? wirtschaft_rundenbeginn : null, 'ua');
    kern_ausbau('rundenbeginn');
  }
  // … und abgelaufener Schaden verschwindet erst NACH dem Einkommen: ein Treffer mindert so genau SCHADEN_DAUER Einkommen
  for (const id of REGION_IDS) {
    const r = state.regionen[id];
    if (!(r.schadenRest > 0)) { r.schadenRest = 0; r.schaden = 0; }
  }
  for (const e of state.einheiten) { e.fertig = false; e.gekaempft = false; }
  state.ua.diploFrei = true;
  state.meldung = null;
  state.gefecht = null;
  state.auswahl = kern_leereAuswahl();
  state.phase = 'spieler';
  if (mitEinkommenUndEreignis) {
    kern_ruf('ereignis_ziehe', typeof ereignis_ziehe === 'function' ? ereignis_ziehe : null);
    if (state.phase !== 'ereignis' && state.phase !== 'spieler') state.phase = 'spieler';
    if (state.phase === 'ereignis' && (state.ereignis === null || typeof state.ereignis !== 'object')) state.phase = 'spieler';
  }
  clampAll();
  kern_ruf('autosave', typeof autosave === 'function' ? autosave : null);
}

function kern_alleBefreit() {
  let heimat = 0;
  for (const id of REGION_IDS) { if (REGIONEN[id].land === 'ua') heimat += 1; }
  return heimat > 0 && anzahlUaRegionen() >= heimat;
}

// Notnagel: liefert pruefeEnde in der letzten Runde kein Ergebnis, wertet der Kern selbst (nach C8)
function kern_notErgebnis() {
  const sz = szenario();
  const n = anzahlUaRegionen();
  let stufe = { stufe: 'ende', titel: 'Spielende', art: 'niederlage' };
  const stufen = (sz && Array.isArray(sz.siegstufen)) ? sz.siegstufen.slice().sort(function (a, b) { return b.ab - a.ab; }) : [];
  for (const st of stufen) { if (n >= st.ab) { stufe = st; break; } }
  let p = (typeof berechnePunkte === 'function') ? kern_ruf('berechnePunkte', berechnePunkte) : null;
  if (p === null || typeof p !== 'object' || typeof p.punkte !== 'number') {
    const teile = [
      { text: 'Gehaltene Regionen', punkte: n * REGELN.PUNKTE_JE_REGION },
      { text: 'Moral', punkte: state.ua.moral },
      { text: 'Unterstützung des Westens', punkte: state.ua.unterstuetzung },
      { text: 'Gewonnene Gefechte', punkte: state.zaehler.gefechteGewonnen * REGELN.PUNKTE_JE_GEFECHT }
    ];
    let summe = 0;
    for (const t of teile) summe += t.punkte;
    const noten = (sz && sz.noten) ? sz.noten : {};
    let note = 'D';
    for (const k of ['C', 'B', 'A', 'S']) { if (typeof noten[k] === 'number' && summe >= noten[k]) note = k; }
    p = { punkte: summe, note: note, teile: teile };
  }
  state.ergebnis = {
    art: stufe.art === 'sieg' ? 'sieg' : 'niederlage',
    stufe: String(stufe.stufe),
    titel: String(stufe.titel),
    grund: 'Die letzte Runde ist vorbei.',
    punkte: p.punkte,
    note: p.note,
    teile: Array.isArray(p.teile) ? p.teile : []
  };
}

// Spieler beendet seine Runde: Russland zieht, dann Lagebericht. Liefert true, wenn die Runde beendet wurde.
function beendeRunde() {
  if (!kern_laeuft() || state.phase !== 'spieler') return false;
  state.dialog = null;
  state.auswahl = kern_leereAuswahl();
  // steht das Ergebnis schon fest (z. B. sofortiger Sieg im eigenen Zug), geht es ohne Gegnerzug zum Ende
  if (state.ergebnis) { state.bildschirm = 'ende'; return true; }
  const vorher = kern_schnappschuss();
  state.bericht = { runde: state.runde, schritte: [], zeilen: [], vorher: vorher, nachher: Object.assign({}, vorher) };
  // sofortiger Sieg (Bauplan B): hält der Spieler am Ende seines Zuges alle ukrainischen Regionen, zieht Russland nicht mehr
  if (kern_alleBefreit()) {
    state.bericht.zeilen.push({ art: 'gut', text: 'Alle ukrainischen Regionen sind unter ukrainischer Kontrolle. Die Kämpfe enden.' });
  } else {
    kern_ruf('wirtschaft_rundenbeginn', typeof wirtschaft_rundenbeginn === 'function' ? wirtschaft_rundenbeginn : null, 'ru');
    kern_ruf('ki_raketen', typeof ki_raketen === 'function' ? ki_raketen : null);
    kern_ruf('ki_zug', typeof ki_zug === 'function' ? ki_zug : null);
    kern_ausbau('rundenende');
  }
  kern_ruf('diplomatie_rundenende', typeof diplomatie_rundenende === 'function' ? diplomatie_rundenende : null);
  kern_ruf('wertung_rundenende', typeof wertung_rundenende === 'function' ? wertung_rundenende : null);
  clampAll();
  kern_ruf('pruefeEnde', typeof pruefeEnde === 'function' ? pruefeEnde : null);
  if (!state.ergebnis && state.runde >= state.rundenMax) {
    kern_merkeFehler('pruefeEnde', 'kein Ergebnis nach der letzten Runde, Kern wertet selbst');
    kern_notErgebnis();
  }
  // der Bericht gehört dem Kern: falls ein Modul ihn ersetzt oder beschädigt hat, Grundform wiederherstellen
  const b = (state.bericht !== null && typeof state.bericht === 'object') ? state.bericht : {};
  if (!Array.isArray(b.schritte)) b.schritte = [];
  if (!Array.isArray(b.zeilen)) b.zeilen = [];
  if (b.zeilen.length === 0) b.zeilen.push({ art: 'neutral', text: 'Ruhige Runde: An der Front hat sich nichts verändert.' });
  b.runde = state.runde;
  b.vorher = vorher;
  b.nachher = kern_schnappschuss();
  state.bericht = b;
  state.phase = 'bericht';
  return true;
}

// Spieler schließt den Lagebericht: Ende oder nächste Runde. Liefert true, wenn etwas geschah.
function schliesseBericht() {
  if (!kern_laeuft() || state.phase !== 'bericht') return false;
  state.dialog = null;
  if (state.ergebnis) {
    state.auswahl = kern_leereAuswahl();
    state.bildschirm = 'ende';
    // auch das Spielende sichern: Nach dem Neuladen bleiben Ergebnis und Kampagnen-Fortsetzung erhalten
    kern_ruf('autosave', typeof autosave === 'function' ? autosave : null);
    return true;
  }
  state.runde += 1;
  kern_rundenbeginn(true);
  return true;
}

// ---------- Aufräumen: alle Werte in gültige Bereiche ----------
function clampAll() {
  if (state === null || typeof state !== 'object') return;
  const gross = 999999;
  if (state.einstellungen !== undefined) state.einstellungen = kern_einstellungen(state.einstellungen);
  if (!kern_hat(state, 'regionen')) return;   // vor Spielbeginn gibt es nichts weiter
  state.runde = kern_zahl(state.runde, 1, 9999, 1);
  state.rundenMax = kern_zahl(state.rundenMax, 1, 9999, kern_rundenErsatz());
  state.rng = kern_zahl(state.rng, 0, kern_SEED_MAX, 0);
  state.naechsteNr = kern_zahl(state.naechsteNr, 1, gross, 1);
  state.kyjiwVerlorenSeit = kern_zahl(state.kyjiwVerlorenSeit, 0, 9999, 0);
  if (!kern_PHASEN.includes(state.phase)) state.phase = 'spieler';
  const ua = state.ua, ru = state.ru;
  if (ua !== null && typeof ua === 'object') {
    ua.geld = kern_zahl(ua.geld, 0, gross, 0);
    ua.rekruten = kern_zahl(ua.rekruten, 0, gross, 0);
    ua.moral = kern_zahl(ua.moral, 0, 100, 50);
    ua.unterstuetzung = kern_zahl(ua.unterstuetzung, 0, 100, 50);
    ua.diploFrei = ua.diploFrei === true;
    ua.letzteMobilisierung = kern_zahl(ua.letzteMobilisierung, -99, 9999, -99);
  }
  if (ru !== null && typeof ru === 'object') {
    ru.geld = kern_zahl(ru.geld, 0, gross, 0);
    ru.rekruten = kern_zahl(ru.rekruten, 0, gross, 0);
    ru.sanktionenRest = kern_zahl(ru.sanktionenRest, 0, 99, 0);
    // optionale Ausbau-Felder (gegner.js): bleiben erhalten, nur der Bereich wird gehalten
    if (kern_hat(ru, 'moral')) ru.moral = kern_zahl(ru.moral, 0, 100, 50);
    if (kern_hat(ru, 'eskalation') && !Array.isArray(ru.eskalation)) ru.eskalation = [];
  }
  // optionale Ausbau-Felder (forschung, geheim, systeme, effekte, kampagne) gehören ihren Modulen: nie löschen
  if (kern_hat(state, 'effekte') && !Array.isArray(state.effekte)) state.effekte = [];
  for (const id of REGION_IDS) {
    const r = state.regionen[id];
    if (r === null || typeof r !== 'object') continue;
    if (!kern_SEITEN.includes(r.kontrolle)) r.kontrolle = REGIONEN[id].land === 'ua' ? 'ua' : 'ru';
    r.befestigung = kern_zahl(r.befestigung, 0, REGELN.BEFESTIGUNG_MAX, 0);
    r.flugabwehr = kern_zahl(r.flugabwehr, 0, REGELN.FLUGABWEHR_MAX, 0);
    r.fabriken = kern_zahl(r.fabriken, 0, REGELN.FABRIK_MAX, 0);
    r.schaden = kern_zahl(r.schaden, 0, 99, 0);
    r.schadenRest = kern_zahl(r.schadenRest, 0, 99, 0);
    r.angegriffenVon = Array.isArray(r.angegriffenVon) ? r.angegriffenVon.filter(istRegion) : [];
  }
  if (Array.isArray(state.einheiten)) {
    const bleiben = [];
    for (const e of state.einheiten) {
      if (e === null || typeof e !== 'object') continue;
      if (!kern_SEITEN.includes(e.seite) || !kern_hat(TYPEN, e.typ) || !istRegion(e.region)) continue;
      e.staerke = kern_zahl(e.staerke, 0, REGELN.STAERKE_MAX, 0);
      if (e.staerke <= 0) continue;            // Stärke 0 = aufgelöst
      e.erfahrung = kern_zahl(e.erfahrung, 0, REGELN.ERFAHRUNG_MAX, 0);
      e.fertig = e.fertig === true;
      e.gekaempft = e.gekaempft === true;
      bleiben.push(e);
    }
    state.einheiten = bleiben;
  } else {
    state.einheiten = [];
  }
  if (state.zaehler !== null && typeof state.zaehler === 'object') {
    for (const k of Object.keys(state.zaehler)) state.zaehler[k] = kern_zahl(state.zaehler[k], 0, gross, 0);
  }
  const m = state.rundenMerker;
  if (m !== null && typeof m === 'object') {
    m.verloren = Array.isArray(m.verloren) ? m.verloren.filter(istRegion) : [];
    m.befreit = Array.isArray(m.befreit) ? m.befreit.filter(istRegion) : [];
    m.abgewehrt = kern_zahl(m.abgewehrt, 0, gross, 0);
    m.treffer = kern_zahl(m.treffer, 0, gross, 0);
    m.fremdErobert = kern_zahl(m.fremdErobert, 0, gross, 0);
  } else {
    state.rundenMerker = kern_leererMerker();
  }
  kern_auswahlBereinigen();
}

function kern_rundenErsatz() {
  const sz = szenario();
  return (sz && typeof sz.rundenMax === 'number') ? sz.rundenMax : 24;
}

// Zangenangriff: Ist ein gemeinsames Angriffsziel gemerkt (optionales Zusatzfeld auswahl.ziel, fehlt sonst), dürfen auch
// Einheiten aus ANDEREN eigenen Regionen gewählt sein, die an dieses Ziel grenzen. Ohne Ziel: nur Einheiten der gewählten Region.
function kern_auswahlZiel() {
  const a = state.auswahl;
  return (a !== null && typeof a === 'object' && kern_hat(a, 'ziel') && istRegion(a.ziel)) ? a.ziel : null;
}
function kern_zangenZiel(region, ziel) {
  if (!istRegion(region) || !istRegion(ziel) || region === ziel) return false;
  if (state.regionen[ziel].kontrolle === 'ua' || state.regionen[region].kontrolle !== 'ua') return false;
  const sz = szenario();
  if (sz && Array.isArray(sz.sperrgebiet) && sz.sperrgebiet.includes(ziel)) return false;
  return nachbarn(ziel).includes(region);
}

// Auswahl darf nur vorhandene, eigene, nicht fertige Einheiten enthalten: aus der gewählten Region
// und – nur mit gemerktem Angriffsziel – aus weiteren eigenen Regionen neben diesem Ziel
function kern_auswahlBereinigen() {
  const a = state.auswahl;
  if (a === null || typeof a !== 'object' || !Array.isArray(a.einheiten)) { state.auswahl = kern_leereAuswahl(); return; }
  if (!istRegion(a.region)) { state.auswahl = kern_leereAuswahl(); return; }
  if (a.modus === 'bewegen' || !kern_zangenZiel(a.region, kern_auswahlZiel())) delete a.ziel;
  const ziel = kern_auswahlZiel();
  a.einheiten = a.einheiten.filter(function (id, i, alle) {
    const e = einheit(id);
    if (e === null || e.seite !== 'ua' || e.fertig || alle.indexOf(id) !== i) return false;
    return e.region === a.region || (ziel !== null && kern_zangenZiel(e.region, ziel));
  });
  if (a.einheiten.length === 0 || !kern_MODI.includes(a.modus)) a.modus = null;
}

// ---------- Log, Datum, Dialoge, Einstellungen ----------
function logge(art, text) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.log)) return;
  if (typeof text !== 'string' || text === '') return;
  state.log.push({ runde: state.runde, art: kern_ARTEN_LOG.includes(art) ? art : 'system', text: text });
  if (state.log.length > kern_LOG_MAX) state.log.splice(0, state.log.length - kern_LOG_MAX);
}

// „März 2022“; ohne Angabe die laufende Runde
function datumText(runde) {
  const sz = szenario();
  if (sz === null) return '';
  const r = kern_zahl(runde === undefined || runde === null ? state.runde : runde, 1, 9999, 1);
  const index = kern_zahl(sz.startMonat, 1, 12, 1) - 1 + (r - 1);
  return kern_MONATE[index % 12] + ' ' + (kern_zahl(sz.startJahr, 0, 9999, 2022) + Math.floor(index / 12));
}

// „Runde 3 von 24 · April 2022“
function rundeText() {
  if (state === null || typeof state !== 'object' || szenario() === null) return '';
  return 'Runde ' + state.runde + ' von ' + state.rundenMax + ' · ' + datumText(state.runde);
}

function oeffneDialog(art, daten) {
  if (state === null || typeof state !== 'object' || typeof art !== 'string' || art === '') return false;
  let d = {};
  if (daten !== null && typeof daten === 'object' && !Array.isArray(daten)) {
    try { d = JSON.parse(JSON.stringify(daten)) || {}; } catch (fehler) { d = {}; }   // nur JSON-fähige Daten in den state
  }
  d.art = art;
  state.dialog = d;
  return true;
}

function schliesseDialog() {
  if (state === null || typeof state !== 'object') return false;
  state.dialog = null;
  return true;
}

function setzeEinstellung(name, wert) {
  if (state === null || typeof state !== 'object') return false;
  const e = kern_einstellungen(state.einstellungen);
  state.einstellungen = e;
  if (name === 'ton' || name === 'animation') { e[name] = wert === true; return true; }
  if (name === 'schrift' && kern_SCHRIFTEN.includes(wert)) { e.schrift = wert; return true; }
  return false;
}

// ---------- Abfragen ----------
function istRegion(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(REGIONEN, id);
}

// Daten des laufenden Szenarios oder null
function szenario() {
  if (state === null || typeof state !== 'object') return null;
  return kern_szenarioMitId(state.szenarioId);
}

function nachbarn(id) {
  if (!istRegion(id)) return [];
  return REGIONEN[id].nachbarn.filter(istRegion);
}

function einheit(id) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten) || typeof id !== 'string') return null;
  for (const e of state.einheiten) { if (e.id === id) return e; }
  return null;
}

// Einheiten einer Seite in einer Region (ohne Seite: alle)
function einheitenIn(regionId, seite) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten) || !istRegion(regionId)) return [];
  return state.einheiten.filter(function (e) { return e.region === regionId && (seite === undefined || seite === null || e.seite === seite); });
}

// grenzt an eine gegnerisch kontrollierte Region
function istFront(regionId) {
  if (!istRegion(regionId) || state === null || typeof state !== 'object' || !kern_hat(state, 'regionen')) return false;
  const eigene = state.regionen[regionId].kontrolle;
  return nachbarn(regionId).some(function (n) { return state.regionen[n].kontrolle !== eigene; });
}

function regionenVon(seite) {
  if (state === null || typeof state !== 'object' || !kern_hat(state, 'regionen')) return [];
  return REGION_IDS.filter(function (id) { return state.regionen[id].kontrolle === seite; });
}

// ukrainisch kontrollierte Regionen mit Land ua
function anzahlUaRegionen() {
  if (state === null || typeof state !== 'object' || !kern_hat(state, 'regionen')) return 0;
  let n = 0;
  for (const id of REGION_IDS) { if (REGIONEN[id].land === 'ua' && state.regionen[id].kontrolle === 'ua') n += 1; }
  return n;
}

function staerkeSumme(seite) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten)) return 0;
  let summe = 0;
  for (const e of state.einheiten) { if (e.seite === seite) summe += e.staerke; }
  return summe;
}

// ---------- Auswahl ----------
// Region antippen: alle nicht fertigen eigenen Einheiten dort sind vorgewählt, Modus null
function waehleRegion(id) {
  if (!kern_laeuft()) return false;
  if (!istRegion(id)) { state.auswahl = kern_leereAuswahl(); return false; }
  const ids = [];
  for (const e of einheitenIn(id, 'ua')) { if (!e.fertig) ids.push(e.id); }
  state.auswahl = { region: id, einheiten: ids, modus: null };
  return true;
}

// einzelne eigene Einheit an- oder abwählen; eine Einheit aus einer anderen Region wechselt die Auswahl dorthin
// (Ausnahme Zangenangriff: grenzt ihre Region an das gemerkte Angriffsziel, kommt sie zur Auswahl dazu)
function waehleEinheit(id) {
  if (!kern_laeuft()) return false;
  const e = einheit(id);
  if (e === null || e.seite !== 'ua' || e.fertig) return false;
  kern_auswahlBereinigen();
  const a = state.auswahl, ziel = kern_auswahlZiel();
  if (a.region !== e.region && !(ziel !== null && kern_zangenZiel(e.region, ziel))) {
    state.auswahl = { region: e.region, einheiten: [e.id], modus: null };
    return true;
  }
  const stelle = a.einheiten.indexOf(e.id);
  if (stelle >= 0) a.einheiten.splice(stelle, 1); else a.einheiten.push(e.id);
  if (a.einheiten.length === 0) a.modus = null;
  return true;
}

// Modus null | 'bewegen' | 'angreifen'; ein Befehlsmodus braucht gewählte Einheiten und die Spielerphase.
// Nur im Modus 'angreifen' bleibt ein gemerktes Angriffsziel (Zangenangriff) bestehen.
function setzeModus(modus) {
  if (!kern_laeuft()) return false;
  if (state.auswahl !== null && typeof state.auswahl === 'object' && modus !== 'angreifen') delete state.auswahl.ziel;
  kern_auswahlBereinigen();
  const a = state.auswahl;
  if (modus === null || modus === undefined) { a.modus = null; return true; }
  if (!kern_MODI.includes(modus) || state.phase !== 'spieler' || a.einheiten.length === 0) { a.modus = null; delete a.ziel; kern_auswahlBereinigen(); return false; }
  a.modus = modus;
  return true;
}

// ---------- Zangenangriff: Einheiten aus mehreren Regionen für EINEN Angriff bündeln ----------
// Merkt das gemeinsame Angriffsziel der Auswahl (null löscht es). Wechselt das Ziel, fallen Einheiten aus anderen Regionen heraus.
function setzeAngriffsziel(zielId) {
  if (!kern_laeuft()) return false;
  kern_auswahlBereinigen();
  const a = state.auswahl;
  if (!istRegion(a.region)) return false;
  const neu = kern_zangenZiel(a.region, zielId) ? zielId : null;
  if (kern_auswahlZiel() !== neu) {
    delete a.ziel;
    kern_auswahlBereinigen();   // ohne Ziel bleiben nur die Einheiten der gewählten Region
    if (neu !== null) a.ziel = neu;
  }
  return neu !== null;
}

// Handlungsfähige eigene Einheiten in ANDEREN eigenen Regionen, die ebenfalls an das Ziel grenzen (Reihenfolge der Regionen)
function verstaerkungFuer(zielId) {
  if (!kern_laeuft() || !istRegion(zielId)) return [];
  const a = state.auswahl;
  const haupt = (a !== null && typeof a === 'object') ? a.region : null;
  if (!kern_zangenZiel(haupt, zielId)) return [];
  const aus = [];
  for (const id of REGION_IDS) {
    if (id === haupt || !kern_zangenZiel(id, zielId)) continue;
    for (const e of einheitenIn(id, 'ua')) { if (!e.fertig && e.staerke > 0) aus.push(e); }
  }
  return aus;
}

// Eine Einheit aus einer anderen Nachbarregion des Ziels zur Auswahl dazunehmen oder wieder herausnehmen
function waehleVerstaerkung(einheitId, zielId) {
  if (!kern_laeuft() || state.phase !== 'spieler') return false;
  const e = einheit(einheitId);
  if (e === null || e.seite !== 'ua' || e.fertig) return false;
  if (!setzeAngriffsziel(zielId)) return false;
  const a = state.auswahl;
  if (e.region !== a.region && !kern_zangenZiel(e.region, zielId)) return false;
  const stelle = a.einheiten.indexOf(e.id);
  if (stelle >= 0) a.einheiten.splice(stelle, 1); else a.einheiten.push(e.id);
  if (a.einheiten.length === 0) a.modus = null;
  return true;
}

// Alle verfügbaren Einheiten aus den anderen Nachbarregionen des Ziels dazunehmen; liefert true, wenn eine dazukam
function waehleAlleVerstaerkung(zielId) {
  if (!kern_laeuft() || state.phase !== 'spieler') return false;
  if (!setzeAngriffsziel(zielId)) return false;
  const a = state.auswahl;
  let dazu = false;
  for (const e of verstaerkungFuer(zielId)) {
    if (a.einheiten.indexOf(e.id) < 0) { a.einheiten.push(e.id); dazu = true; }
  }
  return dazu;
}

// ids der gewählten Einheiten, die für einen Angriff auf zielId zählen: die der gewählten Region
// und – wenn zielId das gemerkte Angriffsziel ist – die Verstärkung aus den anderen Regionen
function auswahlFuerZiel(zielId) {
  if (!kern_laeuft()) return [];
  const a = state.auswahl;
  if (a === null || typeof a !== 'object' || !Array.isArray(a.einheiten) || !istRegion(a.region)) return [];
  return a.einheiten.filter(function (id, i, alle) {
    const e = einheit(id);
    if (e === null || e.seite !== 'ua' || e.fertig || alle.indexOf(id) !== i) return false;
    return e.region === a.region || (a.ziel === zielId && kern_zangenZiel(a.region, zielId) && kern_zangenZiel(e.region, zielId));
  });
}

function auswahlLeeren() {
  if (state === null || typeof state !== 'object' || !kern_hat(state, 'regionen')) return false;
  state.auswahl = kern_leereAuswahl();
  return true;
}
