// ===== UI-EINHEITEN (Agent ui-einheiten, Präfix uieinheiten_, CSS ks-einh-…) =====
// Truppen-Marken auf der Karte (Ebene 'einheiten' von ui-karte) und die gemeinsame HTML-Marke für Panels und Dialoge.
// Öffentlich: uiEinheitMarke(einheit, optionen). Flüchtiger Anzeigezustand in UI.sicht.einheiten.
// Karte: je Einheit-id ein beständiges Element (gleitet bei Ortswechsel), je Region und Seite ein Stapel;
// ab 3 Einheiten liegt ein Stapelkopf mit Gesamtstärke und Anzahl-Plakette obenauf. Größe am Bildschirm fest
// (CSS-Variable --ks-karte-gegen der Karte). Im Gegnerzug folgen die Marken den abgespielten Schritten
// (UI.sicht.rundeVorher.orte, UI.sicht.gegnerzugSchritt).

// Maße einer Karten-Marke in Marken-Einheiten (am Bildschirm 50 × 37 px bei Grundschrift)
const uieinheiten_B = 50, uieinheiten_H = 37, uieinheiten_FUSS = 9;
const uieinheiten_NS = 'http://www.w3.org/2000/svg';
const uieinheiten_FAECHER = 3;        // Versatz je Karte im Stapel
const uieinheiten_ENG_AB = 1.05;      // unter so vielen Pixeln je Karteneinheit stehen auch Zweiergruppen als Stapel
const uieinheiten_GEFECHT_MS = 600;   // im Gegnerzug: so spät nach Beginn eines Gefechts rücken die Marken nach (rein kosmetisch)

function uieinheiten_sicht() {
  if (!UI.sicht.einheiten || typeof UI.sicht.einheiten !== 'object') {
    UI.sicht.einheiten = {
      ebene: null, gPfeil: null, gMarken: null, gKoepfe: null,
      marken: {}, koepfe: {},         // beständige Elemente je Einheit-id bzw. je Stapel 'region|seite'
      gedaechtnis: {},                // zuletzt gezeigte Daten je Einheit (für aufgelöste Einheiten im Gegnerzug)
      naechste: 1, kennung: '', fWert: '',
      pxJe: 1,                        // Bildschirm-Pixel je Karteneinheit
      zeiger: null, fokus: null,      // Region unter dem Mauszeiger bzw. mit Tastaturfokus
      ziele: [], pfeilArt: null,      // gültige Ziele der Auswahl und Art des Pfeils ('bewegen' | 'angreifen')
      gzSchritt: -1, gzVoll: -1, gzTakt: 0, gzSpaeter: 0,
      druck: null, lauscht: false
    };
  }
  return UI.sicht.einheiten;
}

// ---------- kleine Hilfen ----------
function uieinheiten_hat(obj, schluessel) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel); }
function uieinheiten_ganz(wert, min, max) {
  let n = Math.round(Number(wert));
  if (!Number.isFinite(n)) n = min;
  return Math.max(min, Math.min(max, n));
}
function uieinheiten_seite(s) { return s === 'ru' ? 'ru' : 'ua'; }
function uieinheiten_typ(t) { return (typeof TYPEN !== 'undefined' && uieinheiten_hat(TYPEN, t)) ? t : 'inf'; }
function uieinheiten_typName(t) { return (typeof TYPEN !== 'undefined' && uieinheiten_hat(TYPEN, t)) ? TYPEN[t].name : 'Einheit'; }
function uieinheiten_istRegion(id) { return typeof id === 'string' && typeof REGIONEN !== 'undefined' && uieinheiten_hat(REGIONEN, id); }
function uieinheiten_n(z) { return String(Math.round(z * 100) / 100); }
function uieinheiten_symbolInnen(name) { return (typeof SYMBOLE !== 'undefined' && uieinheiten_hat(SYMBOLE, name)) ? SYMBOLE[name] : ''; }
function uieinheiten_bewegt() { return !(state && state.einstellungen && state.einstellungen.animation === false); }

// Kennt der Spieler die genaue Stärke gegnerischer Einheiten in dieser Region? (aufgeklärt oder Nachbar einer eigenen Region)
// kontrolle: im Gegnerzug der Stand vor dem Zug ({ regionId: 'ua'|'ru' }), sonst null = echter Stand
function uieinheiten_genau(regionId, kontrolle) {
  if (!state || !uieinheiten_hat(state, 'regionen') || !uieinheiten_hat(state.regionen, regionId)) return true;
  const wer = function (id) { return (kontrolle && uieinheiten_hat(kontrolle, id)) ? kontrolle[id] : (uieinheiten_hat(state.regionen, id) ? state.regionen[id].kontrolle : null); };
  if (wer(regionId) === 'ua') return true;
  if (typeof aufgeklaert === 'function') {
    try { if (aufgeklaert(regionId)) return true; } catch (e) { /* Ausbau fehlt oder ist noch nicht bereit */ }
  }
  const nb = uieinheiten_istRegion(regionId) ? REGIONEN[regionId].nachbarn : [];
  for (let i = 0; i < nb.length; i++) { if (wer(nb[i]) === 'ua') return true; }
  return false;
}

