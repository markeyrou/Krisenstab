// ===== UI-START: Startbildschirm, Auftakt-Dialog, Endbildschirm (Agent ui-start, Präfix uistart_) =====
// Zeichnet in eigene Kinder von #ks-start und #ks-ende (fremde Ergänzungen dort bleiben erhalten).
// Flüchtiger Anzeigezustand: UI.sicht.start = { szenario, schwierigkeit, seed, erweitert, tipp, fehler, bildschirm, endeTon }
const uistart_MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const uistart_cache = { mini: {}, land: null, hgSchluessel: '', hg: '' };

function uistart_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function uistart_sicht() {
  if (!uistart_hat(UI.sicht, 'start') || typeof UI.sicht.start !== 'object') {
    UI.sicht.start = { szenario: null, schwierigkeit: 'normal', seed: '', erweitert: false, tipp: 0, fehler: '', bildschirm: '', endeTon: '' };
  }
  return UI.sicht.start;
}
function uistart_sym(name, groesse) {
  try { return typeof symbol === 'function' ? symbol(name, groesse) : ''; } catch (e) { return ''; }
}
function uistart_szenarien() {
  if (typeof SZENARIEN === 'undefined' || !Array.isArray(SZENARIEN)) return [];
  return SZENARIEN.filter(function (s) { return s !== null && typeof s === 'object' && typeof s.id === 'string' && s.id !== ''; });
}
function uistart_szenario(id) {
  const liste = uistart_szenarien();
  for (let i = 0; i < liste.length; i++) if (liste[i].id === id) return liste[i];
  return null;
}
function uistart_gewaehltesSzenario() {
  const s = uistart_sicht();
  const sz = uistart_szenario(s.szenario);
  if (sz) return sz;
  const liste = uistart_szenarien();
  return liste.length ? liste[0] : null;
}
// Anzeige-Reihenfolge: „Invasion 2022“ (Kern des Spiels) zuerst, sonst wie in SZENARIEN
function uistart_szenarienSortiert() {
  const liste = uistart_szenarien().slice();
  const i = liste.findIndex(function (s) { return s.id === 'invasion2022'; });
  if (i > 0) liste.unshift(liste.splice(i, 1)[0]);
  return liste;
}
function uistart_schwierigkeiten() {
  if (typeof SCHWIERIGKEITEN === 'undefined' || SCHWIERIGKEITEN === null) return [];
  return Object.keys(SCHWIERIGKEITEN);
}
function uistart_schwierigkeitName(id) {
  return (typeof SCHWIERIGKEITEN !== 'undefined' && uistart_hat(SCHWIERIGKEITEN, id) && SCHWIERIGKEITEN[id].name) ? SCHWIERIGKEITEN[id].name : String(id || '');
}
function uistart_monatJahr(jahr, monat) {
  const m = Math.round(Number(monat) || 0);
  if (m < 1 || m > 12 || !jahr) return '';
  return uistart_MONATE[m - 1] + ' ' + jahr;
}
function uistart_dauerText(sz) {
  const r = Math.round(Number(sz.rundenMax) || 0);
  const ab = uistart_monatJahr(sz.startJahr, sz.startMonat);
  return r + (r === 1 ? ' Runde' : ' Runden') + (ab ? ' · ab ' + ab : '');
}
function uistart_regionIds() {
  if (typeof GEO === 'undefined' || !GEO || !GEO.regionen) return [];
  if (typeof REGION_IDS !== 'undefined' && Array.isArray(REGION_IDS)) return REGION_IDS.filter(function (id) { return uistart_hat(GEO.regionen, id); });
  return Object.keys(GEO.regionen);
}
function uistart_land(id) {
  return (typeof REGIONEN !== 'undefined' && uistart_hat(REGIONEN, id)) ? REGIONEN[id].land : 'ua';
}
function uistart_heimatAnzahl() {
  if (typeof REGION_IDS === 'undefined' || !Array.isArray(REGION_IDS)) return 25;
  return REGION_IDS.filter(function (id) { return uistart_land(id) === 'ua'; }).length;
}
function uistart_theater() {
  if (typeof GEO !== 'undefined' && GEO && Array.isArray(GEO.theater) && GEO.theater.length === 4) return GEO.theater.map(Number);
  if (typeof GEO !== 'undefined' && GEO && Array.isArray(GEO.viewBox)) return GEO.viewBox.map(Number);
  return [0, 0, 100, 100];
}

