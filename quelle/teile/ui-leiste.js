// ===== UI-LEISTE (Agent ui-leiste, Präfix uileiste_): Kopfleiste, Befehlszeile mit Berater, Meldung, Dialoge 'kennzahl' =====
// Liest state nur; Änderungen laufen über Logikfunktionen. Flüchtiges in UI.sicht.leiste.

const uileiste_FELDER = ['geld', 'rekruten', 'moral', 'unterstuetzung'];
const uileiste_WORT = { geld: 'Geld', rekruten: 'Rekruten', moral: 'Moral', unterstuetzung: 'Westen' };
const uileiste_TITEL = { geld: 'Geld', rekruten: 'Rekruten', moral: 'Moral', unterstuetzung: 'Unterstützung des Westens' };
const uileiste_MELDUNG_DAUER = 4000;     // ms: so lange steht eine Meldung hervorgehoben, danach ruhig
const uileiste_HINWEIS_DAUER = 6000;     // ms: eigener Hinweis (z. B. „Tippe zuerst eine eigene Region an“)

// ---------- Hilfen ----------
function uileiste_sicht() {
  if (!UI.sicht.leiste) UI.sicht.leiste = { vorher: null, partie: '', meldungRef: null, meldungZeit: 0, hinweis: null, gebaut: false, uhr: 0 };
  return UI.sicht.leiste;
}
function uileiste_sym(name, groesse) { return typeof symbol === 'function' ? symbol(name, groesse) : ''; }
function uileiste_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function uileiste_zahl(w) { return (typeof w === 'number' && isFinite(w)) ? w : 0; }
function uileiste_laeuft() { return !!state && state.bildschirm === 'spiel' && uileiste_hat(state, 'ua') && !!state.ua; }
function uileiste_einkommen() {
  try { if (typeof einkommen === 'function') return einkommen('ua'); } catch (e) { /* Anzeige bleibt ohne Zuwachs */ }
  return { geld: 0, rekruten: 0, teile: [] };
}
// Schwellen aus den Daten (keine Zahl doppeln): Moral nach REGELN, Westen nach den Diplomatie-Stufen
function uileiste_schwellen(feld) {
  if (feld === 'moral') {
    const R = typeof REGELN !== 'undefined' ? REGELN : {};
    return { tief: uileiste_hat(R, 'MORAL_TIEF') ? R.MORAL_TIEF : 30, hoch: uileiste_hat(R, 'MORAL_HOCH') ? R.MORAL_HOCH : 70 };
  }
  let tief = 25, hoch = 50;
  if (typeof DIPLO_AKTIONEN !== 'undefined' && Array.isArray(DIPLO_AKTIONEN)) {
    const ab = DIPLO_AKTIONEN.map(function (a) { return uileiste_zahl(a.ab); }).filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
    if (ab.length) { tief = ab[0]; hoch = ab[ab.length - 1]; }
  }
  return { tief: tief, hoch: hoch };
}
function uileiste_freieEinheiten() {
  if (!state || !Array.isArray(state.einheiten)) return 0;
  return state.einheiten.filter(function (e) { return e.seite === 'ua' && !e.fertig; }).length;
}
function uileiste_eigeneRegionGewaehlt() {
  const a = state && state.auswahl;
  return !!(a && a.region && typeof istRegion === 'function' && istRegion(a.region) && state.regionen[a.region].kontrolle === 'ua');
}
function uileiste_gegnerzug() { return !!UI.sicht.gegnerzugLaeuft; }
// Darf der Spieler gerade Befehle geben (kein Dialog, Spielerphase, kein Gegnerzug)?
function uileiste_spielerDran() {
  return uileiste_laeuft() && state.phase === 'spieler' && !state.ergebnis && !uileiste_gegnerzug();
}
// Was ist im Stab gerade offen? Ein kurzes Wort für die zweite Zeile des Stab-Knopfs ('' = nichts)
function uileiste_stabHinweis() {
  if (!uileiste_laeuft()) return '';
  if (typeof forschungStatus === 'function' && typeof TECHS !== 'undefined' && Array.isArray(TECHS) && state.forschung && typeof state.forschung === 'object' && !state.forschung.aktiv) {
    try {
      if (TECHS.some(function (t) { return forschungStatus(t.id).zustand === 'frei'; })) return 'Forschung frei';
    } catch (e) { /* Forschung ist optional */ }
  }
  if (state.ua.diploFrei === true) return 'Bitte frei';
  if (typeof operationStatus === 'function' && typeof OPERATIONEN !== 'undefined' && Array.isArray(OPERATIONEN) && state.geheim) {
    try {
      for (let i = 0; i < OPERATIONEN.length; i++) { const st = operationStatus(OPERATIONEN[i].id); if (st && (st.erlaubt || st.bereit)) return 'Operation frei'; }
    } catch (e) { /* Geheimdienst ist optional */ }
  }
  return '';
}
function uileiste_stabOffen() { return uileiste_stabHinweis() !== ''; }
function uileiste_tipp() {
  try { if (typeof beraterTipp === 'function') return beraterTipp(); } catch (e) { /* Berater ist nie kritisch */ }
  return null;
}

