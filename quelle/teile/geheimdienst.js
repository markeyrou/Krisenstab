// ===== GEHEIMDIENST UND FERNSCHLÄGE (Agent geheimdienst, Präfix gd_) =====
// Reine Logik: verändert nur state, fasst document/window nie an. Daten: daten-geheimdienst.js (OPERATIONEN, gd_REGELN).
// Besitzt state.geheim und state.effekte (zeitlich begrenzte Wirkungen; andere Module dürfen über gd_effektHinzu eintragen).
// Wirkt über die Andockstellen in ausbau.js: init, rundenbeginn, rundenende, faktor, wert.

// ---------- kleine Hilfen ----------
function gd_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && typeof schluessel === 'string' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function gd_zahl(wert, ersatz) {
  return (typeof wert === 'number' && isFinite(wert)) ? wert : ersatz;
}
function gd_grenze(wert, min, max) {
  return Math.max(min, Math.min(max, wert));
}
function gd_laeuft() {
  return state !== null && typeof state === 'object' && state.bildschirm === 'spiel' && gd_hat(state, 'regionen');
}
function gd_istRegion(id) {
  return typeof id === 'string' && gd_hat(REGIONEN, id) && gd_hat(state.regionen, id);
}
function gd_name(id) {
  return gd_hat(REGIONEN, id) ? REGIONEN[id].name : '';
}
function gd_kontrolle(id) {
  return gd_istRegion(id) ? state.regionen[id].kontrolle : null;
}
// „−12 %“ / „+10 %“ aus einem Faktor
function gd_prozentAusFaktor(f) {
  const p = Math.round((f - 1) * 100);
  return (p < 0 ? '−' : '+') + Math.abs(p) + ' %';
}
function gd_vz(n) {
  return (n < 0 ? '−' : '+') + Math.abs(n);
}
function gd_runden(n) {
  return n === 1 ? '1 Runde' : n + ' Runden';
}

// Operation nach id (nur echte ids)
function gd_op(id) {
  if (typeof id !== 'string' || typeof OPERATIONEN === 'undefined' || !Array.isArray(OPERATIONEN)) return null;
  for (const op of OPERATIONEN) { if (op && op.id === id) return op; }
  return null;
}

// laufender Monat als 'JJJJ-MM'
function gd_monat() {
  const sz = (typeof szenario === 'function') ? szenario() : null;
  if (sz === null || typeof sz !== 'object') return '0000-00';
  const r = Math.max(1, Math.floor(gd_zahl(state.runde, 1)));
  const index = gd_grenze(Math.floor(gd_zahl(sz.startMonat, 1)), 1, 12) - 1 + (r - 1);
  const jahr = Math.floor(gd_zahl(sz.startJahr, 2022)) + Math.floor(index / 12);
  const monat = (index % 12) + 1;
  return jahr + '-' + (monat < 10 ? '0' : '') + monat;
}

// Regionen, die im Szenario nicht angegriffen werden dürfen (z. B. 2014: russisches Kernland)
function gd_sperrgebiet() {
  const sz = (typeof szenario === 'function') ? szenario() : null;
  return (sz && Array.isArray(sz.sperrgebiet)) ? sz.sperrgebiet : [];
}

// state.geheim und state.effekte anlegen bzw. reparieren (alte Spielstände)
function gd_sicher() {
  if (!gd_laeuft()) return false;
  let g = state.geheim;
  if (g === null || typeof g !== 'object' || Array.isArray(g)) {
    g = { punkte: gd_REGELN.PUNKTE_START, benutzt: 0, aufklaerung: {}, verlauf: [], runde: state.runde, naechsteId: 1 };
    state.geheim = g;
  }
  g.punkte = gd_grenze(Math.floor(gd_zahl(g.punkte, 0)), 0, gd_REGELN.PUNKTE_MAX);
  g.benutzt = gd_grenze(Math.floor(gd_zahl(g.benutzt, 0)), 0, 99);
  g.runde = Math.floor(gd_zahl(g.runde, state.runde));
  g.naechsteId = Math.max(1, Math.floor(gd_zahl(g.naechsteId, 1)));
  if (g.aufklaerung === null || typeof g.aufklaerung !== 'object' || Array.isArray(g.aufklaerung)) g.aufklaerung = {};
  for (const id of Object.keys(g.aufklaerung)) {
    const rest = Math.floor(gd_zahl(g.aufklaerung[id], 0));
    if (!gd_istRegion(id) || rest <= 0) delete g.aufklaerung[id]; else g.aufklaerung[id] = rest;
  }
  if (!Array.isArray(g.verlauf)) g.verlauf = [];
  if (!Array.isArray(state.effekte)) state.effekte = [];
  state.effekte = state.effekte.filter(gd_effektGueltig);
  return true;
}

