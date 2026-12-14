// ===== UI-BERICHT: Gegnerzug auf der Karte abspielen, danach Dialog 'bericht' (Lagebericht) =====
// Öffentlich: uiStarteGegnerzug(). Anzeigezustand in UI.sicht.uibericht, Laufmerker UI.sicht.gegnerzugLaeuft.

const uibericht_NS = 'http://www.w3.org/2000/svg';
// Dauer je Schritt in ms (rein kosmetisch)
const uibericht_DAUER = { gefecht: 1300, rakete: 1150, bewegung: 850, verstaerkung: 650, sonst: 900 };
const uibericht_STUFENWORT = { durchbruch: 'Durchbruch', sieg: 'Sieg', patt: 'Patt', abgewehrt: 'Abgewehrt' };
const uibericht_KENNZAHLEN = [
  { feld: 'geld', wort: 'Geld', symbol: 'geld', max: false },
  { feld: 'rekruten', wort: 'Rekruten', symbol: 'rekruten', max: false },
  { feld: 'moral', wort: 'Moral', symbol: 'moral', max: true },
  { feld: 'unterstuetzung', wort: 'Westen', symbol: 'unterstuetzung', max: true }
];
const uibericht_MAX_WICHTIG = 6;

function uibericht_sicht() {
  if (!UI.sicht.uibericht || typeof UI.sicht.uibericht !== 'object') {
    UI.sicht.uibericht = { timer: [], index: -1, schritte: [], runde: -1, gruppe: null, alleOffen: -1 };
  }
  return UI.sicht.uibericht;
}
function uibericht_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function uibericht_istRegion(id) {
  return typeof id === 'string' && typeof REGIONEN !== 'undefined' && uibericht_hat(REGIONEN, id) &&
    typeof GEO !== 'undefined' && GEO && uibericht_hat(GEO.regionen, id);
}
function uibericht_zahl(n, ersatz) { n = Number(n); return Number.isFinite(n) ? n : ersatz; }
function uibericht_sym(name, groesse) { return typeof symbol === 'function' ? symbol(name, groesse) : ''; }

// ---------- Karte ----------
function uibericht_ebene() {
  if (typeof uiKarteEbene !== 'function') return null;
  let g = null;
  try { g = uiKarteEbene('effekte'); } catch (e) { g = null; }
  return (g && typeof g.appendChild === 'function' && g.ownerSVGElement !== undefined) ? g : null;
}
function uibericht_punkt(id) {
  if (!uibericht_istRegion(id)) return null;
  if (typeof uiKartePunkt === 'function') {
    try {
      const p = uiKartePunkt(id);
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) return [p[0], p[1]];
    } catch (e) { /* Rückfall auf GEO */ }
  }
  const m = GEO.regionen[id].mitte;
  return (Array.isArray(m) && Number.isFinite(m[0]) && Number.isFinite(m[1])) ? [m[0], m[1]] : null;
}
// Kartenmaß: wie viele Karteneinheiten ergeben 1 Bildschirmpixel
function uibericht_einheitJePixel(g) {
  try {
    const m = g.getScreenCTM();
    if (m && Number.isFinite(m.a) && Math.abs(m.a) > 1e-6) return 1 / Math.abs(m.a);
  } catch (e) { /* ignorieren */ }
  if (typeof uiKarteMassstab === 'function') {
    const z = uibericht_zahl(uiKarteMassstab(), 0);
    if (z > 0) return 1 / z;
  }
  return 1;
}
function uibericht_schriftPx() {
  try { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 18; } catch (e) { return 18; }
}
function uibericht_bewegungAn() {
  if (state && state.einstellungen && state.einstellungen.animation === false) return false;
  try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) { /* egal */ }
  return true;
}
function uibericht_el(name, attr, klasse) {
  const el = document.createElementNS(uibericht_NS, name);
  if (klasse) el.setAttribute('class', klasse);
  for (const k in attr) { if (uibericht_hat(attr, k)) el.setAttribute(k, String(attr[k])); }
  return el;
}