// ==================== Gemeinsame HTML-Marke ====================
// optionen: gewaehlt · klickbar (Knopf mit data-akt="einheit" und data-id) · klein · verdeckt (Stärke „?“) · fertig (überschreibt einheit.fertig)
//           zeile (Marke + Name + Zustand als Zeile) · info (eigener Text der Zeile) · anzahl (Stapelzähler „×3“) · akt (anderer Aktionsname)
function uiEinheitMarke(einheit, optionen) {
  if (!einheit || typeof einheit !== 'object') return '';
  const o = (optionen && typeof optionen === 'object') ? optionen : {};
  const seite = uieinheiten_seite(einheit.seite), typ = uieinheiten_typ(einheit.typ);
  const staerke = uieinheiten_ganz(einheit.staerke, 0, 99);
  const verdeckt = !!o.verdeckt;
  const erfahrung = verdeckt ? 0 : uieinheiten_ganz(einheit.erfahrung, 0, 3);
  const fertig = o.fertig !== undefined ? !!o.fertig : (seite === 'ua' && einheit.fertig === true);
  const gewaehlt = !!o.gewaehlt, klickbar = !!o.klickbar;
  const schwach = !verdeckt && staerke <= 3;
  const name = typeof einheit.name === 'string' ? einheit.name : '';
  const typName = uieinheiten_typName(typ);
  const sym = function (n, g) { return typeof symbol === 'function' ? symbol(n, g) : ''; };

  const teile = [typName + (name ? ' ' + name : ''), seite === 'ua' ? 'Ukraine' : 'Russland',
    verdeckt ? 'Stärke unbekannt' : 'Stärke ' + staerke];
  if (!verdeckt) teile.push('Erfahrung ' + erfahrung + ' von 3');
  if (fertig) teile.push('hat schon gehandelt');
  if (gewaehlt) teile.push('gewählt');
  const etikett = uiEsc(teile.join(', '));

  const klassen = 'ks-marke ks-marke-' + seite + ' ks-einh-marke ks-einh-' + seite +
    (gewaehlt ? ' ks-marke-gewaehlt' : '') + (fertig ? ' ks-marke-fertig' : '') +
    (schwach ? ' ks-marke-schwach' : '') + (o.klein ? ' ks-marke-klein' : '');
  const anzahl = uieinheiten_ganz(o.anzahl, 0, 99);
  const innen = '<span class="ks-marke-symbol">' + sym(typ, 30) + '</span>' +
    '<span class="ks-marke-staerke">' + (verdeckt ? '?' : staerke) + '</span>' +
    '<span class="ks-marke-sterne" data-erfahrung="' + erfahrung + '"></span>' +
    '<span class="ks-einh-flagge">' + sym('flagge_' + seite, 18) + '</span>' +
    (fertig ? '<span class="ks-einh-haken">' + sym('haken', 14) + '</span>' : '') +
    (anzahl > 1 ? '<span class="ks-marke-anzahl">×' + anzahl + '</span>' : '');
  const akt = ' data-akt="' + uiEsc(typeof o.akt === 'string' && o.akt ? o.akt : 'einheit') + '" data-id="' + uiEsc(einheit.id) + '"' +
    ' aria-pressed="' + (gewaehlt ? 'true' : 'false') + '"';

  if (o.zeile) {
    let zustand = '';
    if (typeof o.info === 'string') zustand = o.info;
    else if (verdeckt) zustand = typName + ' · Stärke unbekannt';
    else zustand = typName + (fertig ? ' · fertig' : (gewaehlt ? ' · ✓ gewählt' : (klickbar ? ' · nicht gewählt' : '')));
    const text = '<span class="ks-einh-zeilentext"><span class="ks-marke-name">' + uiEsc(name || typName) + '</span>' +
      '<span class="ks-marke-info">' + uiEsc(zustand) + '</span></span>';
    const marke = '<span class="' + klassen + '" aria-hidden="true">' + innen + '</span>';
    if (klickbar) return '<button type="button" class="ks-marke-zeile ks-einh-zeile"' + akt + ' aria-label="' + etikett + '">' + marke + text + '</button>';
    return '<span class="ks-marke-zeile ks-einh-zeile" role="img" aria-label="' + etikett + '">' + marke + text + '</span>';
  }
  if (klickbar) return '<button type="button" class="' + klassen + '"' + akt + ' aria-label="' + etikett + '">' + innen + '</button>';
  return '<span class="' + klassen + '" role="img" aria-label="' + etikett + '">' + innen + '</span>';
}

