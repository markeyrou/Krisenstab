// ===== UI-GEFECHT: Gefechtsvorschau (Dialog 'gefecht') und Gefechtsergebnis (Dialog 'gefechtErgebnis') =====
// Liest state nur; Änderungen ausschließlich über waehleEinheit, setzeModus, befehlAngreifen, oeffneDialog, schliesseDialog, auswahlLeeren.
// Anzeigezustand: UI.sicht.uigefecht = { nr, letztesZiel }

const uigefecht_SKALA_MAX = 3;   // Anzeige: Skala des Verhältnisses V von 0 bis 3 (keine Spielregel)
const uigefecht_SAETZE = {
  'sehr gut': 'Sehr gute Aussichten. Ein Durchbruch ist wahrscheinlich.',
  'gut': 'Gute Aussichten. Du gewinnst wahrscheinlich.',
  'offen': 'Offen. Es kann auch ein Patt werden.',
  'riskant': 'Riskant. Der Angriff bleibt wahrscheinlich stecken.',
  'aussichtslos': 'Aussichtslos. Der Angriff würde abgewehrt.'
};
const uigefecht_SYMBOL = { durchbruch: 'stern', sieg: 'haken', patt: 'minus', abgewehrt: 'warnung' };

// ---------- kleine Hilfen ----------
function uigefecht_sicht() {
  if (!UI.sicht.uigefecht || typeof UI.sicht.uigefecht !== 'object') UI.sicht.uigefecht = { nr: 0, letztesZiel: null };
  return UI.sicht.uigefecht;
}
function uigefecht_sym(name, groesse) { return typeof symbol === 'function' ? symbol(name, groesse) : ''; }
function uigefecht_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function uigefecht_animation() { return !(state && state.einstellungen && state.einstellungen.animation === false); }

// Gefechtsstufen aufsteigend nach Schwelle
function uigefecht_stufenAuf() {
  const liste = (typeof REGELN !== 'undefined' && Array.isArray(REGELN.STUFEN)) ? REGELN.STUFEN.slice() : [];
  return liste.sort(function (a, b) { return a.ab - b.ab; });
}
function uigefecht_stufe(id) {
  const liste = uigefecht_stufenAuf();
  for (let i = 0; i < liste.length; i++) { if (liste[i].id === id) return liste[i]; }
  return null;
}
function uigefecht_stufeFuer(v) {
  const liste = uigefecht_stufenAuf();
  let treffer = liste.length ? liste[0] : null;
  for (let i = 0; i < liste.length; i++) { if (v >= liste[i].ab) treffer = liste[i]; }
  return treffer;
}
function uigefecht_spanne() {
  return (typeof REGELN !== 'undefined' && REGELN.ZUFALL_MIN > 0) ? REGELN.ZUFALL_MAX / REGELN.ZUFALL_MIN : 1;
}
function uigefecht_ziel() {
  const z = state && state.dialog ? state.dialog.ziel : null;
  return (typeof istRegion === 'function' && istRegion(z)) ? z : null;
}
// gewählte Einheiten für den Angriff auf das Ziel (mit Verstärkung aus Nachbarregionen, wenn sie für dieses Ziel gewählt wurde)
function uigefecht_gewaehlt(ziel) {
  if (typeof auswahlFuerZiel === 'function' && typeof ziel === 'string') return auswahlFuerZiel(ziel);
  return (state && state.auswahl && Array.isArray(state.auswahl.einheiten)) ? state.auswahl.einheiten.slice() : [];
}
// Zangenangriff: handlungsfähige eigene Einheiten aus ANDEREN Regionen, die auch an das Ziel grenzen
function uigefecht_verstaerkung(ziel) {
  if (typeof verstaerkungFuer !== 'function' || typeof waehleVerstaerkung !== 'function') return [];
  const liste = verstaerkungFuer(ziel);
  return Array.isArray(liste) ? liste : [];
}
function uigefecht_flankeProzent() {
  return (typeof REGELN !== 'undefined' && typeof REGELN.FLANKE === 'number') ? Math.round((REGELN.FLANKE - 1) * 100) : 0;
}
// eigene Einheiten der gewählten Region (für das An-/Abwählen in der Vorschau)
function uigefecht_eigene() {
  const r = state && state.auswahl ? state.auswahl.region : null;
  if (typeof einheitenIn !== 'function' || !r) return [];
  return einheitenIn(r, 'ua');
}
// Faktor-Texte lesbar machen: „×1,4“ → „+40 %“
function uigefecht_prozent(t) {
  return String(t).replace(/×\s*(\d+(?:,\d+)?)/g, function (ganz, zahl) {
    const f = parseFloat(zahl.replace(',', '.'));
    if (!isFinite(f)) return ganz;
    const p = Math.round((f - 1) * 100);
    return (p >= 0 ? '+' : '−') + Math.abs(p) + ' %';
  });
}
// höchstens 3 Gründe, ohne Rohzahlen A/D/V
function uigefecht_gruende(teile) {
  const raus = /^(Angriff\s+\d|Verteidigung\s+\d|Erwartet:|Stärke voraussichtlich)/;
  const liste = [];
  (Array.isArray(teile) ? teile : []).forEach(function (t) {
    if (typeof t === 'string' && t !== '' && !raus.test(t) && liste.length < 3) liste.push(uigefecht_prozent(t));
  });
  return liste;
}
function uigefecht_verlustSatz(st) {
  if (!st) return '';
  return 'Gegner ' + uiZahl(-st.verlustVerteidiger) + ' Stärke, du ' + uiZahl(-st.verlustAngreifer) + ' Stärke.';
}

