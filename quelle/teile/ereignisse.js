// ===== LOGIK: EREIGNISSE (Agent ereignisse, Präfix er_) =====
// Entscheidungen zu Rundenbeginn nach BAUPLAN C7. Verändert nur state, fasst document/window nie an.
// state.ereignisLog[id] = { anzahl, runde }  (wie oft gezogen, zuletzt in welcher Runde)

const ER_PROZENT_MAX = 100;   // Obergrenze für Moral und Unterstützung
const ER_FELD_NAMEN = { geld: 'Geld', rekruten: 'Rekruten', moral: 'Moral', unterstuetzung: 'Unterstützung', befestigung: 'Befestigung', flugabwehr: 'Flugabwehr' };
const ER_UA_FELDER = ['geld', 'rekruten', 'moral', 'unterstuetzung'];
const ER_RU_FELDER = ['geld', 'rekruten'];
const ER_REGION_FELDER = ['befestigung', 'flugabwehr', 'schaden'];
const ER_REGION_PLATZHALTER = { zufallUa: 'Eine ukrainische Region', front: 'Eine Frontregion' };
const ER_KEINE_FOLGEN = 'Keine unmittelbaren Folgen.';

function er_hat(obj, schluessel) {
  return !!obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}

// Nur echte Regions-ids, die es auch im Spielstand gibt
function er_istRegion(id) {
  return typeof id === 'string' && er_hat(REGIONEN, id) && !!state && er_hat(state.regionen, id);
}

function er_ganz(wert) {
  return (typeof wert === 'number' && isFinite(wert)) ? Math.round(wert) : 0;
}

function er_grenze(wert, min, max) {
  return Math.min(max, Math.max(min, er_ganz(wert)));
}

// „+5“ / „−5“ mit echtem Minuszeichen
function er_vorzeichen(d) {
  const z = er_ganz(d);
  return z > 0 ? '+' + z : z < 0 ? '−' + Math.abs(z) : '±0';
}

// Formale Prüfung eines Effekts (Format: BAUPLAN G)
function er_gueltig(e) {
  if (!e || typeof e !== 'object') return false;
  const zahl = typeof e.d === 'number' && isFinite(e.d);
  if (e.typ === 'ua') return ER_UA_FELDER.includes(e.feld) && zahl;
  if (e.typ === 'ru') return ER_RU_FELDER.includes(e.feld) && zahl;
  if (e.typ === 'region') {
    return ER_REGION_FELDER.includes(e.feld) && zahl &&
      (er_hat(REGIONEN, e.region) || er_hat(ER_REGION_PLATZHALTER, e.region) || e.region === 'hauptstadt');
  }
  if (e.typ === 'einheit') {
    return er_hat(TYPEN, e.einheitTyp) && typeof e.staerke === 'number' && isFinite(e.staerke) && e.staerke >= 1 &&
      (er_hat(REGIONEN, e.region) || e.region === 'hauptstadt' || e.region === 'west');
  }
  return false;
}

// Ukrainisch kontrollierte Regionen in fester Reihenfolge
function er_regionenUa() {
  return REGION_IDS.filter(id => er_istRegion(id) && state.regionen[id].kontrolle === 'ua');
}

function er_istFront(id) {
  const k = state.regionen[id].kontrolle;
  return REGIONEN[id].nachbarn.some(n => er_istRegion(n) && state.regionen[n].kontrolle !== k);
}

function er_anzahlEinheiten(regionId, seite) {
  let n = 0;
  for (const e of state.einheiten) if (e.region === regionId && e.seite === seite && e.staerke > 0) n++;
  return n;
}

// Bewirkt der Regions-Effekt in dieser Region überhaupt etwas?
function er_wirkt(id, e) {
  const r = state.regionen[id];
  const d = er_ganz(e.d);
  if (e.feld === 'befestigung') return d > 0 ? er_ganz(r.befestigung) < REGELN.BEFESTIGUNG_MAX : er_ganz(r.befestigung) > 0;
  if (e.feld === 'flugabwehr') return d > 0 ? er_ganz(r.flugabwehr) < REGELN.FLUGABWEHR_MAX : er_ganz(r.flugabwehr) > 0;
  if (e.feld === 'schaden') {
    if (d > 0) return REGIONEN[id].industrie + er_ganz(r.fabriken) - er_ganz(r.schaden) > 0;
    return er_ganz(r.schaden) > 0;
  }
  return true;
}