// ==================== Marke auf der Karte (SVG) ====================
// d: { seite, typ, zahl, sterne | punkte:[bereit?], anzahl, hinten, fertig, wach }
function uieinheiten_markeSvg(d) {
  const B = uieinheiten_B, H = uieinheiten_H, F = uieinheiten_FUSS, n = uieinheiten_n;
  const ru = d.seite === 'ru';
  // Rahmenform: Ukraine abgerundet, Russland kantig mit gekappter Ecke oben links
  const form = 'M9 0H' + B + 'V' + H + 'H0V9Z';
  let h = ru
    ? '<path class="ks-smarke-schatten" transform="translate(0 2.5)" d="' + form + '"/><path class="ks-smarke-koerper" d="' + form + '"/>'
    : '<rect class="ks-smarke-schatten" y="2.5" width="' + B + '" height="' + H + '" rx="5.5"/><rect class="ks-smarke-koerper" width="' + B + '" height="' + H + '" rx="5.5"/>';
  h += '<rect class="ks-smarke-fuss" x="1.5" y="' + (H - F) + '" width="' + (B - 3) + '" height="' + (F - 1.5) + '" rx="' + (ru ? 0.5 : 3.5) + '"/>';
  h += '<g class="ks-einh-inhalt">';
  const zahl = String(d.zahl), lang = zahl.length > 1;
  // hinten = hintere Karte eines Zweierpaars: nur ihr rechter Teil schaut hervor, dort steht die Zahl
  const zx = d.hinten ? 38 : (lang ? 34.6 : 35.6);
  h += '<rect class="ks-smarke-feld" x="' + n(zx - 11.5) + '" y="3.5" width="23" height="' + (H - F - 7) + '" rx="2.5"/>';
  h += '<g class="ks-smarke-symbol" transform="translate(3.4 6) scale(0.68)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' + uieinheiten_symbolInnen(d.typ) + '</g>';
  h += '<text class="ks-smarke-zahl" x="' + zx + '" y="' + n((H - F) / 2 + 0.6) + '" font-size="' + (d.hinten && lang ? 20 : 22) + '"' + (lang ? ' letter-spacing="-1.2"' : '') + '>' + uiEsc(zahl) + '</text>';
  // Flagge im Fußstreifen links (Seite nie nur über Farbe)
  h += '<g class="ks-einh-fahne" transform="translate(2.6 ' + n(H - F / 2 - 0.75 - 5.76) + ') scale(0.48)" fill="none" stroke="currentColor">' + uieinheiten_symbolInnen('flagge_' + d.seite) + '</g>';
  const fy = n(H - F / 2 - 0.6), fx = B / 2 + 5.5;
  if (Array.isArray(d.punkte)) {
    // Stapel: ein Punkt je Einheit, hell = kann noch handeln
    const ab = 6.4, x0 = fx - (d.punkte.length - 1) * ab / 2;
    for (let i = 0; i < d.punkte.length; i++) {
      h += '<circle class="ks-einh-punkt' + (d.punkte[i] ? ' ks-einh-punkt-bereit' : '') + '" cx="' + n(x0 + i * ab) + '" cy="' + fy + '" r="2.1"/>';
    }
  } else {
    let voll = '', leer = '';
    for (let i = 0; i < 3; i++) { if (i < d.sterne) voll += '★'; else leer += '★'; }
    h += '<text class="ks-smarke-sterne" x="' + n(fx) + '" y="' + fy + '" font-size="7.6" letter-spacing="1.6">' + voll +
      (leer ? '<tspan class="ks-einh-stern-leer">' + leer + '</tspan>' : '') + '</text>';
  }
  h += '</g>';
  // Zustandszeichen an der Ecke oben links (hintere Karte eines Paars: oben rechts, dort ist sie sichtbar)
  const ex = d.hinten ? B - 2.6 : 2.6;
  if (d.wach) {
    h += '<path class="ks-einh-glanz" d="M7 2.4H' + (B - 7) + '"/>';
    h += '<circle class="ks-einh-wachpunkt" cx="' + ex + '" cy="2.6" r="4"/>';
  } else if (d.fertig) {
    h += '<g transform="translate(' + ex + ' 2.6)"><circle class="ks-einh-fertigkreis" r="5.6"/><path class="ks-einh-fertighaken" d="M-2.8 0.2l2 2.1 3.7-4.3"/></g>';
  }
  if (d.anzahl > 1) {
    h += '<g class="ks-einh-plakette ks-einh-plakette-' + d.seite + '" transform="translate(' + (B - 3.5) + ' -2.5)">' +
      '<rect x="-13" y="-9.5" width="26" height="19" rx="9.5"/><text y="0.6" font-size="15">×' + d.anzahl + '</text></g>';
  }
  return h;
}
function uieinheiten_markeKlasse(d) {
  return 'ks-smarke ks-smarke-' + d.seite + (d.gewaehlt ? ' ks-smarke-gewaehlt' : '') + (d.fertig ? ' ks-smarke-fertig' : '') +
    (d.schwach ? ' ks-smarke-schwach' : '') + (d.wach ? ' ks-einh-wach' : '') + (d.verdeckt ? ' ks-einh-verdeckt' : '') + (d.hinten ? ' ks-einh-hinten' : '');
}

// ---------- Elemente anlegen und pflegen ----------
function uieinheiten_svg(tag, klasse) {
  const el = document.createElementNS(uieinheiten_NS, tag);
  if (klasse) el.setAttribute('class', klasse);
  return el;
}
// Gerüst eines beständigen Elements: Platz (Regionspunkt, gleitet) > Skala (Zoom-Ausgleich per CSS) > Lage (Platz im Stapel, gleitet) > Marke
function uieinheiten_baueElement(klasse) {
  const platz = uieinheiten_svg('g', klasse);
  const skala = uieinheiten_svg('g', 'ks-einh-skala');
  const lage = uieinheiten_svg('g', 'ks-einh-lage');
  const marke = uieinheiten_svg('g', 'ks-smarke');
  const titel = uieinheiten_svg('title', '');
  platz.setAttribute('data-akt', 'einheiten-region');
  platz.setAttribute('aria-hidden', 'true');
  lage.appendChild(marke); skala.appendChild(lage); platz.appendChild(titel); platz.appendChild(skala);
  return { el: platz, lage: lage, marke: marke, titel: titel, hinweis: '', sig: '', klasse: '', x: null, y: null, ox: null, oy: null, region: '', nr: 0 };
}
function uieinheiten_setzePlatz(m, x, y, region) {
  if (m.x !== x || m.y !== y) { m.x = x; m.y = y; m.el.style.transform = 'translate(' + uieinheiten_n(x) + 'px,' + uieinheiten_n(y) + 'px)'; }
  if (m.region !== region) { m.region = region; m.el.setAttribute('data-region', region); }
}
function uieinheiten_setzeLage(m, ox, oy) {
  if (m.ox === ox && m.oy === oy) return;
  m.ox = ox; m.oy = oy;
  m.lage.style.transform = 'translate(' + uieinheiten_n(ox - uieinheiten_B / 2) + 'px,' + uieinheiten_n(oy - uieinheiten_H / 2) + 'px)';
}
function uieinheiten_setzeInhalt(m, d) {
  const sig = [d.seite, d.typ, d.zahl, d.sterne, Array.isArray(d.punkte) ? d.punkte.join('') : '', d.anzahl, d.wach ? 1 : 0, d.fertig ? 1 : 0, d.hinten ? 1 : 0].join('|');
  if (m.sig !== sig) { m.sig = sig; m.marke.innerHTML = uieinheiten_markeSvg(d); }
  const klasse = uieinheiten_markeKlasse(d);
  if (m.klasse !== klasse) { m.klasse = klasse; m.marke.setAttribute('class', klasse); }
}
function uieinheiten_setzeHinweis(m, text) {
  if (m.hinweis !== text) { m.hinweis = text; m.titel.textContent = text; }
}
// blendet ein Element aus und entfernt es danach (Zeit nur für die Zierde)
function uieinheiten_entferne(m) {
  const el = m.el;
  if (!uieinheiten_bewegt()) { if (el.parentNode) el.parentNode.removeChild(el); return; }
  el.setAttribute('class', el.getAttribute('class').replace(' ks-einh-neu', '') + ' ks-einh-weg');
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420);
}

