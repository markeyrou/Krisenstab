// ===== UI-KARTE (Agent ui-karte, Präfix uikarte_, CSS ks-karte-…) =====
// Zeichnet die Karte in #ks-karte als SVG aus GEO und GEO_DETAILS. Einmal gebaut, danach nur Attribute und Klassen.
// Öffentlich: uiKarteEbene(name) · uiKartePunkt(regionId) · uiKarteZeige(regionId, optionen) · uiKarteBildschirm(x, y) · uiKarteMassstab()
// Für andere Module:
//  - uiKarteMassstab() = Bildschirmpixel je Karteneinheit. Feste Bildschirmgröße in den Ebenen: translate(x y) scale(1 / uiKarteMassstab())
//    oder ohne Neuzeichnen per CSS: transform: translate(…px, …px) scale(var(--ks-karte-gegen)).
//  - Ändert sich der Zoom, ruft die Karte render() (gedrosselt), nach dem Schwenken einmal.
//  - Regionsflächen tragen data-region; Klick, Tap und Enter rufen uiRegionGeklickt(id), leere Karte uiRegionGeklickt(null).
//  - Ebenen von unten: Küste, Länder, Regionen, Schraffur, Flüsse, Grenzen, Front, Orte, Schrift, Zeichen, Rahmen, 'einheiten', Zielmarken, 'effekte'.
//    Die Zielmarken (Pfeil, Fadenkreuz) liegen bewusst über den Truppen, damit das Symbol nie verdeckt ist; sie lassen Klicks durch.
//  - UI.sicht.zielwahl.ziele leuchten als Ziele. Im Gegnerzug zeigt die Karte die Kontrolle aus UI.sicht.rundeVorher
//    und färbt eine Region erst um, wenn ihr Gefecht abgespielt wird (UI.sicht.gegnerzugSchritt).

// reine Anzeige-Werte (keine Spielregeln)
const uikarte_W = {
  TIPP_PX: 8,          // darunter gilt eine Zeigerbewegung als Antippen
  ZOOM_MAX: 6,         // Bildschirmpixel je Karteneinheit
  ZOOM_KNOPF: 1.5,
  FLUG_MS: 460,
  FERN: 0.85,          // darunter Europa-Ansicht: nur das Wichtigste
  DETAIL: 1.9,         // ab hier alle Namen und Einzelheiten
  RENDER_MS: 34,       // Abstand der Neuzeichnungen anderer Module beim Zoomen
  RUHE_MS: 170,
  UMFAERBEN_MS: 600    // im Gegnerzug: so spät nach Beginn eines Gefechts wechselt die Farbe
};

UI.sicht.karte = { k: 1, tx: 0, ty: 0, breite: 0, hoehe: 0, kMin: 0.2, kMax: uikarte_W.ZOOM_MAX, kStart: 1, frei: false, stufe: 1 };

let uikarte_dom = null;        // Elemente der gebauten Karte
let uikarte_schilder = [];     // alles, was Platz braucht: Namen, Zeichen, Zielmarken
const uikarte_merk = {
  warSpiel: false, spielKennung: '', neuStart: false, startBis: 0, nurSicht: false, beobachter: false, wunsch: null,
  flug: 0, flugZiel: null, absicht: null, tZoom: 0, tRuhe: 0, tSchritt: 0, tUmfaerben: 0,
  rem: 18, remFuer: null, remSchilder: 0, familie: '', titelFamilie: '', messer: null, breiten: {},
  paare: [], hauptstadt: null, anzahl: {}, stapel: {}, stapelKennung: '', gemessen: false, tMessen: 0, tNachlauf: 0, auswahl: null, schritt: -1, schrittVoll: -1, fokus: null
};
const uikarte_zeiger = { punkte: {}, anzahl: 0, startX: 0, startY: 0, geschoben: false, schluckeBis: 0 };

// ---------- kleine Hilfen ----------
function uikarte_hat(obj, schluessel) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel); }
function uikarte_klemme(w, a, b) { return w < a ? a : (w > b ? b : w); }
function uikarte_z(n) { return String(Math.round(n * 10) / 10); }
function uikarte_istRegion(id) {
  return typeof id === 'string' && typeof REGIONEN !== 'undefined' && uikarte_hat(REGIONEN, id) && uikarte_hat(GEO.regionen, id);
}
function uikarte_regionIds() {
  const liste = (typeof REGION_IDS !== 'undefined' && Array.isArray(REGION_IDS)) ? REGION_IDS : Object.keys(GEO.regionen);
  return liste.filter(uikarte_istRegion);
}
function uikarte_details() {
  const d = (typeof GEO_DETAILS !== 'undefined' && GEO_DETAILS && typeof GEO_DETAILS === 'object') ? GEO_DETAILS : {};
  return {
    fluesse: Array.isArray(d.fluesse) ? d.fluesse : [], orte: Array.isArray(d.orte) ? d.orte : [],
    meere: Array.isArray(d.meere) ? d.meere : [], laenderNamen: Array.isArray(d.laenderNamen) ? d.laenderNamen : []
  };
}
function uikarte_sym(name, groesse) { return typeof symbol === 'function' ? symbol(name, groesse) : ''; }
function uikarte_bewegt() {
  if (state && state.einstellungen && state.einstellungen.animation === false) return false;
  try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) { /* dann mit Bewegung */ }
  return true;
}
function uikarte_attr(el, name, wert) {
  const merk = '__uikarte_' + name;
  if (el[merk] === wert) return;
  el[merk] = wert;
  if (wert === null) el.removeAttribute(name); else el.setAttribute(name, wert);
}
// SVG-Elemente kennen die Eigenschaft hidden nicht: das Attribut setzen
function uikarte_verstecke(el, weg) { uikarte_attr(el, 'hidden', weg ? '' : null); }
function uikarte_zeigeEl(el, an) {
  if (!el || el.__uikarteAn === an) return;
  el.__uikarteAn = an;
  if (an) el.classList.remove('ks-karte-aus'); else el.classList.add('ks-karte-aus');
}
// Breite eines Pfades (nur M, l, L, z) in Karteneinheiten: Platz für den Regionsnamen
function uikarte_pfadBreite(d) {
  const teile = String(d).match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g) || [];
  let x = 0, y = 0, sx = 0, sy = 0, befehl = '', min = Infinity, max = -Infinity, i = 0;
  while (i < teile.length) {
    const t = teile[i];
    if (/[a-zA-Z]/.test(t)) { befehl = t; i += 1; if (befehl === 'z' || befehl === 'Z') { x = sx; y = sy; } continue; }
    const a = Number(t), b = Number(teile[i + 1]);
    i += 2;
    if (!isFinite(a) || !isFinite(b)) continue;
    if (befehl === 'M') { x = a; y = b; sx = x; sy = y; befehl = 'L'; }
    else if (befehl === 'm') { x += a; y += b; sx = x; sy = y; befehl = 'l'; }
    else if (befehl === 'L') { x = a; y = b; }
    else { x += a; y += b; }
    if (x < min) min = x;
    if (x > max) max = x;
  }
  return max > min ? max - min : 0;
}

// ---------- Schrift messen (für die Platzvergabe der Beschriftung) ----------
function uikarte_rem() {
  const m = uikarte_merk;
  const fuer = document.documentElement.getAttribute('data-schrift') || '';
  if (m.remFuer !== fuer) {
    m.remFuer = fuer;
    try {
      const stil = window.getComputedStyle(document.documentElement);
      m.rem = parseFloat(stil.fontSize) || 18;
      m.familie = (stil.getPropertyValue('--ks-schrift-familie') || '').trim() || 'sans-serif';
      m.titelFamilie = (stil.getPropertyValue('--ks-titel-familie') || '').trim() || 'serif';
    } catch (e) { m.rem = 18; m.familie = 'sans-serif'; m.titelFamilie = 'serif'; }
    m.breiten = {};
  }
  return m.rem;
}
function uikarte_textBreite(text, px, gewicht, titel, sperrung) {
  const m = uikarte_merk;
  const schluessel = (titel ? 't' : 's') + gewicht + '|' + px + '|' + text;
  if (uikarte_hat(m.breiten, schluessel)) return m.breiten[schluessel];
  if (m.messer === null) {
    try { m.messer = document.createElement('canvas').getContext('2d') || false; } catch (e) { m.messer = false; }
  }
  let b = 0;
  if (m.messer) {
    try { m.messer.font = gewicht + ' ' + px + 'px ' + (titel ? m.titelFamilie : m.familie); b = m.messer.measureText(text).width; } catch (e) { b = 0; }
  }
  if (!(b > 0)) b = text.length * px * 0.58;
  b += (sperrung || 0) * px * text.length;
  m.breiten[schluessel] = b;
  return b;
}