// ---------- Karten (SVG) ----------
// Regionsflächen; kontrolle(id) → 'ua' | 'ru' | 'aus' (Sperrgebiet)
function uistart_regionenSvg(kontrolle) {
  const ids = uistart_regionIds();
  let html = '';
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const k = kontrolle(id);
    let kl = 'ks-start-r-ua';
    if (k === 'aus') kl = 'ks-start-r-aus';
    else if (k === 'ru') kl = uistart_land(id) === 'ua' ? 'ks-start-r-ru ks-start-r-besetzt' : 'ks-start-r-ru';
    html += '<path class="' + kl + '" d="' + GEO.regionen[id].d + '"/>';
  }
  return html;
}
function uistart_kontrolleSzenario(sz) {
  const ru = Array.isArray(sz.kontrolleRu) ? sz.kontrolleRu : [];
  const aus = Array.isArray(sz.sperrgebiet) ? sz.sperrgebiet : [];
  return function (id) { return aus.indexOf(id) >= 0 && ru.indexOf(id) < 0 ? 'aus' : (ru.indexOf(id) >= 0 ? 'ru' : 'ua'); };
}
function uistart_kontrolleState() {
  return function (id) {
    return (state && state.regionen && uistart_hat(state.regionen, id) && state.regionen[id].kontrolle === 'ru') ? 'ru' : 'ua';
  };
}
function uistart_schraffurDefs(kennung) {
  return '<defs><pattern id="' + kennung + '" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
    '<rect width="14" height="14" class="ks-start-schraffur-grund"/><rect width="5" height="14" class="ks-start-schraffur-strich"/></pattern></defs>';
}
// Kleine Karte nur aus den Spielregionen
function uistart_miniKarte(kontrolle, kennung, titel) {
  if (typeof GEO === 'undefined' || !GEO || !GEO.regionen) return '';
  const t = uistart_theater();
  const rand = 10;
  return '<svg class="ks-start-mini" viewBox="' + (t[0] - rand) + ' ' + (t[1] - rand) + ' ' + (t[2] + 2 * rand) + ' ' + (t[3] + 2 * rand) +
    '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + uiEsc(titel) + '">' + uistart_schraffurDefs(kennung) +
    '<g style="--ks-start-schraffur:url(#' + kennung + ')">' + uistart_regionenSvg(kontrolle) + '</g></svg>';
}
function uistart_miniSzenario(sz) {
  if (!uistart_hat(uistart_cache.mini, sz.id)) {
    uistart_cache.mini[sz.id] = uistart_miniKarte(uistart_kontrolleSzenario(sz), 'ks-start-schr-' + String(sz.id).replace(/[^a-zA-Z0-9_-]/g, ''), 'Ausgangslage ' + sz.name);
  }
  return uistart_cache.mini[sz.id];
}
// Abgedunkelte große Karte als Hintergrund: Länder Europas + Regionen
function uistart_hintergrund(kontrolle, schluessel) {
  if (typeof GEO === 'undefined' || !GEO || !GEO.regionen) return '';
  if (uistart_cache.hgSchluessel === schluessel && uistart_cache.hg) return uistart_cache.hg;
  if (uistart_cache.land === null) {
    let l = '';
    const laender = Array.isArray(GEO.laender) ? GEO.laender : [];
    for (let i = 0; i < laender.length; i++) {
      if (laender[i] && typeof laender[i].d === 'string') l += '<path class="ks-start-hg-land" d="' + laender[i].d + '"/>';
    }
    uistart_cache.land = l;
  }
  const t = uistart_theater();
  // etwas mehr Europa zeigen als nur das Spielgebiet
  const w = t[2] * 1.9, h = t[3] * 1.9;
  const x = t[0] + t[2] / 2 - w * 0.58, y = t[1] + t[3] / 2 - h * 0.5;
  uistart_cache.hg = '<svg viewBox="' + x + ' ' + y + ' ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
    uistart_schraffurDefs('ks-start-schr-hg') + '<g>' + uistart_cache.land + '</g><g class="ks-start-hg-regionen" style="--ks-start-schraffur:url(#ks-start-schr-hg)">' +
    uistart_regionenSvg(kontrolle) + '</g></svg>';
  uistart_cache.hgSchluessel = schluessel;
  return uistart_cache.hg;
}