// ---------- Ort und Maßstab ----------
function uieinheiten_punkt(regionId) {
  if (typeof uiKartePunkt === 'function') {
    try {
      const p = uiKartePunkt(regionId);
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) return [p[0], p[1]];
    } catch (e) { /* dann der Mittelpunkt aus den Geodaten */ }
  }
  if (typeof GEO !== 'undefined' && GEO && uieinheiten_hat(GEO.regionen, regionId) && Array.isArray(GEO.regionen[regionId].mitte)) {
    return [GEO.regionen[regionId].mitte[0], GEO.regionen[regionId].mitte[1]];
  }
  return null;
}
// Bildschirm-Pixel je Karteneinheit: von der Karte, ersatzweise an der Ebene gemessen
function uieinheiten_messen(ebene) {
  let px = 0;
  if (typeof uiKarteMassstab === 'function') {
    try { px = Number(uiKarteMassstab()); } catch (e) { px = 0; }
  }
  if (!(Number.isFinite(px) && px > 0)) {
    try {
      const m = (ebene && typeof ebene.getScreenCTM === 'function') ? ebene.getScreenCTM() : null;
      if (m) px = Math.sqrt(m.a * m.a + m.b * m.b);
    } catch (e) { px = 0; }
  }
  return (Number.isFinite(px) && px > 0) ? px : 1;
}
// Setzt die Größe aller Marken über eine CSS-Variable der Ebene. Den Zoom gleicht die Karte selbst aus (--ks-karte-gegen);
// eigener Anteil: Schriftgröße und – nur in der weiten Übersicht – etwas kleinere Marken, damit sie sich nicht zudecken.
function uieinheiten_massstab(ebene) {
  const s = uieinheiten_sicht();
  let rem = 18, hatGegen = false;
  try {
    rem = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 18;
    hatGegen = window.getComputedStyle(ebene).getPropertyValue('--ks-karte-gegen').trim() !== '';
  } catch (e) { rem = 18; }
  const px = uieinheiten_messen(ebene);
  s.pxJe = px;
  // Europa-Ansicht: Marken schrumpfen mit dem Maßstab weiter (bis 38 %), damit die Stapel benachbarter Regionen sich nicht zudecken
  const eng = Math.max(0.38, Math.min(1, px * 1.25));
  const f = Math.max(1, Math.min(rem / 18, 1.4)) * eng / (hatGegen ? 1 : px);
  const wert = f.toFixed(4);
  if (s.fWert !== wert || ebene.style.getPropertyValue('--ks-einh-f') !== wert) { s.fWert = wert; ebene.style.setProperty('--ks-einh-f', wert); }
}