function gd_effektGueltig(e) {
  return e !== null && typeof e === 'object' && typeof e.art === 'string' && typeof e.wert === 'number' && isFinite(e.wert) &&
    typeof e.rest === 'number' && isFinite(e.rest) && e.rest > 0;
}

// ---------- Freischaltung durch Forschung und Westhilfe (beide optional) ----------
function gd_techFertig(id) {
  if (typeof id !== 'string' || id === '') return false;
  if (typeof hatTech === 'function') { try { return hatTech(id) === true; } catch (f) { return false; } }
  return !!(state.forschung && Array.isArray(state.forschung.fertig) && state.forschung.fertig.includes(id));
}
function gd_systemDa(id) {
  if (typeof id !== 'string' || id === '') return false;
  return !!(state.systeme && Array.isArray(state.systeme.geliefert) && state.systeme.geliefert.includes(id));
}
// fertige Technologien und gelieferte Systeme als Liste [{id, name, wirkung}]
function gd_vorhandeneMittel() {
  const aus = [];
  if (typeof TECHS !== 'undefined' && Array.isArray(TECHS)) {
    for (const t of TECHS) { if (t && gd_techFertig(t.id)) aus.push(t); }
  }
  if (typeof SYSTEME !== 'undefined' && Array.isArray(SYSTEME)) {
    for (const s of SYSTEME) { if (s && gd_systemDa(s.id)) aus.push(s); }
  }
  return aus;
}
function gd_schaltetFrei(mittel, ziel) {
  const w = mittel && mittel.wirkung;
  if (!w || typeof w !== 'object') return false;
  const sf = w.schaltetFrei;
  return sf === ziel || (Array.isArray(sf) && sf.includes(ziel));
}
function gd_brauchtErfuellt(op) {
  if (!op || op.braucht === null || op.braucht === undefined || op.braucht === '') return true;
  if (gd_techFertig(op.braucht) || gd_systemDa(op.braucht)) return true;
  const schluessel = (Array.isArray(op.freiDurch) ? op.freiDurch : []).concat(['op:' + op.id]);
  for (const m of gd_vorhandeneMittel()) {
    for (const k of schluessel) { if (gd_schaltetFrei(m, k)) return true; }
  }
  return false;
}
// Summe eines Zahlenfelds aus den Wirkungen fertiger Technologien/gelieferter Systeme (z. B. geheimPunkte, geheimChance)
function gd_mittelBonus(feld) {
  let s = 0;
  for (const m of gd_vorhandeneMittel()) {
    if (m.wirkung && typeof m.wirkung === 'object') s += gd_zahl(m.wirkung[feld], 0);
  }
  return s;
}
// ---------- öffentliche Abfragen ----------
// Geheimdienstpunkte je Runde: Grundwert 2, +1 mit passender Technologie/Entscheidung (höchstens +2)
function geheimPunkteJeRunde() {
  const basis = gd_REGELN.PUNKTE_JE_RUNDE;
  if (!gd_laeuft()) return basis;
  let p = (typeof ausbauWert === 'function') ? ausbauWert('geheimPunkte', 'ua', basis) : gd_wert('geheimPunkte', 'ua', basis);
  p = Math.round(gd_zahl(p, basis));
  return gd_grenze(p, 0, basis + gd_REGELN.PUNKTE_BONUS_MAX);
}