// ---------- Marken ----------
function uigefecht_marke(e, extraKlasse) {
  const seite = e.seite === 'ru' ? 'ru' : 'ua';
  let k = 'ks-marke ks-marke-' + seite + (extraKlasse ? ' ' + extraKlasse : '');
  if (e.staerke <= 3) k += ' ks-marke-schwach';
  if (e.fertig && seite === 'ua') k += ' ks-marke-fertig';
  return '<span class="' + k + '"><span class="ks-marke-symbol">' + uigefecht_sym(e.typ, 28) + '</span>' +
    '<span class="ks-marke-staerke">' + uiEsc(e.staerke) + '</span>' +
    '<span class="ks-marke-sterne" data-erfahrung="' + uiEsc(e.erfahrung || 0) + '"></span></span>';
}
// herkunft (optional): Regionsname für Verstärkung aus einer Nachbarregion
function uigefecht_einheitZeile(e, gewaehlt, herkunft, kompakt) {
  const typ = (typeof TYPEN !== 'undefined' && uigefecht_hat(TYPEN, e.typ)) ? TYPEN[e.typ].name : '';
  let zustand = e.fertig ? 'fertig' : (gewaehlt ? '✓ gewählt' : 'nicht gewählt');
  if (herkunft) zustand = 'aus ' + herkunft + (gewaehlt ? ' · ✓ dabei' : '');
  const gesperrt = e.fertig ? ' aria-disabled="true"' : '';
  return '<button type="button" class="ks-marke-zeile ks-gefecht-einheit' + (herkunft ? ' ks-gefecht-zusatzeinheit' : '') + '" data-akt="' + (herkunft ? 'uigefecht-verstaerkung' : 'uigefecht-einheit') + '" data-id="' + uiEsc(e.id) + '"' +
    ' aria-pressed="' + (gewaehlt && !e.fertig ? 'true' : 'false') + '"' + gesperrt + '>' +
    uigefecht_marke(e, (gewaehlt && !e.fertig ? 'ks-marke-gewaehlt' : '') + (herkunft || kompakt ? ' ks-marke-klein' : '')) +
    '<span><span class="ks-marke-name">' + uiEsc(e.name) + '</span>' +
    '<span class="ks-marke-info">' + uiEsc(zustand) + '<span class="ks-sr"> · ' + uiEsc(typ) + '</span></span></span></button>';
}