// ---------- Gegnerzug: Marken folgen den abgespielten Schritten ----------
function uieinheiten_gzSchritte() {
  const sb = UI.sicht.uibericht;
  if (sb && typeof sb === 'object' && Array.isArray(sb.schritte) && sb.schritte.length) return sb.schritte;
  return (state.bericht && Array.isArray(state.bericht.schritte)) ? state.bericht.schritte : [];
}
function uieinheiten_gzAktiv() {
  if (!state || state.bildschirm !== 'spiel' || !UI.sicht.gegnerzugLaeuft || !state.bericht) return false;
  const v = UI.sicht.rundeVorher;
  return !!(v && typeof v === 'object' && v.orte && typeof v.orte === 'object' && v.runde === state.bericht.runde);
}
// Wo steht eine Einheit, nachdem die Schritte bis gzVoll abgespielt sind? ende = echte Region jetzt (null = aufgelöst)
// → { region | null (nicht zeigen), friert (ihr Gefecht kommt erst noch: alte Stärke zeigen) }
function uieinheiten_gzOrt(id, seite, start, ende, schritte, s) {
  let da = typeof start === 'string';
  let ort = da ? start : null, gezeigt = ort, gezeigtDa = da;
  let friert = false, letztesGefecht = -1, erschienen = da;
  for (let j = 0; j < schritte.length; j++) {
    const st = schritte[j];
    if (!st || typeof st !== 'object') continue;
    // Bewegungen und Verstärkungen gelten sofort mit ihrem Schritt, Gefechte erst nach kurzer Zeit
    const gespielt = j <= s.gzVoll || (j === s.gzSchritt && st.typ !== 'gefecht');
    if (st.typ === 'bewegung') {
      if (da && Array.isArray(st.einheiten) && st.einheiten.indexOf(id) >= 0 && uieinheiten_istRegion(st.nach)) ort = st.nach;
    } else if (st.typ === 'verstaerkung') {
      if (!da && st.region === ende && (st.seite === undefined || st.seite === seite)) { da = true; erschienen = true; ort = ende; }
    } else if (st.typ === 'gefecht' && da) {
      const von = Array.isArray(st.von) ? st.von : [];
      const greiftAn = seite === st.angreifer && von.indexOf(ort) >= 0;
      const verteidigt = seite !== st.angreifer && ort === st.ziel;
      if (greiftAn || verteidigt) {
        letztesGefecht = j;
        if (!gespielt) friert = true;
        if (st.erobert === true) {
          if (greiftAn && ende === st.ziel) ort = st.ziel;
          if (verteidigt && uieinheiten_istRegion(st.rueckzugNach)) ort = st.rueckzugNach;
        }
      }
    }
    if (gespielt) { gezeigt = ort; gezeigtDa = da; }
  }
  if (ende === null) {
    // aufgelöst: verschwindet mit ihrem letzten Gefecht
    if (letztesGefecht < 0 || letztesGefecht <= s.gzVoll) return { region: null, friert: false };
    return { region: gezeigtDa ? gezeigt : null, friert: true };
  }
  if (!erschienen) return { region: ende, friert: false };          // neu, aber ohne eigenen Schritt: gleich zeigen
  return { region: gezeigtDa ? gezeigt : null, friert: friert };
}
// Liste der anzuzeigenden Einheiten: außerhalb des Gegnerzugs der echte Stand
function uieinheiten_quelle() {
  const s = uieinheiten_sicht();
  const echt = state.einheiten;
  if (!uieinheiten_gzAktiv()) return echt;
  try {
    const orte = UI.sicht.rundeVorher.orte, schritte = uieinheiten_gzSchritte();
    const liste = [], lebt = {};
    for (let i = 0; i < echt.length; i++) {
      const e = echt[i];
      if (!e || typeof e.id !== 'string') continue;
      lebt[e.id] = true;
      const seite = uieinheiten_seite(e.seite);
      const o = uieinheiten_gzOrt(e.id, seite, uieinheiten_hat(orte, e.id) ? orte[e.id] : undefined, e.region, schritte, s);
      if (o.region === null) continue;
      const alt = o.friert && uieinheiten_hat(s.gedaechtnis, e.id) ? s.gedaechtnis[e.id] : null;
      liste.push({ id: e.id, seite: seite, typ: e.typ, staerke: alt ? alt.staerke : e.staerke, erfahrung: alt ? alt.erfahrung : e.erfahrung, region: o.region, fertig: false });
    }
    // im Zug aufgelöste Einheiten bleiben bis zu ihrem Gefecht sichtbar
    for (const id in orte) {
      if (!uieinheiten_hat(orte, id) || lebt[id] || !uieinheiten_hat(s.gedaechtnis, id)) continue;
      const g = s.gedaechtnis[id];
      const o = uieinheiten_gzOrt(id, g.seite, orte[id], null, schritte, s);
      if (o.region !== null) liste.push({ id: id, seite: g.seite, typ: g.typ, staerke: g.staerke, erfahrung: g.erfahrung, region: o.region, fertig: false });
    }
    return liste;
  } catch (e) { return echt; }
}
// Schritt des Gegnerzugs verfolgen (ui-bericht spielt seine Schritte ohne render())
function uieinheiten_gzFolge(vonZeichne) {
  const s = uieinheiten_sicht();
  if (s.gzTakt) { clearTimeout(s.gzTakt); s.gzTakt = 0; }
  if (!uieinheiten_gzAktiv()) {
    if (s.gzSpaeter) { clearTimeout(s.gzSpaeter); s.gzSpaeter = 0; }
    s.gzSchritt = -1; s.gzVoll = -1;
    return;
  }
  const jetzt = typeof UI.sicht.gegnerzugSchritt === 'number' ? UI.sicht.gegnerzugSchritt : -1;
  if (jetzt !== s.gzSchritt) {
    s.gzSchritt = jetzt; s.gzVoll = jetzt - 1;
    if (s.gzSpaeter) clearTimeout(s.gzSpaeter);
    s.gzSpaeter = setTimeout(function () {
      s.gzSpaeter = 0;
      if (!uieinheiten_gzAktiv() || s.gzSchritt !== jetzt) return;
      s.gzVoll = jetzt;
      uieinheiten_zeichne();
    }, uieinheiten_GEFECHT_MS);
    if (!vonZeichne) uieinheiten_zeichne();
  }
  s.gzTakt = setTimeout(function () { s.gzTakt = 0; uieinheiten_gzFolge(false); }, 120);
}

