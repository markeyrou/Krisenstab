// ===== UI-STATISTIK (Agent ui-statistik, Präfix uistatistik_): Dialog 'statistik' und Debug-Fenster (Strg+Umschalt+D) =====
// Liest state nur. Flüchtiges (Filter, gemessene Breite, laufende Simulation) liegt in UI.sicht.uistatistik.

const uistatistik_FILTER = [
  { id: 'alle', text: 'Alle' },
  { id: 'spieler', text: 'Deine Züge' },
  { id: 'gegner', text: 'Gegner' },
  { id: 'ereignis', text: 'Ereignisse' },
  { id: 'system', text: 'Allgemein' }
];
const uistatistik_STUFEN = ['leicht', 'normal', 'schwer'];
const uistatistik_SIM_ANZAHL = 100;
const uistatistik_LOG_ANZAHL = 30;

function uistatistik_sicht() {
  if (!UI.sicht.uistatistik) {
    UI.sicht.uistatistik = { filter: 'alle', breite: 0, messungGeplant: false, test: null, sim: null, simStufe: '', simSzenario: '' };
  }
  return UI.sicht.uistatistik;
}
function uistatistik_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function uistatistik_zahl(x) { return typeof x === 'number' && isFinite(x) ? x : 0; }
function uistatistik_rem() {
  try { const r = parseFloat(window.getComputedStyle(document.documentElement).fontSize); return r > 0 ? r : 18; } catch (e) { return 18; }
}
// eine Nachkommastelle mit Komma und echtem Minus
function uistatistik_komma(x) { return String(Math.round(uistatistik_zahl(x) * 10) / 10).replace('.', ',').replace('-', '−'); }

// ---------- Kurven ----------
// Schätzung der Innenbreite des Dialogs; wird nach dem Zeichnen gemessen und nachgeführt
function uistatistik_breite() {
  const s = uistatistik_sicht();
  if (s.breite > 0) return s.breite;
  const rem = uistatistik_rem();
  const vw = window.innerWidth || 800;
  if (vw <= 640) return Math.max(240, vw - 2 * rem);
  return Math.max(240, Math.min(48 * rem, vw - 2 * rem) - 3 * rem - 2);
}
function uistatistik_planeMessung() {
  const s = uistatistik_sicht();
  if (s.messungGeplant || typeof window.requestAnimationFrame !== 'function') return;
  s.messungGeplant = true;
  window.requestAnimationFrame(function () {
    s.messungGeplant = false;
    const el = document.querySelector('.ks-stat-kurven');
    if (!el) return;
    const w = Math.floor(el.clientWidth);
    if (w > 100 && Math.abs(w - s.breite) > 3) { s.breite = w; render(); }
  });
}

// „schöne“ Obergrenze und Schrittweite für die senkrechte Achse (höchstens 4 Abschnitte)
function uistatistik_achse(max) {
  if (max <= 0) return { max: 4, schritt: 1 };
  const roh = max / 4, p = Math.pow(10, Math.floor(Math.log10(roh)));
  const faktoren = [1, 2, 2.5, 5, 10];
  let schritt = p * 10;
  for (let i = 0; i < faktoren.length; i++) { if (faktoren[i] * p >= roh) { schritt = faktoren[i] * p; break; } }
  if (schritt < 1) schritt = 1;
  return { max: Math.ceil(max / schritt) * schritt, schritt: schritt };
}

const uistatistik_MUSTER = { voll: '', strich: '11 6', punkt: '1 6' };

function uistatistik_linienMuster(reihe) {
  return '<svg class="ks-stat-muster" width="44" height="14" viewBox="0 0 44 14" aria-hidden="true">' +
    '<line x1="3" y1="7" x2="41" y2="7" class="ks-stat-linie ks-stat-r-' + reihe.farbe + '"' +
    (uistatistik_MUSTER[reihe.muster] ? ' stroke-dasharray="' + uistatistik_MUSTER[reihe.muster] + '"' : '') + '/></svg>';
}