// mögliche Ziele einer Operation (Region-ids), leere Liste bei 'keins' oder Unsinn
function operationZiele(id) {
  const op = gd_op(id);
  if (op === null || !gd_laeuft() || op.ziel === 'keins') return [];
  const sperr = gd_sperrgebiet();
  return REGION_IDS.filter(function (rid) {
    if (!gd_istRegion(rid) || state.regionen[rid].kontrolle !== 'ru') return false;
    if (sperr.includes(rid)) return false;
    if (Array.isArray(op.nurIn) && !op.nurIn.includes(rid)) return false;
    if (Array.isArray(op.nurLand) && !op.nurLand.includes(REGIONEN[rid].land)) return false;
    if (op.ziel === 'besetzt') return REGIONEN[rid].land === 'ua';
    if (op.ziel === 'front') return REGIONEN[rid].nachbarn.some(function (n) { return gd_kontrolle(n) === 'ua'; });
    return op.ziel === 'ruRegion';
  });
}

// Erfolgschance in Prozent (mit Spionageabwehr, Technologien usw.)
function gd_chance(op) {
  const basis = gd_zahl(op.chance, 50);
  let c = (typeof ausbauWert === 'function') ? ausbauWert('geheimChance', 'ua', basis) : gd_wert('geheimChance', 'ua', basis);
  c = Math.round(gd_zahl(c, basis));
  return gd_grenze(c, gd_REGELN.CHANCE_MIN, gd_REGELN.CHANCE_MAX);
}

// greift die Nebenwirkung für dieses Ziel im laufenden Monat?
function gd_nebenwirkungAktiv(op, zielId) {
  const nw = op.nebenwirkung;
  if (!nw || typeof nw !== 'object' || Object.keys(nw).length === 0) return false;
  if (typeof nw.bis === 'string' && gd_monat() > nw.bis) return false;
  if (nw.nurRussischerBoden) {
    if (zielId === null || zielId === undefined) return operationZiele(op.id).some(function (r) { return REGIONEN[r].land === 'ru'; });
    return gd_hat(REGIONEN, zielId) && REGIONEN[zielId].land === 'ru';
  }
  return true;
}

// Status für Anzeige und Prüfung: { erlaubt, bereit, grund, chance, punkte, zielNoetig, ziele, warnung }
// erlaubt = der Befehl würde so gelingen. bereit = die Operation ist grundsätzlich möglich; bei Operationen mit Ziel
// fehlt höchstens noch das Ziel (dann erlaubt false, Grund „Wähle ein Ziel auf der Karte.“).
function operationStatus(id, zielId) {
  const op = gd_op(id);
  const aus = { erlaubt: false, bereit: false, grund: '', chance: 0, punkte: op ? op.punkte : 0, zielNoetig: !!(op && op.ziel !== 'keins'), ziele: 0, warnung: '' };
  if (op === null) { aus.grund = 'Unbekannte Operation.'; return aus; }
  if (!gd_sicher()) { aus.grund = 'Gerade nicht möglich.'; return aus; }
  aus.chance = gd_chance(op);
  if (state.ergebnis) { aus.grund = 'Das Spiel ist vorbei.'; return aus; }
  if (state.phase !== 'spieler') { aus.grund = 'Nur in deinem Zug möglich.'; return aus; }
  if (!gd_brauchtErfuellt(op)) { aus.grund = 'Braucht ' + (op.brauchtText || op.braucht) + '.'; return aus; }
  if (state.geheim.benutzt >= gd_REGELN.OPS_JE_RUNDE) { aus.grund = 'Höchstens ' + gd_REGELN.OPS_JE_RUNDE + ' Operationen je Runde.'; return aus; }
  if (state.geheim.punkte < op.punkte) { aus.grund = 'Zu wenig Geheimdienstpunkte (' + state.geheim.punkte + ' von ' + op.punkte + ').'; return aus; }
  let zielFehlt = false;
  if (op.ziel !== 'keins') {
    const ziele = operationZiele(op.id);
    aus.ziele = ziele.length;
    if (ziele.length === 0) { aus.grund = 'Kein passendes Ziel auf der Karte.'; return aus; }
    if (zielId !== undefined && zielId !== null && zielId !== '') {
      if (!ziele.includes(zielId)) { aus.grund = 'Dieses Ziel passt nicht: ' + gd_ZIELARTEN[op.ziel] + '.'; return aus; }
    } else {
      aus.grund = 'Wähle ein Ziel auf der Karte.';
      zielFehlt = true;
    }
  }
  if (gd_nebenwirkungAktiv(op, zielId)) {
    aus.warnung = (op.nebenwirkung.nurRussischerBoden && (zielId === undefined || zielId === null || zielId === '') ? 'Auf russischem Boden: ' : '') + (op.nebenwirkung.text || '');
  }
  aus.bereit = true;
  aus.erlaubt = !zielFehlt;
  return aus;
}