// ---------- Karte einmal bauen ----------
function uikarte_fest(x, y, klasse, inhalt, zusatz) {
  return '<g class="ks-karte-fest ks-karte-blend ks-karte-aus' + (klasse ? ' ' + klasse : '') + '" style="--x:' + uikarte_z(x) + 'px;--y:' + uikarte_z(y) + 'px"' +
    (zusatz || '') + '>' + inhalt + '</g>';
}
function uikarte_knopf(wie, name, titel, sym, ersatz) {
  return '<button type="button" class="ks-knopf ks-knopf-rund ks-karte-knopf" data-akt="karte-zoom" data-wie="' + wie + '" aria-label="' + uiEsc(name) + '" title="' + uiEsc(titel) + '">' +
    (uikarte_sym(sym, 24) || uiEsc(ersatz)) + '</button>';
}
function uikarte_baue() {
  if (uikarte_dom) return true;
  if (typeof document === 'undefined' || typeof GEO === 'undefined' || !GEO || !GEO.regionen || typeof REGIONEN === 'undefined') return false;
  const karte = uiEl('ks-karte');
  if (!karte) return false;
  const W = uikarte_W, m = uikarte_merk, det = uikarte_details(), ids = uikarte_regionIds();
  const schilder = [], orte = [], t = [];
  const neuesSchild = function (s) { schilder.push(s); return ' data-schild="' + (schilder.length - 1) + '"'; };

  // Hauptstadt des Spielers (aus den Ortsdaten, kein fester Name im Code)
  m.hauptstadt = null;
  for (const o of det.orte) { if (o && o.art === 'hauptstadt' && uikarte_istRegion(o.region) && REGIONEN[o.region].land === 'ua') m.hauptstadt = o.region; }

  t.push('<svg id="ks-karte-svg" class="ks-karte-svg" role="group" aria-label="Karte. Regionen mit der Tabulatortaste erreichen, mit Enter auswählen." data-stufe="1">');
  t.push('<defs>' +
    '<pattern id="ks-karte-muster-ru" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect class="ks-karte-muster-ru" width="4.2" height="10"/></pattern>' +
    '<pattern id="ks-karte-muster-ua" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect class="ks-karte-muster-ua" width="4.2" height="10"/></pattern>' +
    '</defs>');
  t.push('<g id="ks-karte-welt">');

  // 1. Küste (Flachwasser-Schein; das Meer selbst ist der Hintergrund des Behälters)
  t.push('<g class="ks-karte-e-kueste" aria-hidden="true">');
  if (typeof GEO.kueste === 'string' && GEO.kueste) {
    t.push('<path class="ks-karte-kueste-schein" d="' + uiEsc(GEO.kueste) + '"/><path class="ks-karte-kueste" d="' + uiEsc(GEO.kueste) + '"/>');
  }
  t.push('</g>');

  // 2. Länder (neutral)
  t.push('<g class="ks-karte-e-laender" aria-hidden="true">');
  for (const l of (Array.isArray(GEO.laender) ? GEO.laender : [])) { if (l && typeof l.d === 'string') t.push('<path class="ks-k-land" d="' + uiEsc(l.d) + '"/>'); }
  t.push('</g>');

  // 3. Saum: Staatsgrenze der Ukraine nach außen (liegt unter den Regionen, nur die äußere Hälfte bleibt sichtbar)
  t.push('<g class="ks-karte-e-saum" aria-hidden="true">');
  for (const id of ids) { if (REGIONEN[id].land === 'ua') t.push('<path class="ks-karte-saum" d="' + uiEsc(GEO.regionen[id].d) + '"/>'); }
  t.push('</g>');

  // 4. Regionen (antippbar) und Schraffur für besetztes Gebiet
  t.push('<g class="ks-karte-e-regionen">');
  for (const id of ids) {
    t.push('<path class="ks-k-region ks-karte-region" data-akt="karte-region" data-region="' + uiEsc(id) + '" tabindex="0" role="button" aria-label="' + uiEsc(REGIONEN[id].name) + '" d="' + uiEsc(GEO.regionen[id].d) + '"/>');
  }
  t.push('</g><g class="ks-karte-e-schraffur" aria-hidden="true">');
  for (const id of ids) t.push('<path class="ks-karte-schraffur" data-schraffur="' + uiEsc(id) + '" d="' + uiEsc(GEO.regionen[id].d) + '"/>');
  t.push('</g>');

  // 5. Flüsse
  t.push('<g class="ks-karte-e-fluesse" aria-hidden="true">');
  for (const f of det.fluesse) {
    if (f && typeof f.d === 'string') t.push('<path class="ks-k-fluss" style="stroke-width:' + uikarte_z(uikarte_klemme(Number(f.breite) || 1.5, 1, 4)) + 'px" d="' + uiEsc(f.d) + '"/>');
  }
  t.push('</g>');

  // 6. Staatsgrenzen zwischen Spielregionen und die Frontlinie
  m.paare = [];
  let staat = '';
  const grenzen = (GEO.grenzen && typeof GEO.grenzen === 'object') ? GEO.grenzen : {};
  for (const schluessel in grenzen) {
    if (!uikarte_hat(grenzen, schluessel) || typeof grenzen[schluessel] !== 'string') continue;
    const ab = schluessel.split('|');
    if (ab.length !== 2 || !uikarte_istRegion(ab[0]) || !uikarte_istRegion(ab[1])) continue;
    m.paare.push({ a: ab[0], b: ab[1], d: grenzen[schluessel] });
    if (REGIONEN[ab[0]].land !== REGIONEN[ab[1]].land) staat += grenzen[schluessel];
  }
  t.push('<g class="ks-karte-e-grenzen" aria-hidden="true">' + (staat ? '<path class="ks-karte-staatsgrenze" d="' + uiEsc(staat) + '"/>' : '') + '</g>');
  t.push('<g class="ks-karte-e-front" aria-hidden="true"><path class="ks-k-front-schein" id="ks-karte-front-schein" d=""/><path class="ks-k-front" id="ks-karte-front" d=""/></g>');
  t.push('<g class="ks-karte-e-flaechen" id="ks-karte-flaechen" aria-hidden="true"></g>');

  // 7. Orte
  t.push('<g class="ks-karte-e-orte" aria-hidden="true">');
  for (const o of det.orte) {
    if (!o || !isFinite(o.x) || !isFinite(o.y)) continue;
    const eigene = uikarte_istRegion(o.region);
    const rang = eigene ? 1 : (Number(o.rang) || 2);
    const kMin = eigene ? W.FERN : (rang === 1 ? 0.5 : (rang === 2 ? 0.95 : W.DETAIL));
    let inhalt = o.art === 'hauptstadt' ? '<circle class="ks-karte-ortring" r="5.2"/><circle class="ks-k-ort" r="2.6"/>' : '<circle class="ks-k-ort" r="' + (o.art === 'gross' ? 3.4 : 2.8) + '"/>';
    const name = String(o.name || '');
    if (name && (!eigene || name !== REGIONEN[o.region].name)) {
      const zusatz = neuesSchild({
        art: 'ort', x: o.x, y: o.y, text: name, rem: 0.85, gewicht: 600, titel: false, sperr: 0, anker: 'start', vxRem: 0.5, vyRem: 0, hRem: 1.15,
        vorrang: eigene ? 6.5 : (rang === 1 ? 5.6 : (rang === 2 ? 7 : 9)), kMin: eigene ? 2.2 : kMin, kMax: Infinity, pflichtAb: Infinity, platz: 0, an: true
      });
      inhalt += '<text class="ks-karte-ortname ks-karte-blend ks-karte-aus"' + zusatz + '>' + uiEsc(name) + '</text>';
    }
    orte.push({ kMin: kMin });
    t.push(uikarte_fest(o.x, o.y, 'ks-karte-ort', inhalt, ' data-ort="' + (orte.length - 1) + '"'));
  }
  t.push('</g>');

  // 8. Beschriftung: Flüsse, Meere, Länder, Regionen
  t.push('<g class="ks-karte-e-schrift" aria-hidden="true">');
  for (const f of det.fluesse) {
    if (!f || !f.name || !isFinite(f.x) || !isFinite(f.y)) continue;
    const zusatz = neuesSchild({ art: 'fluss', x: f.x, y: f.y, text: String(f.name), rem: 0.85, gewicht: 500, titel: true, sperr: 0.1, anker: 'mitte', vxRem: 0, vyRem: 0, hRem: 1.1, vorrang: 10, kMin: 1.5, kMax: Infinity, pflichtAb: Infinity, platz: 0, an: true });
    t.push(uikarte_fest(f.x, f.y, '', '<text class="ks-k-meername ks-karte-flussname" transform="rotate(' + uikarte_z(Number(f.winkel) || 0) + ')">' + uiEsc(f.name) + '</text>', zusatz));
  }
  for (const s of det.meere) {
    if (!s || !s.name || !isFinite(s.x) || !isFinite(s.y)) continue;
    const zusatz = neuesSchild({ art: 'meer', x: s.x, y: s.y, text: String(s.name), rem: 1.15, gewicht: 500, titel: true, sperr: 0.1, anker: 'mitte', vxRem: 0, vyRem: 0, hRem: 1.5, vorrang: 4, kMin: 0, kMax: Infinity, pflichtAb: Infinity, platz: 0, an: true });
    t.push(uikarte_fest(s.x, s.y, '', '<text class="ks-k-meername ks-karte-meername">' + uiEsc(s.name) + '</text>', zusatz));
  }
  for (const l of det.laenderNamen) {
    if (!l || !l.name || !isFinite(l.x) || !isFinite(l.y)) continue;
    const rang = Number(l.rang) || 2;
    const text = String(l.name).toLocaleUpperCase('de-DE');
    const zusatz = neuesSchild({
      art: 'land', x: l.x, y: l.y, text: text, rem: rang === 1 ? 1.15 : 1, gewicht: 600, titel: true, sperr: 0.14, anker: 'mitte', vxRem: 0, vyRem: 0, hRem: 1.45,
      vorrang: 4.4 + rang * 1.2, kMin: rang === 1 ? 0 : (rang === 2 ? 0.5 : 1.25), kMax: l.id === 'ua' ? W.FERN : Infinity, pflichtAb: Infinity, platz: 0, an: true
    });
    t.push(uikarte_fest(l.x, l.y, '', '<text class="ks-k-landname ks-karte-landname' + (rang === 1 ? ' ks-karte-landname-gross' : '') + '">' + uiEsc(text) + '</text>', zusatz));
  }
  const regSchild = {};
  for (const id of ids) {
    const p = GEO.regionen[id].mitte;
    const name = String(REGIONEN[id].name);
    regSchild[id] = { name: schilder.length };
    const zusatz = neuesSchild({
      art: 'region', region: id, x: p[0], y: p[1], text: (id === m.hauptstadt ? '★ ' : '') + name, rem: 1, gewicht: 700, titel: false, sperr: 0, anker: 'mitte', vxRem: 0, vyRem: 0, hRem: 1.2,
      vorrang: 3, kMin: W.FERN, kMax: Infinity, pflichtAb: Infinity, platz: uikarte_pfadBreite(GEO.regionen[id].d), an: true
    });
    t.push(uikarte_fest(p[0], p[1], '', '<text class="ks-k-name ks-karte-name" data-name="' + uiEsc(id) + '">' + (id === m.hauptstadt ? '<tspan class="ks-karte-stern">★ </tspan>' : '') + uiEsc(name) + '</text>', zusatz));
  }
  t.push('</g>');

  // 9. Regions-Zeichen (Befestigung, Flugabwehr, Fabrik im Bau, Raketenschaden)
  t.push('<g class="ks-karte-e-zeichen" aria-hidden="true">');
  for (const id of ids) {
    const p = GEO.regionen[id].mitte;
    regSchild[id].zeichen = schilder.length;
    const zusatz = neuesSchild({ art: 'zeichen', region: id, x: p[0], y: p[1], text: '', anker: 'mitte', kandidaten: [[0, 0]], b: 0, h: 0, vorrang: 2, kMin: W.FERN, kMax: Infinity, pflichtAb: Infinity, platz: 0, an: false });
    t.push(uikarte_fest(p[0], p[1], 'ks-karte-zeichen', '', zusatz));
  }
  t.push('</g>');

  // 10. Rahmen: Berater-Tipp, mögliche Ziele, Auswahl, Tastaturfokus
  t.push('<g class="ks-karte-e-rahmen" aria-hidden="true">' +
    '<path class="ks-karte-rahmen ks-karte-tipp" id="ks-karte-tipp" d="" hidden/>' +
    '<g id="ks-karte-zielrahmen"></g>' +
    '<path class="ks-karte-rahmen ks-karte-gewaehlt-schatten" id="ks-karte-gewaehlt-schatten" d="" hidden/>' +
    '<path class="ks-karte-rahmen ks-k-gewaehlt" id="ks-karte-gewaehlt" d="" hidden/>' +
    '<path class="ks-karte-rahmen ks-karte-fokus" id="ks-karte-fokus" d="" hidden/></g>');

  // 11. leere Ebene für die Truppen-Marken anderer Module (Karten-Koordinaten)
  t.push('<g id="ks-karte-ebene-einheiten" class="ks-karte-ebene"></g>');

  // 12. Zielmarken (Symbol je Ziel, nicht nur Farbe): über den Truppen, damit das Symbol nie verdeckt ist; lassen Klicks durch
  t.push('<g class="ks-karte-e-zielmarken" aria-hidden="true">');
  for (const id of ids) {
    const p = GEO.regionen[id].mitte;
    regSchild[id].zielmarke = schilder.length;
    const zusatz = neuesSchild({ art: 'zielmarke', region: id, x: p[0], y: p[1], text: '', anker: 'mitte', kandidaten: [[0, 0]], b: 0, h: 0, vorrang: 0, kMin: 0, kMax: Infinity, pflichtAb: 0, platz: 0, an: false });
    t.push(uikarte_fest(p[0], p[1], 'ks-karte-zielmarke', '', zusatz));
  }
  t.push('</g>');

  // 13. leere Ebene für Effekte anderer Module
  t.push('<g id="ks-karte-ebene-effekte" class="ks-karte-ebene"></g>');
  t.push('</g></svg>');
  t.push('<div class="ks-karte-knoepfe" role="group" aria-label="Kartenansicht">' +
    uikarte_knopf('plus', 'Karte vergrößern', 'Vergrößern (Taste +)', 'zoom_plus', '+') +
    uikarte_knopf('minus', 'Karte verkleinern', 'Verkleinern (Taste −)', 'zoom_minus', '−') +
    uikarte_knopf('start', 'Karte zentrieren', 'Zentrieren', 'zentrieren', '⌂') + '</div>');

  karte.insertAdjacentHTML('afterbegin', t.join(''));

  // Elemente einsammeln
  const d = {
    karte: karte, svg: uiEl('ks-karte-svg'), welt: uiEl('ks-karte-welt'),
    einheiten: uiEl('ks-karte-ebene-einheiten'), effekte: uiEl('ks-karte-ebene-effekte'),
    front: uiEl('ks-karte-front'), frontSchein: uiEl('ks-karte-front-schein'), flaechen: uiEl('ks-karte-flaechen'),
    tipp: uiEl('ks-karte-tipp'), zielrahmen: uiEl('ks-karte-zielrahmen'), gewaehlt: uiEl('ks-karte-gewaehlt'),
    gewaehltSchatten: uiEl('ks-karte-gewaehlt-schatten'), fokus: uiEl('ks-karte-fokus'), regionen: {}, orte: orte
  };
  if (!d.svg || !d.welt) return false;
  for (const el of karte.querySelectorAll('[data-schild]')) { const s = schilder[Number(el.getAttribute('data-schild'))]; if (s) s.el = el; }
  for (const el of karte.querySelectorAll('[data-ort]')) { const o = orte[Number(el.getAttribute('data-ort'))]; if (o) o.el = el; }
  for (const id of ids) d.regionen[id] = { name: schilder[regSchild[id].name], zeichen: schilder[regSchild[id].zeichen], zielmarke: schilder[regSchild[id].zielmarke] };
  for (const el of karte.querySelectorAll('.ks-karte-region')) { const id = el.getAttribute('data-region'); if (uikarte_hat(d.regionen, id)) d.regionen[id].flaeche = el; }
  for (const el of karte.querySelectorAll('.ks-karte-schraffur')) { const id = el.getAttribute('data-schraffur'); if (uikarte_hat(d.regionen, id)) d.regionen[id].schraffur = el; }
  for (const el of karte.querySelectorAll('.ks-karte-name')) { const id = el.getAttribute('data-name'); if (uikarte_hat(d.regionen, id)) d.regionen[id].text = el; }
  uikarte_schilder = schilder.filter(function (s) { return !!s.el; });
  uikarte_dom = d;

  // Eingaben
  // Mausklick soll keine Region fokussieren: sonst würde Enter („Runde beenden“) an der Karte hängen bleiben
  karte.addEventListener('mousedown', function (ev) { if (!uikarte_imKnopf(ev.target)) ev.preventDefault(); });
  karte.addEventListener('pointerdown', uikarte_zeigerAb);
  karte.addEventListener('pointermove', uikarte_zeigerZug);
  karte.addEventListener('pointerup', uikarte_zeigerAuf);
  karte.addEventListener('pointercancel', uikarte_zeigerAuf);
  karte.addEventListener('wheel', uikarte_rad, { passive: false });
  karte.addEventListener('click', uikarte_klickFang, true);
  karte.addEventListener('click', uikarte_klick);
  karte.addEventListener('keydown', uikarte_taste);
  karte.addEventListener('focusin', uikarte_fokusAn);
  karte.addEventListener('focusout', uikarte_fokusAus);
  if (typeof ResizeObserver === 'function') { m.beobachter = true; new ResizeObserver(uikarte_groesse).observe(karte); }
  else window.addEventListener('resize', uikarte_groesse);
  return true;
}