// ---------- Pfeil zum Ziel unter dem Mauszeiger / Fokus ----------
function uieinheiten_zeichnePfeil() {
  const s = uieinheiten_sicht();
  const g = s.gPfeil;
  if (!g) return;
  let html = '';
  const ziel = s.zeiger || s.fokus;
  const a = state && state.auswahl;
  if (state && state.bildschirm === 'spiel' && state.phase === 'spieler' && !uiDialogArt() && !UI.sicht.gegnerzugLaeuft &&
      !UI.sicht.zielwahl && a && s.pfeilArt && uieinheiten_istRegion(a.region) &&
      ziel && ziel !== a.region && s.ziele.indexOf(ziel) >= 0) {
    const p = uieinheiten_punkt(a.region), q = uieinheiten_punkt(ziel);
    if (p && q) {
      const dx = q[0] - p[0], dy = q[1] - p[1], lang = Math.sqrt(dx * dx + dy * dy);
      const px = s.pxJe > 0 ? s.pxJe : 1;
      const kurz = Math.min(lang * 0.45, 32 / px);          // endet vor der Marke im Ziel
      if (lang > 1) {
        const ex = q[0] - dx / lang * kurz, ey = q[1] - dy / lang * kurz;
        // leichter Bogen (immer nach oben gewölbt)
        let nx = -dy / lang, ny = dx / lang;
        if (ny > 0) { nx = -nx; ny = -ny; }
        const cx = (p[0] + ex) / 2 + nx * lang * 0.14, cy = (p[1] + ey) / 2 + ny * lang * 0.14;
        // Spitze entlang der Endrichtung
        let tx = ex - cx, ty = ey - cy;
        const tl = Math.sqrt(tx * tx + ty * ty) || 1;
        tx /= tl; ty /= tl;
        const sl = 17 / px, sb = 8.5 / px;
        const bx = ex - tx * sl, by = ey - ty * sl;
        const n = uieinheiten_n;
        const bahn = 'M' + n(p[0]) + ' ' + n(p[1]) + 'Q' + n(cx) + ' ' + n(cy) + ' ' + n(bx) + ' ' + n(by);
        const spitze = 'M' + n(ex) + ' ' + n(ey) + 'L' + n(bx - ty * sb) + ' ' + n(by + tx * sb) + 'L' + n(bx + ty * sb) + ' ' + n(by - tx * sb) + 'Z';
        const art = s.pfeilArt === 'angreifen' ? ' ks-k-pfeil-angriff ks-einh-pfeil-angriff' : '';
        html = '<path class="ks-einh-pfeil-rand" d="' + bahn + '"/><path class="ks-einh-pfeil-rand ks-einh-spitze-rand" d="' + spitze + '"/>' +
          '<path class="ks-k-pfeil ks-einh-pfeil' + art + '" d="' + bahn + '"/>' +
          '<path class="ks-einh-spitze' + art + '" d="' + spitze + '"/>';
      }
    }
  }
  if (g.__uieinheitenHtml !== html) { g.innerHTML = html; g.__uieinheitenHtml = html; }
}

// Region zu einem Element der Karte (Regionsfläche von ui-karte oder eigener Stapel)
function uieinheiten_regionVon(el) {
  const grenze = uiEl('ks-karte');
  while (el && el !== grenze && el !== document.body) {
    if (el.getAttribute) {
      const id = el.getAttribute('data-region');
      if (id && uieinheiten_istRegion(id)) return id;
    }
    el = el.parentNode;
  }
  return null;
}
function uieinheiten_lausche() {
  const s = uieinheiten_sicht();
  const karte = uiEl('ks-karte');
  if (s.lauscht || !karte) return;
  s.lauscht = true;
  karte.addEventListener('pointermove', function (ev) {
    if (ev.pointerType === 'touch') return;
    const id = uieinheiten_regionVon(ev.target);
    if (id !== s.zeiger) { s.zeiger = id; uieinheiten_zeichnePfeil(); }
  });
  karte.addEventListener('pointerleave', function () { if (s.zeiger !== null) { s.zeiger = null; uieinheiten_zeichnePfeil(); } });
  karte.addEventListener('focusin', function (ev) {
    const id = uieinheiten_regionVon(ev.target);
    if (id !== s.fokus) { s.fokus = id; uieinheiten_zeichnePfeil(); }
  });
  karte.addEventListener('focusout', function () { if (s.fokus !== null) { s.fokus = null; uieinheiten_zeichnePfeil(); } });
  // merkt sich den Druckpunkt: Nach dem Verschieben der Karte zählt das Loslassen nicht als Antippen
  karte.addEventListener('pointerdown', function (ev) { s.druck = { x: ev.clientX, y: ev.clientY }; }, true);
}