// cfg: { titel, text, reihen:[{name, feld, farbe:'ua'|'ru'|'hell', muster:'voll'|'strich'|'punkt'}], max (fest) oder null }
function uistatistik_kurve(cfg, verlauf) {
  const rem = uistatistik_rem();
  const W = Math.round(uistatistik_breite());
  const H = Math.round(rem * 12.5);
  const links = Math.round(rem * 2.8), rechts = Math.round(rem * 2.8), oben = Math.round(rem * 0.9), unten = Math.round(rem * 2.9);
  const pw = Math.max(40, W - links - rechts), ph = H - oben - unten;
  const n = verlauf.length;
  let datenMax = 0;
  verlauf.forEach(function (v) { cfg.reihen.forEach(function (r) { datenMax = Math.max(datenMax, uistatistik_zahl(v[r.feld])); }); });
  const achse = cfg.max ? { max: cfg.max, schritt: cfg.schritt || cfg.max / 4 } : uistatistik_achse(datenMax * 1.05);
  const r0 = n ? uistatistik_zahl(verlauf[0].runde) : 1, rN = n ? uistatistik_zahl(verlauf[n - 1].runde) : 1;
  const xVon = function (runde) { return rN === r0 ? links + pw / 2 : links + (runde - r0) / (rN - r0) * pw; };
  const yVon = function (wert) { return oben + ph - Math.max(0, Math.min(1, wert / achse.max)) * ph; };
  let svg = '';
  // Gitter + senkrechte Beschriftung
  for (let w = 0; w <= achse.max + 1e-9; w += achse.schritt) {
    const y = Math.round(yVon(w)) + 0.5;
    svg += '<line class="ks-stat-gitter' + (w === 0 ? ' ks-stat-grundlinie' : '') + '" x1="' + links + '" x2="' + (links + pw) + '" y1="' + y + '" y2="' + y + '"/>';
    svg += '<text class="ks-stat-achse" x="' + (links - rem * 0.4) + '" y="' + y + '" text-anchor="end" dominant-baseline="middle">' + uiZahl(w) + '</text>';
  }
  // waagerechte Beschriftung: Runden, so dünn, dass nichts überlappt
  const platz = rem * 2.6;
  const maxMarken = Math.max(1, Math.floor(pw / platz));
  const schrittR = Math.max(1, Math.ceil((rN - r0 + 1) / maxMarken));
  const xBeschr = [];
  for (let r = r0; r <= rN; r += schrittR) xBeschr.push(r);
  if (xBeschr.length && xBeschr[xBeschr.length - 1] !== rN && xVon(rN) - xVon(xBeschr[xBeschr.length - 1]) >= platz) xBeschr.push(rN);
  xBeschr.forEach(function (r) {
    svg += '<text class="ks-stat-achse" x="' + xVon(r) + '" y="' + (oben + ph + rem * 1.25) + '" text-anchor="middle">' + uiZahl(r) + '</text>';
  });
  svg += '<text class="ks-stat-achse ks-stat-achsentitel" x="' + (links + pw / 2) + '" y="' + (H - rem * 0.2) + '" text-anchor="middle">Runde</text>';
  // Linien
  const enden = [];
  cfg.reihen.forEach(function (r) {
    const punkte = verlauf.map(function (v) { return xVon(uistatistik_zahl(v.runde)).toFixed(1) + ',' + yVon(uistatistik_zahl(v[r.feld])).toFixed(1); });
    const muster = uistatistik_MUSTER[r.muster] ? ' stroke-dasharray="' + uistatistik_MUSTER[r.muster] + '"' : '';
    if (n > 1) svg += '<polyline class="ks-stat-linie ks-stat-r-' + r.farbe + '"' + muster + ' points="' + punkte.join(' ') + '"/>';
    const letzter = verlauf[n - 1], wert = uistatistik_zahl(letzter[r.feld]);
    svg += '<circle class="ks-stat-punkt ks-stat-r-' + r.farbe + '" cx="' + xVon(uistatistik_zahl(letzter.runde)).toFixed(1) + '" cy="' + yVon(wert).toFixed(1) + '" r="5"/>';
    enden.push({ y: yVon(wert), wert: wert });
  });
  // Endwerte direkt an der Linie, auseinandergeschoben
  const sortiert = enden.slice().sort(function (a, b) { return a.y - b.y; });
  for (let i = 1; i < sortiert.length; i++) { if (sortiert[i].y - sortiert[i - 1].y < rem * 1.1) sortiert[i].y = sortiert[i - 1].y + rem * 1.1; }
  sortiert.forEach(function (e) {
    svg += '<text class="ks-stat-endwert" x="' + (links + pw + rem * 0.5) + '" y="' + e.y.toFixed(1) + '" dominant-baseline="middle">' + uiZahl(e.wert) + '</text>';
  });
  // Hover-Spalten je Runde mit Werten als Tooltip
  const spalte = n > 1 ? pw / (rN - r0) : pw;
  verlauf.forEach(function (v) {
    const x = xVon(uistatistik_zahl(v.runde));
    const tip = 'Runde ' + uiZahl(v.runde) + (typeof datumText === 'function' ? ' · ' + datumText(v.runde) : '') + '\n' +
      cfg.reihen.map(function (r) { return r.name + ': ' + uiZahl(v[r.feld]); }).join('\n');
    svg += '<g class="ks-stat-spalte"><rect x="' + (x - spalte / 2).toFixed(1) + '" y="' + oben + '" width="' + Math.max(8, spalte).toFixed(1) + '" height="' + ph + '"/>' +
      '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + oben + '" y2="' + (oben + ph) + '"/><title>' + uiEsc(tip) + '</title></g>';
  });
  const legende = cfg.reihen.length > 1
    ? '<div class="ks-stat-legende">' + cfg.reihen.map(function (r) { return '<span class="ks-stat-legende-eintrag">' + uistatistik_linienMuster(r) + uiEsc(r.name) + '</span>'; }).join('') + '</div>'
    : '';
  const sr = cfg.titel + ': ' + cfg.reihen.map(function (r) { return r.name + ' zuletzt ' + uiZahl(verlauf[n - 1][r.feld]); }).join(', ') + '.';
  return '<figure class="ks-stat-figur">' +
    '<figcaption><span class="ks-stat-kurventitel">' + uiEsc(cfg.titel) + '</span>' + (cfg.text ? ' <span class="ks-leise">' + uiEsc(cfg.text) + '</span>' : '') + '</figcaption>' +
    legende +
    '<svg class="ks-stat-svg" role="img" aria-label="' + uiEsc(sr) + '" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + svg + '</svg>' +
    '</figure>';
}