// ---------- Ansicht: Maßstab k (Pixel je Karteneinheit) und Verschiebung tx, ty ----------
function uikarte_begrenze(k, tx, ty) {
  const s = UI.sicht.karte, vb = GEO.viewBox;
  k = uikarte_klemme(k, s.kMin, s.kMax);
  const xa = s.breite - (vb[0] + vb[2]) * k, xb = -vb[0] * k, ya = s.hoehe - (vb[1] + vb[3]) * k, yb = -vb[1] * k;
  return { k: k, tx: xa > xb ? (xa + xb) / 2 : uikarte_klemme(tx, xa, xb), ty: ya > yb ? (ya + yb) / 2 : uikarte_klemme(ty, ya, yb) };
}
function uikarte_setze(k, tx, ty) {
  const s = UI.sicht.karte, d = uikarte_dom, W = uikarte_W;
  if (!d || !(s.breite > 0)) return;
  const z = uikarte_begrenze(k, tx, ty);
  const zoomNeu = Math.abs(z.k - s.k) > 1e-7 || !d.gesetzt;
  if (!zoomNeu && Math.abs(z.tx - s.tx) < 0.01 && Math.abs(z.ty - s.ty) < 0.01) return;
  s.k = z.k; s.tx = z.tx; s.ty = z.ty;
  d.gesetzt = true;
  d.welt.setAttribute('transform', 'matrix(' + z.k.toFixed(5) + ' 0 0 ' + z.k.toFixed(5) + ' ' + z.tx.toFixed(2) + ' ' + z.ty.toFixed(2) + ')');
  if (zoomNeu) {
    d.karte.style.setProperty('--ks-karte-gegen', (1 / z.k).toFixed(5));
    d.karte.style.setProperty('--ks-karte-massstab', z.k.toFixed(5));
    s.stufe = z.k < W.FERN ? 0 : (z.k < W.DETAIL ? 1 : 2);
    uikarte_attr(d.svg, 'data-stufe', String(s.stufe));
    uikarte_ordne();
  }
  uikarte_melde(zoomNeu);
}
// Andere Module neu zeichnen lassen: beim Zoomen gedrosselt (Marken bleiben gleich groß), nach dem Schwenken einmal
function uikarte_melde(zoom) {
  const m = uikarte_merk, W = uikarte_W;
  if (!UI.bereit) return;
  if (zoom && !m.tZoom) m.tZoom = setTimeout(function () { m.tZoom = 0; uikarte_renderSicht(); }, W.RENDER_MS);
  if (m.tRuhe) clearTimeout(m.tRuhe);
  m.tRuhe = setTimeout(function () { m.tRuhe = 0; uikarte_renderSicht(); }, W.RUHE_MS);
}
function uikarte_renderSicht() {
  const m = uikarte_merk;
  if (!state || state.bildschirm !== 'spiel' || m.nurSicht) return;
  m.nurSicht = true;
  try { render(); } finally { m.nurSicht = false; }
  uikarte_planeMessung(false);
}
function uikarte_stoppeFlug() {
  const m = uikarte_merk;
  if (m.flug && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(m.flug);
  m.flug = 0; m.flugZiel = null; m.absicht = null;
}
function uikarte_fliege(k, tx, ty, ms) {
  const s = UI.sicht.karte, m = uikarte_merk;
  if (!(s.breite > 0)) return;
  const z = uikarte_begrenze(k, tx, ty);
  uikarte_stoppeFlug();
  const a = { k: s.k, cx: (s.breite / 2 - s.tx) / s.k, cy: (s.hoehe / 2 - s.ty) / s.k };
  const b = { k: z.k, cx: (s.breite / 2 - z.tx) / z.k, cy: (s.hoehe / 2 - z.ty) / z.k };
  const nah = Math.abs(a.k - b.k) < 1e-4 && Math.hypot(a.cx - b.cx, a.cy - b.cy) * a.k < 1.5;
  if (!(ms > 0) || nah || !uikarte_bewegt() || typeof requestAnimationFrame !== 'function') { uikarte_setze(z.k, z.tx, z.ty); return; }
  m.flugZiel = z;
  let t0 = -1;
  const schritt = function (jetzt) {
    if (t0 < 0) t0 = jetzt;
    const t = uikarte_klemme((jetzt - t0) / ms, 0, 1);
    if (t >= 1) { m.flug = 0; m.flugZiel = null; m.absicht = null; uikarte_setze(z.k, z.tx, z.ty); return; }
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const kk = a.k * Math.pow(b.k / a.k, e);
    uikarte_setze(kk, s.breite / 2 - (a.cx + (b.cx - a.cx) * e) * kk, s.hoehe / 2 - (a.cy + (b.cy - a.cy) * e) * kk);
    m.flug = requestAnimationFrame(schritt);
  };
  m.flug = requestAnimationFrame(schritt);
}
function uikarte_zoomeUm(faktor, px, py, ms) {
  const s = UI.sicht.karte, m = uikarte_merk;
  if (!(s.breite > 0) || !isFinite(faktor) || faktor <= 0) return;
  const von = m.flugZiel || s;
  const k = uikarte_klemme(von.k * faktor, s.kMin, s.kMax);
  const mx = (px - von.tx) / von.k, my = (py - von.ty) / von.k;
  s.frei = true; m.neuStart = false;
  if (ms > 0) uikarte_fliege(k, px - mx * k, py - my * k, ms);
  else { uikarte_stoppeFlug(); uikarte_setze(k, px - mx * k, py - my * k); }
}
// Mittlere x-Lage der eigenen Frontregionen (für die Startansicht im Hochformat)
function uikarte_frontMitteX(ersatz) {
  if (!state || !uikarte_hat(state, 'regionen') || typeof istFront !== 'function') return ersatz;
  let summe = 0, n = 0;
  for (const id of uikarte_regionIds()) {
    if (uikarte_hat(state.regionen, id) && state.regionen[id].kontrolle === 'ua' && istFront(id)) { summe += GEO.regionen[id].mitte[0]; n += 1; }
  }
  return n > 0 ? summe / n : ersatz;
}
// Startansicht = GEO.theater; im Hochformat füllt die Karte die Höhe und zeigt die Front. ganz: Theater vollständig
function uikarte_startSicht(ganz) {
  const s = UI.sicht.karte, th = GEO.theater;
  let k = Math.min(s.breite / th[2], s.hoehe / th[3]);
  let cx = th[0] + th[2] / 2;
  const cy = th[1] + th[3] / 2;
  if (!ganz && s.breite / s.hoehe < (th[2] / th[3]) * 0.72) {
    k = s.hoehe / th[3];
    const halb = s.breite / k / 2;
    cx = uikarte_klemme(uikarte_frontMitteX(cx), th[0] + halb, th[0] + th[2] - halb);
  }
  return uikarte_begrenze(k, s.breite / 2 - cx * k, s.hoehe / 2 - cy * k);
}
function uikarte_messe(vomBeobachter) {
  const d = uikarte_dom, s = UI.sicht.karte, m = uikarte_merk, vb = GEO.viewBox;
  if (!d) return false;
  const b = d.karte.clientWidth, h = d.karte.clientHeight;
  if (!(b > 0) || !(h > 0)) return false;
  const neu = b !== s.breite || h !== s.hoehe;
  if (!neu && !m.neuStart) return true;
  const altB = s.breite;
  const absicht = m.flug ? m.absicht : null;
  s.breite = b; s.hoehe = h;
  s.kMin = Math.max(b / vb[2], h / vb[3]);
  s.kMax = Math.max(uikarte_W.ZOOM_MAX, s.kMin * 4);
  const start = uikarte_startSicht(false);
  s.kStart = start.k;
  // Startansicht: beim ersten Mal, bei neuer Breite und solange sich das Layout kurz nach dem Start noch setzt
  if (m.neuStart || altB === 0 || (!s.frei && (b !== altB || Date.now() < m.startBis))) {
    uikarte_stoppeFlug();
    uikarte_setze(start.k, start.tx, start.ty);
    if (m.neuStart && (vomBeobachter || !m.beobachter)) {
      // das Layout steht: Startansicht gilt, aufgeschobene Schwenks nachholen
      m.neuStart = false;
      const w = m.wunsch;
      m.wunsch = null;
      if (w) { uiKarteZeige(w.id, w.optionen); return true; }
    }
  } else {
    // oben verankert bleiben (unten klappt die Auswahl-Zeile auf und zu)
    uikarte_setze(s.k, s.tx + (b - altB) / 2, s.ty);
  }
  if (neu && !m.neuStart) {
    if (absicht && m.flug) {
      // eine laufende Fahrt zielt neu auf die geänderte Kartengröße
      uikarte_fliege(absicht.k, s.breite / 2 - absicht.x * absicht.k, s.hoehe * absicht.ay - absicht.y * absicht.k, 320);
      if (m.flug) m.absicht = absicht;
    } else if (state && state.auswahl && uikarte_istRegion(state.auswahl.region) && !UI.sicht.gegnerzugLaeuft) {
      uikarte_haltSichtbar(state.auswahl.region);
    }
  }
  return true;
}
function uikarte_groesse() {
  if (!uikarte_dom || !state || state.bildschirm !== 'spiel') return;
  uikarte_messe(true);
}
// Kleinster Schwenk, der den Regionspunkt in den sichtbaren Teil holt
function uikarte_haltSichtbar(id) {
  const s = UI.sicht.karte, m = uikarte_merk;
  if (!uikarte_istRegion(id) || !(s.breite > 0) || m.neuStart) return;
  const p = GEO.regionen[id].mitte, z = m.flugZiel || s;
  const rx = Math.min(90, s.breite * 0.2), ry = Math.min(76, s.hoehe * 0.22);
  const x = z.tx + p[0] * z.k, y = z.ty + p[1] * z.k;
  let dx = 0, dy = 0;
  if (x < rx) dx = rx - x; else if (x > s.breite - rx) dx = s.breite - rx - x;
  if (y < ry) dy = ry - y; else if (y > s.hoehe - ry) dy = s.hoehe - ry - y;
  if (dx !== 0 || dy !== 0) uikarte_fliege(z.k, z.tx + dx, z.ty + dy, 280);
}

// ---------- Öffentliche Schnittstelle ----------
function uiKarteEbene(name) {
  if (!uikarte_baue()) return null;
  if (name === 'einheiten') return uikarte_dom.einheiten;
  if (name === 'effekte') return uikarte_dom.effekte;
  return null;
}
function uiKartePunkt(regionId) {
  if (typeof GEO === 'undefined' || !GEO || !uikarte_hat(GEO.regionen, regionId)) return null;
  const p = GEO.regionen[regionId].mitte;
  return (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])) ? [p[0], p[1]] : null;
}
function uiKarteMassstab() { return UI.sicht.karte.k; }
function uiKarteBildschirm(x, y) {
  const s = UI.sicht.karte;
  let links = 0, oben = 0;
  if (uikarte_baue()) { const r = uikarte_dom.karte.getBoundingClientRect(); links = r.left; oben = r.top; }
  return { x: links + s.tx + (Number(x) || 0) * s.k, y: oben + s.ty + (Number(y) || 0) * s.k };
}
// optionen (alle freiwillig): sofort (ohne Fahrt) · immer (auch wenn schon gut sichtbar) · zoom (Pixel je Karteneinheit) · yAnteil (0–1: Höhe, auf der die Region landen soll)
function uiKarteZeige(regionId, optionen) {
  const p = uiKartePunkt(regionId);
  if (!p || !uikarte_baue()) return false;
  const s = UI.sicht.karte, m = uikarte_merk, o = (optionen && typeof optionen === 'object') ? optionen : {};
  if (m.neuStart || !(s.breite > 0)) { m.wunsch = { id: regionId, optionen: o }; return true; }
  const z = m.flugZiel || s;
  let k = z.k;
  if (typeof o.zoom === 'number' && isFinite(o.zoom) && o.zoom > 0) k = uikarte_klemme(o.zoom, s.kMin, s.kMax);
  else if (k < Math.min(s.kStart, uikarte_W.FERN)) k = s.kStart;
  const hatAnteil = typeof o.yAnteil === 'number' && isFinite(o.yAnteil);
  const zx = s.breite / 2, zy = s.hoehe * (hatAnteil ? uikarte_klemme(o.yAnteil, 0.12, 0.88) : 0.5);
  if (!o.immer && !hatAnteil && Math.abs(k - z.k) < 1e-6) {
    const x = z.tx + p[0] * k, y = z.ty + p[1] * k, rx = s.breite * 0.2, ry = s.hoehe * 0.2;
    if (x >= rx && x <= s.breite - rx && y >= ry && y <= s.hoehe - ry) return true;
  }
  s.frei = true;
  uikarte_fliege(k, zx - p[0] * k, zy - p[1] * k, o.sofort ? 0 : uikarte_W.FLUG_MS);
  // merken, wohin die Region soll: ändert sich die Kartengröße während der Fahrt (Auswahl-Zeile klappt auf), wird neu gezielt
  if (m.flug) m.absicht = { x: p[0], y: p[1], ay: zy / s.hoehe, k: k };
  return true;
}

