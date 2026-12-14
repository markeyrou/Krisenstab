// ===== LOGIK: WESTHILFE (reale Systeme anfragen, Lieferung, Wirkungen) – Agent westhilfe, Präfix wh_ =====
// Verändert nur state, fasst kein DOM an. Daten: SYSTEME, WH_REGELN, WH_ARTEN (daten-westhilfe.js).
// state.systeme = { geliefert:[ids], unterwegs:[{ id, runde }], eingetroffen:[ids] }   (eingetroffen = in dieser Runde angekommen)

// --- kleine Hilfen ---
function wh_hat(obj, schluessel) {
  return typeof schluessel === 'string' && obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function wh_zahl(wert, ersatz) {
  return (typeof wert === 'number' && Number.isFinite(wert)) ? wert : ersatz;
}
function wh_vz(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
function wh_prozent(faktor) { return wh_vz(Math.round((faktor - 1) * 100)) + ' %'; }
function wh_runden(n) { return n === 1 ? '1 Runde' : n + ' Runden'; }
const WH_MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function wh_system(id) {
  if (typeof id !== 'string' || typeof SYSTEME === 'undefined' || !Array.isArray(SYSTEME)) return null;
  for (const s of SYSTEME) if (s && s.id === id) return s;
  return null;
}
function wh_laeuft() {
  return state !== null && typeof state === 'object' && !!state.ua && typeof state.regionen === 'object' && state.regionen !== null;
}
// legt state.systeme an bzw. repariert es (z. B. nach Laden eines alten Spielstands)
function wh_sicher() {
  if (!wh_laeuft()) return null;
  let s = state.systeme;
  if (s === null || typeof s !== 'object' || Array.isArray(s)) { s = {}; state.systeme = s; }
  if (!Array.isArray(s.geliefert)) s.geliefert = [];
  if (!Array.isArray(s.unterwegs)) s.unterwegs = [];
  if (!Array.isArray(s.eingetroffen)) s.eingetroffen = [];
  s.geliefert = s.geliefert.filter(function (id, i, alle) { return wh_system(id) !== null && alle.indexOf(id) === i; });
  s.unterwegs = s.unterwegs.filter(function (u) { return u && typeof u === 'object' && wh_system(u.id) !== null && s.geliefert.indexOf(u.id) < 0; })
    .map(function (u) { return { id: u.id, runde: Math.max(1, Math.floor(wh_zahl(u.runde, 1))) }; });
  s.eingetroffen = s.eingetroffen.filter(function (id) { return wh_system(id) !== null; });
  return s;
}
function wh_istGeliefert(id) {
  const s = state && state.systeme;
  return !!s && Array.isArray(s.geliefert) && s.geliefert.indexOf(id) >= 0;
}
function wh_unterwegs(id) {
  const s = state && state.systeme;
  if (!s || !Array.isArray(s.unterwegs)) return null;
  for (const u of s.unterwegs) if (u && u.id === id) return u;
  return null;
}
function wh_gelieferteSysteme() {
  const s = state && state.systeme;
  if (!s || !Array.isArray(s.geliefert)) return [];
  return s.geliefert.map(wh_system).filter(function (x) { return x !== null; });
}

// --- Datum ---
// Aktueller Spielmonat als 'JJJJ-MM' (aus Szenario-Start und Runde)
function wh_monatJetzt() {
  let sz = null;
  if (typeof szenario === 'function') sz = szenario();
  if (!sz && typeof SZENARIEN !== 'undefined' && Array.isArray(SZENARIEN) && state) {
    for (const x of SZENARIEN) if (x && x.id === state.szenarioId) sz = x;
  }
  const jahr = Math.floor(wh_zahl(sz && sz.startJahr, 2022));
  const monat = Math.min(12, Math.max(1, Math.floor(wh_zahl(sz && sz.startMonat, 2))));
  const runde = Math.max(1, Math.floor(wh_zahl(state && state.runde, 1)));
  const index = (monat - 1) + (runde - 1);
  const j = jahr + Math.floor(index / 12), m = (index % 12) + 1;
  return j + '-' + (m < 10 ? '0' : '') + m;
}
// 'JJJJ-MM' → „Juni 2022“
function wh_monatText(jjjjmm) {
  if (typeof jjjjmm !== 'string' || !/^\d{4}-\d{2}$/.test(jjjjmm)) return '';
  const m = parseInt(jjjjmm.slice(5, 7), 10);
  if (m < 1 || m > 12) return '';
  return WH_MONATE[m - 1] + ' ' + jjjjmm.slice(0, 4);
}

// --- Lieferort: Lwiw, sonst die westlichste ukrainisch kontrollierte Region der Ukraine ---
function wh_lieferRegion() {
  if (!wh_laeuft()) return null;
  const haelt = function (id) {
    return wh_hat(REGIONEN, id) && wh_hat(state.regionen, id) && REGIONEN[id].land === 'ua' && state.regionen[id].kontrolle === 'ua';
  };
  if (haelt(WH_REGELN.LIEFER_REGION)) return WH_REGELN.LIEFER_REGION;
  let beste = null, besteX = Infinity;
  if (typeof GEO !== 'undefined' && GEO && GEO.regionen && typeof GEO.regionen === 'object') {
    for (const id of REGION_IDS) {
      if (!haelt(id) || !wh_hat(GEO.regionen, id)) continue;
      const m = GEO.regionen[id].mitte;
      const x = Array.isArray(m) ? wh_zahl(m[0], Infinity) : Infinity;
      if (x < besteX) { besteX = x; beste = id; }
    }
  }
  if (beste !== null) return beste;
  for (const id of WH_REGELN.WESTEN) if (haelt(id)) return id;
  for (const id of REGION_IDS) if (haelt(id)) return id;
  return null;
}

// --- Wirkungstexte für die Anzeige ---
function wh_wirkungText(id) {
  const s = wh_system(id);
  if (!s || !s.wirkung) return [];
  const w = s.wirkung, teile = [];
  if (wh_zahl(w.abfang, 0) > 0) teile.push('Abfangchance gegen Raketen und Drohnen +' + w.abfang + ' Prozentpunkte');
  if (w.uaAngriff && wh_zahl(w.uaAngriff.faktor, 1) !== 1) {
    const zusatz = w.uaAngriff.braucht === 'art' ? ' mit Artillerie' : (w.uaAngriff.braucht === 'pz' ? ' mit Panzern' : '');
    teile.push('eigene Angriffe' + zusatz + ' ' + wh_prozent(w.uaAngriff.faktor));
  }
  if (w.ruAngriff && wh_zahl(w.ruAngriff.faktor, 1) !== 1) {
    teile.push((w.ruAngriff.nurPanzer ? 'russische Panzerangriffe ' : 'russische Angriffe ') + wh_prozent(w.ruAngriff.faktor));
  }
  if (wh_zahl(w.ruGeld, 1) !== 1) teile.push('Russlands Einkommen ' + wh_prozent(w.ruGeld));
  if (w.einheit && wh_hat(TYPEN, w.einheit.typ)) teile.push('neue ' + TYPEN[w.einheit.typ].name + '-Einheit, Stärke ' + w.einheit.staerke);
  if (Array.isArray(w.schaltetFrei) && w.schaltetFrei.length > 0) teile.push('schaltet Geheimdienst-Operationen frei');
  return teile;
}

// --- Schnittstelle ---
// → { zustand:'geliefert'|'unterwegs'|'anfragbar'|'zuFrueh'|'zuWenig', grund, erlaubt, kosten, ab, rest }
function systemStatus(id) {
  const s = wh_system(id);
  if (!s) return { zustand: 'zuFrueh', grund: 'Dieses System gibt es nicht.', erlaubt: false, kosten: 0, ab: '', rest: 0 };
  const ab = wh_monatText(s.fruehestens);
  const basis = { kosten: s.kosten, ab: ab, rest: 0 };
  function antwort(zustand, grund, erlaubt, rest) {
    return { zustand: zustand, grund: grund, erlaubt: erlaubt, kosten: basis.kosten, ab: basis.ab, rest: rest || 0 };
  }
  if (!wh_laeuft()) return antwort('zuFrueh', 'Es läuft kein Spiel.', false);
  if (wh_istGeliefert(id)) return antwort('geliefert', s.name + ' ist im Einsatz.', false);
  const u = wh_unterwegs(id);
  if (u) {
    const rest = Math.max(0, u.runde - wh_zahl(state.runde, 1));
    return antwort('unterwegs', s.name + ' ist unterwegs und trifft ' + (rest <= 1 ? 'nächste Runde' : 'in ' + wh_runden(rest)) + ' ein.', false, rest);
  }
  if (wh_monatJetzt() < s.fruehestens) {
    return antwort('zuFrueh', 'Frühestens ab ' + ab + '. So früh haben die Partner ' + s.name + ' in der Realität nicht geliefert.', false);
  }
  const unt = wh_zahl(state.ua.unterstuetzung, 0);
  if (unt < s.abUnterstuetzung) {
    return antwort('zuWenig', 'Dafür brauchst du mindestens ' + s.abUnterstuetzung + ' Unterstützung. Du hast ' + Math.round(unt) + '.', false);
  }
  if (state.ergebnis) return antwort('anfragbar', 'Das Spiel ist beendet.', false);
  if (state.phase !== 'spieler') return antwort('anfragbar', 'Anfragen sind nur in deinem Zug möglich.', false);
  if (state.ua.diploFrei !== true) {
    return antwort('anfragbar', 'Du hast in dieser Runde schon mit den Partnern verhandelt. Nächste Runde geht es wieder.', false);
  }
  return antwort('anfragbar', 'Anfrage möglich: kostet ' + s.kosten + ' Unterstützung, Lieferung in ' + wh_runden(s.lieferzeit) + '.', true);
}

// Fragt ein System an: verbraucht die Diplomatie-Aktion der Runde und Unterstützung → { ok, text }
function systemAnfragen(id) {
  const st = systemStatus(id);
  if (!st.erlaubt) {
    if (wh_laeuft()) state.meldung = { text: st.grund, art: 'schlecht' };
    return { ok: false, text: st.grund };
  }
  const s = wh_system(id);
  const sys = wh_sicher();
  const lieferzeit = Math.min(2, Math.max(1, Math.floor(wh_zahl(s.lieferzeit, 1))));
  const ankunft = wh_zahl(state.runde, 1) + lieferzeit;
  sys.unterwegs.push({ id: s.id, runde: ankunft });
  // Panzer kommen als Einheit über die Bauwarteschlange (wirtschaft.js liefert aus und weicht bei Bedarf aus)
  const e = s.wirkung && s.wirkung.einheit;
  let ort = null;
  if (e && wh_hat(TYPEN, e.typ)) {
    ort = wh_lieferRegion() || WH_REGELN.LIEFER_REGION;
    if (!Array.isArray(state.bau)) state.bau = [];
    state.bau.push({ seite: 'ua', art: 'einheit', typ: e.typ, region: ort, fertigRunde: ankunft, name: e.name,
      staerke: Math.max(1, Math.min(REGELN.STAERKE_MAX, Math.floor(wh_zahl(e.staerke, REGELN.STAERKE_NEU)))) });
  }
  const alt = Math.max(0, Math.min(100, wh_zahl(state.ua.unterstuetzung, 0)));
  const neu = Math.max(0, Math.min(100, alt - s.kosten));
  state.ua.unterstuetzung = neu;
  state.ua.diploFrei = false;
  const geber = Array.isArray(s.geber) ? s.geber.filter(function (g) { return g !== 'weitere'; }).slice(0, 2) : [];
  let text = 'Zusage erhalten: ' + s.name + (geber.length > 0 ? ' (aus ' + geber.map(geberAus).join(' und ') + ')' : '') + '. Ankunft '
    + (lieferzeit === 1 ? 'nächste Runde' : 'in ' + wh_runden(lieferzeit));
  if (ort !== null && wh_hat(REGIONEN, ort)) text += ' in ' + REGIONEN[ort].name;
  text += '. Unterstützung ' + wh_vz(neu - alt) + '.';
  state.meldung = { text: text, art: 'gut' };
  if (typeof logge === 'function') logge('spieler', text);
  return { ok: true, text: text };
}

// Liste der gelieferten System-ids (Kopie)
function systemeGeliefert() {
  const s = state && state.systeme;
  return (s && Array.isArray(s.geliefert)) ? s.geliefert.slice() : [];
}

// Ist eine Freischaltung (z. B. 'op:flugplatz') durch ein geliefertes System erfüllt?
function wh_freigeschaltet(schluessel) {
  if (typeof schluessel !== 'string') return false;
  return wh_gelieferteSysteme().some(function (s) {
    return s.wirkung && Array.isArray(s.wirkung.schaltetFrei) && s.wirkung.schaltetFrei.indexOf(schluessel) >= 0;
  });
}
// Summe der Abfang-Prozentpunkte aller gelieferten Systeme
function wh_abfangBonus() {
  let b = 0;
  for (const s of wh_gelieferteSysteme()) b += Math.max(0, wh_zahl(s.wirkung && s.wirkung.abfang, 0));
  return b;
}
// Für die Oberfläche: alle Systeme samt Status und Wirkungstexten, nach Liefermonat sortiert
function wh_liste() {
  if (typeof SYSTEME === 'undefined' || !Array.isArray(SYSTEME)) return [];
  return SYSTEME.slice().sort(function (a, b) { return a.fruehestens < b.fruehestens ? -1 : (a.fruehestens > b.fruehestens ? 1 : 0); })
    .map(function (s) {
      return { id: s.id, name: s.name, art: s.art, artName: wh_hat(WH_ARTEN, s.art) ? WH_ARTEN[s.art].name : s.art,
        geber: s.geber.slice(), ab: wh_monatText(s.fruehestens), text: s.text, wirkung: wh_wirkungText(s.id), status: systemStatus(s.id) };
    });
}

// --- Andockstellen (AUSBAU) ---
function wh_init() { wh_sicher(); }

// Rundenbeginn des Spielers: fällige Lieferungen kommen an
function wh_rundenbeginn() {
  const sys = wh_sicher();
  if (!sys) return [];
  const jetzt = wh_zahl(state.runde, 1);
  const angekommen = [], bleibt = [];
  for (const u of sys.unterwegs) {
    if (u.runde <= jetzt) angekommen.push(u.id); else bleibt.push(u);
  }
  sys.unterwegs = bleibt;
  sys.eingetroffen = [];
  for (const id of angekommen) {
    if (sys.geliefert.indexOf(id) < 0) sys.geliefert.push(id);
    sys.eingetroffen.push(id);
    const s = wh_system(id);
    const w = wh_wirkungText(id).filter(function (t) { return t.indexOf('Neue ') !== 0; });
    const text = s.name + ' ist eingetroffen' + (w.length > 0 ? ': ' + w.join(', ') : '') + '.';
    if (typeof logge === 'function') logge('system', text);
  }
  return angekommen;
}

// Einheiten aus k.einheiten (ids oder Objekte) auflösen
function wh_einheiten(liste) {
  if (!Array.isArray(liste) || !wh_laeuft() || !Array.isArray(state.einheiten)) return [];
  const aus = [];
  for (const x of liste) {
    let e = null;
    if (typeof x === 'string') { for (const y of state.einheiten) if (y && y.id === x) { e = y; break; } }
    else if (x && typeof x === 'object') e = x;
    if (e && wh_hat(TYPEN, e.typ)) aus.push(e);
  }
  return aus;
}

// Faktor im Gefecht: nur für art 'angriff' (k.seite = angreifende Seite)
function wh_faktor(art, k) {
  if (art !== 'angriff' || !k || typeof k !== 'object') return null;
  const geliefert = wh_gelieferteSysteme();
  if (geliefert.length === 0) return null;
  const einheiten = wh_einheiten(k.einheiten);
  const seite = (k.seite === 'ua' || k.seite === 'ru') ? k.seite : (einheiten.length > 0 ? einheiten[0].seite : null);
  let f = 1; const namen = [];
  if (seite === 'ua') {
    const typen = einheiten.map(function (e) { return e.typ; });
    for (const s of geliefert) {
      const w = s.wirkung && s.wirkung.uaAngriff;
      if (!w || wh_zahl(w.faktor, 1) === 1) continue;
      if (w.braucht && typen.indexOf(w.braucht) < 0) continue;
      f *= w.faktor; namen.push(s.name);
    }
  } else if (seite === 'ru') {
    let gesamt = 0, panzer = 0;
    for (const e of einheiten) { const st = Math.max(0, wh_zahl(e.staerke, 0)); gesamt += st; if (e.typ === 'pz') panzer += st; }
    const anteil = gesamt > 0 ? panzer / gesamt : 0;
    for (const s of geliefert) {
      const w = s.wirkung && s.wirkung.ruAngriff;
      if (!w || wh_zahl(w.faktor, 1) === 1) continue;
      const fs = w.nurPanzer ? 1 - (1 - w.faktor) * anteil : w.faktor;
      if (fs === 1) continue;
      f *= fs; namen.push(s.name);
    }
  } else return null;
  if (namen.length === 0 || Math.abs(f - 1) < 0.005) return null;
  f = Math.round(f * 1000) / 1000;
  return { faktor: f, text: 'Westliche Systeme (' + namen.join(', ') + '): Angriff ' + wh_prozent(f) };
}

// Benannte Werte: 'abfang' (Seite ua) und 'geld' (Seite ru)
function wh_wert(name, seite, wert) {
  if (typeof wert !== 'number' || !Number.isFinite(wert)) return undefined;
  if (name === 'abfang' && seite !== 'ru') {
    const b = wh_abfangBonus();
    if (b <= 0) return undefined;
    return Math.max(wert, Math.min(WH_REGELN.ABFANG_MAX, wert + b));
  }
  if (name === 'geld' && seite === 'ru' && wert > 0) {
    let f = 1;
    for (const s of wh_gelieferteSysteme()) f *= wh_zahl(s.wirkung && s.wirkung.ruGeld, 1);
    if (f === 1) return undefined;
    return Math.round(wert * f);
  }
  return undefined;
}

if (typeof AUSBAU !== 'undefined' && AUSBAU) {
  AUSBAU.init.push(wh_init);
  AUSBAU.rundenbeginn.push(wh_rundenbeginn);
  AUSBAU.faktor.push(wh_faktor);
  AUSBAU.wert.push(wh_wert);
}
