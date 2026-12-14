// ===== LOGIK: DIPLOMATIE (Hilfe des Westens, 1 Aktion je Runde) – Agent wirtschaft, Präfix dip_ =====
// Verändert nur state. Zahlen aus DIPLO_AKTIONEN und REGELN.

function dip_hat(obj, schluessel) {
  return typeof schluessel === 'string' && obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function dip_zahl(wert, ersatz) {
  return (typeof wert === 'number' && Number.isFinite(wert)) ? wert : ersatz;
}
function dip_vz(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
function dip_aktion(id) {
  if (typeof id !== 'string') return null;
  for (const a of DIPLO_AKTIONEN) if (a.id === id) return a;
  return null;
}
function dip_haeltHauptstadt() {
  const h = REGELN.HAUPTSTADT;
  return dip_hat(state.regionen, h) && state.regionen[h].kontrolle === 'ua';
}
function dip_runden(n) { return n === 1 ? '1 Runde' : n + ' Runden'; }

// Unterstützung im Bereich 0–100 ändern; gibt die tatsächliche Änderung zurück
function dip_aendereUnterstuetzung(d) {
  const alt = Math.max(0, Math.min(100, dip_zahl(state.ua.unterstuetzung, 0)));
  const neu = Math.max(0, Math.min(100, alt + dip_zahl(d, 0)));
  state.ua.unterstuetzung = neu;
  return neu - alt;
}

// Zufälliger Partner als Satzanfang samt Verbform; ohne Partnerliste „Ein Partner“
function dip_partner() {
  const ersatz = { text: 'Ein Partner', plural: false };
  if (typeof PARTNER === 'undefined' || !Array.isArray(PARTNER) || PARTNER.length === 0) return ersatz;
  const p = rngWahl(PARTNER);
  if (typeof p === 'string' && p) return { text: p, plural: false };
  if (p && typeof p === 'object') {
    const text = (typeof p.mitArtikel === 'string' && p.mitArtikel) ? p.mitArtikel : p.name;
    if (typeof text === 'string' && text) return { text: text, plural: p.plural === true };
  }
  return ersatz;
}

// Darf die Aktion jetzt gewählt werden? → { erlaubt, grund }
function diploStatus(aktionId) {
  const a = dip_aktion(aktionId);
  if (!a) return { erlaubt: false, grund: 'Diese Aktion gibt es nicht.' };
  if (!state || !state.ua || !state.ru) return { erlaubt: false, grund: 'Es läuft kein Spiel.' };
  if (state.ergebnis) return { erlaubt: false, grund: 'Das Spiel ist beendet.' };
  if (state.phase !== 'spieler') return { erlaubt: false, grund: 'Diplomatie ist nur in deinem Zug möglich.' };
  if (state.ua.diploFrei !== true) return { erlaubt: false, grund: 'Du hast in dieser Runde schon mit den Partnern verhandelt. Nächste Runde geht es wieder.' };
  const u = dip_zahl(state.ua.unterstuetzung, 0);
  if (u < a.ab) return { erlaubt: false, grund: 'Dafür brauchst du mindestens ' + a.ab + ' Unterstützung. Du hast ' + u + '.' };
  if (a.id === 'rede' && !dip_haeltHauptstadt()) {
    return { erlaubt: false, grund: 'Ohne ' + REGIONEN[REGELN.HAUPTSTADT].name + ' findet deine Rede kein Gehör. Befreie zuerst die Hauptstadt.' };
  }
  if (a.id === 'sanktionen' && dip_zahl(state.ru.sanktionenRest, 0) > 0) {
    return { erlaubt: false, grund: 'Die Sanktionen wirken bereits, noch ' + dip_runden(state.ru.sanktionenRest) + '.' };
  }
  return { erlaubt: true, grund: '' };
}

// Führt die Aktion aus → { ok, text }; setzt state.meldung, loggt, verbraucht die Diplomatie-Aktion der Runde
function diploAktion(aktionId) {
  const status = diploStatus(aktionId);
  if (!status.erlaubt) {
    if (state) state.meldung = { text: status.grund, art: 'schlecht' };
    return { ok: false, text: status.grund };
  }
  const a = dip_aktion(aktionId);
  const p = dip_partner();
  let text = '';
  if (a.id === 'rede') {
    text = p.text + (p.plural ? ' sagen' : ' sagt') + ' nach deiner Rede weitere Hilfe zu.';
  } else if (a.id === 'geld') {
    state.ua.geld = Math.max(0, dip_zahl(state.ua.geld, 0) + a.geld);
    text = p.text + (p.plural ? ' überweisen' : ' überweist') + ' Finanzhilfe: ' + dip_vz(a.geld) + ' Geld.';
  } else if (a.id === 'waffen') {
    // Panzer oder Artillerie, Lieferung zum nächsten Rundenbeginn (wirtschaft.js weicht bei Bedarf aus)
    const typ = rngWahl(['pz', 'art']);
    const ziel = REGELN.WAFFEN_REGION;
    // freier Name: weder unter den Einheiten noch unter den Bestellungen vergeben
    const wort = typ === 'pz' ? '. Panzerbrigade' : '. Artilleriebrigade';
    const belegt = {};
    for (const e of state.einheiten) { if (e && typeof e.name === 'string') belegt[e.name] = true; }
    for (const b of state.bau) { if (b && typeof b.name === 'string') belegt[b.name] = true; }
    let nr = 100 + dip_zahl(state.naechsteNr, 1);
    for (let schutz = 0; schutz < 5000 && dip_hat(belegt, nr + wort); schutz++) nr += 1;
    const name = nr + wort;
    state.bau.push({ seite: 'ua', art: 'einheit', typ: typ, region: ziel, fertigRunde: state.runde + 1, name: name, staerke: a.staerke });
    const gehalten = dip_hat(state.regionen, ziel) && state.regionen[ziel].kontrolle === 'ua';
    text = p.text + (p.plural ? ' liefern' : ' liefert') + ' eine ' + TYPEN[typ].name + '-Einheit. Sie trifft nächste Runde '
      + (gehalten ? 'in ' + REGIONEN[ziel].name : 'im Westen') + ' ein.';
  } else if (a.id === 'sanktionen') {
    state.ru.sanktionenRest = a.runden;
    text = p.text + (p.plural ? ' setzen' : ' setzt') + ' schärfere Sanktionen durch: Russlands Einkommen sinkt '
      + dip_runden(a.runden) + ' lang um ' + Math.round((1 - a.ruFaktor) * 100) + ' %.';
  }
  const d = dip_aendereUnterstuetzung(a.unterstuetzung);
  if (d !== 0) text += ' Unterstützung ' + dip_vz(d) + '.';
  state.ua.diploFrei = false;
  state.meldung = { text: text, art: 'gut' };
  logge('spieler', text);
  return { ok: true, text: text };
}

// Unterstützung am Rundenende (Bauplan C4). Liest state.rundenMerker.
// Rückgabe (für Anzeige und Tests): { delta, teile:[{ text, wert }] }
function diplomatie_rundenende() {
  if (!state || !state.ua) return { delta: 0, teile: [] };
  const m = (state.rundenMerker && typeof state.rundenMerker === 'object') ? state.rundenMerker : {};
  const teile = [];
  if (state.runde <= REGELN.UNTERSTUETZUNG_FRUEH_BIS) {
    teile.push({ text: 'Welle der Solidarität', wert: REGELN.UNTERSTUETZUNG_FRUEH });
  }
  if (state.runde >= REGELN.UNTERSTUETZUNG_MUEDE_AB) {
    teile.push({ text: 'Aufmerksamkeit lässt nach', wert: REGELN.UNTERSTUETZUNG_MUEDE });
  }
  // befreit: nur ukrainische Regionen zählen
  const befreit = (Array.isArray(m.befreit) ? m.befreit : []).filter(function (id) {
    return dip_hat(REGIONEN, id) && REGIONEN[id].land === 'ua';
  }).length;
  if (befreit > 0) {
    teile.push({ text: (befreit === 1 ? '1 Region befreit' : befreit + ' Regionen befreit'), wert: befreit * REGELN.UNTERSTUETZUNG_BEFREIT });
  }
  if (Array.isArray(m.verloren) && m.verloren.indexOf(REGELN.HAUPTSTADT) >= 0) {
    teile.push({ text: REGIONEN[REGELN.HAUPTSTADT].name + ' ist gefallen', wert: REGELN.UNTERSTUETZUNG_KYJIW_FAELLT });
  }
  const fremd = Array.isArray(m.fremdErobert) ? m.fremdErobert.length : Math.max(0, Math.floor(dip_zahl(m.fremdErobert, 0)));
  if (fremd > 0) {
    teile.push({ text: 'Vorstoß auf fremdes Staatsgebiet', wert: fremd * REGELN.UNTERSTUETZUNG_FREMDGEBIET });
  }
  let summe = 0;
  for (const t of teile) summe += t.wert;
  const delta = dip_aendereUnterstuetzung(summe);
  if (delta !== 0) {
    const text = 'Unterstützung des Westens ' + dip_vz(delta) + ': '
      + teile.map(function (t) { return t.text + ' (' + dip_vz(t.wert) + ')'; }).join(', ') + '.';
    const b = state.bericht;
    if (b && b.runde === state.runde && Array.isArray(b.zeilen)) b.zeilen.push({ art: delta > 0 ? 'gut' : 'schlecht', text: text });
    logge('system', text);
  }
  return { delta: delta, teile: teile };
}