// ---------- Skala „Abgewehrt | Patt | Sieg | Durchbruch“ ----------
function uigefecht_skala(V, zeigeZeiger) {
  const stufen = uigefecht_stufenAuf();
  const max = uigefecht_SKALA_MAX;
  let zonen = '', namen = '';
  for (let i = 0; i < stufen.length; i++) {
    const von = Math.min(stufen[i].ab, max);
    const bis = i + 1 < stufen.length ? Math.min(stufen[i + 1].ab, max) : max;
    const breite = 'width:' + Math.max(0, (bis - von) / max * 100).toFixed(2) + '%';
    zonen += '<span class="ks-gefecht-zone ks-gefecht-zone-' + uiEsc(stufen[i].id) + '" style="' + breite + '"></span>';
    namen += '<span class="ks-gefecht-zname ks-gefecht-zname-' + uiEsc(stufen[i].id) + '" style="' + breite + '">' + uiEsc(stufen[i].name) + '</span>';
  }
  let zeiger = '';
  if (zeigeZeiger) {
    const sp = uigefecht_spanne();
    const pos = Math.max(0, Math.min(V, max)) / max * 100;
    const links = Math.max(0, Math.min(V / sp, max)) / max * 100;
    const rechts = Math.max(0, Math.min(V * sp, max)) / max * 100;
    zeiger = '<span class="ks-gefecht-spanne" style="left:' + links.toFixed(2) + '%;width:' + Math.max(1, rechts - links).toFixed(2) + '%"></span>' +
      '<span class="ks-gefecht-zeiger" style="left:' + pos.toFixed(2) + '%"></span>';
  }
  return '<div class="ks-gefecht-skala" aria-hidden="true"><div class="ks-gefecht-zonen"><div class="ks-gefecht-zonenband">' + zonen + '</div>' + zeiger + '</div>' +
    '<div class="ks-gefecht-znamen">' + namen + '</div>' +
    (zeigeZeiger ? '<p class="ks-klein ks-leise">Weißer Strich: erwartetes Ergebnis. Heller Streifen: Spielraum durch Glück und Pech.</p>' : '') + '</div>';
}

// Nur am Handy sichtbar (dort liegt die Liste der Verstärkung weit unten): ein Knopf, der alle dazunimmt
function uigefecht_zangenKnopf(ziel, ids) {
  const zusatz = uigefecht_verstaerkung(ziel);
  if (zusatz.length === 0) return '';
  const bonus = uigefecht_flankeProzent();
  const dabei = [];
  zusatz.forEach(function (e) { const n = uiRegionName(e.region); if (ids.indexOf(e.id) >= 0 && dabei.indexOf(n) < 0) dabei.push(n); });
  if (!zusatz.some(function (e) { return ids.indexOf(e.id) < 0; })) {
    // alle dabei: statt des Knopfs eine Bestätigung
    return '<p class="ks-gefecht-zangeninfo">' + uigefecht_sym('haken', 20) + '<span>Verstärkung aus ' + uiEsc(dabei.join(', ')) + ' ist dabei' +
      (bonus > 0 ? ' (Zangenangriff: Angriff +' + uiEsc(bonus) + '\u00a0%).' : '.') + '</span></p>';
  }
  const orte = [];
  zusatz.forEach(function (e) { const n = uiRegionName(e.region); if (ids.indexOf(e.id) < 0 && orte.indexOf(n) < 0) orte.push(n); });
  return '<button type="button" class="ks-knopf ks-knopf-zweizeilig ks-knopf-block ks-gefecht-zangenknopf" data-akt="uigefecht-alle">' +
    '<span>' + uigefecht_sym('plus', 20) + ' Verstärkung aus ' + uiEsc(orte.join(', ')) + '</span>' +
    '<span class="ks-knopf-neben">Zangenangriff' + (bonus > 0 ? ': Angriff +' + uiEsc(bonus) + '\u00a0%' : '') + '</span></button>';
}