// Platzhalter 'zufallUa' | 'front' | 'hauptstadt' → echte Region (oder null).
// merker: derselbe Platzhalter meint innerhalb eines Ereignisses dieselbe Region.
function er_loeseRegion(e, merker) {
  const wunsch = e.region;
  if (er_istRegion(wunsch)) return wunsch;
  if (er_hat(merker, wunsch)) return merker[wunsch];
  let kandidaten = [];
  if (wunsch === 'hauptstadt') {
    const h = REGELN.HAUPTSTADT;
    kandidaten = (er_istRegion(h) && state.regionen[h].kontrolle === 'ua') ? [h] : [];
  } else if (wunsch === 'front' || wunsch === 'zufallUa') {
    const eigene = er_regionenUa();
    const heimat = eigene.filter(id => REGIONEN[id].land === 'ua');
    kandidaten = heimat.length ? heimat : eigene;
    if (wunsch === 'front') {
      const front = kandidaten.filter(er_istFront);
      if (front.length) kandidaten = front;
    }
    const sinnvoll = kandidaten.filter(id => er_wirkt(id, e));
    if (sinnvoll.length) kandidaten = sinnvoll;
  }
  let wahl = null;
  if (kandidaten.length === 1) wahl = kandidaten[0];
  else if (kandidaten.length > 1) wahl = rngWahl(kandidaten);
  merker[wunsch] = wahl;
  return wahl;
}

// Aufstellungsort einer neuen ukrainischen Einheit: Wunschregion, sonst die nächstgelegene eigene mit freiem Platz
function er_einheitRegion(wunsch) {
  let start = wunsch;
  if (wunsch === 'hauptstadt') start = REGELN.HAUPTSTADT;
  else if (wunsch === 'west') start = REGELN.WAFFEN_REGION;
  if (!er_istRegion(start)) return null;
  const besucht = {};
  besucht[start] = true;
  const reihe = [start];
  for (let i = 0; i < reihe.length; i++) {
    const id = reihe[i];
    if (state.regionen[id].kontrolle === 'ua' && er_anzahlEinheiten(id, 'ua') < REGELN.STAPEL_MAX) return id;
    for (const n of REGIONEN[id].nachbarn) {
      if (er_istRegion(n) && !er_hat(besucht, n)) { besucht[n] = true; reihe.push(n); }
    }
  }
  return null;
}

// Effektliste mit echten Regionen (Kopien, JSON-fähig); nicht umsetzbare Effekte entfallen
function er_loeseEffekte(effekte, merker) {
  const aus = [];
  if (!Array.isArray(effekte)) return aus;
  for (const e of effekte) {
    if (!er_gueltig(e)) continue;
    if (e.typ === 'ua' || e.typ === 'ru') {
      aus.push({ typ: e.typ, feld: e.feld, d: er_ganz(e.d) });
    } else if (e.typ === 'region') {
      const id = er_loeseRegion(e, merker);
      if (id) aus.push({ typ: 'region', region: id, feld: e.feld, d: er_ganz(e.d) });
    } else if (e.typ === 'einheit') {
      const id = er_einheitRegion(e.region);
      if (id) aus.push({ typ: 'einheit', einheitTyp: e.einheitTyp, staerke: er_grenze(e.staerke, 1, REGELN.STAERKE_MAX), region: id });
    }
  }
  return aus;
}

// Eindeutiger Name für eine neue ukrainische Einheit
function er_einheitName(typ) {
  const muster = typ === 'pz' ? 'Panzerbrigade' : typ === 'art' ? 'Artilleriebrigade' : 'Brigade';
  const vergeben = {};
  for (const e of state.einheiten) vergeben[String(e.name)] = true;
  if (Array.isArray(state.bau)) { for (const b of state.bau) { if (b && typeof b.name === 'string') vergeben[b.name] = true; } }
  let nr = 100 + er_ganz(state.naechsteNr);
  while (er_hat(vergeben, nr + '. ' + muster)) nr++;
  return nr + '. ' + muster;
}