function uistatistik_uaRegionenGesamt() {
  if (typeof REGION_IDS === 'undefined' || typeof REGIONEN === 'undefined') return 25;
  return REGION_IDS.filter(function (id) { return uistatistik_hat(REGIONEN, id) && REGIONEN[id].land === 'ua'; }).length || 25;
}

function uistatistik_kurvenHtml() {
  const verlauf = (state && Array.isArray(state.verlauf)) ? state.verlauf.filter(function (v) { return v && typeof v === 'object'; }) : [];
  if (verlauf.length === 0) {
    return '<div class="ks-stat-kurven"><p class="ks-kachel ks-stat-leer">Die Kurven erscheinen nach der ersten Runde. Beende eine Runde, dann siehst du hier den Verlauf.</p></div>';
  }
  const gesamt = uistatistik_uaRegionenGesamt();
  uistatistik_planeMessung();
  return '<div class="ks-stat-kurven">' +
    uistatistik_kurve({ titel: 'Gehaltene Regionen', text: 'von ' + gesamt + ' ukrainischen', max: gesamt, schritt: gesamt % 5 === 0 ? 5 : Math.ceil(gesamt / 5),
      reihen: [{ name: 'Regionen', feld: 'regionenUa', farbe: 'ua', muster: 'voll' }] }, verlauf) +
    uistatistik_kurve({ titel: 'Moral und Unterstützung', text: 'jeweils 0 bis 100', max: 100, schritt: 25,
      reihen: [{ name: 'Moral', feld: 'moral', farbe: 'hell', muster: 'voll' }, { name: 'Unterstützung des Westens', feld: 'unterstuetzung', farbe: 'ua', muster: 'strich' }] }, verlauf) +
    uistatistik_kurve({ titel: 'Truppenstärke', text: 'Summe der Stärke aller Einheiten', max: null,
      reihen: [{ name: 'Ukraine', feld: 'staerkeUa', farbe: 'ua', muster: 'voll' }, { name: 'Russland', feld: 'staerkeRu', farbe: 'ru', muster: 'strich' }] }, verlauf) +
    '</div>';
}