// ---------- Kopfleiste ----------
function uileiste_baueLeiste() {
  const el = uiEl('ks-leiste');
  if (!el) return;
  let html = '<div class="ks-leiste-zahlen">';
  for (const f of uileiste_FELDER) {
    html += '<button type="button" class="ks-kennzahl ks-leiste-kz" id="ks-leiste-kz-' + f + '" data-akt="leiste-kennzahl" data-feld="' + f + '"></button>';
  }
  html += '</div><div class="ks-leiste-zusatz" id="ks-leiste-zusatz"></div>' +
    '<div class="ks-leiste-datum" id="ks-leiste-datum"></div>' +
    '<button type="button" class="ks-knopf ks-leiste-menue" id="ks-leiste-menue" data-akt="leiste-menue" aria-keyshortcuts="M">' +
    uileiste_sym('menue', 24) + '<span>Menü</span><kbd class="ks-leiste-taste">M</kbd></button>';
  el.innerHTML = html;
  uileiste_sicht().gebaut = true;
}
function uileiste_kennzahlHtml(feld, ek) {
  const u = state.ua, wert = Math.round(uileiste_zahl(u[feld]));
  let zusatz = '', balken = '', warn = false, titel = '';
  if (feld === 'geld' || feld === 'rekruten') {
    const plus = Math.round(uileiste_zahl(ek[feld]));
    zusatz = '<span class="ks-kennzahl-delta ' + (plus < 0 ? 'ks-minus' : 'ks-plus') + '">' + uiVz(plus) + '</span>';
    titel = uileiste_WORT[feld] + ': ' + wert + ', nächste Runde ' + uiVz(plus) + '. Antippen für Einzelheiten.';
  } else {
    const s = uileiste_schwellen(feld);
    warn = wert < s.tief;
    const farbe = warn ? 'ks-balken-schlecht' : (wert >= s.hoch ? 'ks-balken-gut' : 'ks-balken-ua');
    zusatz = '<span class="ks-leiste-von">von 100</span>';
    balken = '<span class="ks-balken ' + farbe + '" style="--ks-wert:' + Math.max(0, Math.min(100, wert)) + '"></span>';
    titel = uileiste_TITEL[feld] + ': ' + wert + ' von 100' + (warn ? ' – kritisch' : '') + '. Antippen für Einzelheiten.';
  }
  return {
    warn: warn, titel: titel,
    html: '<span class="ks-kennzahl-symbol">' + uileiste_sym(feld, 30) + '</span>' +
      '<span class="ks-kennzahl-zahl">' + uiZahl(wert) + zusatz + '</span>' +
      '<span class="ks-kennzahl-wort">' + uileiste_WORT[feld] + (warn ? '<span class="ks-leiste-kritisch"> · kritisch</span>' : '') + '</span>' + balken
  };
}
// Kurzes „+3“/„−5“ über einer Kennzahl, wenn sie sich ändert
function uileiste_blitz(knopf, d) {
  if (!knopf || !d) return;
  if (state.einstellungen && state.einstellungen.animation === false) return;
  const s = document.createElement('span');
  s.className = 'ks-leiste-blitz ' + (d > 0 ? 'ks-plus' : 'ks-minus');
  s.setAttribute('aria-hidden', 'true');
  s.textContent = uiVz(d);
  knopf.appendChild(s);
  setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 1700);
}
function uileiste_zeichneLeiste() {
  const sv = uileiste_sicht();
  if (!sv.gebaut || !uiEl('ks-leiste-kz-geld')) uileiste_baueLeiste();
  const ek = uileiste_einkommen();
  const partie = String(state.szenarioId) + '#' + String(state.seed);
  const vorher = sv.partie === partie ? sv.vorher : null;
  const jetzt = {};
  for (const f of uileiste_FELDER) {
    const knopf = uiEl('ks-leiste-kz-' + f);
    if (!knopf) continue;
    const k = uileiste_kennzahlHtml(f, ek);
    // Inhalt in eigenem Kind, damit die aufblendenden Zahlen nicht mit überschrieben werden
    let innen = knopf.querySelector('.ks-leiste-kz-innen');
    if (!innen) { innen = document.createElement('span'); innen.className = 'ks-leiste-kz-innen'; knopf.appendChild(innen); }
    uiSetze(innen, k.html);
    knopf.classList.toggle('ks-kennzahl-warnung', k.warn);
    knopf.setAttribute('aria-label', k.titel);
    knopf.title = k.titel;
    jetzt[f] = Math.round(uileiste_zahl(state.ua[f]));
    if (vorher && uileiste_hat(vorher, f) && vorher[f] !== jetzt[f]) uileiste_blitz(knopf, jetzt[f] - vorher[f]);
  }
  sv.vorher = jetzt;
  sv.partie = partie;
  const datum = typeof datumText === 'function' ? datumText(state.runde) : '';
  uiSetze('ks-leiste-datum', '<strong class="ks-leiste-monat">' + uiEsc(datum) + '</strong>' +
    '<span class="ks-leiste-rundenzahl">Runde ' + uiEsc(state.runde) + ' von ' + uiEsc(state.rundenMax) + '</span>');
}