// Einen (aufgelösten) Effekt anwenden; liefert true, wenn er umgesetzt wurde
function er_wendeAn(e) {
  if (e.typ === 'ua') {
    const max = (e.feld === 'moral' || e.feld === 'unterstuetzung') ? ER_PROZENT_MAX : Number.MAX_SAFE_INTEGER;
    state.ua[e.feld] = er_grenze(er_ganz(state.ua[e.feld]) + e.d, 0, max);
    return true;
  }
  if (e.typ === 'ru') {
    state.ru[e.feld] = er_grenze(er_ganz(state.ru[e.feld]) + e.d, 0, Number.MAX_SAFE_INTEGER);
    return true;
  }
  if (e.typ === 'region') {
    if (!er_istRegion(e.region)) return false;
    const r = state.regionen[e.region];
    if (e.feld === 'befestigung') r.befestigung = er_grenze(er_ganz(r.befestigung) + e.d, 0, REGELN.BEFESTIGUNG_MAX);
    else if (e.feld === 'flugabwehr') r.flugabwehr = er_grenze(er_ganz(r.flugabwehr) + e.d, 0, REGELN.FLUGABWEHR_MAX);
    else {
      r.schaden = Math.max(0, er_ganz(r.schaden) + e.d);
      if (r.schaden === 0) r.schadenRest = 0;
      else if (e.d > 0) r.schadenRest = Math.max(er_ganz(r.schadenRest), REGELN.SCHADEN_DAUER);
    }
    return true;
  }
  if (e.typ === 'einheit') {
    const id = er_einheitRegion(e.region);
    if (!id) return false;
    e.region = id;
    const nr = Math.max(1, er_ganz(state.naechsteNr));
    state.einheiten.push({
      id: 'e' + nr, seite: 'ua', typ: e.einheitTyp, name: er_einheitName(e.einheitTyp),
      staerke: er_grenze(e.staerke, 1, REGELN.STAERKE_MAX), erfahrung: 0, region: id, fertig: false, gekaempft: false
    });
    state.naechsteNr = nr + 1;
    return true;
  }
  return false;
}

// Kurzer deutscher Satzteil zu einem Effekt, z. B. „Geld +20“ oder „Charkiw: Befestigung +1“
function effektText(effekt) {
  if (!er_gueltig(effekt)) return '';
  const e = effekt;
  if (e.typ === 'ua') return ER_FELD_NAMEN[e.feld] + ' ' + er_vorzeichen(e.d);
  if (e.typ === 'ru') return 'Russland: ' + ER_FELD_NAMEN[e.feld] + ' ' + er_vorzeichen(e.d);
  if (e.typ === 'region') {
    let ort;
    if (er_hat(REGIONEN, e.region)) ort = REGIONEN[e.region].name;
    else if (e.region === 'hauptstadt') ort = REGIONEN[REGELN.HAUPTSTADT].name;
    else ort = ER_REGION_PLATZHALTER[e.region];
    if (e.feld === 'schaden') {
      const d = er_ganz(e.d);
      if (d > 0) return ort + ': Industrie ' + er_vorzeichen(-d) + ' für ' + REGELN.SCHADEN_DAUER + ' Runden';
      if (d < 0) return ort + ': Schäden behoben (Industrie ' + er_vorzeichen(-d) + ')';
      return ort + ': Industrie ' + er_vorzeichen(0);
    }
    return ort + ': ' + ER_FELD_NAMEN[e.feld] + ' ' + er_vorzeichen(e.d);
  }
  let wo;
  if (er_hat(REGIONEN, e.region)) wo = 'in ' + REGIONEN[e.region].name;
  else if (e.region === 'hauptstadt') wo = 'in ' + REGIONEN[REGELN.HAUPTSTADT].name;
  else wo = 'im Westen';
  return 'Neue Einheit: ' + TYPEN[e.einheitTyp].name + ' (Stärke ' + er_grenze(e.staerke, 1, REGELN.STAERKE_MAX) + ') ' + wo;
}

// Wendet eine Effektliste an (Platzhalter werden bei Bedarf aufgelöst); liefert die Texte der umgesetzten Effekte
function wendeEffekteAn(effekte) {
  const texte = [];
  if (!state || !state.ua || !state.ru) return texte;
  const liste = er_loeseEffekte(effekte, {});
  for (const e of liste) {
    if (er_wendeAn(e)) texte.push(effektText(e));
  }
  if (typeof clampAll === 'function') clampAll();
  return texte;
}