// ---------- Dialog 'gefecht': Vorschau ----------
function uigefecht_vorschau() {
  const ziel = uigefecht_ziel();
  if (ziel === null || typeof gefechtPrognose !== 'function') {
    return {
      titel: 'Angriff', klasse: 'ks-dialog-breit ks-gefecht-dialog',
      html: '<p class="ks-text">Kein gültiges Ziel gewählt. Tippe zuerst eine gegnerische Nachbarregion an.</p>',
      fuss: '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uigefecht-abbrechen">Zurück zur Karte</button>'
    };
  }
  const name = uiRegionName(ziel);
  const ids = uigefecht_gewaehlt(ziel);
  const p = gefechtPrognose(ids, ziel) || {};
  const ohneEinheiten = !(p.A > 0);
  const status = typeof befehlStatus === 'function' ? befehlStatus('angreifen', { einheiten: ids, ziel: ziel }) : { erlaubt: !ohneEinheiten, grund: '' };
  const V = Number(p.V) || 0;
  const einsch = ohneEinheiten ? 'aussichtslos' : (p.einschaetzung || 'offen');
  const tonKlasse = (einsch === 'sehr gut' || einsch === 'gut') ? 'ks-plus' : (einsch === 'offen' ? '' : 'ks-minus');
  let h = '<div class="ks-gefecht-vorschau">';

  // Block A (links oben): Einschätzung, Skala, Erwartung
  h += '<div class="ks-gefecht-spalte ks-gefecht-lage">';
  if (ohneEinheiten) {
    h += '<p class="ks-gefecht-einsch"><span class="ks-minus">Keine Einheit gewählt</span></p>' +
      '<p class="ks-text">' + uiEsc(status.grund || (Array.isArray(p.teile) && p.teile[0]) || 'Wähle unten mindestens eine Einheit für den Angriff.') + '</p>';
    h += uigefecht_skala(0, false);
  } else {
    h += '<p class="ks-gefecht-einsch">Einschätzung: <span class="' + tonKlasse + '">' + uiEsc(einsch) + '</span></p>' +
      '<p class="ks-text">' + uiEsc(uigefecht_SAETZE[einsch] || '') + '</p>';
    h += uigefecht_zangenKnopf(ziel, ids);
    h += uigefecht_skala(V, true);
    const st = uigefecht_stufe(p.stufe) || uigefecht_stufeFuer(V);
    let folge = 'Die Front bewegt sich nicht.';
    if (st && st.erobert) folge = (typeof REGIONEN !== 'undefined' && uigefecht_hat(REGIONEN, ziel) && REGIONEN[ziel].land === 'ua') ? 'Die Region wird befreit.' : 'Die Region wird erobert.';
    else if (st && st.id === 'abgewehrt') folge = 'Der Angriff wird abgewehrt.';
    h += '<p class="ks-gefecht-erwartet"><strong>Erwartet: ' + uiEsc(st ? st.name : '') + '.</strong> ' + uiEsc(uigefecht_verlustSatz(st)) + ' ' + uiEsc(folge) + '</p>';
    // bester und schlechtester Fall
    const sp = uigefecht_spanne();
    const best = uigefecht_stufeFuer(V * sp), schlecht = uigefecht_stufeFuer(V / sp);
    if (best && schlecht) {
      if (best.id === schlecht.id) {
        h += '<p class="ks-gefecht-faelle ks-klein">Mit Glück oder Pech: in jedem Fall ' + uiEsc(best.name) + '.</p>';
      } else {
        h += '<ul class="ks-gefecht-faelle ks-klein">' +
          '<li><span class="ks-plus">Bestenfalls ' + uiEsc(best.name) + '</span> · ' + uiEsc(uigefecht_verlustSatz(best)) + '</li>' +
          '<li><span class="ks-minus">Schlimmstenfalls ' + uiEsc(schlecht.name) + '</span> · ' + uiEsc(uigefecht_verlustSatz(schlecht)) + '</li></ul>';
      }
    }
  }
  if (typeof REGIONEN !== 'undefined' && uigefecht_hat(REGIONEN, ziel) && REGIONEN[ziel].land !== 'ua') {
    const kosten = (typeof REGELN !== 'undefined' && typeof REGELN.UNTERSTUETZUNG_FREMDGEBIET === 'number') ? Math.abs(REGELN.UNTERSTUETZUNG_FREMDGEBIET) : 0;
    h += '<p class="ks-gefecht-hinweis">' + uigefecht_sym('warnung', 22) + '<span>Achtung: Gebiet außerhalb der Ukraine. Eine Eroberung kostet ' + uiEsc(kosten) + ' Unterstützung des Westens.</span></p>';
  }
  h += '</div>';

  // Block B (rechts): eigene Einheiten und Verstärkung aus Nachbarregionen
  const eigene = uigefecht_eigene();
  const zusatz = uigefecht_verstaerkung(ziel);
  // mit Verstärkung wird die Liste länger: dann kleinere Marken, damit möglichst alles ohne Scrollen sichtbar ist
  const kompakt = zusatz.length > 0;
  h += '<div class="ks-gefecht-spalte ks-gefecht-truppen' + (kompakt ? ' ks-gefecht-kompakt' : '') + '">';
  const von = state.auswahl && state.auswahl.region ? regionOrt(state.auswahl.region, 'aus') : '';
  h += '<h3 class="ks-gefecht-kopf">Deine Einheiten' + (von ? ' ' + uiEsc(von) : '') + '</h3>';
  if (eigene.length === 0) {
    h += '<p class="ks-text">Hier stehen keine eigenen Einheiten.</p>';
  } else {
    h += '<div class="ks-gefecht-einheiten">';
    eigene.forEach(function (e) { h += uigefecht_einheitZeile(e, ids.indexOf(e.id) >= 0, '', kompakt); });
    h += '</div>';
  }
  // Zangenangriff: Verstärkung aus anderen Regionen neben dem Ziel
  if (zusatz.length > 0) {
    const offen = zusatz.filter(function (e) { return ids.indexOf(e.id) < 0; }).length;
    const bonus = uigefecht_flankeProzent();
    h += '<div class="ks-gefecht-zange"><div class="ks-gefecht-zange-kopf"><h3 class="ks-gefecht-kopf">Verstärkung aus Nachbarregionen</h3>' +
      (offen > 0
        ? '<button type="button" class="ks-knopf ks-gefecht-alle" data-akt="uigefecht-alle">' + uigefecht_sym('plus', 20) + ' Alle dazunehmen</button>'
        : '<span class="ks-chip ks-chip-gut">alle dabei</span>') + '</div>';
    // solange noch niemand dabei ist: ein Satz, wozu das gut ist (danach steht der Bonus bei den Gründen)
    if (offen === zusatz.length) {
      h += '<p class="ks-klein ks-gefecht-zange-satz">' + (bonus > 0
        ? 'Zangenangriff: Greifen Einheiten aus zwei Regionen zugleich an, ist der Angriff ' + uiEsc(bonus) + '\u00a0% stärker.'
        : 'Auch diese Einheiten grenzen an das Ziel und können mit angreifen.') + '</p>';
    }
    h += '<div class="ks-gefecht-einheiten">';
    zusatz.forEach(function (e) { h += uigefecht_einheitZeile(e, ids.indexOf(e.id) >= 0, uiRegionName(e.region)); });
    h += '</div></div>';
  }
  if (eigene.length > 0 || zusatz.length > 0) h += '<p class="ks-klein ks-leise">Antippen wählt eine Einheit an oder ab.</p>';
  h += '</div>';

  // Block C (links unten): Verteidiger und Gründe
  h += '<div class="ks-gefecht-spalte ks-gefecht-gegenseite">';
  const rz = state.regionen && uigefecht_hat(state.regionen, ziel) ? state.regionen[ziel] : null;
  const gegner = rz && typeof einheitenIn === 'function' ? einheitenIn(ziel, rz.kontrolle) : [];
  const gel = (typeof GELAENDE !== 'undefined' && uigefecht_hat(REGIONEN[ziel], 'gelaende') && uigefecht_hat(GELAENDE, REGIONEN[ziel].gelaende)) ? GELAENDE[REGIONEN[ziel].gelaende].name : '';
  let vinfo = gegner.length === 0 ? 'keine Truppen, nur Garnison' : (gegner.length === 1 ? '1 Einheit' : gegner.length + ' Einheiten');
  if (gel) vinfo += ' · ' + gel;
  if (rz && rz.befestigung > 0) vinfo += ' · Befestigung ' + rz.befestigung;
  h += '<h3 class="ks-gefecht-kopf">Verteidiger: <span class="ks-gefecht-kopf-info">' + uiEsc(vinfo) + '</span></h3>';
  if (gegner.length) {
    h += '<div class="ks-reihe ks-gefecht-gegner">';
    gegner.forEach(function (e) { h += uigefecht_marke(e, 'ks-marke-klein'); });
    h += '</div>';
  }
  const gruende = ohneEinheiten ? [] : uigefecht_gruende(p.teile);
  if (gruende.length) {
    h += '<ul class="ks-gefecht-gruende">';
    gruende.forEach(function (g) { h += '<li>' + uiEsc(g) + '</li>'; });
    h += '</ul>';
  }
  h += '</div></div>';

  // Fuß
  const gesperrt = !status.erlaubt;
  const fuss = '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uigefecht-abbrechen">Abbrechen <span class="ks-gefecht-taste">Esc</span></button>' +
    '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross' + (gesperrt ? ' ks-knopf-zweizeilig' : '') + '" data-akt="uigefecht-angriff"' +
    (gesperrt ? ' aria-disabled="true"' : '') + '>' +
    (gesperrt ? '<span>' + uigefecht_sym('angreifen', 24) + ' Angriff</span><span class="ks-knopf-neben">' + uiEsc(status.grund || 'Nicht möglich') + '</span>'
      : uigefecht_sym('angreifen', 24) + ' Angriff <span class="ks-gefecht-taste">Enter</span>') + '</button>';
  return { titel: 'Angriff ' + regionOrt(ziel, 'auf'), klasse: 'ks-dialog-breit ks-gefecht-dialog', html: h, fuss: fuss, kennung: 'v-' + ziel };
}