// ---------- Eingaben ----------
function uikarte_tippeRegion(id) {
  if (!state || state.bildschirm !== 'spiel') return;
  const reg = uikarte_istRegion(id) ? id : null;
  if (typeof uiRegionGeklickt === 'function') { uiRegionGeklickt(reg); return; }
  // Ersatz ohne ui-panel: Zielwahl bedienen, sonst nur auswählen und abwählen
  if (UI.sicht.gegnerzugLaeuft) return;
  const zw = UI.sicht.zielwahl;
  if (zw && typeof zw === 'object' && Array.isArray(zw.ziele)) {
    if (reg === null || zw.ziele.indexOf(reg) < 0) return;
    delete UI.sicht.zielwahl;
    if (typeof zw.fn === 'function') { try { zw.fn(reg); } catch (e) { /* fremder Rückruf darf die Karte nicht anhalten */ } }
    return;
  }
  if (state.phase !== 'spieler') return;
  const gleiche = state.auswahl && state.auswahl.region === reg;
  if (reg === null || gleiche) { if (typeof auswahlLeeren === 'function') auswahlLeeren(); }
  else if (typeof waehleRegion === 'function') waehleRegion(reg);
}
function uikarte_regionBei(x, y) {
  if (typeof document.elementsFromPoint !== 'function') return null;
  const liste = document.elementsFromPoint(x, y);
  for (const el of liste) {
    if (el === uikarte_dom.karte) break;
    if (el.classList && el.classList.contains('ks-karte-region')) return el.getAttribute('data-region');
  }
  return null;
}
function uikarte_imKnopf(el) { return !!(el && el.closest && el.closest('.ks-karte-knoepfe')); }
function uikarte_zeigerAb(ev) {
  if (ev.pointerType === 'mouse' && ev.button !== 0) return;
  if (uikarte_imKnopf(ev.target)) return;
  const z = uikarte_zeiger;
  z.punkte[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
  z.anzahl = Object.keys(z.punkte).length;
  if (z.anzahl === 1) { z.startX = ev.clientX; z.startY = ev.clientY; z.geschoben = false; z.schluckeBis = 0; }
  else { z.geschoben = true; uikarte_ergreife(ev.pointerId); }
  uikarte_stoppeFlug();
}
function uikarte_ergreife(zeigerId) {
  const d = uikarte_dom;
  uikarte_merk.neuStart = false;
  UI.sicht.karte.frei = true;
  d.karte.classList.add('ks-karte-zieht');
  try { d.karte.setPointerCapture(zeigerId); } catch (e) { /* ohne Fang geht es auch */ }
}
function uikarte_kneif() {
  const z = uikarte_zeiger, r = uikarte_dom.karte.getBoundingClientRect();
  const p = Object.keys(z.punkte).map(function (id) { return z.punkte[id]; });
  if (p.length < 2) return null;
  return { abstand: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), x: (p[0].x + p[1].x) / 2 - r.left, y: (p[0].y + p[1].y) / 2 - r.top };
}
function uikarte_zeigerZug(ev) {
  const z = uikarte_zeiger, s = UI.sicht.karte;
  if (!uikarte_hat(z.punkte, ev.pointerId)) return;
  const p = z.punkte[ev.pointerId];
  if (z.anzahl === 1) {
    if (!z.geschoben) {
      if (Math.hypot(ev.clientX - z.startX, ev.clientY - z.startY) < uikarte_W.TIPP_PX) return;
      z.geschoben = true;
      uikarte_ergreife(ev.pointerId);
    }
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
    p.x = ev.clientX; p.y = ev.clientY;
    uikarte_setze(s.k, s.tx + dx, s.ty + dy);
  } else if (z.anzahl === 2) {
    const vor = uikarte_kneif();
    p.x = ev.clientX; p.y = ev.clientY;
    const nach = uikarte_kneif();
    if (!vor || !nach || !(vor.abstand > 0)) return;
    const k = uikarte_klemme(s.k * (nach.abstand / vor.abstand), s.kMin, s.kMax);
    const mx = (vor.x - s.tx) / s.k, my = (vor.y - s.ty) / s.k;
    uikarte_setze(k, nach.x - mx * k, nach.y - my * k);
  } else {
    p.x = ev.clientX; p.y = ev.clientY;
  }
}
function uikarte_zeigerAuf(ev) {
  const z = uikarte_zeiger, d = uikarte_dom;
  if (!uikarte_hat(z.punkte, ev.pointerId)) return;
  delete z.punkte[ev.pointerId];
  z.anzahl = Object.keys(z.punkte).length;
  try { d.karte.releasePointerCapture(ev.pointerId); } catch (e) { /* war nicht gefangen */ }
  if (z.anzahl === 0) {
    d.karte.classList.remove('ks-karte-zieht');
    // nach dem Verschieben zählt das Loslassen nicht als Antippen
    if (z.geschoben) z.schluckeBis = Date.now() + 350;
    z.geschoben = false;
  }
}
function uikarte_klickFang(ev) {
  const z = uikarte_zeiger;
  if (z.schluckeBis > 0 && Date.now() < z.schluckeBis && !uikarte_imKnopf(ev.target)) { ev.stopPropagation(); ev.preventDefault(); }
  z.schluckeBis = 0;
}
// Klick, den niemand sonst verarbeitet: fremde Marke über einer Region oder leere Karte
function uikarte_klick(ev) {
  const el = ev.target;
  if (!el || !el.closest || el.closest('[data-akt]') || uikarte_imKnopf(el)) return;
  if (!state || state.bildschirm !== 'spiel') return;
  uikarte_tippeRegion(uikarte_regionBei(ev.clientX, ev.clientY));
  render();
}
function uikarte_rad(ev) {
  if (!uikarte_dom || !state || state.bildschirm !== 'spiel') return;
  ev.preventDefault();
  let dy = ev.deltaY;
  if (ev.deltaMode === 1) dy *= 32; else if (ev.deltaMode === 2) dy *= 300;
  if (!isFinite(dy) || dy === 0) return;
  const r = uikarte_dom.karte.getBoundingClientRect();
  const faktor = Math.exp(-uikarte_klemme(dy, -260, 260) * (ev.ctrlKey ? 0.01 : 0.0022));
  uikarte_zoomeUm(faktor, ev.clientX - r.left, ev.clientY - r.top, 0);
}
function uikarte_taste(ev) {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  const el = ev.target;
  if (!el || !el.classList || !el.classList.contains('ks-karte-region')) return;
  ev.preventDefault();
  uikarte_tippeRegion(el.getAttribute('data-region'));
  render();
}
function uikarte_fokusAn(ev) {
  const el = ev.target, d = uikarte_dom;
  if (!el || !el.classList || !el.classList.contains('ks-karte-region')) return;
  let sichtbar = true;
  try { sichtbar = el.matches(':focus-visible'); } catch (e) { sichtbar = true; }
  const id = el.getAttribute('data-region');
  if (!sichtbar || !uikarte_istRegion(id)) return;
  uikarte_merk.fokus = id;
  d.fokus.setAttribute('d', GEO.regionen[id].d);
  uikarte_verstecke(d.fokus, false);
  uikarte_haltSichtbar(id);
}
function uikarte_fokusAus() {
  const d = uikarte_dom;
  uikarte_merk.fokus = null;
  if (d && d.fokus) uikarte_verstecke(d.fokus, true);
}
function uikarte_knopfZoom(wie) {
  const s = UI.sicht.karte, m = uikarte_merk, W = uikarte_W;
  if (!uikarte_dom || !(s.breite > 0)) return;
  if (wie === 'plus') uikarte_zoomeUm(W.ZOOM_KNOPF, s.breite / 2, s.hoehe / 2, 240);
  else if (wie === 'minus') uikarte_zoomeUm(1 / W.ZOOM_KNOPF, s.breite / 2, s.hoehe / 2, 240);
  else {
    // Zentrieren: erst der ganze Schauplatz, beim zweiten Druck ganz Europa
    const ziel = uikarte_startSicht(true), von = m.flugZiel || s, th = GEO.theater;
    const schonDa = Math.abs(von.k - ziel.k) < ziel.k * 0.02 && Math.abs(von.tx - ziel.tx) < 6 && Math.abs(von.ty - ziel.ty) < 6;
    m.neuStart = false;
    if (schonDa && s.kMin < ziel.k * 0.95) {
      s.frei = true;
      uikarte_fliege(s.kMin, s.breite / 2 - (th[0] + th[2] / 2) * s.kMin, s.hoehe / 2 - (th[1] + th[3] / 2) * s.kMin, W.FLUG_MS);
    } else {
      s.frei = false;
      uikarte_fliege(ziel.k, ziel.tx, ziel.ty, W.FLUG_MS);
    }
  }
}