// ---------- Befehlszeile ----------
function uileiste_beraterHtml() {
  const t = uileiste_tipp();
  if (!t || !t.text) return '<div class="ks-leiste-berater ks-leiste-berater-leer"></div>';
  const text = String(t.text);
  const mitWort = /^Berater:/.test(text) ? uiEsc(text).replace(/^Berater:/, '<strong>Berater:</strong>') : '<strong>Berater:</strong> ' + uiEsc(text);
  const klickbar = !!t.region && uileiste_spielerDran();
  return '<button type="button" class="ks-leiste-berater' + (t.wichtig ? ' ks-leiste-berater-wichtig' : '') + '" id="ks-leiste-berater"' +
    (klickbar ? ' data-akt="leiste-berater" data-region="' + uiEsc(t.region) + '"' : ' aria-disabled="true" tabindex="-1"') + '>' +
    '<span class="ks-leiste-berater-symbol">' + uileiste_sym(t.wichtig ? 'warnung' : 'hilfe', 24) + '</span>' +
    '<span class="ks-leiste-berater-text">' + mitWort + (klickbar ? '<span class="ks-sr"> Antippen zeigt die Region.</span>' : '') + '</span></button>';
}
function uileiste_gegnerzugHtml() {
  const g = UI.sicht.gegnerzug && typeof UI.sicht.gegnerzug === 'object' ? UI.sicht.gegnerzug : {};
  const schritte = state.bericht && Array.isArray(state.bericht.schritte) ? state.bericht.schritte : [];
  let nr = uileiste_zahl(g.i !== undefined ? g.i : (g.schritt !== undefined ? g.schritt : UI.sicht.gegnerzugSchritt));
  nr = Math.max(0, Math.min(schritte.length - 1, Math.round(nr)));
  const s = schritte[nr];
  const text = typeof g.text === 'string' ? g.text : (s && s.text ? s.text : '');
  return '<div class="ks-leiste-berater ks-leiste-gegnerzug" role="status">' +
    '<span class="ks-leiste-berater-symbol">' + uileiste_sym('runde', 24) + '</span>' +
    '<span class="ks-leiste-berater-text"><strong>Russland zieht' + (schritte.length ? ' · Schritt ' + (nr + 1) + ' von ' + schritte.length : '') + '</strong>' +
    (text ? '<br>' + uiEsc(text) : '') + '</span></div>' +
    '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross ks-leiste-runde" id="ks-leiste-runde" data-akt="leiste-ueberspringen">' +
    '<span>Überspringen <kbd class="ks-leiste-taste">Enter</kbd></span></button>';
}
function uileiste_rundeKnopf() {
  let gesperrt = '';
  if (state.ergebnis) gesperrt = 'Das Spiel ist vorbei';
  else if (state.phase === 'ereignis') gesperrt = 'Erst die Entscheidung treffen';
  else if (state.phase === 'bericht') gesperrt = 'Erst den Lagebericht lesen';
  const frei = uileiste_freieEinheiten();
  const neben = gesperrt || (frei > 0 ? frei + (frei === 1 ? ' Einheit' : ' Einheiten') + ' noch frei' : 'alle Einheiten fertig');
  return '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross ks-knopf-zweizeilig ks-leiste-runde" id="ks-leiste-runde" data-tutorial="rundeBeenden" data-akt="leiste-runde"' +
    (gesperrt ? ' aria-disabled="true"' : '') + ' aria-keyshortcuts="Enter">' +
    '<span>Runde beenden <kbd class="ks-leiste-taste">Enter</kbd></span><span class="ks-knopf-neben">' + uiEsc(neben) + '</span></button>';
}
function uileiste_zeichneBefehle() {
  const el = uiEl('ks-befehle');
  if (!el) return;
  if (uileiste_gegnerzug()) {
    el.classList.remove('ks-leiste-mit-auswahl');
    // Zeigt ui-bericht sein Band mit „Überspringen“, bleibt diese Zeile nur als unsichtbarer Platzhalter stehen
    // (gleiche Höhe, kein zweiter Knopf); ohne ui-bericht ist sie die Anzeige des Gegnerzugs
    const band = uiEl('ks-bericht-band');
    const verdeckt = !!band && !band.hidden;
    el.classList.toggle('ks-leiste-gz-verdeckt', verdeckt);
    uiSetze(el, verdeckt ? uileiste_gegnerzugHtml().replace(' data-akt="leiste-ueberspringen"', ' tabindex="-1" aria-hidden="true"').replace(' role="status"', ' aria-hidden="true"') : uileiste_gegnerzugHtml());
    return;
  }
  el.classList.remove('ks-leiste-gz-verdeckt');
  const dran = uileiste_spielerDran();
  const stabWort = dran ? uileiste_stabHinweis() : '';
  const stabPunkt = stabWort !== '';
  el.classList.toggle('ks-leiste-mit-auswahl', dran && !!(state.auswahl && state.auswahl.region));
  const zu = dran ? '' : ' aria-disabled="true"';
  const html = uileiste_beraterHtml() +
    '<div class="ks-leiste-knoepfe">' +
    '<button type="button" class="ks-knopf ks-leiste-knopf" id="ks-leiste-bauen" data-tutorial="kaufen" data-akt="leiste-bauen"' + zu + ' aria-keyshortcuts="B">' +
    uileiste_sym('aufstellen', 24) + '<span>Bauen</span><kbd class="ks-leiste-taste">B</kbd></button>' +
    '<button type="button" class="ks-knopf ks-leiste-knopf' + (stabPunkt ? ' ks-knopf-zweizeilig ks-leiste-stab-offen' : '') + '" id="ks-leiste-stab" data-tutorial="diplomatie" data-akt="leiste-stab"' + zu + ' aria-keyshortcuts="S">' +
    '<span class="ks-leiste-knopf-zeile">' + uileiste_sym('diplomatie', 24) + '<span>Stab</span><kbd class="ks-leiste-taste">S</kbd></span>' +
    (stabPunkt ? '<span class="ks-leiste-punkt" aria-hidden="true"></span><span class="ks-knopf-neben ks-leiste-stab-wort"><span class="ks-sr">: </span>' + uiEsc(stabWort) + '</span>' : '') +
    '</button>' +
    uileiste_rundeKnopf() + '</div>';
  uiSetze(el, html);
}