// ---------- Effekte ----------
// trägt einen Effekt ein; gleiche Art/Seite/Ziel wird nicht gestapelt, sondern verlängert (stärkerer Wert gilt)
function gd_effektHinzu(e) {
  if (!gd_sicher() || !e || typeof e !== 'object') return null;
  const neu = {
    id: '', art: String(e.art), seite: (e.seite === 'ua' || e.seite === 'ru') ? e.seite : null,
    ziel: gd_istRegion(e.ziel) ? e.ziel : null, wert: gd_zahl(e.wert, NaN), rest: Math.floor(gd_zahl(e.rest, 0)),
    text: typeof e.text === 'string' ? e.text : ''
  };
  if (!gd_effektGueltig(neu)) return null;
  for (const alt of state.effekte) {
    if (alt.art === neu.art && alt.seite === neu.seite && (alt.ziel || null) === neu.ziel) {
      const faktorArt = gd_FAKTOR_ARTEN.includes(neu.art);
      const staerker = faktorArt ? Math.abs(Math.log(neu.wert)) > Math.abs(Math.log(alt.wert)) : Math.abs(neu.wert) > Math.abs(alt.wert);
      if (staerker) { alt.wert = neu.wert; alt.text = neu.text; }
      alt.rest = Math.max(alt.rest, neu.rest);
      return alt;
    }
  }
  neu.id = 'fx' + state.geheim.naechsteId;
  state.geheim.naechsteId += 1;
  state.effekte.push(neu);
  return neu;
}
const gd_FAKTOR_ARTEN = ['geld', 'rekruten', 'angriffAus', 'verteidigungIn', 'angriff', 'verteidigung'];

// kurzer, verständlicher Text zu einem Effekt (ohne Laufzeit)
function gd_effektText(e) {
  const ort = e.ziel ? gd_name(e.ziel) : '';
  const ru = e.seite === 'ru';
  switch (e.art) {
    case 'geld': return (ru ? 'Russlands Einkommen ' : 'dein Einkommen ') + gd_prozentAusFaktor(e.wert);
    case 'rekruten': return (ru ? 'Russlands Rekruten ' : 'deine Rekruten ') + gd_prozentAusFaktor(e.wert);
    case 'angriffAus': return (ru ? 'russische' : 'eigene') + ' Angriffe ' + regionOrt(e.ziel, 'aus') + ' ' + gd_prozentAusFaktor(e.wert);
    case 'verteidigungIn': return (ru ? 'russische' : 'eigene') + ' Verteidigung ' + regionOrt(e.ziel, 'in') + ' ' + gd_prozentAusFaktor(e.wert);
    case 'angriff': return (ru ? 'russische' : 'eigene') + ' Angriffe ' + gd_prozentAusFaktor(e.wert);
    case 'verteidigung': return (ru ? 'russische' : 'eigene') + ' Verteidigung ' + gd_prozentAusFaktor(e.wert);
    case 'raketen': return e.wert < 0 ? 'je Runde ' + Math.abs(e.wert) + ' russischer Luftangriff weniger' : 'je Runde ' + e.wert + ' russischer Luftangriff mehr';
    case 'abfang': return 'Abfangchance ' + gd_vz(e.wert) + ' Prozentpunkte';
    case 'kiSchwelle': return e.wert > 0 ? 'Russland greift vorsichtiger an' : 'Russland greift entschlossener an';
    case 'geheimChance': return 'eigene Operationen ' + gd_vz(e.wert) + ' Prozentpunkte Erfolgschance';
    default: return e.text || e.art;
  }
}

// aktive Effekte für die Anzeige: [{ id, art, seite, ziel, wert, rest, text }]
function gd_aktiveEffekte() {
  if (!gd_sicher()) return [];
  return state.effekte.map(function (e) {
    return { id: e.id, art: e.art, seite: e.seite, ziel: e.ziel || null, wert: e.wert, rest: e.rest, text: e.text || gd_effektText(e) };
  });
}