// ---------- Zustand lesen ----------
// Angezeigte Kontrolle: im Gegnerzug der Stand vor dem Zug, umgefärbt wird erst mit dem abgespielten Gefecht
function uikarte_anzeigeKontrolle() {
  if (!UI.sicht.gegnerzugLaeuft || !state.bericht) return null;
  const v = UI.sicht.rundeVorher;
  if (!v || typeof v !== 'object' || !v.kontrolle || typeof v.kontrolle !== 'object' || v.runde !== state.bericht.runde) return null;
  const k = {};
  for (const id in v.kontrolle) { if (uikarte_hat(v.kontrolle, id)) k[id] = v.kontrolle[id]; }
  const sb = UI.sicht.uibericht;
  const liste = (sb && Array.isArray(sb.schritte) && sb.schritte.length) ? sb.schritte : (Array.isArray(state.bericht.schritte) ? state.bericht.schritte : []);
  const bis = Math.min(uikarte_merk.schrittVoll, liste.length - 1);
  for (let i = 0; i <= bis; i++) {
    const st = liste[i];
    if (st && st.typ === 'gefecht' && st.erobert === true && uikarte_istRegion(st.ziel) && (st.angreifer === 'ua' || st.angreifer === 'ru')) k[st.ziel] = st.angreifer;
  }
  return k;
}
// Während des Gegnerzugs den abgespielten Schritt verfolgen (ui-bericht zeichnet seine Schritte ohne render())
function uikarte_folgeGegnerzug() {
  const m = uikarte_merk;
  if (m.tSchritt) { clearTimeout(m.tSchritt); m.tSchritt = 0; }
  if (!state || state.bildschirm !== 'spiel' || !UI.sicht.gegnerzugLaeuft) {
    if (m.tUmfaerben) { clearTimeout(m.tUmfaerben); m.tUmfaerben = 0; }
    m.schritt = -1; m.schrittVoll = -1;
    return;
  }
  const jetzt = typeof UI.sicht.gegnerzugSchritt === 'number' ? UI.sicht.gegnerzugSchritt : -1;
  if (jetzt !== m.schritt) {
    m.schritt = jetzt;
    if (m.tUmfaerben) clearTimeout(m.tUmfaerben);
    if (m.schrittVoll !== jetzt - 1) { m.schrittVoll = jetzt - 1; uikarte_gleiche(); }
    else uikarte_planeMessung(true);   // die Marken des Gegners sind weitergezogen
    m.tUmfaerben = setTimeout(function () {
      m.tUmfaerben = 0;
      if (!state || state.bildschirm !== 'spiel' || !UI.sicht.gegnerzugLaeuft || m.schritt !== jetzt) return;
      m.schrittVoll = jetzt;
      uikarte_gleiche();
    }, uikarte_bewegt() ? uikarte_W.UMFAERBEN_MS : 0);
  }
  m.tSchritt = setTimeout(uikarte_folgeGegnerzug, 120);
}
function uikarte_ziele(aus, laeuft) {
  const zw = UI.sicht.zielwahl;
  if (zw && typeof zw === 'object' && Array.isArray(zw.ziele)) return { art: 'wahl', ids: zw.ziele.filter(uikarte_istRegion) };
  const leer = { art: null, ids: [] };
  const dialog = uiDialogArt();
  if (dialog) {
    // Gefechtsvorschau: nur das gewählte Ziel bleibt markiert, sonst ruht die Karte hinter dem Dialog
    const ziel = (dialog === 'gefecht' && state.dialog) ? state.dialog.ziel : null;
    return (uikarte_istRegion(ziel) && uikarte_hat(state.regionen, ziel) && state.regionen[ziel].kontrolle !== 'ua') ? { art: 'angriff', ids: [ziel] } : leer;
  }
  if (!laeuft || !uikarte_istRegion(aus.region) || !Array.isArray(aus.einheiten) || aus.einheiten.length === 0) return leer;
  try {
    if (aus.modus === 'bewegen') return typeof bewegungsZiele === 'function' ? { art: 'bewegen', ids: bewegungsZiele(aus.einheiten).filter(uikarte_istRegion) } : leer;
    if (aus.modus === 'angreifen') return typeof angriffsZiele === 'function' ? { art: 'angriff', ids: angriffsZiele(aus.einheiten).filter(uikarte_istRegion) } : leer;
    if (typeof angriffsZiele === 'function') return { art: 'vorschlag', ids: angriffsZiele(aus.einheiten).filter(uikarte_istRegion) };
  } catch (e) { /* fremde Logik darf die Karte nicht anhalten */ }
  return leer;
}
// Sieht der Spieler die Truppenstärke einer gegnerischen Region genau?
function uikarte_bekannt(id, kontrolle) {
  if (kontrolle[id] === 'ua') return true;
  if (typeof aufgeklaert === 'function') { try { if (aufgeklaert(id)) return true; } catch (e) { /* dann nur Nachbarn */ } }
  const nb = REGIONEN[id].nachbarn;
  for (let i = 0; i < nb.length; i++) { if (kontrolle[nb[i]] === 'ua') return true; }
  return false;
}