// ---------- Dialog 'gefechtErgebnis' ----------
function uigefecht_ergebnis() {
  const g = state ? state.gefecht : null;
  const fuss = '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="uigefecht-weiter">Weiter <span class="ks-gefecht-taste">Enter</span></button>';
  if (!g || typeof g !== 'object' || typeof istRegion !== 'function' || !istRegion(g.ziel)) {
    return { titel: 'Gefecht', klasse: 'ks-gefecht-dialog', html: '<p class="ks-text">Kein Gefechtsergebnis vorhanden.</p>', fuss: fuss, schliessbar: false };
  }
  const st = uigefecht_stufe(g.stufe);
  const stName = st ? st.name : String(g.stufe);
  const spieler = g.angreifer === 'ua';
  const gut = spieler ? (g.stufe === 'durchbruch' || g.stufe === 'sieg') : g.stufe === 'abgewehrt';
  const schlecht = spieler ? g.stufe === 'abgewehrt' : (g.stufe === 'durchbruch' || g.stufe === 'sieg');
  const art = gut ? 'gut' : (schlecht ? 'schlecht' : 'neutral');
  const A = Number(g.A) || 0, D = Number(g.D) || 0;
  const anteil = A + D > 0 ? Math.max(8, Math.min(92, A / (A + D) * 100)) : 50;
  // Haupttext ohne die Verlust- und Auflösungsangaben (stehen in den Kästen)
  let satz = String(g.text || '');
  const schnitt = satz.indexOf(' Stärke: ');
  if (schnitt > 0) satz = satz.slice(0, schnitt);
  const eigeneVerluste = spieler ? g.verlusteAngreifer : g.verlusteVerteidiger;
  const fremdeVerluste = spieler ? g.verlusteVerteidiger : g.verlusteAngreifer;
  const anim = uigefecht_animation() ? '' : ' ks-gefecht-ruhig';

  let h = '<div class="ks-gefecht-ergebnis ks-gefecht-' + art + anim + '">';
  h += '<div class="ks-gefecht-messen" aria-hidden="true">' +
    '<span class="ks-gefecht-seite ks-farbe-ua">Deine Kräfte</span>' +
    '<div class="ks-gefecht-duell" style="--uigefecht-anteil:' + anteil.toFixed(1) + '%"><span class="ks-gefecht-duell-ua"></span><span class="ks-gefecht-duell-ru"></span></div>' +
    '<span class="ks-gefecht-seite ks-farbe-ru">Gegner</span></div>';
  h += '<div class="ks-gefecht-urteil" role="status">' +
    '<span class="ks-gefecht-urteil-symbol">' + uigefecht_sym(uigefecht_SYMBOL[g.stufe] || 'angreifen', 40) + '</span>' +
    '<span class="ks-gefecht-stufe">' + uiEsc(stName) + '</span></div>';
  h += '<p class="ks-gefecht-satz">' + uiEsc(satz) + '</p>';
  h += '<div class="ks-gefecht-verluste">' +
    '<div class="ks-kachel ks-gefecht-verlust"><span class="ks-gefecht-verlust-wort">Deine Verluste</span><span class="ks-zahl ks-minus">' + uiEsc(uiZahl(-eigeneVerluste)) + '</span><span class="ks-gefecht-verlust-wort">Stärke</span></div>' +
    '<div class="ks-kachel ks-gefecht-verlust"><span class="ks-gefecht-verlust-wort">Verluste des Gegners</span><span class="ks-zahl ks-plus">' + uiEsc(uiZahl(-fremdeVerluste)) + '</span><span class="ks-gefecht-verlust-wort">Stärke</span></div></div>';
  if (g.zange === true && Array.isArray(g.von) && g.von.length >= 2) {
    const orte = g.von.map(uiRegionName);
    const bonus = uigefecht_flankeProzent();
    h += '<p class="ks-gefecht-zusatz">Zangenangriff aus ' + uiEsc(orte.slice(0, -1).join(', ') + ' und ' + orte[orte.length - 1]) +
      (bonus > 0 ? ': Angriff +' + uiEsc(bonus) + '\u00a0%.' : '.') + '</p>';
  }
  if (Array.isArray(g.aufgeloest) && g.aufgeloest.length && !g.eingekesselt) {
    h += '<p class="ks-gefecht-zusatz">Aufgelöst: ' + uiEsc(g.aufgeloest.join(', ')) + '</p>';
  }
  h += '</div>';
  const nr = uigefecht_sicht().nr;
  return { titel: (spieler ? 'Angriff ' + regionOrt(g.ziel, 'auf') : 'Gefecht um ' + regionOrt(g.ziel, 'nom')), klasse: 'ks-gefecht-dialog', html: h, fuss: fuss, schliessbar: false, kennung: 'e-' + nr };
}