function gd_effekteVon(art, seite) {
  if (!gd_laeuft() || !Array.isArray(state.effekte)) return [];
  return state.effekte.filter(function (e) { return gd_effektGueltig(e) && e.art === art && (seite === undefined || e.seite === seite); });
}

// ---------- Aufklärung ----------
function aufgeklaert(regionId) {
  if (!gd_laeuft() || !gd_istRegion(regionId)) return false;
  const a = state.geheim && state.geheim.aufklaerung;
  return !!(a && typeof a === 'object' && gd_hat(a, regionId) && gd_zahl(a[regionId], 0) > 0);
}

// wahrscheinliche Stoßrichtung der russischen Truppen einer Region: { ziel, name, V, einschaetzung } | null
function gd_stossrichtung(regionId) {
  if (!gd_laeuft() || !gd_istRegion(regionId) || typeof gefechtPrognose !== 'function') return null;
  const seite = state.regionen[regionId].kontrolle;
  const ids = state.einheiten.filter(function (e) { return e.region === regionId && e.seite === seite; }).map(function (e) { return e.id; });
  if (ids.length === 0) return null;
  let best = null;
  for (const n of REGIONEN[regionId].nachbarn) {
    if (!gd_istRegion(n) || state.regionen[n].kontrolle === seite) continue;
    let p = null;
    try { p = gefechtPrognose(ids, n); } catch (f) { p = null; }
    if (!p || typeof p.V !== 'number' || !isFinite(p.V)) continue;
    if (best === null || p.V > best.V) best = { ziel: n, name: gd_name(n), V: Math.round(p.V * 100) / 100, einschaetzung: p.einschaetzung || '' };
  }
  return best;
}

// Lagebild einer aufgeklärten Region für die Anzeige, sonst null
function gd_aufklaerungInfo(regionId) {
  if (!aufgeklaert(regionId)) return null;
  const seite = state.regionen[regionId].kontrolle;
  const einheiten = state.einheiten.filter(function (e) { return e.region === regionId && e.seite === seite; })
    .map(function (e) { return { name: e.name, typ: e.typ, staerke: e.staerke, erfahrung: e.erfahrung }; });
  let staerke = 0;
  for (const e of einheiten) staerke += e.staerke;
  return { region: regionId, rest: state.geheim.aufklaerung[regionId], einheiten: einheiten, staerke: staerke, richtung: gd_stossrichtung(regionId) };
}

// ---------- Ausführen ----------
function gd_meldung(text, art) {
  state.meldung = { text: text, art: art };
  if (typeof logge === 'function') logge('spieler', text);
}