// ---------- Zeichen und Marken ----------
// f = Pixel je Zeichen-Einheit (wächst mit der Schriftgröße)
function uikarte_zeichenHtml(chips, f, vx, vy) {
  const h = 24 * f, luecke = 4 * f;
  let gesamt = 0;
  for (const c of chips) gesamt += (c.zahl ? 41 : 27) * f;
  gesamt += luecke * (chips.length - 1);
  let x = -gesamt / 2, html = '';
  for (const c of chips) {
    const b = (c.zahl ? 41 : 27) * f;
    html += '<g class="ks-karte-chip ' + c.klasse + '" transform="translate(' + uikarte_z(x) + ' ' + uikarte_z(-h / 2) + ')">' +
      '<rect class="ks-karte-chip-grund" width="' + uikarte_z(b) + '" height="' + uikarte_z(h) + '" rx="' + uikarte_z(h / 2) + '"/>' +
      '<g transform="translate(' + uikarte_z(5.5 * f) + ' ' + uikarte_z(4 * f) + ')">' + uikarte_sym(c.sym, Math.round(16 * f)) + '</g>' +
      (c.zahl ? '<text class="ks-karte-chip-zahl" x="' + uikarte_z(b - 9.5 * f) + '" y="' + uikarte_z(h / 2 + 0.5) + '">' + uiEsc(c.zahl) + '</text>' : '') + '</g>';
    x += b + luecke;
  }
  return { html: '<g transform="translate(' + uikarte_z(vx) + ' ' + uikarte_z(vy) + ')">' + html + '</g>', breite: gesamt, hoehe: h };
}
function uikarte_zielmarkeHtml(art, stil, f, vx, vy) {
  let zeichen;
  if (art === 'bewegen') zeichen = '<path d="M-7.5 0h14M1.5 -6l6 6-6 6"/>';
  else if (art === 'angriff') zeichen = '<circle r="5.2"/><path d="M0 -10.5v5M0 5.5v5M-10.5 0h5M5.5 0h5"/>';
  else zeichen = '<circle r="6.5"/><circle class="ks-karte-zielmarke-punkt" r="2.2"/>';
  return '<g transform="translate(' + uikarte_z(vx) + ' ' + uikarte_z(vy) + ') scale(' + (Math.round(f * 100) / 100) + ')"><g class="ks-karte-zielmarke-puls ks-karte-zielmarke-' + stil + '">' +
    '<circle class="ks-karte-zielmarke-grund" r="15.5"/>' + zeichen + '</g></g>';
}