// ---------- Zeichnen ----------
function uieinheiten_zeichne() {
  const s = uieinheiten_sicht();
  if (!state || state.bildschirm !== 'spiel' || !Array.isArray(state.einheiten)) { s.kennung = ''; uieinheiten_gzFolge(true); return; }
  if (typeof uiKarteEbene !== 'function') return;
  let ebene = null;
  try { ebene = uiKarteEbene('einheiten'); } catch (e) { ebene = null; }
  if (!ebene || typeof ebene.appendChild !== 'function') return;

  // Ebenen einmal anlegen (neu, falls die Karte ihre Ebene ersetzt hat)
  if (s.ebene !== ebene || !s.gMarken || s.gMarken.parentNode !== ebene) {
    s.ebene = ebene;
    s.gPfeil = uieinheiten_svg('g', 'ks-einh-pfeile');
    s.gMarken = uieinheiten_svg('g', 'ks-einh-marken');
    s.gKoepfe = uieinheiten_svg('g', 'ks-einh-koepfe');
    s.gPfeil.setAttribute('aria-hidden', 'true');
    while (ebene.firstChild) ebene.removeChild(ebene.firstChild);
    ebene.appendChild(s.gPfeil); ebene.appendChild(s.gMarken); ebene.appendChild(s.gKoepfe);
    ebene.classList.add('ks-einh-ebene');
    s.marken = {}; s.koepfe = {}; s.kennung = ''; s.fWert = '';
  }
  uieinheiten_lausche();
  ebene.classList.toggle('ks-einh-ruhig', !uieinheiten_bewegt());
  uieinheiten_massstab(ebene);
  uieinheiten_gzFolge(true);

  // Neues oder geladenes Spiel: alles ohne Einblenden an seinen Platz
  const kennung = String(state.szenarioId) + '#' + String(state.seed);
  const frisch = s.kennung !== kennung;
  if (frisch) {
    s.kennung = kennung;
    for (const id in s.marken) { if (uieinheiten_hat(s.marken, id) && s.marken[id].el.parentNode) s.marken[id].el.parentNode.removeChild(s.marken[id].el); }
    for (const id in s.koepfe) { if (uieinheiten_hat(s.koepfe, id) && s.koepfe[id].el.parentNode) s.koepfe[id].el.parentNode.removeChild(s.koepfe[id].el); }
    s.marken = {}; s.koepfe = {}; s.gedaechtnis = {};
  }

  const quelle = uieinheiten_quelle();
  const vorher = uieinheiten_gzAktiv() ? UI.sicht.rundeVorher : null;
  const kontrolleVorher = (vorher && vorher.kontrolle && typeof vorher.kontrolle === 'object') ? vorher.kontrolle : null;
  const spielerDran = state.phase === 'spieler' && !UI.sicht.gegnerzugLaeuft;
  const gewaehlt = {};
  if (spielerDran && state.auswahl && Array.isArray(state.auswahl.einheiten)) {
    for (let i = 0; i < state.auswahl.einheiten.length; i++) gewaehlt[state.auswahl.einheiten[i]] = true;
  }

  // 1. Stapel bilden: je Region und Seite
  const stapel = {}, gesehen = {}, seitenJeRegion = {};
  for (let i = 0; i < quelle.length; i++) {
    const e = quelle[i];
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !uieinheiten_istRegion(e.region)) continue;
    if (!(Number(e.staerke) > 0) || uieinheiten_hat(gesehen, e.id)) continue;
    gesehen[e.id] = true;
    const seite = uieinheiten_seite(e.seite);
    const schluessel = e.region + '|' + seite;
    if (!uieinheiten_hat(stapel, schluessel)) {
      stapel[schluessel] = { region: e.region, seite: seite, liste: [] };
      seitenJeRegion[e.region] = (seitenJeRegion[e.region] || 0) + 1;
    }
    // beständiges Element je Einheit-id
    if (!uieinheiten_hat(s.marken, e.id)) {
      const m = uieinheiten_baueElement('ks-einh-platz' + (frisch ? '' : ' ks-einh-neu'));
      m.nr = s.naechste++;
      s.marken[e.id] = m;
      s.gMarken.appendChild(m.el);
    }
    stapel[schluessel].liste.push(e);
  }

  // 2. Aufgelöste Einheiten ausblenden
  for (const id in s.marken) {
    if (uieinheiten_hat(s.marken, id) && !uieinheiten_hat(gesehen, id)) { uieinheiten_entferne(s.marken[id]); delete s.marken[id]; }
  }
  // Gedächtnis nur in der Spielerphase erneuern: Im Lagebericht bleibt der Stand vor dem Gegnerzug (für „Zug noch einmal zeigen“)
  const merken = state.phase !== 'bericht';
  if (merken) s.gedaechtnis = {};

  // 3. Je Stapel: Plätze, Inhalt, Kopf
  const B = uieinheiten_B, H = uieinheiten_H, FA = uieinheiten_FAECHER;
  const kopfDa = {};
  for (const schluessel in stapel) {
    if (!uieinheiten_hat(stapel, schluessel)) continue;
    const st = stapel[schluessel];
    const p = uieinheiten_punkt(st.region);
    if (!p) continue;
    const ua = st.seite === 'ua';
    const beide = seitenJeRegion[st.region] > 1;
    // ukrainisch links/unten, russisch rechts/oben versetzt, wenn beide Seiten in einer Region stehen
    const bx = beide ? (ua ? -B * 0.56 : B * 0.56) : 0;
    const by = beide ? (ua ? H * 0.5 : -H * 0.5) : 0;
    // Reihenfolge = Reihenfolge im Dokument (später angelegt liegt oben), damit Übergänge nie abreißen
    const liste = st.liste.slice().sort(function (a, b) { return s.marken[a.id].nr - s.marken[b.id].nr; });
    const n = liste.length;
    // ab 3 Einheiten ein Stapel mit Kopf; in der weiten Übersicht schon ab 2, damit Nachbarn sich nicht zudecken
    const alsStapel = n >= (s.pxJe < uieinheiten_ENG_AB ? 2 : 3);
    const genau = ua || uieinheiten_genau(st.region, kontrolleVorher);
    let summe = 0, bereit = 0, alleFertig = ua, irgendGewaehlt = false;
    const jeTyp = {};
    for (let i = 0; i < n; i++) summe += uieinheiten_ganz(liste[i].staerke, 0, 99);
    const hinweis = uiRegionName(st.region) + ' · ' + (n === 1 ? '1 ' + (ua ? 'ukrainische' : 'russische') + ' Einheit' : n + ' ' + (ua ? 'ukrainische' : 'russische') + ' Einheiten') +
      ' · ' + (genau ? 'Stärke ' + summe : 'Stärke unbekannt');
    for (let i = 0; i < n; i++) {
      const e = liste[i], m = s.marken[e.id];
      const staerke = uieinheiten_ganz(e.staerke, 0, 99);
      const erfahrung = uieinheiten_ganz(e.erfahrung, 0, 3);
      const istBereit = ua && spielerDran && e.fertig !== true;
      const istFertig = ua && e.fertig === true;
      if (istBereit) bereit++;
      if (!istFertig) alleFertig = false;
      if (gewaehlt[e.id]) irgendGewaehlt = true;
      const typ = uieinheiten_typ(e.typ);
      jeTyp[typ] = (jeTyp[typ] || 0) + 100 + staerke;
      if (merken) s.gedaechtnis[e.id] = { seite: st.seite, typ: typ, staerke: staerke, erfahrung: erfahrung };
      let ox, oy;
      if (n === 1) { ox = 0; oy = 0; }
      else if (!alsStapel) { ox = i === 1 ? -B * 0.3 : B * 0.3; oy = i === 1 ? 1.5 : -1.5; }
      else { const j = n - 1 - i; ox = FA * j - FA / 2 * (n - 1); oy = -FA * j + FA / 2 * (n - 1); }
      uieinheiten_setzePlatz(m, p[0], p[1], st.region);
      uieinheiten_setzeLage(m, bx + ox, by + oy);
      uieinheiten_setzeHinweis(m, hinweis);
      uieinheiten_setzeInhalt(m, {
        seite: st.seite, typ: typ, zahl: genau ? String(staerke) : '?', sterne: genau ? erfahrung : 0,
        punkte: null, anzahl: 0, hinten: n === 2 && !alsStapel && i === 0, gewaehlt: !alsStapel && !!gewaehlt[e.id], fertig: istFertig,
        schwach: genau && staerke <= 3, wach: istBereit, verdeckt: alsStapel
      });
    }
    if (alsStapel) {
      // Kopf des Stapels: Gesamtstärke, Anzahl-Plakette, ein Punkt je Einheit
      kopfDa[schluessel] = true;
      let kopf = uieinheiten_hat(s.koepfe, schluessel) ? s.koepfe[schluessel] : null;
      if (!kopf) {
        kopf = uieinheiten_baueElement('ks-einh-platz ks-einh-kopf' + (frisch ? '' : ' ks-einh-neu'));
        s.koepfe[schluessel] = kopf;
        s.gKoepfe.appendChild(kopf.el);
      }
      let haupt = 'inf', best = -1;
      for (const t in jeTyp) { if (uieinheiten_hat(jeTyp, t) && jeTyp[t] > best) { best = jeTyp[t]; haupt = t; } }
      const punkte = [];
      for (let i = 0; i < n; i++) punkte.push(ua ? (spielerDran && liste[i].fertig !== true ? 1 : 0) : 1);
      const vorn = FA / 2 * (n - 1);
      uieinheiten_setzePlatz(kopf, p[0], p[1], st.region);
      uieinheiten_setzeLage(kopf, bx - vorn, by + vorn);
      uieinheiten_setzeHinweis(kopf, hinweis);
      uieinheiten_setzeInhalt(kopf, {
        seite: st.seite, typ: haupt, zahl: genau ? String(summe) : '?', sterne: 0, punkte: punkte, anzahl: n, hinten: false,
        gewaehlt: irgendGewaehlt, fertig: alleFertig, schwach: false, wach: bereit > 0, verdeckt: false
      });
    }
  }
  for (const schluessel in s.koepfe) {
    if (uieinheiten_hat(s.koepfe, schluessel) && !kopfDa[schluessel]) { uieinheiten_entferne(s.koepfe[schluessel]); delete s.koepfe[schluessel]; }
  }

  // 4. Ziele für den Pfeil merken (Bewegen im Modus; Angreifen im Modus und als Abkürzung ohne Modus)
  s.ziele = []; s.pfeilArt = null;
  if (spielerDran && state.auswahl && Array.isArray(state.auswahl.einheiten) && state.auswahl.einheiten.length > 0) {
    const modus = state.auswahl.modus;
    try {
      if (modus === 'bewegen') {
        if (typeof bewegungsZiele === 'function') { s.ziele = bewegungsZiele(state.auswahl.einheiten) || []; s.pfeilArt = 'bewegen'; }
      } else if (typeof angriffsZiele === 'function') { s.ziele = angriffsZiele(state.auswahl.einheiten) || []; s.pfeilArt = 'angreifen'; }
    } catch (e) { s.ziele = []; s.pfeilArt = null; }
  }
  uieinheiten_zeichnePfeil();
}