// Ereignisse, die in dieser Runde infrage kommen (Höchstzahl, Abstand, Bedingung); bevorzugt die am seltensten gezeigten
function er_kandidaten() {
  if (typeof EREIGNISSE === 'undefined' || !Array.isArray(EREIGNISSE)) return [];
  const aus = [];
  let wenigste = Infinity;
  for (const ev of EREIGNISSE) {
    if (!ev || typeof ev.id !== 'string' || !Array.isArray(ev.optionen) || ev.optionen.length === 0) continue;
    const eintrag = er_hat(state.ereignisLog, ev.id) ? state.ereignisLog[ev.id] : null;
    const anzahl = eintrag ? er_ganz(eintrag.anzahl) : 0;
    if (anzahl >= REGELN.EREIGNIS_MAX) continue;
    if (anzahl > 0 && state.runde - er_ganz(eintrag.runde) < REGELN.EREIGNIS_ABSTAND) continue;
    if (typeof ev.bedingung === 'function') {
      let erfuellt = false;
      try { erfuellt = !!ev.bedingung(state); } catch (fehler) { erfuellt = false; }
      if (!erfuellt) continue;
    }
    aus.push({ ev: ev, anzahl: anzahl });
    if (anzahl < wenigste) wenigste = anzahl;
  }
  return aus.filter(k => k.anzahl === wenigste).map(k => k.ev);
}

// Rundenbeginn: zieht mit REGELN.EREIGNIS_CHANCE ein Ereignis. Setzt Phase 'ereignis', sonst 'spieler'.
function ereignis_ziehe() {
  if (!state || !state.ua) return null;
  state.ereignis = null;
  state.phase = 'spieler';
  if (state.ergebnis) return null;
  if (!state.ereignisLog || typeof state.ereignisLog !== 'object' || Array.isArray(state.ereignisLog)) state.ereignisLog = {};
  if (!rngChance(REGELN.EREIGNIS_CHANCE)) return null;
  const kandidaten = er_kandidaten();
  if (kandidaten.length === 0) return null;
  const ev = kandidaten.length === 1 ? kandidaten[0] : rngWahl(kandidaten);
  const merker = {};
  const optionen = ev.optionen.map(o => {
    const effekte = er_loeseEffekte(o && o.effekte, merker);
    const folgen = effekte.map(effektText);
    return { label: String(o && o.label ? o.label : 'Weiter'), effekte: effekte, folgen: folgen.length ? folgen : [ER_KEINE_FOLGEN] };
  });
  state.ereignis = { id: ev.id, titel: String(ev.titel || ''), text: String(ev.text || ''), optionen: optionen, gewaehlt: null };
  const alt = er_hat(state.ereignisLog, ev.id) ? er_ganz(state.ereignisLog[ev.id].anzahl) : 0;
  state.ereignisLog[ev.id] = { anzahl: alt + 1, runde: state.runde };
  state.phase = 'ereignis';
  return state.ereignis;
}

// Spieler entscheidet sich: Effekte anwenden, loggen, Phase 'spieler'. Liefert { ok, text }.
function waehleEreignisOption(index) {
  if (!state || state.phase !== 'ereignis' || !state.ereignis || !Array.isArray(state.ereignis.optionen)) {
    return { ok: false, text: 'Im Moment steht keine Entscheidung an.' };
  }
  const er = state.ereignis;
  if (er.gewaehlt !== null && er.gewaehlt !== undefined) return { ok: false, text: 'Diese Entscheidung ist schon getroffen.' };
  if (!Number.isInteger(index) || index < 0 || index >= er.optionen.length) {
    return { ok: false, text: 'Diese Auswahl gibt es nicht.' };
  }
  const option = er.optionen[index];
  const texte = wendeEffekteAn(option.effekte);
  option.folgen = texte.length ? texte : [ER_KEINE_FOLGEN];
  er.gewaehlt = index;
  state.phase = 'spieler';
  const text = '„' + er.titel + '“ – ' + option.label + (texte.length ? ' (' + texte.join(', ') + ')' : '');
  if (typeof logge === 'function') logge('ereignis', text);
  state.meldung = { text: text, art: 'neutral' };
  return { ok: true, text: text };
}