// ---------- Zustand auf die Karte übertragen ----------
function uikarte_gleiche() {
  const d = uikarte_dom, m = uikarte_merk, W = uikarte_W;
  if (!d || !state || !uikarte_hat(state, 'regionen')) return;
  const ids = uikarte_regionIds();
  uikarte_rem();
  const laeuft = state.phase === 'spieler' && !UI.sicht.gegnerzugLaeuft && !state.ergebnis;
  const aus = (state.auswahl && typeof state.auswahl === 'object') ? state.auswahl : { region: null, einheiten: [], modus: null };
  const gewaehlt = (uikarte_istRegion(aus.region) && !UI.sicht.gegnerzugLaeuft) ? aus.region : null;

  // angezeigte Kontrolle und Truppen je Region
  const ueber = uikarte_anzeigeKontrolle();
  const kontrolle = {}, zahl = {};
  for (const id of ids) {
    const r = uikarte_hat(state.regionen, id) ? state.regionen[id] : null;
    let k = r && r.kontrolle === 'ua' ? 'ua' : 'ru';
    if (ueber && uikarte_hat(ueber, id) && (ueber[id] === 'ua' || ueber[id] === 'ru')) k = ueber[id];
    kontrolle[id] = k;
    zahl[id] = { n: 0, staerke: 0 };
  }
  for (const e of (Array.isArray(state.einheiten) ? state.einheiten : [])) {
    if (e && uikarte_hat(zahl, e.region)) { zahl[e.region].n += 1; zahl[e.region].staerke += Number(e.staerke) || 0; }
  }
  m.anzahl = zahl;

  const ziele = uikarte_ziele(aus, laeuft);
  const istZiel = {};
  for (const id of ziele.ids) istZiel[id] = true;
  const mitMarke = ziele.art === 'bewegen' || ziele.art === 'angriff' || ziele.art === 'wahl';

  let tipp = null;
  if (laeuft && !gewaehlt && !UI.sicht.zielwahl && typeof beraterTipp === 'function') {
    try { const t = beraterTipp(); if (t && uikarte_istRegion(t.region)) tipp = t.region; } catch (e) { tipp = null; }
  }
  // Sperrgebiet des Szenarios (für den Spieler nicht angreifbar): gedämpft zeigen
  const sperre = {};
  try {
    const sz = typeof szenario === 'function' ? szenario() : null;
    if (sz && Array.isArray(sz.sperrgebiet)) { for (const id of sz.sperrgebiet) sperre[id] = true; }
  } catch (e) { /* ohne Szenariodaten keine Sperre */ }
  const imBau = {};
  for (const b of (Array.isArray(state.bau) ? state.bau : [])) { if (b && b.seite === 'ua' && b.art === 'fabrik' && uikarte_hat(zahl, b.region)) imBau[b.region] = true; }

  let flaechen = '', rahmen = '';
  for (const id of ids) {
    const R = d.regionen[id], r = uikarte_hat(state.regionen, id) ? state.regionen[id] : {};
    const kon = kontrolle[id], heimat = REGIONEN[id].land === 'ua' ? 'ua' : 'ru';
    const n = zahl[id].n, ziel = uikarte_hat(istZiel, id);
    const stil = ziele.art === 'bewegen' ? 'bewegen' : (ziele.art === 'wahl' ? (kon === 'ua' ? 'bewegen' : 'angriff') : 'angriff');

    // Fläche: Farbe nach Kontrolle, Schraffur für besetztes Gebiet
    const gesperrt = uikarte_hat(sperre, id) && kon !== 'ua';
    uikarte_attr(R.flaeche, 'class', 'ks-k-region ks-karte-region ' + (kon === 'ua' ? 'ks-k-ua' : (heimat === 'ru' ? 'ks-k-ru ks-k-ru-heimat' : 'ks-k-ru')) + (gesperrt ? ' ks-karte-gesperrt' : ''));
    if (kon !== heimat) uikarte_attr(R.schraffur, 'fill', 'url(#ks-karte-muster-' + kon + ')');
    uikarte_attr(R.schraffur, 'class', 'ks-karte-schraffur' + (kon !== heimat ? ' ks-karte-schraffur-an' : ''));

    // Vorlesetext: Name, Kontrolle, Truppen, Ausbau
    const bef = Number(r.befestigung) || 0, fla = Number(r.flugabwehr) || 0, schaden = Number(r.schaden) || 0;
    let wort = REGIONEN[id].name + ', ' + (kon === 'ua' ? 'ukrainisch kontrolliert' : 'russisch kontrolliert') + (kon !== heimat ? ' (besetzt)' : '');
    if (gesperrt) wort += ', Sperrgebiet in diesem Szenario';
    if (n === 0) wort += ', keine Einheiten';
    else wort += ', ' + n + (n === 1 ? ' Einheit' : ' Einheiten') + (uikarte_bekannt(id, kontrolle) ? ', Stärke ' + zahl[id].staerke : ', Stärke unbekannt');
    if (bef > 0) wort += ', Befestigung ' + bef;
    if (fla > 0) wort += ', Flugabwehr ' + fla;
    if (uikarte_hat(imBau, id)) wort += ', Fabrik im Bau';
    if (schaden > 0) wort += ', Raketenschaden';
    if (id === gewaehlt) wort += ', ausgewählt';
    if (ziel && mitMarke) wort += stil === 'bewegen' ? ', mögliches Ziel' : ', mögliches Angriffsziel';
    uikarte_attr(R.flaeche, 'aria-label', wort);
    uikarte_attr(R.flaeche, 'aria-pressed', id === gewaehlt ? 'true' : 'false');

    // Zielmarke und Zielrahmen
    const zm = R.zielmarke;
    zm.an = ziel && mitMarke;
    zm.zielArt = ziele.art; zm.stil = stil;
    if (zm.an) {
      flaechen += '<path class="ks-k-schimmer' + (stil === 'angriff' ? ' ks-k-schimmer-angriff' : '') + '" d="' + GEO.regionen[id].d + '"/>';
      rahmen += '<path class="ks-karte-rahmen ks-k-ziel-' + stil + '" d="' + GEO.regionen[id].d + '"/>';
    } else if (ziel) {
      rahmen += '<path class="ks-karte-rahmen ks-karte-vorschlag" d="' + GEO.regionen[id].d + '"/>';
    }

    // Name
    const sn = R.name;
    const pflicht = id === gewaehlt || (ziel && mitMarke) || id === tipp || id === m.hauptstadt;
    const anFront = n > 0 && typeof istFront === 'function' && istFront(id);
    sn.kMin = pflicht ? 0 : W.FERN;
    sn.pflichtAb = pflicht ? 0 : Infinity;
    sn.vorrangig = anFront;
    sn.vorrang = pflicht ? 1 : (anFront ? (kon === 'ua' ? 1.4 : 1.6) - Math.min(sn.platz, 400) / 4000 : 3 + (1 - Math.min(sn.platz, 400) / 400) * 0.9);
    sn.rem = id === gewaehlt ? 1.15 : 1;
    uikarte_attr(R.text, 'class', 'ks-k-name ks-karte-name' + (id === gewaehlt ? ' ks-karte-name-gewaehlt' : ''));

    // Regions-Zeichen
    const chips = [];
    if (bef > 0) chips.push({ sym: 'befestigung', zahl: String(bef), klasse: 'ks-karte-chip-bef' });
    if (kon === 'ua' && fla > 0) chips.push({ sym: 'flugabwehr', zahl: String(fla), klasse: 'ks-karte-chip-fla' });
    if (kon === 'ua' && uikarte_hat(imBau, id)) chips.push({ sym: 'fabrik', zahl: '', klasse: 'ks-karte-chip-bau' });
    if (kon === 'ua' && schaden > 0) chips.push({ sym: 'rakete', zahl: '−' + schaden, klasse: 'ks-karte-chip-schaden' });
    const sz = R.zeichen;
    sz.an = chips.length > 0;
    sz.chips = chips;
  }
  uiSetze(d.flaechen, flaechen);
  uiSetze(d.zielrahmen, rahmen);

  // Frontlinie: alle Grenzlinien zwischen Nachbarn mit verschiedener Kontrolle
  let front = '';
  for (const p of m.paare) { if (kontrolle[p.a] !== kontrolle[p.b]) front += p.d; }
  uikarte_attr(d.front, 'd', front);
  uikarte_attr(d.frontSchein, 'd', front);

  // Auswahl-Rahmen und Berater-Tipp
  uikarte_attr(d.gewaehlt, 'd', gewaehlt ? GEO.regionen[gewaehlt].d : '');
  uikarte_attr(d.gewaehltSchatten, 'd', gewaehlt ? GEO.regionen[gewaehlt].d : '');
  uikarte_verstecke(d.gewaehlt, !gewaehlt);
  uikarte_verstecke(d.gewaehltSchatten, !gewaehlt);
  uikarte_attr(d.tipp, 'd', tipp ? GEO.regionen[tipp].d : '');
  uikarte_verstecke(d.tipp, !tipp);

  uikarte_lege();
  uikarte_planeMessung(true);

  // neu gewählte Region in den sichtbaren Teil holen
  if (gewaehlt !== m.auswahl) { m.auswahl = gewaehlt; if (gewaehlt) uikarte_haltSichtbar(gewaehlt); }
}