// ---------- Kartenanimation: Pfeil von → Ziel und kurzes Aufleuchten (≤ 1 s) ----------
function uigefecht_kartenEffekt(g) {
  if (!g || !uigefecht_animation() || typeof uiKarteEbene !== 'function' || typeof uiKartePunkt !== 'function') return;
  try {
    const ebene = uiKarteEbene('effekte');
    const ziel = uiKartePunkt(g.ziel);
    if (!ebene || !Array.isArray(ziel)) return;
    const ns = 'http://www.w3.org/2000/svg';
    const neu = [];
    (Array.isArray(g.von) ? g.von : []).forEach(function (r) {
      const p = uiKartePunkt(r);
      if (!Array.isArray(p)) return;
      // Pfeil endet kurz vor der Zielmitte
      const dx = ziel[0] - p[0], dy = ziel[1] - p[1];
      const x2 = p[0] + dx * 0.82, y2 = p[1] + dy * 0.82;
      const pfad = document.createElementNS(ns, 'path');
      pfad.setAttribute('d', 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1));
      pfad.setAttribute('class', 'ks-k-pfeil ks-k-pfeil-angriff ks-gefecht-kpfeil');
      pfad.setAttribute('pathLength', '100');
      ebene.appendChild(pfad); neu.push(pfad);
    });
    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', ziel[0].toFixed(1)); ring.setAttribute('cy', ziel[1].toFixed(1));
    ring.setAttribute('r', '18');
    ring.setAttribute('class', 'ks-gefecht-kring');
    ebene.appendChild(ring); neu.push(ring);
    setTimeout(function () { neu.forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); }); }, 1000);
  } catch (fehler) { /* Animation ist nie kritisch */ }
}