// ---------- Meldung ----------
function uileiste_zeichneMeldung() {
  const el = uiEl('ks-meldung');
  if (!el) return;
  const sv = uileiste_sicht();
  const jetzt = Date.now();
  const m = state.meldung && typeof state.meldung === 'object' && state.meldung.text ? state.meldung : null;
  if (m !== sv.meldungRef) {
    sv.meldungRef = m;
    sv.meldungZeit = jetzt;
    if (m) sv.hinweis = null;          // eine neue Spielmeldung ersetzt den eigenen Hinweis
  }
  let zeige = null, zeit = 0;
  if (sv.hinweis && jetzt - sv.hinweis.zeit < uileiste_HINWEIS_DAUER) { zeige = sv.hinweis; zeit = sv.hinweis.zeit; }
  else if (m && m !== sv.verdraengt) { zeige = m; zeit = sv.meldungZeit; sv.hinweis = null; }
  if (!zeige || uileiste_gegnerzug()) { uiSetze(el, ''); return; }
  const art = ['gut', 'schlecht', 'neutral'].indexOf(zeige.art) >= 0 ? zeige.art : 'neutral';
  const sym = art === 'gut' ? 'haken' : (art === 'schlecht' ? 'warnung' : 'hilfe');
  const alt = jetzt - zeit >= uileiste_MELDUNG_DAUER;
  uiSetze(el, '<div class="ks-meldung ks-meldung-' + art + ' ks-leiste-meldung' + (alt ? ' ks-leiste-meldung-alt' : '') + '" role="status">' +
    uileiste_sym(sym, 24) + '<span>' + uiEsc(zeige.text) + '</span></div>');
  // nach Ablauf einmal ruhig stellen bzw. den Hinweis entfernen (nur Anzeige)
  if (!alt || zeige === sv.hinweis) {
    clearTimeout(sv.uhr);
    const rest = (zeige === sv.hinweis ? uileiste_HINWEIS_DAUER : uileiste_MELDUNG_DAUER) - (jetzt - zeit) + 30;
    sv.uhr = setTimeout(function () { if (uileiste_laeuft()) uileiste_zeichneMeldung(); }, Math.max(50, rest));
  }
}
function uileiste_hinweis(text, art) {
  uileiste_sicht().verdraengt = uileiste_sicht().meldungRef;     // die alte Meldung kommt danach nicht wieder
  uileiste_sicht().hinweis = { text: text, art: art || 'neutral', zeit: Date.now() };
}