// Welche Schritte lassen sich zeigen? (bekannte Form, gültige Regionen)
function uibericht_zielVon(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.typ === 'gefecht' || s.typ === 'rakete') return uibericht_istRegion(s.ziel) ? s.ziel : null;
  if (s.typ === 'bewegung') return uibericht_istRegion(s.nach) ? s.nach : null;
  if (uibericht_istRegion(s.region)) return s.region;
  if (uibericht_istRegion(s.ziel)) return s.ziel;
  return null;
}
function uibericht_zeigbar(s) { return uibericht_zielVon(s) !== null; }
function uibericht_schrittText(s) {
  if (s && typeof s.text === 'string' && s.text !== '') return s.text;
  const ziel = uibericht_zielVon(s);
  if (s && s.typ === 'gefecht') return 'Gefecht um ' + uiRegionName(ziel) + ': ' + (uibericht_STUFENWORT[s.stufe] || '') + '.';
  if (s && s.typ === 'bewegung') return 'Verlegung nach ' + uiRegionName(ziel) + '.';
  return uiRegionName(ziel);
}
// Bewertung aus Sicht der Ukraine: 'gut' | 'schlecht' | 'neutral'
function uibericht_ton(s) {
  if (!s) return 'neutral';
  if (s.typ === 'gefecht') {
    const uaGreiftAn = s.angreifer === 'ua';
    if (s.erobert === true) return uaGreiftAn ? 'gut' : 'schlecht';
    if (s.stufe === 'abgewehrt') return uaGreiftAn ? 'schlecht' : 'gut';
    return 'neutral';
  }
  if (s.typ === 'rakete') return s.abgefangen === true ? 'gut' : 'schlecht';
  if (s.typ === 'verstaerkung') return s.seite === 'ua' ? 'gut' : 'neutral';
  return 'neutral';
}