// ---------- Startbildschirm ----------
function uistart_autosaveInfo() {
  try {
    if (typeof hatAutosave !== 'function' || !hatAutosave()) return null;
    const t = typeof sp_autosaveText === 'function' ? sp_autosaveText() : '';
    return typeof t === 'string' ? t : '';
  } catch (e) { return null; }
}
function uistart_dialogDa(art) { return uistart_hat(UI.dialoge, art) && typeof UI.dialoge[art] === 'function'; }

function uistart_htmlStart() {
  const s = uistart_sicht();
  const sz = uistart_gewaehltesSzenario();
  const liste = uistart_szenarienSortiert();
  let h = '<div class="ks-start-hg" aria-hidden="true">' + (sz ? uistart_hintergrund(uistart_kontrolleSzenario(sz), 'start#' + sz.id) : '') + '</div>';
  h += '<div class="ks-start-seite">';
  // Kopf
  h += '<header class="ks-start-kopf">' +
    '<h1 class="ks-titel-riesig ks-start-titel">Krisenstab Europa</h1>' +
    '<p class="ks-start-unter">Russland greift an. Du führst die Verteidigung der Ukraine – Monat für Monat, Region für Region.</p>' +
    '<p class="ks-start-hinweis">' + uistart_sym('hilfe', 22) + '<span>' + uiEsc(typeof HINWEIS_START === 'string' ? HINWEIS_START : 'Stark vereinfachtes Strategiespiel, keine genaue Abbildung des realen Krieges.') + '</span></p>' +
    '</header>';
  // Weiterspielen
  const auto = uistart_autosaveInfo();
  if (auto !== null) {
    h += '<button type="button" class="ks-knopf ks-knopf-gross ks-knopf-zweizeilig ks-start-weiter" data-akt="uistart-weiter">' +
      '<span class="ks-start-weiter-wort">' + uistart_sym('laden', 24) + ' Weiterspielen</span>' +
      (auto ? '<span class="ks-knopf-neben">' + uiEsc(auto) + '</span>' : '<span class="ks-knopf-neben">Automatische Sicherung</span>') + '</button>';
  }
  if (s.fehler) h += '<p class="ks-meldung ks-meldung-schlecht ks-start-fehler" role="alert">' + uiEsc(s.fehler) + '</p>';
  // 1. Szenario
  h += '<section class="ks-start-abschnitt" aria-labelledby="ks-start-h-sz"><h2 class="ks-start-schritt" id="ks-start-h-sz"><span class="ks-start-nr">1</span>Szenario</h2>';
  if (!liste.length) {
    h += '<p class="ks-text">Keine Szenarien vorhanden.</p>';
  } else {
    h += '<div class="ks-start-szenarien">';
    for (let i = 0; i < liste.length; i++) {
      const x = liste[i];
      const gew = sz && x.id === sz.id;
      h += '<button type="button" class="ks-wahl ks-start-szkarte" data-akt="uistart-szenario" data-id="' + uiEsc(x.id) + '" aria-pressed="' + (gew ? 'true' : 'false') + '">' +
        '<span class="ks-start-szbild">' + uistart_miniSzenario(x) + '</span>' +
        '<span class="ks-start-sztext"><span class="ks-wahl-titel">' + uiEsc(x.name) + '</span>' +
        '<span class="ks-start-szkurz">' + uiEsc(x.kurz || '') + '</span>' +
        '<span class="ks-chip ks-start-szdauer">' + uistart_sym('runde', 18) + uiEsc(uistart_dauerText(x)) + '</span></span>' +
        (gew ? '<span class="ks-start-haken">' + uistart_sym('haken', 22) + '<span class="ks-sr">gewählt</span></span>' : '') +
        '</button>';
    }
    h += '</div>';
  }
  h += '</section>';
  // 2. Schwierigkeit
  const stufen = uistart_schwierigkeiten();
  h += '<section class="ks-start-abschnitt" aria-labelledby="ks-start-h-sw"><h2 class="ks-start-schritt" id="ks-start-h-sw"><span class="ks-start-nr">2</span>Schwierigkeit</h2><div class="ks-start-stufen">';
  for (let i = 0; i < stufen.length; i++) {
    const id = stufen[i];
    const d = SCHWIERIGKEITEN[id] || {};
    h += '<button type="button" class="ks-wahl ks-start-stufe" data-akt="uistart-stufe" data-id="' + uiEsc(id) + '" aria-pressed="' + (s.schwierigkeit === id ? 'true' : 'false') + '">' +
      '<span class="ks-wahl-titel">' + uiEsc(d.name || id) + '</span><span class="ks-start-stufentext">' + uiEsc(d.text || '') + '</span></button>';
  }
  h += '</div></section>';
  // Start
  h += '<div class="ks-start-los">' +
    '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross ks-knopf-zweizeilig ks-start-losknopf" data-akt="uistart-starten"' + (sz ? '' : ' aria-disabled="true"') + '>' +
    '<span class="ks-start-loswort">Spiel starten</span><span class="ks-knopf-neben">' +
    uiEsc(sz ? sz.name + ' · ' + uistart_schwierigkeitName(s.schwierigkeit) : 'Kein Szenario vorhanden') + '</span></button>' +
    '<span class="ks-klein ks-leise ks-start-taste">Taste Enter</span></div>';
  // Nebenknöpfe
  h += '<div class="ks-start-neben">';
  if (uistart_dialogDa('speichern')) h += '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistart-dialog" data-art="speichern">' + uistart_sym('laden', 22) + 'Laden</button>';
  if (uistart_dialogDa('anleitung')) h += '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistart-dialog" data-art="anleitung">' + uistart_sym('hilfe', 22) + 'Anleitung</button>';
  if (uistart_dialogDa('einstellungen')) h += '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistart-dialog" data-art="einstellungen">' + uistart_sym('einstellungen', 22) + 'Einstellungen</button>';
  h += '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistart-erweitert" aria-expanded="' + (s.erweitert ? 'true' : 'false') + '" aria-controls="ks-start-erweitert">' +
    'Erweitert <span aria-hidden="true">' + (s.erweitert ? '▴' : '▾') + '</span></button>';
  h += '</div>';
  h += '<div class="ks-kachel ks-start-erweitert" id="ks-start-erweitert"' + (s.erweitert ? '' : ' hidden') + '>' +
    '<label class="ks-start-label" for="ks-start-seed">Startwert eingeben (optional)</label>' +
    '<input id="ks-start-seed" class="ks-eingabe ks-start-seed" type="text" inputmode="text" autocomplete="off" maxlength="40" placeholder="zum Beispiel 4711" value="' + uiEsc(s.seed) + '">' +
    '<p class="ks-klein ks-leise">Gleicher Startwert, gleiche Würfel: So lässt sich eine Partie genau wiederholen. Leer lassen für eine neue Partie.</p></div>';
  // Ladetipp
  if (typeof LADETIPPS !== 'undefined' && Array.isArray(LADETIPPS) && LADETIPPS.length) {
    const tipp = LADETIPPS[((s.tipp % LADETIPPS.length) + LADETIPPS.length) % LADETIPPS.length];
    h += '<p class="ks-meldung ks-meldung-tipp ks-start-tipp"><span><strong>Tipp:</strong> ' + uiEsc(tipp) + '</span></p>';
  }
  h += '</div>';
  return h;
}