// Höhe des unteren Blocks als CSS-Variable (die Meldung steht direkt darüber)
function uileiste_beobachteUnten() {
  const unten = uiEl('ks-unten'), spiel = uiEl('ks-spiel');
  if (!unten || !spiel) return;
  const setze = function () { spiel.style.setProperty('--ks-unten-hoehe', unten.offsetHeight + 'px'); };
  if (typeof ResizeObserver === 'function') { new ResizeObserver(setze).observe(unten); }
  window.addEventListener('resize', setze);
  setze();
}

// ---------- Dialog 'kennzahl' ----------
function uileiste_zeileHtml(text, wert) {
  return '<li class="ks-leiste-teil"><span>' + uiEsc(text) + '</span><strong class="' + (wert < 0 ? 'ks-minus' : 'ks-plus') + '">' + uiVz(wert) + '</strong></li>';
}
function uileiste_kennzahlDialog() {
  const d = state.dialog || {};
  const feld = uileiste_FELDER.indexOf(d.feld) >= 0 ? d.feld : 'geld';
  const u = state.ua, wert = Math.round(uileiste_zahl(u[feld]));
  const ek = uileiste_einkommen();
  const R = typeof REGELN !== 'undefined' ? REGELN : {};
  let satz = '', liste = '', fazit = '';
  if (feld === 'geld' || feld === 'rekruten') {
    satz = feld === 'geld'
      ? 'Mit Geld stellst du Einheiten auf, füllst sie auf und baust Befestigung, Flugabwehr und Fabriken.'
      : 'Rekruten brauchst du für neue Einheiten und zum Auffüllen geschwächter Einheiten.';
    const teile = (Array.isArray(ek.teile) ? ek.teile : []).filter(function (t) { return t.art === feld; });
    liste = teile.map(function (t) { return uileiste_zeileHtml(t.text, Math.round(uileiste_zahl(t.wert))); }).join('');
    fazit = 'Nächste Runde: <strong class="' + (ek[feld] < 0 ? 'ks-minus' : 'ks-plus') + '">' + uiVz(ek[feld]) + ' ' + uileiste_WORT[feld] + '</strong>';
  } else if (feld === 'moral') {
    const s = uileiste_schwellen('moral');
    satz = 'Moral ist der Durchhaltewillen des Landes. Fällt sie auf 0, ist das Spiel verloren.';
    const z = [];
    if (uileiste_hat(R, 'MORAL_VERLOREN')) z.push(['Je verlorene Region', R.MORAL_VERLOREN]);
    if (uileiste_hat(R, 'MORAL_BEFREIT')) z.push(['Je befreite Region', R.MORAL_BEFREIT]);
    if (uileiste_hat(R, 'MORAL_ABGEWEHRT')) z.push(['Je abgewehrter Angriff (höchstens ' + uiVz(R.MORAL_ABGEWEHRT_MAX || 0) + ' je Runde)', R.MORAL_ABGEWEHRT]);
    if (uileiste_hat(R, 'MORAL_TREFFER')) z.push(['Je Raketentreffer', R.MORAL_TREFFER]);
    if (uileiste_hat(R, 'MORAL_TREFFER_MAX')) z.push(['Raketentreffer höchstens je Runde', R.MORAL_TREFFER_MAX]);
    if (uileiste_hat(R, 'MOBILISIERUNG_MORAL')) z.push(['Mobilisierung', R.MOBILISIERUNG_MORAL]);
    if (uileiste_hat(R, 'MORAL_KYJIW_FAELLT')) z.push(['Fällt Kyjiw', R.MORAL_KYJIW_FAELLT]);
    liste = z.map(function (x) { return uileiste_zeileHtml(x[0], x[1]); }).join('');
    fazit = wert >= s.hoch ? 'Ab ' + s.hoch + ' verteidigen sich deine Truppen besser.'
      : (wert < s.tief ? 'Unter ' + s.tief + ' verteidigen sich deine Truppen schlechter. Halte deine Regionen!'
        : 'Ab ' + s.hoch + ' verteidigen sich deine Truppen besser, unter ' + s.tief + ' schlechter.');
  } else {
    satz = 'Die Unterstützung des Westens bringt jede Runde Hilfsgeld und schaltet Bitten an die Partner frei.';
    const hilfe = (Array.isArray(ek.teile) ? ek.teile : []).filter(function (t) { return t.art === 'geld' && /Westen|Hilf/.test(t.text); });
    liste = hilfe.map(function (t) { return uileiste_zeileHtml(t.text + ' je Runde', Math.round(uileiste_zahl(t.wert))); }).join('');
    if (typeof DIPLO_AKTIONEN !== 'undefined' && Array.isArray(DIPLO_AKTIONEN)) {
      // wie der Partner-Dialog: mit realen Waffensystemen entfällt die allgemeine Waffenbitte
      const mitSystemen = typeof SYSTEME !== 'undefined';
      liste += DIPLO_AKTIONEN.filter(function (a) { return uileiste_zahl(a.ab) > 0 && !(mitSystemen && a.id === 'waffen'); }).map(function (a) {
        const frei = wert >= a.ab;
        return '<li class="ks-leiste-teil"><span>' + uiEsc(a.name) + '</span><strong class="' + (frei ? 'ks-plus' : 'ks-leise') + '">' +
          (frei ? '✓ möglich' : 'ab ' + uiEsc(a.ab)) + '</strong></li>';
      }).join('');
    }
    fazit = 'Sie steigt durch Erfolge und Reden und sinkt mit der Zeit und durch Bitten.';
  }
  const s2 = uileiste_schwellen(feld);
  const warn = (feld === 'moral' || feld === 'unterstuetzung') && wert < s2.tief;
  const html = '<div class="ks-leiste-kd">' +
    '<div class="ks-leiste-kd-kopf' + (warn ? ' ks-kennzahl-warnung' : '') + '"><span class="ks-leiste-kd-symbol">' + uileiste_sym(feld, 30) + '</span>' +
    '<span class="ks-leiste-kd-zahl">' + uiZahl(wert) + (feld === 'moral' || feld === 'unterstuetzung' ? '<span class="ks-leiste-von"> von 100</span>' : '') + '</span></div>' +
    '<p class="ks-text">' + uiEsc(satz) + '</p>' +
    (liste ? '<ul class="ks-leiste-teile">' + liste + '</ul>' : '') +
    (fazit ? '<p class="ks-text ks-leiste-kd-fazit">' + fazit + '</p>' : '') + '</div>';
  return {
    titel: uileiste_TITEL[feld], html: html, kennung: feld, klasse: 'ks-leiste-kd-dialog',
    fuss: '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="leiste-kd-zu">Zurück zum Spiel</button>'
  };
}