function uibericht_gruppe(ebene) {
  const s = uibericht_sicht();
  if (!s.gruppe) s.gruppe = uibericht_el('g', {}, 'ks-bericht-ebene');
  if (s.gruppe.parentNode !== ebene) ebene.appendChild(s.gruppe);
  return s.gruppe;
}
function uibericht_leere() {
  const s = uibericht_sicht();
  if (s.gruppe) { while (s.gruppe.firstChild) s.gruppe.removeChild(s.gruppe.firstChild); }
}
function uibericht_spaeter(fn, ms) {
  const s = uibericht_sicht();
  s.timer.push(setTimeout(fn, ms));
}
function uibericht_timerAus() {
  const s = uibericht_sicht();
  for (const t of s.timer) clearTimeout(t);
  s.timer = [];
}
// Linie zeichnet sich ein (nur wenn Bewegung erlaubt)
function uibericht_zeichneEin(pfad, dauer) {
  if (!uibericht_bewegungAn() || typeof pfad.animate !== 'function' || typeof pfad.getTotalLength !== 'function') return;
  let l = 0;
  try { l = pfad.getTotalLength(); } catch (e) { l = 0; }
  if (!(l > 0)) return;
  pfad.style.strokeDasharray = l + ' ' + l;
  try {
    pfad.animate([{ strokeDashoffset: l }, { strokeDashoffset: 0 }], { duration: dauer, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' });
  } catch (e) { pfad.style.strokeDasharray = ''; }
}
function uibericht_einblenden(el, dauer, verzug) {
  if (!uibericht_bewegungAn() || typeof el.animate !== 'function') return;
  try {
    el.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: dauer, delay: verzug || 0, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' });
  } catch (e) { /* egal */ }
}

// Pfeil (gebogen) von a nach b mit Spitze
function uibericht_pfeil(g, a, b, klasse, px, dauer) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.sqrt(dx * dx + dy * dy);
  if (!(len > 0)) return;
  const ux = dx / len, uy = dy / len;
  const kurz = Math.min(len * 0.22, 16 * px);
  const s0 = [a[0] + ux * kurz, a[1] + uy * kurz], s1 = [b[0] - ux * kurz, b[1] - uy * kurz];
  const k = [(s0[0] + s1[0]) / 2 - uy * len * 0.16, (s0[1] + s1[1]) / 2 + ux * len * 0.16];
  const breite = 5 * px;
  const pfad = uibericht_el('path', { d: 'M' + s0[0] + ' ' + s0[1] + ' Q' + k[0] + ' ' + k[1] + ' ' + s1[0] + ' ' + s1[1] }, 'ks-bericht-pfeil ' + klasse);
  pfad.style.strokeWidth = breite + 'px';
  g.appendChild(pfad);
  uibericht_zeichneEin(pfad, dauer * 0.55);
  // Spitze entlang der Endtangente
  let tx = s1[0] - k[0], ty = s1[1] - k[1];
  const tl = Math.sqrt(tx * tx + ty * ty) || 1;
  tx /= tl; ty /= tl;
  const sp = 15 * px, sb = 9 * px;
  const spitze = uibericht_el('polygon', {
    points: (s1[0] + tx * sp * 0.35) + ',' + (s1[1] + ty * sp * 0.35) + ' ' +
      (s1[0] - tx * sp - ty * sb) + ',' + (s1[1] - ty * sp + tx * sb) + ' ' +
      (s1[0] - tx * sp + ty * sb) + ',' + (s1[1] - ty * sp - tx * sb)
  }, 'ks-bericht-spitze ' + klasse);
  g.appendChild(spitze);
  uibericht_einblenden(spitze, 200, dauer * 0.45);
}
// Region leuchtet in der Farbe des Ergebnisses
function uibericht_leuchte(g, id, ton, verzug) {
  if (!uibericht_istRegion(id) || typeof GEO.regionen[id].d !== 'string') return;
  const f = uibericht_el('path', { d: GEO.regionen[id].d }, 'ks-bericht-leuchten ks-bericht-' + ton);
  g.appendChild(f);
  if (uibericht_bewegungAn() && typeof f.animate === 'function') {
    try { f.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], { duration: 700, delay: verzug || 0, fill: 'backwards' }); } catch (e) { /* egal */ }
  }
}
// Wort über einer Stelle (mind. 1.2rem am Bildschirm)
function uibericht_wort(g, p, text, ton, px, verzug) {
  const gr = uibericht_schriftPx() * 1.25 * px;
  const t = uibericht_el('text', { x: p[0], y: p[1] - gr * 1.2 }, 'ks-k-name ks-bericht-wort ks-bericht-wort-' + ton);
  t.style.fontSize = gr + 'px';
  t.style.strokeWidth = (4 * px) + 'px';
  t.textContent = text;
  g.appendChild(t);
  uibericht_einblenden(t, 260, verzug);
}
// nächstgelegene Region auf russischem/belarussischem Gebiet als Startpunkt der Rakete
function uibericht_raketenStart(ziel, p1) {
  let best = null, bd = Infinity;
  for (const id of REGION_IDS) {
    if (!uibericht_hat(state.regionen, id) || state.regionen[id].kontrolle !== 'ru' || REGIONEN[id].land === 'ua' || id === ziel) continue;
    const p = uibericht_punkt(id);
    if (!p) continue;
    const d = (p[0] - p1[0]) * (p[0] - p1[0]) + (p[1] - p1[1]) * (p[1] - p1[1]);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function uibericht_zeichneSchritt(s, g, dauer) {
  const px = uibericht_einheitJePixel(g);
  const ton = uibericht_ton(s);
  const ziel = uibericht_zielVon(s);
  const p1 = uibericht_punkt(ziel);
  if (!p1) return;
  if (s.typ === 'gefecht') {
    const von = Array.isArray(s.von) ? s.von.filter(uibericht_istRegion) : [];
    for (const v of von) { const p0 = uibericht_punkt(v); if (p0) uibericht_pfeil(g, p0, p1, 'ks-bericht-angriff', px, dauer); }
    const verzug = Math.round(dauer * 0.5);
    uibericht_spaeter(function () {
      const gg = uibericht_sicht().gruppe;
      if (!gg) return;
      uibericht_leuchte(gg, ziel, ton, 0);
      uibericht_wort(gg, p1, uibericht_STUFENWORT[s.stufe] || 'Gefecht', ton, px, 0);
      if (s.stufe === 'abgewehrt') uiTon(s.angreifer === 'ua' ? 'niederlage' : 'sieg');
      else if (s.erobert === true) uiTon(s.angreifer === 'ua' ? 'sieg' : 'niederlage');
      else uiTon('patt');
    }, verzug);
  } else if (s.typ === 'bewegung') {
    const p0 = uibericht_punkt(s.von);
    if (p0) uibericht_pfeil(g, p0, p1, s.seite === 'ua' ? 'ks-bericht-zug-ua' : 'ks-bericht-zug-ru', px, dauer);
    uibericht_leuchte(g, ziel, 'neutral', Math.round(dauer * 0.5));
  } else if (s.typ === 'rakete') {
    const p0 = uibericht_raketenStart(ziel, p1) || [p1[0] + 160 * px, p1[1] - 60 * px];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    // Bogen: Kontrollpunkt seitlich der Strecke, immer nach oben gewölbt
    let nx = -dy / len, ny = dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const hub = Math.max(len * 0.4, 60 * px);
    const k = [(p0[0] + p1[0]) / 2 + nx * hub, (p0[1] + p1[1]) / 2 + ny * hub];
    const bahn = uibericht_el('path', { d: 'M' + p0[0] + ' ' + p0[1] + ' Q' + k[0] + ' ' + k[1] + ' ' + p1[0] + ' ' + p1[1] }, 'ks-bericht-rakete');
    bahn.style.strokeWidth = (3 * px) + 'px';
    g.appendChild(bahn);
    uibericht_zeichneEin(bahn, dauer * 0.5);
    uibericht_spaeter(function () {
      const gg = uibericht_sicht().gruppe;
      if (!gg) return;
      const ring = uibericht_el('circle', { cx: p1[0], cy: p1[1], r: 14 * px }, 'ks-bericht-einschlag ks-bericht-' + ton);
      ring.style.strokeWidth = (3 * px) + 'px';
      gg.appendChild(ring);
      uibericht_einblenden(ring, 260, 0);
      uibericht_leuchte(gg, ziel, ton, 0);
      uibericht_wort(gg, p1, s.abgefangen === true ? 'Abgefangen' : 'Treffer', ton, px, 0);
      uiTon(s.abgefangen === true ? 'patt' : 'fehler');
    }, Math.round(dauer * 0.5));
  } else {
    uibericht_leuchte(g, ziel, ton, 0);
    uibericht_wort(g, p1, s.typ === 'verstaerkung' ? '+' : '•', ton, px, 0);
  }
}

function uibericht_schrittDauer(s) {
  return uibericht_hat(uibericht_DAUER, s.typ) ? uibericht_DAUER[s.typ] : uibericht_DAUER.sonst;
}
function uibericht_nochGueltig() {
  const s = uibericht_sicht();
  return !!(state && state.bildschirm === 'spiel' && state.phase === 'bericht' && state.bericht && state.bericht.runde === s.runde);
}

function uibericht_naechster() {
  const s = uibericht_sicht();
  uibericht_timerAus();
  if (!UI.sicht.gegnerzugLaeuft) return;
  s.index += 1;
  const ebene = uibericht_ebene();
  if (!uibericht_nochGueltig() || !ebene || s.index >= s.schritte.length) { uibericht_ende(true); return; }
  UI.sicht.gegnerzugSchritt = s.index;
  const schritt = s.schritte[s.index];
  const g = uibericht_gruppe(ebene);
  uibericht_leere();
  const dauer = uibericht_schrittDauer(schritt);
  if ((schritt.typ === 'gefecht' || schritt.typ === 'rakete') && typeof uiKarteZeige === 'function') {
    try { uiKarteZeige(uibericht_zielVon(schritt)); } catch (e) { /* Schwenken ist nur Zierde */ }
  }
  uibericht_zeichneSchritt(schritt, g, dauer);
  uibericht_zeichneBand();
  uibericht_spaeter(uibericht_naechster, dauer);
}

// Abspielen beenden; mitRender: danach neu zeichnen (zeigt den Lagebericht)
function uibericht_ende(mitRender) {
  const s = uibericht_sicht();
  const lief = !!UI.sicht.gegnerzugLaeuft;
  uibericht_timerAus();
  uibericht_leere();
  if (s.gruppe && s.gruppe.parentNode) s.gruppe.parentNode.removeChild(s.gruppe);
  s.gruppe = null;
  s.index = -1;
  s.schritte = [];
  UI.sicht.gegnerzugLaeuft = false;
  UI.sicht.gegnerzugSchritt = -1;
  uibericht_zeichneBand();
  if (lief && uibericht_nochGueltig()) uiTon('bericht');
  if (mitRender) render();
}

// Öffentlich: nach beendeRunde() aufrufen. Liefert true, wenn eine Animation läuft.
function uiStarteGegnerzug() {
  const s = uibericht_sicht();
  uibericht_ende(false);
  if (!state || state.phase !== 'bericht' || !state.bericht) { render(); return false; }
  const b = state.bericht;
  const schritte = Array.isArray(b.schritte) ? b.schritte.filter(uibericht_zeigbar) : [];
  const anim = !(state.einstellungen && state.einstellungen.animation === false);
  const ebene = uibericht_ebene();
  if (!anim || !ebene || schritte.length === 0) { uiTon('bericht'); render(); return false; }
  s.schritte = schritte;
  s.runde = b.runde;
  s.index = -1;
  UI.sicht.gegnerzugLaeuft = true;
  uibericht_naechster();
  render();
  return true;
}
function uibericht_ueberspringen() {
  if (!UI.sicht.gegnerzugLaeuft) return false;
  uibericht_ende(true);
  return true;
}

// ---------- Textband unten während des Gegnerzugs ----------
function uibericht_zeichneBand() {
  const band = uiEl('ks-bericht-band');
  if (!band) return;
  const s = uibericht_sicht();
  if (!UI.sicht.gegnerzugLaeuft || s.index < 0 || s.index >= s.schritte.length) {
    band.hidden = true;
    uiSetze(band, '');
    return;
  }
  const schritt = s.schritte[s.index];
  const n = s.schritte.length;
  const unten = uiEl('ks-unten');
  const hoehe = unten ? unten.offsetHeight : 0;
  band.style.minHeight = hoehe > 0 ? hoehe + 'px' : '';
  band.hidden = false;
  uiSetze(band,
    '<div class="ks-bericht-band-text">' +
      '<span class="ks-bericht-band-kopf">' + uibericht_sym('flagge_ru', 22) + ' Russland zieht · Schritt ' + (s.index + 1) + ' von ' + n + '</span>' +
      '<span class="ks-bericht-band-satz ks-bericht-ton-' + uibericht_ton(schritt) + '">' + uiEsc(uibericht_schrittText(schritt)) + '</span>' +
      '<span class="ks-balken ks-balken-ru ks-bericht-band-balken" style="--ks-wert:' + Math.round((s.index + 1) / n * 100) + '"></span>' +
    '</div>' +
    '<button type="button" class="ks-knopf ks-knopf-haupt ks-bericht-band-knopf" data-akt="gegnerzug-ueberspringen">Überspringen <span class="ks-bericht-taste">Enter</span></button>');
}

// ---------- Lagebericht ----------
function uibericht_gewicht(z) {
  const t = String(z.text || '');
  let w = 0;
  if (z.art === 'schlecht' || z.art === 'gut') w += 2;
  if (/verloren|geht verloren|in russischer Hand|befreit|wieder frei|zurückerobert|erobert/i.test(t)) w += 6;
  if (/abgewehrt/i.test(t)) w += 4;
  if (/Rakete/i.test(t)) w += z.art === 'schlecht' ? 3 : 2;
  if (/Kyjiw|Hauptstadt/.test(t)) w += 2;
  if (/verlegt|füllt .*auf|Aufstellung/i.test(t)) w -= 2;
  // Sammelzeilen zu Kennzahlen stehen ohnehin in den Kästen darunter
  if (/^(Moral|Unterstützung|Westen)/.test(t)) w -= 8;
  return w;
}
function uibericht_zeilenSymbol(z) {
  const t = String(z.text || '');
  if (/^Raketen/.test(t)) return 'rakete';
  if (z.art === 'gut') return 'haken';
  if (z.art === 'schlecht') return 'warnung';
  if (/verlegt/i.test(t)) return 'bewegen';
  if (/füllt .*auf|Aufstellung/i.test(t)) return 'auffuellen';
  if (/Westen|Unterstützung/i.test(t)) return 'diplomatie';
  if (/^Russ/.test(t)) return 'flagge_ru';
  return 'runde';
}
function uibericht_zeileHtml(z) {
  const art = (z.art === 'gut' || z.art === 'schlecht') ? z.art : 'neutral';
  return '<li class="ks-bericht-zeile ks-bericht-ton-' + art + '"><span class="ks-bericht-zeile-symbol">' + uibericht_sym(uibericht_zeilenSymbol(z), 24) + '</span>' +
    '<span class="ks-bericht-zeile-text">' + uiEsc(z.text) + '</span></li>';
}
function uibericht_gueltigeZeilen(b) {
  return (Array.isArray(b.zeilen) ? b.zeilen : []).filter(function (z) { return z && typeof z === 'object' && typeof z.text === 'string' && z.text !== ''; });
}
function uibericht_kennzahlHtml(k, vorher, nachher) {
  const v = Math.round(uibericht_zahl(vorher[k.feld], 0)), n = Math.round(uibericht_zahl(nachher[k.feld], 0));
  const d = n - v;
  const dk = d > 0 ? 'ks-plus' : (d < 0 ? 'ks-minus' : 'ks-leise');
  return '<div class="ks-bericht-kz' + (d < 0 ? ' ks-bericht-kz-minus' : (d > 0 ? ' ks-bericht-kz-plus' : '')) + '">' +
    '<span class="ks-bericht-kz-kopf">' + uibericht_sym(k.symbol, 22) + uiEsc(k.wort) + '</span>' +
    '<span class="ks-bericht-kz-werte"><span class="ks-bericht-kz-alt">' + uiZahl(v) + '</span><span class="ks-bericht-kz-pfeil" aria-hidden="true">→</span>' +
    '<span class="ks-bericht-kz-neu">' + uiZahl(n) + '</span>' + (k.max ? '<span class="ks-bericht-kz-von">von 100</span>' : '') + '</span>' +
    '<span class="ks-bericht-kz-delta ' + dk + '">' + uiVz(d) + '</span>' +
    '<span class="ks-sr">' + uiEsc(k.wort) + ' vorher ' + uiZahl(v) + ', jetzt ' + uiZahl(n) + '.</span>' +
  '</div>';
}
function uibericht_uaGesamt() {
  if (typeof REGION_IDS === 'undefined') return 25;
  return REGION_IDS.filter(function (id) { return REGIONEN[id].land === 'ua'; }).length;
}
function uibericht_chronik(runde) {
  if (typeof chronikText !== 'function' || typeof szenario !== 'function') return '';
  const sz = szenario();
  if (!sz) return '';
  const r = Math.max(1, Math.round(uibericht_zahl(runde, 1)));
  const index = Math.max(1, Math.min(12, Math.round(uibericht_zahl(sz.startMonat, 1)))) - 1 + (r - 1);
  const jahr = Math.round(uibericht_zahl(sz.startJahr, 2022)) + Math.floor(index / 12);
  let t = '';
  try { t = chronikText(jahr, (index % 12) + 1); } catch (e) { t = ''; }
  return typeof t === 'string' ? t : '';
}

function uibericht_dialog() {
  const b = state && state.bericht;
  if (!b || typeof b !== 'object') return { titel: 'Lagebericht', html: '', schliessbar: false };
  const s = uibericht_sicht();
  const runde = uibericht_zahl(b.runde, state.runde);
  const datum = typeof datumText === 'function' ? datumText(runde) : '';
  const zeilen = uibericht_gueltigeZeilen(b);
  // Wichtigstes zuerst (stabile Sortierung)
  const sortiert = zeilen.map(function (z, i) { return { z: z, i: i, w: uibericht_gewicht(z) }; })
    .sort(function (a, c) { return (c.w - a.w) || (a.i - c.i); });
  const wichtig = sortiert.slice(0, uibericht_MAX_WICHTIG).map(function (x) { return x.z; });
  const vorher = (b.vorher && typeof b.vorher === 'object') ? b.vorher : {};
  const nachher = (b.nachher && typeof b.nachher === 'object') ? b.nachher : vorher;

  let html = '';
  if (state.ergebnis) {
    html += '<p class="ks-meldung ks-meldung-tipp ks-bericht-ende">' + uibericht_sym('flagge_ua', 24) + '<span>Die Partie ist entschieden. Dein Ergebnis wartet.</span></p>';
  }
  html += '<section class="ks-bericht-abschnitt" aria-label="Das Wichtigste"><ul class="ks-bericht-liste">' + wichtig.map(uibericht_zeileHtml).join('') + '</ul></section>';

  // Vorher → Nachher
  html += '<section class="ks-bericht-abschnitt" aria-label="Vorher und nachher"><div class="ks-bericht-kz-raster">' +
    uibericht_KENNZAHLEN.map(function (k) { return uibericht_kennzahlHtml(k, vorher, nachher); }).join('') + '</div>';
  const rv = Math.round(uibericht_zahl(vorher.regionen, 0)), rn = Math.round(uibericht_zahl(nachher.regionen, rv));
  let satz = 'Regionen: <strong>' + rv + ' → ' + rn + '</strong> von ' + uibericht_uaGesamt() +
    (rn !== rv ? ' (<span class="' + (rn > rv ? 'ks-plus' : 'ks-minus') + '">' + uiVz(rn - rv) + '</span>)' : '') + '.';
  if (typeof einkommen === 'function') {
    let e = null;
    try { e = einkommen('ua'); } catch (x) { e = null; }
    if (e && typeof e === 'object') satz += ' Einkommen zum nächsten Monat: <strong>' + uiVz(e.geld) + ' Geld, ' + uiVz(e.rekruten) + ' Rekruten</strong>.';
  }
  html += '<p class="ks-bericht-satz">' + satz + '</p>';
  if (typeof ruMoral === 'function') {
    let m = null;
    try { m = ruMoral(); } catch (x) { m = null; }
    if (Number.isFinite(Number(m))) {
      const mw = Math.max(0, Math.min(100, Math.round(Number(m))));
      html += '<p class="ks-bericht-rumoral"><span class="ks-chip ks-chip-ru">' + uibericht_sym('flagge_ru', 18) + 'Russlands Kriegsmoral: ' + mw + ' von 100</span>' +
        '<span class="ks-balken ks-balken-ru" style="--ks-wert:' + mw + '"></span></p>';
    }
  }
  html += '</section>';

  // Chronik (abgesetzt, ausdrücklich als reale Einordnung)
  const ch = uibericht_chronik(runde);
  if (ch) html += '<aside class="ks-bericht-chronik"><span class="ks-bericht-chronik-kopf">Zum Vergleich</span><p>' + uiEsc(ch) + '</p></aside>';

  // alle Meldungen aufklappbar
  if (zeilen.length > wichtig.length) {
    const offen = s.alleOffen === runde;
    html += '<section class="ks-bericht-abschnitt"><button type="button" class="ks-knopf ks-knopf-ruhig ks-bericht-alle" data-akt="bericht-alle" aria-expanded="' + (offen ? 'true' : 'false') + '">' +
      (offen ? 'Alle Meldungen ausblenden' : 'Alle Meldungen (' + zeilen.length + ')') + '</button>' +
      (offen ? '<ul class="ks-bericht-liste ks-bericht-liste-alle">' + zeilen.map(uibericht_zeileHtml).join('') + '</ul>' : '') + '</section>';
  }

  const schritte = Array.isArray(b.schritte) ? b.schritte.filter(uibericht_zeigbar) : [];
  const nochmal = schritte.length > 0 && !(state.einstellungen && state.einstellungen.animation === false) && uibericht_ebene() !== null;
  const fuss = (nochmal ? '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="bericht-nochmal">' + uibericht_sym('runde', 22) + 'Zug noch einmal zeigen</button>' : '') +
    '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="bericht-weiter">' + (state.ergebnis ? 'Zum Ergebnis' : 'Weiter') + ' <span class="ks-bericht-taste">Enter</span></button>';
  return { titel: 'Lagebericht · ' + datum, html: html, fuss: fuss, klasse: 'ks-dialog-breit ks-bericht-dialog', schliessbar: false, kennung: 'r' + runde };
}

function uibericht_weiter() {
  if (!state || state.phase !== 'bericht' || UI.sicht.gegnerzugLaeuft) return false;
  uiTon('klick');
  schliesseBericht();
  return true;
}

// ---------- Anmelden ----------
uiDialog('bericht', uibericht_dialog);
uiAktion('bericht-weiter', function () { uibericht_weiter(); });
uiAktion('bericht-nochmal', function () { uiStarteGegnerzug(); });
uiAktion('bericht-alle', function () {
  const s = uibericht_sicht();
  const r = state && state.bericht ? state.bericht.runde : -1;
  s.alleOffen = s.alleOffen === r ? -1 : r;
});
uiAktion('gegnerzug-ueberspringen', function () { uibericht_ueberspringen(); });
uiTaste('Enter', function (ev, dialog) {
  if (dialog !== 'bericht') return false;
  return uibericht_weiter();
}, { auchImDialog: true });

uiModul({
  id: 'bericht',
  init: function () {
    const spiel = uiEl('ks-spiel');
    if (spiel && !uiEl('ks-bericht-band')) {
      const band = document.createElement('div');
      band.id = 'ks-bericht-band';
      band.className = 'ks-bericht-band';
      band.setAttribute('aria-live', 'polite');
      band.hidden = true;
      spiel.appendChild(band);
    }
    // Während des Gegnerzugs überspringt jeder Klick und Enter/Esc/Leertaste (vor allen anderen Modulen)
    document.addEventListener('click', function (ev) {
      if (!UI.sicht.gegnerzugLaeuft) return;
      ev.preventDefault();
      ev.stopPropagation();
      uibericht_ueberspringen();
    }, true);
    document.addEventListener('keydown', function (ev) {
      if (!UI.sicht.gegnerzugLaeuft || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key !== 'Enter' && ev.key !== 'Escape' && ev.key !== ' ') return;
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) uibericht_ueberspringen();
    }, true);
  },
  zeichne: function () {
    // Spielstand gewechselt (Laden, Zurück zum Start) während der Animation: still abbrechen
    if (UI.sicht.gegnerzugLaeuft && !uibericht_nochGueltig()) uibericht_ende(false);
    uibericht_zeichneBand();
  }
});