function operationAusfuehren(id, zielId) {
  const op = gd_op(id);
  if (op === null || !gd_laeuft()) return { ok: false, erfolg: false, text: 'Unbekannte Operation.' };
  const st = operationStatus(id, zielId);
  if (!st.erlaubt || (op.ziel !== 'keins' && !operationZiele(id).includes(zielId))) {
    const grund = st.grund || 'Wähle ein Ziel auf der Karte.';
    gd_meldung(grund, 'schlecht');
    return { ok: false, erfolg: false, text: grund };
  }
  const ziel = op.ziel === 'keins' ? null : zielId;
  const g = state.geheim;
  g.punkte -= op.punkte;
  g.benutzt += 1;
  const erfolg = rngChance(st.chance);
  const ort = ziel ? ' (' + gd_name(ziel) + ')' : '';
  const teile = [];
  if (erfolg) {
    const w = op.wirkung || {};
    if (Array.isArray(w.effekte)) {
      for (const v of w.effekte) {
        const regional = v.art === 'angriffAus' || v.art === 'verteidigungIn';
        const e = { art: v.art, seite: v.seite, ziel: regional ? ziel : null, wert: v.wert, rest: v.rest, text: '' };
        e.text = gd_effektText(e);
        if (gd_effektHinzu(e)) teile.push(e.text + ' für ' + gd_runden(v.rest));
      }
    }
    if (typeof w.aufklaerung === 'number' && ziel) {
      g.aufklaerung[ziel] = Math.max(gd_zahl(g.aufklaerung[ziel], 0), w.aufklaerung);
      teile.push(gd_name(ziel) + ' ist ' + gd_runden(w.aufklaerung) + ' lang aufgeklärt');
    }
    if (typeof w.unterstuetzung === 'number') {
      state.ua.unterstuetzung = gd_grenze(Math.round(gd_zahl(state.ua.unterstuetzung, 0) + w.unterstuetzung), 0, 100);
      teile.push('Unterstützung ' + gd_vz(w.unterstuetzung));
    }
    if (typeof w.ruMoral === 'number' && state.ru && typeof state.ru.moral === 'number') {
      if (typeof ge_moralAendern === 'function') ge_moralAendern(w.ruMoral, op.name);
      else state.ru.moral = gd_grenze(Math.round(state.ru.moral + w.ruMoral), 0, 100);
      teile.push('russische Kriegsmoral ' + gd_vz(w.ruMoral));
    }
  }
  let nwText = '';
  if (gd_nebenwirkungAktiv(op, ziel)) {
    const nw = op.nebenwirkung;
    if (typeof nw.unterstuetzung === 'number') state.ua.unterstuetzung = gd_grenze(Math.round(gd_zahl(state.ua.unterstuetzung, 0) + nw.unterstuetzung), 0, 100);
    nwText = nw.text || '';
  }
  let text = op.name + ort + (erfolg ? ': gelungen. ' + (teile.length ? teile.join(', ') + '.' : '') : ': gescheitert. Die Punkte sind verbraucht.');
  if (nwText) text += ' ' + nwText;
  text = text.trim();
  g.verlauf.push({ runde: state.runde, op: op.id, ziel: ziel, erfolg: erfolg });
  if (g.verlauf.length > gd_REGELN.VERLAUF_MAX) g.verlauf.splice(0, g.verlauf.length - gd_REGELN.VERLAUF_MAX);
  gd_meldung(text, erfolg ? 'gut' : 'schlecht');
  return { ok: true, erfolg: erfolg, text: text };
}

// ---------- Andockstellen ----------
function gd_init() {
  if (!gd_laeuft()) return;
  state.geheim = { punkte: gd_REGELN.PUNKTE_START, benutzt: 0, aufklaerung: {}, verlauf: [], runde: state.runde, naechsteId: 1 };
  if (!Array.isArray(state.effekte)) state.effekte = [];
  gd_sicher();
}

// Rundenbeginn: Punkte gutschreiben (einmal je Runde), Zähler zurücksetzen
function gd_rundenbeginn() {
  if (!gd_sicher()) return;
  const g = state.geheim;
  if (g.runde === state.runde) return;
  g.runde = state.runde;
  g.benutzt = 0;
  // Wirkungen auf das ukrainische Einkommen laufen erst hier ab: nach der Gutschrift (sonst wirkten sie eine Runde zu kurz)
  state.effekte = gd_zaehleEffekte(state.effekte, true);
  g.punkte = gd_grenze(g.punkte + geheimPunkteJeRunde(), 0, gd_REGELN.PUNKTE_MAX);
}

// Rundenende: Laufzeiten aller Effekte und Aufklärungen herunterzählen
// Wirkt der Effekt auf das Einkommen der Ukraine? (wird am Rundenbeginn gutgeschrieben, also dort heruntergezählt)
function gd_uaEinkommen(e) {
  return e !== null && typeof e === 'object' && e.seite === 'ua' && (e.art === 'geld' || e.art === 'rekruten');
}
// Zählt die Laufzeit herunter: uaEinkommen true = nur Effekte auf das ukrainische Einkommen, false = alle anderen
function gd_zaehleEffekte(liste, uaEinkommen) {
  const bleiben = [];
  for (const e of (Array.isArray(liste) ? liste : [])) {
    if (e === null || typeof e !== 'object') continue;
    if (gd_uaEinkommen(e) !== uaEinkommen) { bleiben.push(e); continue; }
    e.rest -= 1;
    if (e.rest > 0) bleiben.push(e);
    else if (typeof logge === 'function') logge('system', 'Wirkung beendet: ' + (e.text || gd_effektText(e)) + '.');
  }
  return bleiben;
}
function gd_rundenende() {
  if (!gd_sicher()) return;
  state.effekte = gd_zaehleEffekte(state.effekte, false);
  const a = state.geheim.aufklaerung;
  for (const id of Object.keys(a)) {
    a[id] -= 1;
    if (a[id] <= 0) delete a[id];
  }
}