// ---------- Endbildschirm ----------
function uistart_endText(e) {
  if (typeof ENDTEXTE === 'undefined' || ENDTEXTE === null) return '';
  const je = (typeof ENDTEXTE_SZENARIO !== 'undefined' && ENDTEXTE_SZENARIO && state && uistart_hat(ENDTEXTE_SZENARIO, state.szenarioId)) ? ENDTEXTE_SZENARIO[state.szenarioId] : null;
  let liste = (je && uistart_hat(je, e.stufe)) ? je[e.stufe] : null;
  if (!Array.isArray(liste) || !liste.length) liste = uistart_hat(ENDTEXTE, e.stufe) ? ENDTEXTE[e.stufe] : null;
  if (!Array.isArray(liste) || !liste.length) liste = ENDTEXTE[e.art === 'sieg' ? 'standgehalten' : 'verloren'];
  if (!Array.isArray(liste) || !liste.length) return '';
  const nr = Math.abs(Math.round(Number(state.seed) || 0)) % liste.length;   // fest je Partie
  return String(liste[nr]);
}
function uistart_verlaufSvg() {
  const v = Array.isArray(state.verlauf) ? state.verlauf.filter(function (p) { return p && isFinite(Number(p.regionenUa)); }) : [];
  const max = uistart_heimatAnzahl();
  if (v.length < 1) return '';
  const B = 300, H = 120, pad = 6;
  const n = v.length;
  const px = function (i) { return n === 1 ? B / 2 : pad + (B - 2 * pad) * i / (n - 1); };
  // senkrechte Skala: vom kleinsten Wert (etwas Luft) bis zur Gesamtzahl, damit Veränderungen sichtbar sind
  let unten = max;
  for (let i = 0; i < v.length; i++) unten = Math.min(unten, Number(v[i].regionenUa));
  const sz0 = uistart_szenario(state.szenarioId);
  if (sz0 && Array.isArray(sz0.siegstufen)) sz0.siegstufen.forEach(function (st) { if (st && st.art === 'sieg' && isFinite(Number(st.ab))) unten = Math.min(unten, Number(st.ab)); });
  unten = Math.max(0, Math.floor(unten) - 3);
  const spanne = Math.max(1, max - unten);
  uistart_cache.skala = [unten, max];
  const py = function (w) { return pad + (H - 2 * pad) * (1 - (Math.max(unten, Math.min(max, Number(w))) - unten) / spanne); };
  let linie = '';
  for (let i = 0; i < n; i++) linie += (i ? ' L' : 'M') + px(i).toFixed(1) + ' ' + py(v[i].regionenUa).toFixed(1);
  const flaeche = linie + ' L' + px(n - 1).toFixed(1) + ' ' + (H - pad) + ' L' + px(0).toFixed(1) + ' ' + (H - pad) + ' Z';
  let schwelle = '';
  const sz = uistart_szenario(state.szenarioId);
  if (sz && Array.isArray(sz.siegstufen)) {
    let ab = null;
    sz.siegstufen.forEach(function (st) { if (st && st.art === 'sieg' && isFinite(Number(st.ab)) && (ab === null || Number(st.ab) < ab)) ab = Number(st.ab); });
    if (ab !== null) schwelle = '<line class="ks-start-kurve-schwelle" x1="' + pad + '" x2="' + (B - pad) + '" y1="' + py(ab).toFixed(1) + '" y2="' + py(ab).toFixed(1) + '"/>';
  }
  const letzte = v[n - 1];
  return '<svg class="ks-start-kurve" viewBox="0 0 ' + B + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Gehaltene Regionen je Runde, zuletzt ' + uiEsc(letzte.regionenUa) + ' von ' + max + '">' +
    '<line class="ks-start-kurve-achse" x1="' + pad + '" x2="' + (B - pad) + '" y1="' + (H - pad) + '" y2="' + (H - pad) + '"/>' + schwelle +
    '<path class="ks-start-kurve-flaeche" d="' + flaeche + '"/><path class="ks-start-kurve-linie" d="' + linie + '"/>' +
    '<circle class="ks-start-kurve-punkt" cx="' + px(n - 1).toFixed(1) + '" cy="' + py(letzte.regionenUa).toFixed(1) + '" r="4.5"/></svg>';
}
function uistart_skalaText() {
  const k = Array.isArray(uistart_cache.skala) ? uistart_cache.skala : [0, uistart_heimatAnzahl()];
  return 'Höhe: ' + k[0] + ' bis ' + k[1] + ' Regionen.';
}
function uistart_kampagneMoeglich() {
  // nur wenn ui-kampagne da ist (Dialog 'kampagne'): dann führt deren Knopf, sonst bleibt „Noch einmal spielen“ Hauptknopf
  try { return typeof kampagneMoeglich === 'function' && !!kampagneMoeglich() && uistart_dialogDa('kampagne'); } catch (e) { return false; }
}
function uistart_htmlEnde() {
  const e = state.ergebnis;
  const sz = uistart_szenario(state.szenarioId);
  let h = '<div class="ks-start-hg ks-start-hg-ende" aria-hidden="true">' + uistart_hintergrund(uistart_kontrolleState(), 'ende#' + state.seed + '#' + state.runde) + '</div>';
  h += '<div class="ks-start-seite ks-start-ende">';
  if (!e) {
    h += '<h1 class="ks-titel">Die Partie ist beendet.</h1><div class="ks-start-endknoepfe"><button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="uistart-zumstart">Zum Start</button></div></div>';
    return h;
  }
  const sieg = e.art === 'sieg';
  h += '<header class="ks-start-endkopf">' +
    '<p class="ks-start-endzeile ' + (sieg ? 'ks-start-endzeile-sieg' : 'ks-start-endzeile-niederlage') + '">' +
    uistart_sym(sieg ? 'stern' : 'warnung', 22) + uiEsc((sz ? sz.name + ' · ' : '') + (sieg ? 'Sieg' : 'Niederlage')) + '</p>' +
    '<h1 class="ks-start-endtitel">' + uiEsc(e.titel || '') + '</h1>' +
    (e.grund ? '<p class="ks-untertitel ks-start-grund">' + uiEsc(e.grund) + '</p>' : '') +
    '<p class="ks-text ks-start-endtext">' + uiEsc(uistart_endText(e)) + '</p></header>';
  // Note + Punkte
  const teile = Array.isArray(e.teile) ? e.teile : [];
  h += '<div class="ks-start-wertung"><div class="ks-start-note" aria-label="Note ' + uiEsc(e.note) + '"><span class="ks-start-notewort">Note</span><span class="ks-start-notebuchstabe">' + uiEsc(e.note || '–') + '</span></div>' +
    '<div class="ks-kachel ks-start-punkte"><p class="ks-start-punktezahl"><span class="ks-zahl-gross">' + uiZahl(e.punkte) + '</span> Punkte</p><ul class="ks-start-teile">';
  for (let i = 0; i < teile.length; i++) {
    const t = teile[i] || {};
    h += '<li><span>' + uiEsc(t.text || '') + '</span><span class="ks-start-teilwert">' + uiZahl(t.punkte) + '</span></li>';
  }
  h += '</ul></div></div>';
  // 4 Kennzahlen der Partie
  const z = state.zaehler || {};
  const zahlen = [
    ['angreifen', z.gefechteGewonnen, 'Gefechte gewonnen'],
    ['befestigung', z.abgewehrt, 'Angriffe abgewehrt'],
    ['haken', z.befreit, 'Regionen befreit'],
    ['warnung', z.verloren, 'Regionen verloren']
  ];
  h += '<ul class="ks-start-zahlen">';
  for (let i = 0; i < zahlen.length; i++) {
    h += '<li class="ks-kachel ks-start-zahlkachel"><span class="ks-start-zahlsym">' + uistart_sym(zahlen[i][0], 26) + '</span><span class="ks-zahl">' + uiZahl(zahlen[i][1]) + '</span><span class="ks-start-zahlwort">' + zahlen[i][2] + '</span></li>';
  }
  h += '</ul>';
  // Endkarte + Verlauf
  const heimat = uistart_heimatAnzahl();
  const gehalten = typeof anzahlUaRegionen === 'function' ? anzahlUaRegionen() : 0;
  const v = Array.isArray(state.verlauf) ? state.verlauf : [];
  const startWert = v.length && v[0] ? v[0].regionenUa : null;
  h += '<div class="ks-start-grafiken">' +
    '<figure class="ks-kachel ks-start-grafik"><figcaption class="ks-kachel-titel">Lage am Ende</figcaption>' +
    uistart_miniKarte(uistart_kontrolleState(), 'ks-start-schr-ende', 'Lage am Ende') +
    '<p class="ks-klein ks-start-legende"><span class="ks-start-fleck ks-start-fleck-ua"></span>Ukraine <span class="ks-start-fleck ks-start-fleck-ru"></span>Russland</p></figure>' +
    '<figure class="ks-kachel ks-start-grafik"><figcaption class="ks-kachel-titel">Gehaltene Regionen</figcaption>' + uistart_verlaufSvg() +
    '<p class="ks-klein ks-start-legende">' + (startWert !== null ? 'Erste Runde ' + uiZahl(startWert) + ' · ' : '') + 'Ende <strong>' + uiZahl(gehalten) + ' von ' + heimat + '</strong>' +
    '</p><p class="ks-klein ks-leise">Gestrichelt: nötig für einen Sieg. ' + uistart_skalaText() + '</p></figure></div>';
  // Partie-Daten
  h += '<p class="ks-klein ks-leise ks-start-partie">Startwert ' + uiEsc(state.seed) + ' · Schwierigkeit ' + uiEsc(uistart_schwierigkeitName(state.schwierigkeit)) +
    ' · ' + uiZahl(state.runde) + ' von ' + uiZahl(state.rundenMax) + ' Runden gespielt</p>';
  // Knöpfe (bei möglicher Kampagne führt ui-kampagne mit dem Hauptknopf)
  const kampagne = uistart_kampagneMoeglich();
  h += '<div class="ks-start-endknoepfe">' +
    '<button type="button" class="ks-knopf ks-knopf-gross ' + (kampagne ? '' : 'ks-knopf-haupt') + '" data-akt="uistart-nochmal">' + uistart_sym('runde', 24) + 'Noch einmal spielen</button>';
  if (uistart_dialogDa('statistik')) h += '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistart-dialog" data-art="statistik">' + uistart_sym('statistik', 22) + 'Statistik</button>';
  h += '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uistart-zumstart">Zum Start</button></div>';
  h += '</div>';
  return h;
}