// ---------- Aktionen ----------
function uigefecht_angreifen() {
  if (uiDialogArt() !== 'gefecht') return false;
  const ziel = uigefecht_ziel();
  if (ziel === null || typeof befehlAngreifen !== 'function') return true;
  const r = befehlAngreifen(uigefecht_gewaehlt(ziel), ziel);
  if (!r || !r.ok || !state.gefecht) { uiTon('fehler'); return true; }   // Grund steht in der Meldung und am Knopf
  const s = uigefecht_sicht();
  s.nr += 1;
  oeffneDialog('gefechtErgebnis', { ziel: ziel });
  const g = state.gefecht;
  const spieler = g.angreifer === 'ua';
  const klang = (g.stufe === 'durchbruch' || g.stufe === 'sieg') ? (spieler ? 'sieg' : 'niederlage') : (g.stufe === 'patt' ? 'patt' : (spieler ? 'niederlage' : 'sieg'));
  if (uigefecht_animation()) {
    uiTon('angriff');
    setTimeout(function () { uiTon(klang); }, 850);
  } else {
    uiTon(klang);
  }
  uigefecht_kartenEffekt(g);
  return true;
}
function uigefecht_abbrechen() {
  schliesseDialog();
  if (typeof setzeModus === 'function') setzeModus(null);
  return true;
}
function uigefecht_weiter() {
  schliesseDialog();
  if (typeof auswahlLeeren === 'function') auswahlLeeren();
  return true;
}