// ---------- Aktionen ----------
function uileiste_rundeBeenden() {
  if (!uileiste_spielerDran() || state.dialog) return false;
  if (typeof beendeRunde !== 'function') return false;
  // Anzeige-Kopie von Kontrolle und Einheitenorten für die Zug-Animation anderer Module
  const kontrolle = {}, orte = {};
  for (const id in state.regionen) { if (uileiste_hat(state.regionen, id)) kontrolle[id] = state.regionen[id].kontrolle; }
  for (const e of state.einheiten) orte[e.id] = e.region;
  UI.sicht.rundeVorher = { runde: state.runde, kontrolle: kontrolle, orte: orte };
  if (typeof auswahlLeeren === 'function') auswahlLeeren();
  uiTon('rundenende');
  beendeRunde();
  if (typeof uiStarteGegnerzug === 'function') uiStarteGegnerzug();
  return true;
}
function uileiste_ueberspringen() {
  if (typeof UI.aktionen['gegnerzug-ueberspringen'] === 'function') { UI.aktionen['gegnerzug-ueberspringen']({}, null, null); return true; }   // ui-bericht
  if (typeof uiGegnerzugUeberspringen === 'function') { uiGegnerzugUeberspringen(); return true; }
  if (typeof uiGegnerzugBeenden === 'function') { uiGegnerzugBeenden(); return true; }
  UI.sicht.gegnerzugLaeuft = false;       // Notfall ohne ui-bericht: direkt zum Bericht
  return true;
}
function uileiste_bauen() {
  if (!uileiste_spielerDran()) return false;
  if (uileiste_eigeneRegionGewaehlt()) { oeffneDialog('kaufen', { region: state.auswahl.region }); return true; }
  uileiste_hinweis('Tippe zuerst eine eigene Region an. Dann baust du dort.', 'neutral');
  uiTon('fehler');
  return true;
}
function uileiste_stab() {
  if (!uileiste_spielerDran()) return false;
  oeffneDialog('stab');
  return true;
}
function uileiste_menue() {
  if (!uileiste_laeuft()) return false;
  oeffneDialog('menue');
  return true;
}
function uileiste_tasteFrei(taste) {
  const t = taste.toLowerCase();
  return !UI.tasten.some(function (x) { return x.taste.toLowerCase() === t; });
}