// ---------- Auftakt-Dialog ----------
function uistart_zeichneAuftakt() {
  const sz = state ? uistart_szenario(state.szenarioId) : null;
  const datum = (typeof rundeText === 'function' && state && state.bildschirm === 'spiel') ? rundeText() : '';
  let html = '<div class="ks-start-auftakt">';
  if (datum) html += '<p class="ks-start-auftakt-datum">' + uistart_sym('runde', 22) + uiEsc(datum) + '</p>';
  html += '<p class="ks-start-auftakt-text">' + uiEsc(sz && sz.startText ? sz.startText : 'Dein Krisenstab tritt zusammen.') + '</p>';
  if (sz && sz.kurz) html += '<p class="ks-meldung ks-meldung-tipp"><span><strong>Dein Auftrag:</strong> ' + uiEsc(sz.kurz) + '</span></p>';
  const vereinfacht = (sz && typeof sz.beschreibung === 'string') ? sz.beschreibung.indexOf('Stark vereinfacht:') : -1;
  if (vereinfacht >= 0) html += '<p class="ks-klein ks-leise">' + uiEsc(sz.beschreibung.slice(vereinfacht)) + '</p>';
  if (state && state.schwierigkeit) html += '<p class="ks-klein ks-leise">Schwierigkeit ' + uiEsc(uistart_schwierigkeitName(state.schwierigkeit)) + ' · Startwert ' + uiEsc(state.seed) + '</p>';
  html += '</div>';
  return {
    titel: sz ? sz.name : 'Auftakt',
    html: html,
    fuss: '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="uistart-los">Los geht’s</button>',
    klasse: 'ks-start-auftaktdialog',
    kennung: 'auftakt',
    schliessbar: true
  };
}