// ---------- Kacheln und Protokoll ----------
function uistatistik_kacheln() {
  const z = (state && state.zaehler && typeof state.zaehler === 'object') ? state.zaehler : {};
  const regionen = typeof anzahlUaRegionen === 'function' && state && state.regionen ? anzahlUaRegionen() : 0;
  const k = function (zahl, wort, haupt) {
    return '<div class="ks-kachel ks-stat-kachel' + (haupt ? ' ks-stat-kachel-haupt' : '') + '"><span class="ks-zahl-gross">' + zahl + '</span><span class="ks-stat-wort">' + uiEsc(wort) + '</span></div>';
  };
  return '<div class="ks-stat-kacheln">' +
    k(uiZahl(regionen) + '<span class="ks-stat-von"> von ' + uistatistik_uaRegionenGesamt() + '</span>', 'Regionen gehalten', true) +
    k(uiZahl(z.gefechteGewonnen), 'Gefechte gewonnen', true) +
    k(uiZahl(z.abgewehrt), 'Angriffe abgewehrt', true) +
    k(uiZahl(z.befreit), 'Regionen befreit', true) +
    k(uiZahl(z.gefechteVerloren), 'Gefechte verloren', false) +
    k(uiZahl(z.verloren), 'Regionen verloren', false) +
    k(uiZahl(z.einheitenVerloren), 'Eigene Einheiten aufgelöst', false) +
    k(uiZahl(z.einheitenZerschlagen), 'Gegnerische Einheiten aufgelöst', false) +
    '</div>';
}

const uistatistik_ART_CHIP = {
  spieler: { klasse: 'ks-chip-ua', text: 'Du' },
  gegner: { klasse: 'ks-chip-ru', text: 'Gegner' },
  ereignis: { klasse: 'ks-chip-leer', text: 'Ereignis' },
  system: { klasse: 'ks-chip-leer', text: 'Allgemein' }
};

function uistatistik_protokoll() {
  const s = uistatistik_sicht();
  const log = (state && Array.isArray(state.log)) ? state.log.filter(function (e) { return e && typeof e.text === 'string'; }) : [];
  const anzahl = {};
  log.forEach(function (e) { anzahl[e.art] = (anzahl[e.art] || 0) + 1; });
  const knoepfe = uistatistik_FILTER.map(function (f) {
    const n = f.id === 'alle' ? log.length : (anzahl[f.id] || 0);
    return '<button type="button" data-akt="uistatistik-filter" data-filter="' + f.id + '" aria-pressed="' + (s.filter === f.id ? 'true' : 'false') + '">' +
      uiEsc(f.text) + ' <span class="ks-stat-anzahl">' + uiZahl(n) + '</span></button>';
  }).join('');
  const gefiltert = log.filter(function (e) { return s.filter === 'alle' || e.art === s.filter; });
  const letzte = gefiltert.slice(-uistatistik_LOG_ANZAHL).reverse();
  let liste;
  if (letzte.length === 0) liste = '<p class="ks-leise ks-stat-leer">Noch keine Einträge' + (s.filter === 'alle' ? '.' : ' in dieser Auswahl.') + '</p>';
  else {
    liste = '<ol class="ks-stat-log">' + letzte.map(function (e) {
      const chip = uistatistik_hat(uistatistik_ART_CHIP, e.art) ? uistatistik_ART_CHIP[e.art] : uistatistik_ART_CHIP.system;
      return '<li><span class="ks-stat-log-kopf"><span class="ks-chip ' + chip.klasse + '">' + chip.text + '</span>' +
        '<span class="ks-leise">Runde ' + uiZahl(e.runde) + (typeof datumText === 'function' && e.runde ? ' · ' + uiEsc(datumText(e.runde)) : '') + '</span></span>' +
        '<span class="ks-stat-log-text">' + uiEsc(e.text) + '</span></li>';
    }).join('') + '</ol>';
  }
  return '<section class="ks-stat-abschnitt"><h3 class="ks-untertitel">Protokoll <span class="ks-leise ks-stat-klein">die letzten ' + uistatistik_LOG_ANZAHL + ', neueste zuerst</span></h3>' +
    '<div class="ks-segment ks-stat-filter" role="group" aria-label="Protokoll filtern">' + knoepfe + '</div>' + liste + '</section>';
}

function uistatistik_dialogStatistik() {
  const unter = (state && state.bildschirm !== 'start' && typeof rundeText === 'function') ? rundeText() : '';
  return {
    titel: 'Statistik',
    klasse: 'ks-dialog-breit ks-stat-dialog',
    html: (unter ? '<p class="ks-leise ks-stat-unter">' + uiEsc(unter) + '</p>' : '') +
      uistatistik_kacheln() +
      '<section class="ks-stat-abschnitt"><h3 class="ks-untertitel">Verlauf</h3>' + uistatistik_kurvenHtml() + '</section>' +
      uistatistik_protokoll(),
    fuss: '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uistatistik-zu">Zurück</button>'
  };
}