// Gefechtsfaktoren: k = { seite, einheiten, ziel, von, ... } (seite = Angreifer bzw. Verteidiger)
function gd_faktor(art, k) {
  if (!gd_laeuft() || !k || typeof k !== 'object' || (art !== 'angriff' && art !== 'verteidigung')) return null;
  const seite = k.seite;
  let von = Array.isArray(k.von) ? k.von : [];
  if (von.length === 0 && Array.isArray(k.einheiten)) {
    von = k.einheiten.map(function (e) { return (e && typeof e === 'object') ? e.region : (typeof einheit === 'function' && einheit(e) ? einheit(e).region : null); });
  }
  let f = 1;
  for (const e of gd_effekteVon(art, seite)) { if (!e.ziel) f *= e.wert; }
  if (art === 'angriff') {
    for (const e of gd_effekteVon('angriffAus', seite)) { if (von.includes(e.ziel)) f *= e.wert; }
  } else {
    for (const e of gd_effekteVon('verteidigungIn', seite)) { if (e.ziel === k.ziel) f *= e.wert; }
  }
  f = gd_grenze(f, gd_REGELN.GEFECHT_FAKTOR_MIN, 1 / gd_REGELN.GEFECHT_FAKTOR_MIN);
  if (Math.abs(f - 1) < 0.005) return null;
  const was = art === 'angriff' ? 'Angriff' : 'Verteidigung';
  const grund = seite === 'ua' && f < 1 ? 'Feindliche Sabotage' : 'Geheimdienst-Operationen';
  return { faktor: f, text: grund + ': ' + was + ' ' + gd_prozentAusFaktor(f) };
}

// benannte Werte: geld, rekruten, raketen, abfang, kiSchwelle, geheimChance, geheimPunkte
function gd_wert(name, seite, wert) {
  if (!gd_laeuft() || typeof wert !== 'number' || !isFinite(wert)) return undefined;
  const summe = function (art) { let s = 0; for (const e of gd_effekteVon(art, seite)) s += e.wert; return s; };
  if (name === 'geld' || name === 'rekruten') {
    const liste = gd_effekteVon(name, seite);
    if (liste.length === 0) return undefined;
    let f = 1;
    for (const e of liste) f *= e.wert;
    f = gd_grenze(f, gd_REGELN.EINKOMMEN_FAKTOR_MIN, 1 / gd_REGELN.EINKOMMEN_FAKTOR_MIN);
    return Math.round(wert * f);
  }
  if (name === 'raketen') { const s = summe('raketen'); return s === 0 ? undefined : Math.max(0, wert + s); }
  if (name === 'abfang') { const s = summe('abfang'); return s === 0 ? undefined : gd_grenze(wert + s, 0, 100); }
  if (name === 'kiSchwelle') { const s = summe('kiSchwelle'); return s === 0 ? undefined : Math.max(0.5, wert + s); }
  if (name === 'geheimChance' && seite === 'ua') return wert + summe('geheimChance') + gd_mittelBonus('geheimChance');
  if (name === 'geheimPunkte' && seite === 'ua') {
    let bonus = gd_mittelBonus('geheimPunkte');
    for (const id of gd_REGELN.PUNKTE_TECHS) { if (gd_techFertig(id)) bonus += 1; }
    return wert + gd_grenze(bonus, 0, gd_REGELN.PUNKTE_BONUS_MAX);
  }
  return undefined;
}

// beim Laden eintragen
if (typeof AUSBAU === 'object' && AUSBAU !== null) {
  AUSBAU.init.push(gd_init);
  AUSBAU.rundenbeginn.push(gd_rundenbeginn);
  AUSBAU.rundenende.push(gd_rundenende);
  AUSBAU.faktor.push(gd_faktor);
  AUSBAU.wert.push(gd_wert);
}