uiAktion('leiste-kennzahl', function (d) {
  if (!uileiste_laeuft() || uileiste_FELDER.indexOf(d.feld) < 0) return;
  uiTon('klick');
  oeffneDialog('kennzahl', { feld: d.feld });
});
uiAktion('leiste-kd-zu', function () { schliesseDialog(); });
uiAktion('leiste-menue', function () { uiTon('klick'); uileiste_menue(); });
uiAktion('leiste-bauen', function () { uileiste_bauen(); });
uiAktion('leiste-stab', function () { uiTon('klick'); uileiste_stab(); });
uiAktion('leiste-runde', function () { uileiste_rundeBeenden(); });
uiAktion('leiste-ueberspringen', function () { uileiste_ueberspringen(); });
uiAktion('leiste-berater', function (d) {
  if (!uileiste_spielerDran() || typeof istRegion !== 'function' || !istRegion(d.region)) return;
  waehleRegion(d.region);
  uiTon('auswahl');
  if (typeof uiKarteZeige === 'function') uiKarteZeige(d.region);
});

uiDialog('kennzahl', uileiste_kennzahlDialog);

uiModul({
  id: 'leiste',
  init: function () {
    uileiste_sicht();
    uileiste_beobachteUnten();
    // Enter: Runde beenden (ohne Dialog, nicht im Bewegen-/Angreifen-Modus); im Gegnerzug überspringen
    uiTaste('Enter', function () {
      if (!uileiste_laeuft()) return false;
      if (uileiste_gegnerzug()) return uileiste_ueberspringen();
      if (state.auswahl && state.auswahl.modus) return false;
      return uileiste_rundeBeenden();
    });
    uiTaste('Escape', function () {
      if (uileiste_laeuft() && uileiste_gegnerzug()) return uileiste_ueberspringen();
      return false;
    });
    // Enter im eigenen Dialog schließt ihn
    uiTaste('Enter', function (ev, dialog) {
      if (dialog !== 'kennzahl') return false;
      schliesseDialog();
      return true;
    }, { auchImDialog: true });
    uiTaste('m', function () { return uileiste_spielerDran() ? uileiste_menue() : false; });
    // B und S nur, wenn kein anderes Modul sie schon belegt
    if (uileiste_tasteFrei('b')) uiTaste('b', function () { return uileiste_bauen(); });
    if (uileiste_tasteFrei('s')) uiTaste('s', function () { return uileiste_stab(); });
  },
  zeichne: function () {
    if (!uileiste_laeuft()) {
      const m = uiEl('ks-meldung');
      if (m) uiSetze(m, '');
      return;
    }
    uileiste_zeichneLeiste();
    uileiste_zeichneBefehle();
    uileiste_zeichneMeldung();
  }
});