// ---------- Debug: Selbsttest ----------
function uistatistik_testErgebnis() {
  const s = uistatistik_sicht();
  if (s.test) return s.test;
  if (typeof SELBSTTEST !== 'undefined' && SELBSTTEST && typeof SELBSTTEST === 'object') return SELBSTTEST;
  return null;
}
function uistatistik_testHtml() {
  const t = uistatistik_testErgebnis();
  let inhalt;
  if (!t || !Array.isArray(t.ergebnisse)) {
    inhalt = '<p>Kein Selbsttest vorhanden' + (typeof runSelfTests === 'function' ? '.' : ' (Prüfstand fehlt).') + '</p>';
  } else {
    const alleOk = t.bestanden === t.gesamt;
    const fehler = t.ergebnisse.filter(function (e) { return !e.ok; });
    inhalt = '<p class="ks-reihe"><span class="ks-chip ' + (alleOk ? 'ks-chip-gut' : 'ks-chip-schlecht') + '">' + (alleOk ? '✓ alles bestanden' : '✗ Fehler') + '</span>' +
      '<span class="ks-zahl">' + uiZahl(t.bestanden) + ' von ' + uiZahl(t.gesamt) + '</span> <span>Tests bestanden</span></p>' +
      (fehler.length ? '<ul class="ks-stat-fehler">' + fehler.map(function (e) { return '<li><b>' + uiEsc(e.name) + '</b><br>' + uiEsc(e.info) + '</li>'; }).join('') + '</ul>' : '');
  }
  return '<section class="ks-stat-abschnitt"><h3 class="ks-untertitel">Selbsttest</h3>' + inhalt +
    (typeof runSelfTests === 'function' ? '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistatistik-test">Erneut prüfen</button>' : '') + '</section>';
}

// ---------- Debug: Simulation in Häppchen ----------
function uistatistik_szenarien() { return (typeof SZENARIEN !== 'undefined' && Array.isArray(SZENARIEN)) ? SZENARIEN.filter(function (z) { return z && typeof z.id === 'string'; }) : []; }
function uistatistik_szenario(id) { const l = uistatistik_szenarien(); for (let i = 0; i < l.length; i++) { if (l[i].id === id) return l[i]; } return null; }
function uistatistik_simWahl() {
  const s = uistatistik_sicht();
  if (!uistatistik_szenario(s.simSzenario)) {
    const aktuell = state && typeof state.szenarioId === 'string' ? uistatistik_szenario(state.szenarioId) : null;
    const l = uistatistik_szenarien();
    s.simSzenario = aktuell ? aktuell.id : (uistatistik_szenario('invasion2022') ? 'invasion2022' : (l[0] ? l[0].id : ''));
  }
  if (uistatistik_STUFEN.indexOf(s.simStufe) < 0) s.simStufe = (state && uistatistik_STUFEN.indexOf(state.schwierigkeit) >= 0) ? state.schwierigkeit : 'normal';
  return { szenario: s.simSzenario, stufe: s.simStufe };
}