// ---------- Handlungen ----------
function uistart_starte() {
  const s = uistart_sicht();
  const sz = uistart_gewaehltesSzenario();
  if (!sz || typeof neuesSpiel !== 'function') return;
  const stufe = uistart_hat(SCHWIERIGKEITEN, s.schwierigkeit) ? s.schwierigkeit : 'normal';
  const seed = String(s.seed || '').trim();
  let ok = false;
  try { ok = neuesSpiel(sz.id, stufe, seed); } catch (e) { ok = false; }
  if (!ok) { s.fehler = 'Das Spiel konnte nicht gestartet werden.'; return; }
  s.fehler = '';
  uiTon('klick');
  if (typeof oeffneDialog === 'function') oeffneDialog('auftakt');
}
function uistart_nochmal() {
  if (!state || typeof neuesSpiel !== 'function') return;
  const id = state.szenarioId, stufe = state.schwierigkeit;
  let ok = false;
  try { ok = neuesSpiel(id, stufe, ''); } catch (e) { ok = false; }
  if (ok) { uiTon('klick'); if (typeof oeffneDialog === 'function') oeffneDialog('auftakt'); }
  else if (typeof zurueckZumStart === 'function') zurueckZumStart();
}

uiModul({
  id: 'start',
  init: function () {
    const s = uistart_sicht();
    s.tipp = Date.now() % 997;                              // rein kosmetisch: welcher Ladetipp
    const liste = uistart_szenarienSortiert();
    if (!uistart_szenario(s.szenario) && liste.length) s.szenario = liste[0].id;
    if (typeof SCHWIERIGKEITEN !== 'undefined' && !uistart_hat(SCHWIERIGKEITEN, s.schwierigkeit)) {
      const k = uistart_schwierigkeiten();
      if (k.length) s.schwierigkeit = k[Math.floor(k.length / 2)];
    }
    // eigene Behälter: fremde Ergänzungen in #ks-start / #ks-ende bleiben unberührt
    const start = uiEl('ks-start'), ende = uiEl('ks-ende');
    if (start && !uiEl('ks-start-inhalt')) { const d = document.createElement('div'); d.id = 'ks-start-inhalt'; d.className = 'ks-start-rahmen'; start.insertBefore(d, start.firstChild); }
    if (ende && !uiEl('ks-start-endinhalt')) { const d = document.createElement('div'); d.id = 'ks-start-endinhalt'; d.className = 'ks-start-rahmen'; ende.insertBefore(d, ende.firstChild); }
    // Startwert-Feld: Eingabe merken (ohne neu zu zeichnen), Enter startet
    document.addEventListener('input', function (ev) {
      if (ev.target && ev.target.id === 'ks-start-seed') uistart_sicht().seed = String(ev.target.value || '').slice(0, 40);
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target && ev.target.id === 'ks-start-seed' && !ev.repeat) {
        ev.preventDefault();
        uistart_sicht().seed = String(ev.target.value || '').slice(0, 40);
        uistart_starte();
        render();
      }
    });
  },
  zeichne: function () {
    if (!state) return;
    const s = uistart_sicht();
    if (s.bildschirm !== state.bildschirm) {
      if (state.bildschirm === 'start' && s.bildschirm !== '') s.tipp = s.tipp + 1;   // neuer Tipp bei jeder Rückkehr
      s.bildschirm = state.bildschirm;
      if (state.bildschirm !== 'start') s.fehler = '';
    }
    if (state.bildschirm === 'start') {
      const el = uiEl('ks-start-inhalt');
      if (el) uiSetze(el, uistart_htmlStart());
    } else if (state.bildschirm === 'ende') {
      const el = uiEl('ks-start-endinhalt');
      if (el) uiSetze(el, uistart_htmlEnde());
      if (state.ergebnis) {
        const schluessel = state.seed + '#' + state.runde + '#' + state.ergebnis.stufe;
        if (s.endeTon !== schluessel) { s.endeTon = schluessel; uiTon(state.ergebnis.art === 'sieg' ? 'spielsieg' : 'spielniederlage'); }
      }
    }
  }
});