// Kasten der Truppen-Marken einer Region in Pixeln um den Regionspunkt: gemessen (uikarte_nachmessen) oder angenommen
function uikarte_stapel(id) {
  const m = uikarte_merk;
  if (m.gemessen) return uikarte_hat(m.stapel, id) ? m.stapel[id] : null;   // die gezeichneten Marken zählen (im Gegnerzug weicht der Stand ab)
  if (!uikarte_hat(m.anzahl, id) || !(m.anzahl[id].n > 0)) return null;
  const f = m.rem / 18;
  return { l: -31 * f, t: -25 * f, r: 31 * f, b: 24 * f };
}
// Lage von Namen, Zeichen und Zielmarken rund um die Truppen-Marken, danach Platzvergabe
function uikarte_lege() {
  const d = uikarte_dom, m = uikarte_merk;
  if (!d) return;
  const rem = uikarte_rem(), f = rem / 18;
  for (const id in d.regionen) {
    if (!uikarte_hat(d.regionen, id)) continue;
    const R = d.regionen[id], kasten = uikarte_stapel(id);
    const mitte = kasten ? (kasten.l + kasten.r) / 2 : 0;
    const zm = R.zielmarke, sz = R.zeichen, sn = R.name;
    if (zm.an) {
      // mittig auf der Oberkante des eigenen Stapels (eindeutig zugeordnet), ohne Truppen mitten in der Region
      zm.kandidaten = [kasten ? [mitte, kasten.t - 0.35 * rem] : [0, 0]];
      zm.b = 1.9 * rem; zm.h = 1.9 * rem;
      uiSetze(zm.el, uikarte_zielmarkeHtml(zm.zielArt, zm.stil, f, zm.kandidaten[0][0], zm.kandidaten[0][1]));
    }
    // Name: unter dem Stapel, sonst rechts, links oder darüber
    sn.b = uikarte_textBreite(sn.text, Math.round(sn.rem * rem * 10) / 10, sn.gewicht, false, 0);
    sn.h = sn.hRem * rem;
    if (kasten) {
      const hoch = (kasten.t + kasten.b) / 2, luft = 0.3 * rem, halb = sn.b / 2 - 0.4 * rem;
      const unten = kasten.b + sn.h / 2 + 0.1 * rem, oben = kasten.t - sn.h / 2 - 0.1 * rem;
      sn.kandidaten = [[mitte, unten], [kasten.r + sn.b / 2 + luft, hoch], [kasten.l - sn.b / 2 - luft, hoch], [mitte + halb, unten], [mitte - halb, unten],
        [mitte, oben], [mitte + halb, oben], [mitte - halb, oben]];
    } else {
      sn.kandidaten = [[0, zm.an ? 1.6 * rem : 0]];
    }
    if (sz.an) {
      const z = uikarte_zeichenHtml(sz.chips, f, 0, 0);
      sz.b = z.breite; sz.h = z.hoehe;
      if (kasten) {
        // über dem Stapel, sonst an dessen Ecken oder darunter; neben einer Zielmarke nach rechts gerückt
        const oben = kasten.t - sz.h / 2 - 0.25 * rem, unten = kasten.b + sz.h / 2 + 0.25 * rem, halb = sz.b / 2, luft = 0.5 * rem;
        const neben = zm.an ? 1.1 * rem + halb : 0;
        sz.kandidaten = [[mitte + neben, oben], [mitte + (zm.an ? neben : halb), oben], [mitte - (zm.an ? neben : halb), oben],
          [kasten.r + halb + luft, kasten.t + sz.h / 2], [kasten.l - halb - luft, kasten.t + sz.h / 2], [kasten.r + halb + luft, kasten.b - sz.h / 2], [kasten.l - halb - luft, kasten.b - sz.h / 2],
          [mitte + halb, unten], [mitte - halb, unten]];
      } else {
        const hoch = zm.an ? -1.75 * rem : -1.5 * rem;
        sz.kandidaten = [[0, hoch], [0, 1.5 * rem + (zm.an ? sn.h : 0)], [sz.b / 4, hoch], [-sz.b / 4, hoch]];
      }
      uiSetze(sz.el, z.html);
    }
  }
  for (const s of uikarte_schilder) {
    if (s.art === 'zeichen' || s.art === 'zielmarke' || s.art === 'region') continue;
    s.b = uikarte_textBreite(s.text, Math.round(s.rem * rem * 10) / 10, s.gewicht, s.titel, s.sperr);
    s.h = s.hRem * rem;
    s.kandidaten = [[s.anker === 'start' ? s.vxRem * rem + s.b / 2 : s.vxRem * rem, s.vyRem * rem]];
    if (s.art === 'ort') uikarte_attr(s.el, 'x', uikarte_z(s.vxRem * rem));
  }
  uikarte_schilder.sort(function (a, b) { return a.vorrang - b.vorrang; });
  uikarte_ordne();
}
// Die Marken zeichnet ein anderes Modul nach der Karte: erst danach messen (und noch einmal, wenn ihre Fahrt vorbei ist)
function uikarte_planeMessung(mitNachlauf) {
  const m = uikarte_merk;
  if (!m.tMessen) {
    const fn = function () { m.tMessen = 0; uikarte_nachmessen(); };
    m.tMessen = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16);
  }
  if (mitNachlauf) {
    if (m.tNachlauf) clearTimeout(m.tNachlauf);
    m.tNachlauf = setTimeout(function () { m.tNachlauf = 0; uikarte_nachmessen(); }, 620);
  }
}
function uikarte_nachmessen() {
  const d = uikarte_dom, m = uikarte_merk, s = UI.sicht.karte;
  if (!d || !state || state.bildschirm !== 'spiel' || !(s.breite > 0)) return;
  const marken = d.einheiten.querySelectorAll('.ks-smarke');
  const neu = {};
  let kennung = marken.length > 0 ? 'm;' : '';
  if (marken.length > 0) {
    const r0 = d.karte.getBoundingClientRect();
    const ids = uikarte_regionIds();
    const grenze = 110 * (m.rem / 18);
    for (const el of marken) {
      const r = el.getBoundingClientRect();
      if (!(r.width > 0) || !(r.height > 0)) continue;
      const mx = (r.left + r.right) / 2 - r0.left, my = (r.top + r.bottom) / 2 - r0.top;
      let beste = null, abstand = grenze;
      for (const id of ids) {
        const p = GEO.regionen[id].mitte;
        const a = Math.hypot(s.tx + p[0] * s.k - mx, s.ty + p[1] * s.k - my);
        if (a < abstand) { abstand = a; beste = id; }
      }
      if (beste === null) continue;
      const p = GEO.regionen[beste].mitte, x0 = r0.left + s.tx + p[0] * s.k, y0 = r0.top + s.ty + p[1] * s.k;
      const k = uikarte_hat(neu, beste) ? neu[beste] : (neu[beste] = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity });
      k.l = Math.min(k.l, Math.round(r.left - x0)); k.t = Math.min(k.t, Math.round(r.top - y0));
      k.r = Math.max(k.r, Math.round(r.right - x0)); k.b = Math.max(k.b, Math.round(r.bottom - y0));
    }
    for (const id of ids) { if (uikarte_hat(neu, id)) kennung += id + ':' + neu[id].l + ',' + neu[id].t + ',' + neu[id].r + ',' + neu[id].b + ';'; }
  }
  if (kennung === m.stapelKennung) return;
  m.stapelKennung = kennung;
  m.stapel = neu;
  m.gemessen = marken.length > 0;
  uikarte_lege();
}

// Platzvergabe: Wichtiges zuerst, was nicht hinpasst, bleibt weg (hängt nur vom Zoom ab, nicht vom Schwenk)
function uikarte_ordne() {
  const d = uikarte_dom, m = uikarte_merk, s = UI.sicht.karte, W = uikarte_W;
  if (!d) return;
  const k = s.k, belegt = [];
  // Truppen-Marken (fremdes Modul) stehen am Regionspunkt
  for (const id in d.regionen) {
    const kasten = uikarte_hat(d.regionen, id) ? uikarte_stapel(id) : null;
    if (!kasten) continue;
    const p = GEO.regionen[id].mitte;
    belegt.push([p[0] * k + kasten.l, p[1] * k + kasten.t, p[0] * k + kasten.r, p[1] * k + kasten.b]);
  }
  const frei = function (r) {
    for (let i = 0; i < belegt.length; i++) {
      const o = belegt[i];
      if (r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]) return false;
    }
    return true;
  };
  for (const e of uikarte_schilder) {
    let an = e.an === true && k >= e.kMin && k < e.kMax && e.b > 0 && Array.isArray(e.kandidaten);
    if (an) {
      const zwang = k >= e.pflichtAb;
      if (!zwang && !e.vorrangig && e.platz > 0 && k < W.DETAIL && e.platz * k < e.b * 0.72) an = false;
      let wahl = null, kasten = null;
      for (let j = 0; an && j < e.kandidaten.length && wahl === null; j++) {
        const c = e.kandidaten[j], cx = e.x * k + c[0], cy = e.y * k + c[1];
        const r = [cx - e.b / 2 - 3, cy - e.h / 2 - 1, cx + e.b / 2 + 3, cy + e.h / 2 + 1];
        if (j === 0) kasten = r;
        if (frei(r)) { wahl = c; kasten = r; }
      }
      if (an && wahl === null) { if (zwang) wahl = e.kandidaten[0]; else an = false; }
      if (an) {
        belegt.push(kasten);
        if (e.art === 'region') {
          const text = d.regionen[e.region].text;
          uikarte_attr(text, 'x', uikarte_z(wahl[0]));
          uikarte_attr(text, 'y', uikarte_z(wahl[1]));
        } else if (e.art === 'zeichen') {
          uikarte_attr(e.el.firstChild, 'transform', 'translate(' + uikarte_z(wahl[0]) + ' ' + uikarte_z(wahl[1]) + ')');
        }
      }
    }
    uikarte_zeigeEl(e.el, an);
  }
  for (const o of d.orte) uikarte_zeigeEl(o.el, k >= o.kMin);
}

function uikarte_zeichne() {
  const m = uikarte_merk;
  if (!state || state.bildschirm !== 'spiel' || !uikarte_hat(state, 'regionen')) { m.warSpiel = false; uikarte_folgeGegnerzug(); return; }
  if (!uikarte_baue()) return;
  const kennung = String(state.szenarioId) + '|' + String(state.seed);
  if (!m.warSpiel || m.spielKennung !== kennung) {
    m.warSpiel = true; m.spielKennung = kennung; m.neuStart = true; m.wunsch = null; m.auswahl = null;
    m.startBis = Date.now() + 600;
    UI.sicht.karte.frei = false;
  }
  uikarte_messe(false);
  if (m.nurSicht) return;
  document.documentElement.setAttribute('data-animation', (state.einstellungen && state.einstellungen.animation === false) ? 'aus' : 'an');
  uikarte_folgeGegnerzug();
  uikarte_gleiche();
}

// ---------- Anmeldung ----------
uiModul({ id: 'karte', init: function () { uikarte_baue(); }, zeichne: uikarte_zeichne });
uiAktion('karte-region', function (d) { uikarte_tippeRegion(d.region); });
uiAktion('karte-zoom', function (d) { uikarte_knopfZoom(d.wie); });
uiTaste('+', function () { if (!state || state.bildschirm !== 'spiel') return false; uikarte_knopfZoom('plus'); return true; });
uiTaste('-', function () { if (!state || state.bildschirm !== 'spiel') return false; uikarte_knopfZoom('minus'); return true; });