function uistatistik_simStart() {
  const s = uistatistik_sicht();
  if (typeof simuliere !== 'function' || (s.sim && s.sim.laeuft)) return;
  const w = uistatistik_simWahl();
  s.sim = {
    laeuft: true, lauf: Date.now() % 100000, szenario: w.szenario, stufe: w.stufe, gesamt: uistatistik_SIM_ANZAHL, gespielt: 0,
    partien: 0, siege: 0, niederlagen: 0, abgebrochen: 0, stufen: {}, noten: {}, punkte: 0, regionen: 0, runden: 0, kyjiw: 0,
    verstoesse: [], verstoesseGesamt: 0, start: Date.now(), dauer: 0, timer: null
  };
  uistatistik_simSchritt();
}
function uistatistik_simStopp() {
  const s = uistatistik_sicht();
  if (!s.sim || !s.sim.laeuft) return;
  if (s.sim.timer !== null) clearTimeout(s.sim.timer);
  s.sim.timer = null; s.sim.laeuft = false; s.sim.dauer = Date.now() - s.sim.start; s.sim.gestoppt = true;
}
function uistatistik_simVerstoss(sim, text) {
  const m = /^(.*) \((\d+)×, zuerst: (.*)\)$/.exec(text);
  const kern = m ? m[1] : text, n = m ? Number(m[2]) : 1, ort = m ? m[3] : '';
  for (let i = 0; i < sim.verstoesse.length; i++) { if (sim.verstoesse[i].text === kern) { sim.verstoesse[i].anzahl += n; return; } }
  if (sim.verstoesse.length < 40) sim.verstoesse.push({ text: kern, anzahl: n, ort: ort });
}
// eine Partie je Häppchen, damit die Seite bedienbar bleibt
function uistatistik_simSchritt() {
  const s = uistatistik_sicht(), sim = s.sim;
  if (!sim || !sim.laeuft) return;
  sim.timer = null;
  const i = sim.gespielt;
  let a = null;
  try {
    a = simuliere(1, sim.stufe, sim.szenario, { seedBasis: 'debug-' + sim.lauf + '-' + (i + 1), reproTest: i === 0, stoertest: i === 0 });
  } catch (fehler) {
    sim.abgebrochen += 1; sim.verstoesseGesamt += 1;
    uistatistik_simVerstoss(sim, 'Ausnahme: ' + (fehler && fehler.message ? fehler.message : String(fehler)));
  }
  sim.gespielt += 1;
  if (a) {
    sim.partien += a.partien; sim.siege += a.siege; sim.niederlagen += a.niederlagen; sim.abgebrochen += a.abgebrochen;
    sim.kyjiw += a.kyjiwGefallen; sim.verstoesseGesamt += a.verstoesseGesamt;
    if (a.partien > 0) { sim.punkte += a.punkteSchnitt; sim.regionen += a.regionenSchnitt; sim.runden += a.rundenSchnitt; }
    Object.keys(a.stufen || {}).forEach(function (k) { sim.stufen[k] = (sim.stufen[k] || 0) + a.stufen[k]; });
    Object.keys(a.noten || {}).forEach(function (k) { sim.noten[k] = (sim.noten[k] || 0) + a.noten[k]; });
    (a.verstoesse || []).forEach(function (t) { uistatistik_simVerstoss(sim, String(t)); });
  }
  if (sim.gespielt >= sim.gesamt) { sim.laeuft = false; sim.dauer = Date.now() - sim.start; render(); return; }
  sim.timer = setTimeout(uistatistik_simSchritt, 15);
  // Zwischenstand nur im Fortschrittsfeld nachführen: Der Dialog bleibt stehen, „Abbrechen“ bleibt sicher klickbar
  const feld = document.querySelector('.ks-stat-fortschritt');
  if (feld) {
    const balken = feld.querySelector('.ks-balken');
    if (balken) balken.style.setProperty('--ks-wert', String(Math.round(sim.gespielt / sim.gesamt * 100)));
    const text = feld.querySelector('.ks-stat-fortschritt-text');
    if (text) text.textContent = uistatistik_fortschrittText(sim);
  }
}
function uistatistik_fortschrittText(sim) {
  return uiZahl(sim.gespielt) + ' von ' + uiZahl(sim.gesamt) + ' Partien gespielt · bisher ' + uiZahl(sim.siege) + ' Siege';
}

function uistatistik_stufenTitel(szenarioId, stufe) {
  const sz = uistatistik_szenario(szenarioId);
  if (sz && Array.isArray(sz.siegstufen)) {
    for (let i = 0; i < sz.siegstufen.length; i++) { if (sz.siegstufen[i] && sz.siegstufen[i].stufe === stufe) return sz.siegstufen[i].titel; }
  }
  return stufe;
}