uiDialog('auftakt', uistart_zeichneAuftakt);

uiAktion('uistart-szenario', function (d) { if (uistart_szenario(d.id)) { uistart_sicht().szenario = d.id; uiTon('klick'); } });
uiAktion('uistart-stufe', function (d) { if (typeof SCHWIERIGKEITEN !== 'undefined' && uistart_hat(SCHWIERIGKEITEN, d.id)) { uistart_sicht().schwierigkeit = d.id; uiTon('klick'); } });
uiAktion('uistart-starten', function () { uistart_starte(); });
uiAktion('uistart-erweitert', function () { const s = uistart_sicht(); s.erweitert = !s.erweitert; });
uiAktion('uistart-weiter', function () {
  const s = uistart_sicht();
  let r = null;
  try { r = typeof ladeAutosave === 'function' ? ladeAutosave() : null; } catch (e) { r = null; }
  if (!r || !r.ok) s.fehler = (r && (r.fehler || r.text)) || 'Die automatische Sicherung konnte nicht geladen werden.';
  else { s.fehler = ''; uiTon('klick'); }
});
uiAktion('uistart-dialog', function (d) {
  const art = String(d.art || '');
  if (['speichern', 'anleitung', 'einstellungen', 'statistik'].indexOf(art) < 0 || !uistart_dialogDa(art)) return;
  if (art === 'speichern') oeffneDialog('speichern', { modus: 'laden' }); else oeffneDialog(art);
});
uiAktion('uistart-los', function () { if (typeof schliesseDialog === 'function') schliesseDialog(); });
uiAktion('uistart-nochmal', function () { uistart_nochmal(); });
uiAktion('uistart-zumstart', function () { if (typeof zurueckZumStart === 'function') zurueckZumStart(); });

// Enter: Auftakt schließen · Start: „Spiel starten“ · Ende: „Noch einmal spielen“ (außer die Kampagne führt)
uiTaste('Enter', function (ev, dialog) {
  if (!state) return false;
  if (dialog === 'auftakt') { schliesseDialog(); return true; }
  if (dialog) return false;
  if (state.bildschirm === 'start') { uistart_starte(); return true; }
  if (state.bildschirm === 'ende') { if (uistart_kampagneMoeglich()) return false; uistart_nochmal(); return true; }
  return false;
}, { auchImDialog: true });