uiAktion('uigefecht-angriff', function () { uigefecht_angreifen(); });
uiAktion('uigefecht-abbrechen', function () { uigefecht_abbrechen(); });
uiAktion('uigefecht-weiter', function () { uigefecht_weiter(); });
uiAktion('uigefecht-einheit', function (d) {
  if (typeof waehleEinheit === 'function' && waehleEinheit(d.id)) uiTon('klick');
});
// Zangenangriff: Einheit aus einer anderen Nachbarregion des Ziels dazunehmen oder herausnehmen
uiAktion('uigefecht-verstaerkung', function (d) {
  const ziel = uigefecht_ziel();
  if (ziel === null || uiDialogArt() !== 'gefecht' || typeof waehleVerstaerkung !== 'function') return;
  if (waehleVerstaerkung(d.id, ziel)) uiTon('klick'); else uiTon('fehler');
});
uiAktion('uigefecht-alle', function () {
  const ziel = uigefecht_ziel();
  if (ziel === null || uiDialogArt() !== 'gefecht' || typeof waehleAlleVerstaerkung !== 'function') return;
  if (waehleAlleVerstaerkung(ziel)) uiTon('auswahl');
});

uiTaste('Enter', function (ev, dialog) {
  if (dialog === 'gefecht') { uigefecht_angreifen(); return true; }
  if (dialog === 'gefechtErgebnis') { uigefecht_weiter(); return true; }
  return false;
}, { auchImDialog: true });
uiTaste('Escape', function (ev, dialog) {
  if (dialog === 'gefecht') { uigefecht_abbrechen(); return true; }
  if (dialog === 'gefechtErgebnis') { uigefecht_weiter(); return true; }
  return false;
}, { auchImDialog: true });

uiDialog('gefecht', uigefecht_vorschau);
// Kreuz oder Tipp neben den Dialog = Abbrechen (Modus und gemerktes Zangenziel werden zurückgesetzt)
if (typeof uiDialogSchliesser === 'function') uiDialogSchliesser('gefecht', uigefecht_abbrechen);
uiDialog('gefechtErgebnis', uigefecht_ergebnis);

uiModul({
  id: 'gefecht',
  init: function () { uigefecht_sicht(); },
  zeichne: function () {
    // Beim Öffnen der Vorschau das Ziel auf der Karte zeigen (einmal je Ziel)
    const s = uigefecht_sicht();
    const art = uiDialogArt();
    const ziel = art === 'gefecht' ? uigefecht_ziel() : null;
    if (ziel !== s.letztesZiel) {
      s.letztesZiel = ziel;
      if (ziel !== null && typeof uiKarteZeige === 'function') { try { uiKarteZeige(ziel); } catch (fehler) { /* nie kritisch */ } }
    }
  }
});