function uistatistik_simHtml() {
  if (typeof simuliere !== 'function') return '<section class="ks-stat-abschnitt"><h3 class="ks-untertitel">Simulation</h3><p>Der Prüfstand fehlt, keine Simulation möglich.</p></section>';
  const s = uistatistik_sicht(), sim = s.sim, w = uistatistik_simWahl(), laeuft = !!(sim && sim.laeuft);
  const szKnoepfe = uistatistik_szenarien().map(function (z) {
    return '<button type="button" data-akt="uistatistik-szenario" data-id="' + uiEsc(z.id) + '" aria-pressed="' + (w.szenario === z.id ? 'true' : 'false') + '"' + (laeuft ? ' aria-disabled="true"' : '') + '>' + uiEsc(z.name || z.id) + '</button>';
  }).join('');
  const stKnoepfe = uistatistik_STUFEN.map(function (st) {
    const name = (typeof SCHWIERIGKEITEN !== 'undefined' && uistatistik_hat(SCHWIERIGKEITEN, st) && SCHWIERIGKEITEN[st].name) ? SCHWIERIGKEITEN[st].name : st.charAt(0).toUpperCase() + st.slice(1);
    return '<button type="button" data-akt="uistatistik-stufe" data-id="' + st + '" aria-pressed="' + (w.stufe === st ? 'true' : 'false') + '"' + (laeuft ? ' aria-disabled="true"' : '') + '>' + uiEsc(name) + '</button>';
  }).join('');
  let html = '<div class="ks-stapel"><div class="ks-segment ks-stat-umbruch" role="group" aria-label="Szenario">' + szKnoepfe + '</div>' +
    '<div class="ks-segment" role="group" aria-label="Schwierigkeit">' + stKnoepfe + '</div>';
  if (laeuft) {
    html += '<div class="ks-stat-fortschritt"><span class="ks-balken ks-balken-hoch ks-balken-ua" style="--ks-wert:' + Math.round(sim.gespielt / sim.gesamt * 100) + '"></span>' +
      '<span class="ks-stat-fortschritt-text">' + uiEsc(uistatistik_fortschrittText(sim)) + '</span></div>' +
      '<button type="button" class="ks-knopf ks-knopf-gefahr" data-akt="uistatistik-sim-stopp">Abbrechen</button>';
  } else {
    html += '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uistatistik-sim-start">' + uistatistik_SIM_ANZAHL + ' Partien simulieren</button>';
  }
  html += '</div>';
  if (sim && !sim.laeuft && sim.gespielt > 0) html += uistatistik_simErgebnis(sim);
  return '<section class="ks-stat-abschnitt"><h3 class="ks-untertitel">Simulation <span class="ks-leise ks-stat-klein">Automatik-Spieler, je Partie ein Häppchen</span></h3>' + html + '</section>';
}

function uistatistik_simErgebnis(sim) {
  const m = Math.max(1, sim.partien);
  const sz = uistatistik_szenario(sim.szenario);
  const k = function (zahl, wort) { return '<div class="ks-kachel ks-stat-kachel"><span class="ks-zahl-gross">' + zahl + '</span><span class="ks-stat-wort">' + uiEsc(wort) + '</span></div>'; };
  let html = '<p class="ks-leise">' + uiEsc((sz ? sz.name : sim.szenario) + ' · ' + sim.stufe + ' · ' + sim.gespielt + ' Partien' +
    (sim.laeuft ? ' bisher' : ' in ' + uistatistik_komma(sim.dauer / 1000) + ' s') + (sim.gestoppt ? ' (abgebrochen)' : '')) + '</p>';
  html += '<div class="ks-stat-kacheln">' +
    k(uiZahl(sim.siege / m * 100) + ' %', 'Siegquote (' + sim.siege + ' Siege, ' + sim.niederlagen + ' Niederlagen)') +
    k(uiZahl(sim.punkte / m), 'Punkte im Schnitt') +
    k(uistatistik_komma(sim.regionen / m), 'Regionen am Ende') +
    k(uiZahl(sim.kyjiw), 'Partien mit Fall von Kyjiw') +
    '</div>';
  // Stufenverteilung als Balken, Reihenfolge der Szenario-Stufen
  const ids = [];
  if (sz && Array.isArray(sz.siegstufen)) sz.siegstufen.forEach(function (st) { if (st && st.stufe) ids.push(st.stufe); });
  Object.keys(sim.stufen).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
  html += '<h4 class="ks-stat-h4">Stufenverteilung</h4><div class="ks-stat-stufen">' + ids.map(function (id) {
    const n = sim.stufen[id] || 0, p = Math.round(n / m * 100);
    return '<div class="ks-stat-stufe"><span>' + uiEsc(uistatistik_stufenTitel(sim.szenario, id)) + '</span><span class="ks-balken ks-balken-ua" style="--ks-wert:' + p + '"></span><span class="ks-stat-stufe-zahl">' + n + ' · ' + p + ' %</span></div>';
  }).join('') + '</div>';
  html += '<p class="ks-reihe ks-stat-noten">Noten: ' + ['S', 'A', 'B', 'C', 'D'].map(function (nt) { return '<span class="ks-chip ks-chip-leer">' + nt + ' ' + (sim.noten[nt] || 0) + '</span>'; }).join('') + '</p>';
  if (sim.abgebrochen) html += '<p class="ks-minus">Abgebrochene Partien: ' + sim.abgebrochen + '</p>';
  html += '<h4 class="ks-stat-h4">Verstöße</h4>';
  if (sim.verstoesse.length === 0) html += '<p><span class="ks-chip ks-chip-gut">✓ keine Verstöße</span></p>';
  else html += '<p class="ks-minus">' + sim.verstoesseGesamt + ' Verstöße, ' + sim.verstoesse.length + ' verschiedene:</p><ul class="ks-stat-fehler">' +
    sim.verstoesse.map(function (v) { return '<li>' + uiEsc(v.text) + ' <span class="ks-leise">(' + v.anzahl + '×, zuerst: ' + uiEsc(v.ort) + ')</span></li>'; }).join('') + '</ul>';
  return html;
}