// ---------- Eingaben ----------
// Klick auf einen Stapel wählt die Region
uiAktion('einheiten-region', function (d, el, ev) {
  const s = uieinheiten_sicht();
  const id = d ? d.region : null;
  if (!state || !uieinheiten_istRegion(id)) return;
  if (s.druck && ev && Number.isFinite(ev.clientX) && (ev.clientX !== 0 || ev.clientY !== 0)) {
    const dx = ev.clientX - s.druck.x, dy = ev.clientY - s.druck.y;
    if (dx * dx + dy * dy > 64) return;            // Karte wurde verschoben, nicht angetippt
  }
  if (typeof uiRegionGeklickt === 'function') { uiRegionGeklickt(id); return; }
  if (state.bildschirm !== 'spiel' || state.phase !== 'spieler' || uiDialogArt() || UI.sicht.gegnerzugLaeuft) return;
  if (state.auswahl && state.auswahl.region === id && !state.auswahl.modus) auswahlLeeren(); else waehleRegion(id);
});
// Vorgabe für klickbare Marken; ein Panel darf die Aktion 'einheit' mit eigenem Verhalten überschreiben
uiAktion('einheit', function (d) {
  if (!state || state.bildschirm !== 'spiel' || state.phase !== 'spieler' || !d || typeof d.id !== 'string') return;
  if (typeof waehleEinheit === 'function') waehleEinheit(d.id);
});

uiModul({ id: 'einheiten', init: uieinheiten_lausche, zeichne: uieinheiten_zeichne });