function uistatistik_dialogDebug() {
  let json;
  try { json = JSON.stringify(state, null, 1); } catch (e) { json = 'state ist nicht JSON-fähig: ' + (e && e.message); }
  const kb = Math.round(json.length / 1024);
  return {
    titel: 'Debug',
    klasse: 'ks-dialog-breit ks-stat-dialog',
    html: uistatistik_testHtml() + uistatistik_simHtml() +
      '<section class="ks-stat-abschnitt"><h3 class="ks-untertitel">Spielstand (state) <span class="ks-leise ks-stat-klein">' + kb + ' KB, nur lesen</span></h3>' +
      '<textarea class="ks-eingabe ks-stat-json" readonly rows="12" spellcheck="false" aria-label="Aktueller Spielstand als JSON">' + uiEsc(json) + '</textarea></section>',
    fuss: '<span class="ks-leise ks-stat-fuss-hinweis">Strg+Umschalt+D schließt</span><button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistatistik-zu">Schließen</button>'
  };
}

// ---------- Anmeldung ----------
function uistatistik_beiTaste(ev) {
  if (!(ev.ctrlKey && ev.shiftKey) || ev.altKey) return;
  if (ev.code !== 'KeyD' && String(ev.key).toLowerCase() !== 'd') return;
  ev.preventDefault();
  if (!state || ev.repeat) return;
  if (state.dialog && state.dialog.art === 'debug') schliesseDialog(); else oeffneDialog('debug');
  render();
}

uiModul({
  id: 'statistik',
  init: function () {
    uistatistik_sicht();
    document.addEventListener('keydown', uistatistik_beiTaste);
    window.addEventListener('resize', function () {
      const s = uistatistik_sicht();
      s.breite = 0;
      const art = uiDialogArt();
      if (art === 'statistik') render();
    });
  },
  zeichne: function () {}
});

uiDialog('statistik', uistatistik_dialogStatistik);
uiDialog('debug', uistatistik_dialogDebug);

// „Zurück“: aus dem Menü geöffnet → zurück ins Menü, sonst schließen
function uistatistik_zurueck() {
  if (state && state.dialog && state.dialog.art === 'statistik' && state.dialog.von === 'menue' && UI.dialoge.menue) oeffneDialog('menue');
  else schliesseDialog();
}
uiAktion('uistatistik-zu', uistatistik_zurueck);
uiAktion('uistatistik-filter', function (d) {
  for (let i = 0; i < uistatistik_FILTER.length; i++) { if (uistatistik_FILTER[i].id === d.filter) { uistatistik_sicht().filter = d.filter; return; } }
});
uiAktion('uistatistik-test', function () {
  if (typeof runSelfTests === 'function') uistatistik_sicht().test = runSelfTests();
});
uiAktion('uistatistik-sim-start', uistatistik_simStart);
uiAktion('uistatistik-sim-stopp', uistatistik_simStopp);
uiAktion('uistatistik-szenario', function (d) { if (uistatistik_szenario(d.id)) uistatistik_sicht().simSzenario = d.id; });
uiAktion('uistatistik-stufe', function (d) { if (uistatistik_STUFEN.indexOf(d.id) >= 0) uistatistik_sicht().simStufe = d.id; });
// Enter schließt die Statistik (Hauptknopf „Zurück“)
uiTaste('Enter', function (ev, dialog) {
  if (dialog !== 'statistik') return false;
  uistatistik_zurueck();
}, { auchImDialog: true });
