// ===== UI-PANEL (Agent ui-panel, Präfix uipanel_): Auswahl-Zeile in #ks-panel und Bedienfluss auf der Karte =====
// Öffentlich: uiRegionGeklickt(id). Liest state nur; jede Änderung läuft über Kern- und Befehlsfunktionen.
// Regel nach UX.md: erst Region antippen, dann sagen, was dort geschehen soll.

const uipanel_BEDROHUNG = ['keine', 'gering', 'mittel', 'hoch'];
const uipanel_MAX_ANGRIFFSKNOEPFE = 2;   // rechts höchstens 2 Knöpfe (mit der Befehlszeile zusammen 5)

// ---------- Hilfen ----------
function uipanel_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function uipanel_sym(name, groesse) { return typeof symbol === 'function' ? symbol(name, groesse) : ''; }
function uipanel_gross(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
function uipanel_mehrzahl(n, eins, viele) { return n === 1 ? '1 ' + eins : n + ' ' + viele; }
// Zahl mit höchstens einer Nachkommastelle und Komma
function uipanel_komma(x) {
  const n = Math.round((Number(x) || 0) * 10) / 10;
  return String(n).replace('.', ',').replace('-', '−');
}
function uipanel_laeuft() {
  return state !== null && typeof state === 'object' && state.bildschirm === 'spiel' &&
    uipanel_hat(state, 'regionen') && Array.isArray(state.einheiten) && !!state.auswahl;
}
// Darf der Spieler gerade auf der Karte handeln?
function uipanel_spielerDran() {
  return uipanel_laeuft() && state.phase === 'spieler' && !state.ergebnis && !UI.sicht.gegnerzugLaeuft;
}
function uipanel_reg(id) {
  return (typeof id === 'string' && uipanel_hat(REGIONEN, id) && uipanel_hat(state.regionen, id)) ? state.regionen[id] : null;
}
function uipanel_eigen(id) { const r = uipanel_reg(id); return r !== null && r.kontrolle === 'ua'; }
// Auswahl bereinigt lesen (nichts verändern)
function uipanel_auswahl() {
  const a = state.auswahl || {};
  const region = uipanel_reg(a.region) !== null ? a.region : null;
  const ids = [];
  if (region !== null && Array.isArray(a.einheiten)) {
    for (const id of a.einheiten) {
      const e = typeof einheit === 'function' ? einheit(id) : null;
      if (e && e.seite === 'ua' && e.region === region && ids.indexOf(id) < 0) ids.push(id);
    }
  }
  const modus = (region !== null && (a.modus === 'bewegen' || a.modus === 'angreifen')) ? a.modus : null;
  return { region: region, einheiten: ids, modus: modus };
}
function uipanel_zielwahl() {
  const z = UI.sicht.zielwahl;
  return (z && typeof z === 'object' && Array.isArray(z.ziele)) ? z : null;
}
function uipanel_sperrgebiet(id) {
  const sz = typeof szenario === 'function' ? szenario() : null;
  return !!(sz && Array.isArray(sz.sperrgebiet) && sz.sperrgebiet.indexOf(id) >= 0);
}
// Stärken des Gegners sind nur genau bekannt, wenn die Region aufgeklärt ist oder an eine eigene grenzt
function uipanel_bekannt(id) {
  if (typeof aufgeklaert === 'function') { try { if (aufgeklaert(id)) return true; } catch (f) { /* Ausbau fehlt oder streikt */ } }
  return nachbarn(id).some(uipanel_eigen);
}
function uipanel_bereite(regionId) {
  return einheitenIn(regionId, 'ua').filter(function (e) { return !e.fertig; });
}
// Eigene Nachbarregionen, aus denen das Ziel jetzt angegriffen werden kann – stärkste zuerst
function uipanel_angriffVon(zielId) {
  const aus = [];
  for (const n of nachbarn(zielId)) {
    if (!uipanel_eigen(n)) continue;
    const ids = uipanel_bereite(n).map(function (e) { return e.id; });
    if (ids.length === 0 || angriffsZiele(ids).indexOf(zielId) < 0) continue;
    let wert = 0;
    if (typeof angriffsWert === 'function') { try { wert = Number(angriffsWert(ids, zielId)) || 0; } catch (f) { wert = 0; } }
    if (!(wert > 0)) { for (const id of ids) wert += einheit(id).staerke; }
    aus.push({ von: n, ids: ids, wert: wert });
  }
  aus.sort(function (x, y) { return y.wert - x.wert; });
  return aus;
}

// ---------- Marken ----------
// Spielstein nach STIL.md; unbekannte Stärke als „?“
function uipanel_stein(e, bekannt) {
  if (typeof uiEinheitMarke === 'function') {
    try {
      const h = uiEinheitMarke(e, { gewaehlt: false, klickbar: false, klein: true, verdeckt: !bekannt });
      // nur verwenden, wenn die Marke selbst nicht antippbar ist (sie steckt hier schon in einem Knopf)
      if (typeof h === 'string' && h !== '' && h.indexOf('<button') < 0 && h.indexOf('data-akt') < 0) return h;
    } catch (f) { /* eigener Stein als Ersatz */ }
  }
  const typ = uipanel_hat(TYPEN, e.typ) ? e.typ : 'inf';
  const erfahrung = Math.max(0, Math.min(REGELN.ERFAHRUNG_MAX, Math.round(Number(e.erfahrung) || 0)));
  return '<span class="ks-marke ks-marke-klein ' + (e.seite === 'ru' ? 'ks-marke-ru' : 'ks-marke-ua') +
    (bekannt && e.fertig && e.seite === 'ua' ? ' ks-marke-fertig' : '') + (bekannt && e.staerke <= 3 ? ' ks-marke-schwach' : '') + '" aria-hidden="true">' +
    '<span class="ks-marke-symbol">' + uipanel_sym(typ, 24) + '</span>' +
    '<span class="ks-marke-staerke">' + (bekannt ? uiEsc(uiZahl(e.staerke)) : '?') + '</span>' +
    '<span class="ks-marke-sterne" data-erfahrung="' + (bekannt ? erfahrung : 0) + '"></span></span>';
}
function uipanel_typName(e) { return uipanel_hat(TYPEN, e.typ) ? TYPEN[e.typ].name : 'Einheit'; }

// Eigene Einheit: antippen wählt an oder ab; fertige bleiben sichtbar, sind aber gesperrt
function uipanel_markeEigen(e, gewaehlt) {
  const zustand = e.fertig ? 'fertig' : (gewaehlt ? '✓ gewählt' : 'nicht gewählt');
  const ansage = e.name + ', ' + uipanel_typName(e) + ', Stärke ' + e.staerke + ', ' + (e.fertig ? 'hat diese Runde schon gehandelt' : (gewaehlt ? 'gewählt' : 'nicht gewählt'));
  return '<button type="button" class="ks-pnl-marke' + (e.fertig ? ' ks-pnl-marke-fertig' : (gewaehlt ? ' ks-pnl-marke-an' : '')) + '"' +
    ' data-akt="panel-einheit" data-id="' + uiEsc(e.id) + '" aria-pressed="' + (gewaehlt && !e.fertig ? 'true' : 'false') + '"' +
    (e.fertig ? ' aria-disabled="true"' : '') + ' aria-label="' + uiEsc(ansage) + '" title="' + uiEsc(e.name + ' · ' + uipanel_typName(e)) + '">' +
    '<span class="ks-pnl-marke-innen">' + uipanel_stein(e, true) +
    '<span class="ks-pnl-marke-text"><span class="ks-pnl-marke-name">' + uiEsc(e.name) + '</span>' +
    '<span class="ks-pnl-marke-zustand">' + zustand + '</span></span></span></button>';
}
// Gegnerische Einheit: dunkel, nicht antippbar
function uipanel_markeGegner(e, bekannt) {
  return '<div class="ks-pnl-marke ks-pnl-marke-gegner"><span class="ks-pnl-marke-innen">' + uipanel_stein(e, bekannt) +
    '<span class="ks-pnl-marke-text"><span class="ks-pnl-marke-name">' + uiEsc(bekannt ? e.name : uipanel_typName(e)) + '</span>' +
    '<span class="ks-pnl-marke-zustand">' + (bekannt ? uiEsc(uipanel_typName(e)) : 'Stärke unbekannt') + '</span></span></span></div>';
}

// ---------- Bausteine der Zeile ----------
// trenner: am Handy werden die ruhigen Chips zu einer Textzeile, dann trennt ein Punkt
function uipanel_trenner(trenner) { return trenner ? '<span class="ks-pnl-trenner" aria-hidden="true">·</span>' : ''; }
function uipanel_chip(symbolName, text, klasse, erklaerung, trenner) {
  return '<span class="ks-chip' + (klasse ? ' ' + klasse : '') + '"' + (erklaerung ? ' title="' + uiEsc(erklaerung) + '"' : '') + '>' +
    (symbolName ? uipanel_sym(symbolName, 18) : '') + '<span>' + uiEsc(text) + uipanel_trenner(trenner) + '</span></span>';
}
// Gelände mit Bonus in Worten: „Großstadt: Verteidigung +40 %“ (am Handy kurz „Großstadt +40 %“)
function uipanel_gelaendeChip(regionId, trenner) {
  const g = REGIONEN[regionId].gelaende;
  const name = uipanel_hat(GELAENDE, g) ? GELAENDE[g].name : 'Offenes Land';
  const prozent = uipanel_hat(GELAENDE, g) ? Math.round((GELAENDE[g].faktor - 1) * 100) : 0;
  return '<span class="ks-chip"' + (prozent > 0 ? ' title="' + uiEsc(name + ': Verteidigung +' + prozent + '\u00a0%') + '"' : '') + '>' +
    (g === 'stadt' ? uipanel_sym('stadt', 18) : '') + '<span>' + uiEsc(name) +
    (prozent > 0 ? '<span class="ks-pnl-lang">: Verteidigung</span> +' + prozent + '\u00a0%' : '') + uipanel_trenner(trenner) + '</span></span>';
}
function uipanel_titel(regionId, eigen) {
  const R = REGIONEN[regionId];
  let zusatz = '';
  if (regionId === REGELN.HAUPTSTADT) zusatz = '<span class="ks-pnl-ort ks-pnl-hauptstadt" title="Hauptstadt">' + uipanel_sym('hauptstadt', 18) + '<span class="ks-pnl-ort-wort">Hauptstadt</span></span>';
  else if (typeof R.hauptort === 'string' && R.hauptort !== '' && R.hauptort !== R.name) zusatz = '<span class="ks-pnl-ort">Hauptort ' + uiEsc(R.hauptort) + '</span>';
  return '<h2 class="ks-pnl-titel">' + uipanel_sym(eigen ? 'flagge_ua' : 'flagge_ru', 24) +
    '<span class="ks-pnl-name">' + uiEsc(R.name) + '</span>' + zusatz + '</h2>';
}
// Was die Region je Runde zum Einkommen beiträgt (gerundet wird erst die Summe aller Regionen, daher Kommazahlen)
function uipanel_einkommenText(regionId) {
  const R = REGIONEN[regionId];
  const industrie = typeof effektiveIndustrie === 'function' ? effektiveIndustrie(regionId) : R.industrie;
  const geld = industrie * REGELN.GELD_JE_INDUSTRIE, rekruten = R.bevoelkerung * REGELN.REKRUTEN_JE_BEVOELKERUNG;
  return 'Bringt ' + uipanel_komma(geld) + ' Geld, ' + uipanel_komma(rekruten) + (uipanel_komma(rekruten) === '1' ? ' Rekrut' : ' Rekruten');
}
function uipanel_schadenText(regionId) {
  const r = state.regionen[regionId];
  if (!((Number(r.schaden) || 0) > 0)) return '';
  const rest = Math.round(Number(r.schadenRest) || 0);
  return 'Industrie durch Raketen beschädigt' + (rest > 0 ? ', noch ' + uipanel_mehrzahl(rest, 'Runde', 'Runden') : '') + '.';
}
// Was hier gerade gebaut wird
function uipanel_bauText(regionId) {
  if (!Array.isArray(state.bau)) return '';
  const teile = [];
  for (const b of state.bau) {
    if (!b || b.seite !== 'ua' || b.region !== regionId) continue;
    const was = b.art === 'fabrik' ? 'Fabrik' : (uipanel_hat(TYPEN, b.typ) ? TYPEN[b.typ].name : 'Einheit');
    const rest = Math.round((Number(b.fertigRunde) || 0) - (Number(state.runde) || 0));
    teile.push(was + ' (' + (rest <= 1 ? 'nächste Runde' : 'in ' + rest + ' Runden') + ')');
  }
  return teile.length > 0 ? 'Im Bau: ' + teile.join(', ') + '.' : '';
}
function uipanel_knopfModus(modus, wort, status, anzahl) {
  const gesperrt = !status.erlaubt;
  return '<button type="button" id="ks-pnl-' + modus + '" class="ks-knopf ks-knopf-zweizeilig ks-pnl-knopf" data-akt="panel-modus" data-m="' + modus + '"' +
    (gesperrt ? ' aria-disabled="true"' : '') + '><span class="ks-pnl-knopf-wort">' + uipanel_sym(modus, 24) + '<span>' + wort + '</span></span>' +
    '<span class="ks-knopf-neben">' + (gesperrt ? 'gesperrt' : uipanel_mehrzahl(anzahl, 'Einheit', 'Einheiten')) + '</span></button>';
}

// ---------- Die drei Zustände der Zeile ----------
// Modus Bewegen/Angreifen: ein Satz, was jetzt zu tun ist, und „Abbrechen“
function uipanel_zeileModus(a) {
  const bewegen = a.modus === 'bewegen', n = a.einheiten.length;
  const ziele = bewegen ? bewegungsZiele(a.einheiten) : angriffsZiele(a.einheiten);
  let satz = bewegen ? 'Tippe eine leuchtende Region an. Die Einheiten ziehen sofort.' : 'Tippe eine markierte gegnerische Region an. In der Vorschau kannst du Einheiten aus Nachbarregionen dazunehmen.';
  if (ziele.length === 0) satz = befehlStatus(a.modus, { einheiten: a.einheiten }).grund || 'Gerade gibt es kein Ziel.';
  return '<div class="ks-auswahl ks-pnl ks-pnl-modus ks-pnl-modus-' + a.modus + '">' +
    '<div class="ks-pnl-info"><h2 class="ks-pnl-titel">' + uipanel_sym(a.modus, 24) +
    '<span class="ks-pnl-name">' + (bewegen ? 'Bewegen' : 'Angreifen') + ': ' + uipanel_mehrzahl(n, 'Einheit', 'Einheiten') + ' ' + uiEsc(regionOrt(a.region, 'aus')) + '</span></h2>' +
    '<p class="ks-pnl-satz">' + uiEsc(satz) + '</p></div>' +
    '<div class="ks-pnl-knoepfe"><div class="ks-pnl-knopfreihe"><button type="button" class="ks-knopf ks-pnl-knopf" data-akt="panel-abbrechen">' +
    '<span>Abbrechen</span><kbd class="ks-pnl-taste">Esc</kbd></button></div></div></div>';
}

// Eigene Region: Lage, Einheiten zum An- und Abwählen, „Bewegen“ und „Angreifen“
function uipanel_zeileEigen(a) {
  const id = a.region, r = state.regionen[id];
  const alle = einheitenIn(id, 'ua');
  const sb = befehlStatus('bewegen', { einheiten: a.einheiten });
  const sa = befehlStatus('angreifen', { einheiten: a.einheiten });
  const stufe = typeof bedrohung === 'function' ? Math.max(0, Math.min(3, Math.round(Number(bedrohung(id)) || 0))) : -1;

  let chips = uipanel_gelaendeChip(id, true) +
    uipanel_chip('befestigung', 'Befestigung ' + uiZahl(r.befestigung), r.befestigung > 0 ? '' : 'ks-chip-leer', 'Stufe ' + uiZahl(r.befestigung) + ' von ' + REGELN.BEFESTIGUNG_MAX, true) +
    uipanel_chip('flugabwehr', 'Flugabwehr ' + uiZahl(r.flugabwehr), r.flugabwehr > 0 ? '' : 'ks-chip-leer', 'Stufe ' + uiZahl(r.flugabwehr) + ' von ' + REGELN.FLUGABWEHR_MAX, false);
  if (stufe >= 0) chips += uipanel_chip(stufe >= 2 ? 'warnung' : '', 'Bedrohung: ' + uipanel_BEDROHUNG[stufe], 'ks-pnl-chip-kopf' + (stufe === 3 ? ' ks-chip-schlecht' : (stufe === 0 ? ' ks-chip-gut' : '')));

  // Sperrgrund: erst die drei häufigen Fälle in einfachen Worten, sonst der Grund aus befehlStatus
  let grund = '';
  if (alle.length === 0) grund = 'Keine Einheiten hier.';
  else if (alle.every(function (e) { return e.fertig; })) grund = 'Alle Einheiten hier haben schon gehandelt.';
  else if (a.einheiten.length === 0) grund = 'Tippe eine Einheit an, um sie zu wählen.';
  else {
    const teile = [];
    if (!sb.erlaubt) teile.push('Bewegen: ' + sb.grund);
    if (!sa.erlaubt) teile.push('Angreifen: ' + sa.grund);
    grund = teile.join(' ');
  }
  chips += uipanel_chip('geld', uipanel_einkommenText(id), 'ks-pnl-neben', 'Beitrag dieser Region zum Einkommen je Runde');
  const zusatz = [uipanel_schadenText(id), uipanel_bauText(id)].filter(function (t) { return t !== ''; }).join(' ');

  let marken = '';
  for (const e of alle) marken += uipanel_markeEigen(e, a.einheiten.indexOf(e.id) >= 0);
  if (marken === '') marken = '<p class="ks-pnl-leer">Über „Bauen“ stellst du hier eine neue Einheit auf.</p>';

  return '<div class="ks-auswahl ks-pnl ks-pnl-eigen">' +
    '<div class="ks-pnl-info">' + uipanel_titel(id, true) + '<div class="ks-pnl-chips">' + chips + '</div>' +
    (zusatz ? '<p class="ks-pnl-satz">' + uiEsc(zusatz) + '</p>' : '') + '</div>' +
    '<div class="ks-pnl-marken" role="group" aria-label="Eigene Einheiten in ' + uiEsc(uiRegionName(id)) + '">' + marken + '</div>' +
    '<div class="ks-pnl-knoepfe">' + (grund ? '<p class="ks-pnl-grund">' + uiEsc(grund) + '</p>' : '') + '<div class="ks-pnl-knopfreihe">' +
    uipanel_knopfModus('bewegen', 'Bewegen', sb, a.einheiten.length) + uipanel_knopfModus('angreifen', 'Angreifen', sa, a.einheiten.length) + '</div></div></div>';
}

// Gegnerische Region: was dort steht und von wo aus ein Angriff möglich ist
function uipanel_zeileGegner(a) {
  const id = a.region, r = state.regionen[id];
  const bekannt = uipanel_bekannt(id);
  const gegner = einheitenIn(id, 'ru');
  const von = uipanel_angriffVon(id);

  let klar = false;
  if (typeof aufgeklaert === 'function') { try { klar = aufgeklaert(id) === true; } catch (f) { klar = false; } }
  let chips = uipanel_gelaendeChip(id, true) +
    uipanel_chip('befestigung', 'Befestigung ' + uiZahl(r.befestigung), r.befestigung > 0 ? '' : 'ks-chip-leer', '', klar);
  if (klar) chips += uipanel_chip('', 'aufgeklärt', 'ks-chip-gut');
  // steht per CSS gleich hinter dem Namen (wie „Bedrohung“ bei eigenen Regionen)
  chips += uipanel_chip('', REGIONEN[id].land === 'ua' ? 'Von Russland besetzt' : 'Russisch kontrolliert', 'ks-pnl-chip-kopf ks-chip-ru');

  let satz;
  if (von.length > 0) satz = 'Angriff möglich von: ' + von.map(function (v) { return uiRegionName(v.von); }).join(', ') + '.';
  else if (uipanel_sperrgebiet(id)) satz = 'Sperrgebiet in diesem Szenario: Diese Region kann nicht angegriffen werden.';
  else if (!nachbarn(id).some(uipanel_eigen)) satz = 'Kein Angriff möglich: Keine eigene Region grenzt an.';
  else satz = 'Kein Angriff möglich: Nebenan steht keine Einheit, die noch handeln kann.';

  let marken = '';
  for (const e of gegner) marken += uipanel_markeGegner(e, bekannt);
  if (marken === '') marken = '<p class="ks-pnl-leer">Keine Einheiten, nur eine Garnison.</p>';

  // Stehen in mindestens zwei Nachbarregionen bereite Einheiten, ist der zweite Knopf der Zangenangriff (alle zusammen)
  const zange = von.length >= 2 && typeof waehleAlleVerstaerkung === 'function';
  let knoepfe = '';
  for (let i = 0; i < von.length && i < uipanel_MAX_ANGRIFFSKNOEPFE - (zange ? 1 : 0); i++) {
    knoepfe += '<button type="button" class="ks-knopf ks-pnl-knopf ks-pnl-knopf-von" data-akt="panel-angriff-von" data-von="' + uiEsc(von[i].von) + '" data-ziel="' + uiEsc(id) + '">' +
      uipanel_sym('angreifen', 24) + '<span>' + uiEsc(uipanel_gross(regionOrt(von[i].von, 'von'))) + ' angreifen</span></button>';
  }
  if (zange) {
    knoepfe += '<button type="button" id="ks-pnl-zange" class="ks-knopf ks-knopf-zweizeilig ks-pnl-knopf ks-pnl-knopf-von" data-akt="panel-angriff-zange" data-von="' + uiEsc(von[0].von) + '" data-ziel="' + uiEsc(id) + '">' +
      '<span class="ks-pnl-knopf-wort">' + uipanel_sym('angreifen', 24) + '<span>Zangenangriff</span></span>' +
      '<span class="ks-knopf-neben">aus ' + von.length + ' Regionen zugleich</span></button>';
  }

  return '<div class="ks-auswahl ks-pnl ks-pnl-gegner">' +
    '<div class="ks-pnl-info">' + uipanel_titel(id, false) + '<div class="ks-pnl-chips">' + chips + '</div>' +
    '<p class="ks-pnl-satz">' + uiEsc(satz) + '</p></div>' +
    '<div class="ks-pnl-marken" role="group" aria-label="Gegnerische Einheiten in ' + uiEsc(uiRegionName(id)) + '">' + marken + '</div>' +
    (knoepfe ? '<div class="ks-pnl-knoepfe"><div class="ks-pnl-knopfreihe">' + knoepfe + '</div></div>' : '') + '</div>';
}

function uipanel_zeichne() {
  const el = uiEl('ks-panel');
  if (!el) return;
  let html = '';
  // Während einer Zielwahl (z. B. Geheimdienst) zeigt das auslösende Modul sein eigenes Hinweisband
  if (uipanel_spielerDran() && uipanel_zielwahl() === null) {
    const a = uipanel_auswahl();
    if (a.region !== null) {
      if (a.modus !== null && a.einheiten.length > 0) html = uipanel_zeileModus(a);
      else if (uipanel_eigen(a.region)) html = uipanel_zeileEigen(a);
      else html = uipanel_zeileGegner(a);
    }
  }
  uiSetze(el, html);
}

// ---------- Bedienfluss ----------
// Erscheint die Auswahl-Zeile, wird die Karte kleiner: Liegt die gewählte Region dann verdeckt oder außerhalb, sanft dorthin schwenken
function uipanel_istVerdeckt(regionId) {
  const karte = uiEl('ks-karte'), unten = uiEl('ks-unten');
  if (!karte) return false;
  const p = uiKartePunkt(regionId);
  if (!Array.isArray(p)) return false;
  const q = uiKarteBildschirm(p[0], p[1]);
  if (!q || !isFinite(q.x) || !isFinite(q.y)) return false;
  const r = karte.getBoundingClientRect(), rand = 28;
  let unterkante = r.bottom;
  if (unten) unterkante = Math.min(unterkante, unten.getBoundingClientRect().top);
  return q.x < r.left + rand || q.x > r.right - rand || q.y < r.top + rand || q.y > unterkante - rand;
}
function uipanel_haltImBild(regionId) {
  if (typeof uiKartePunkt !== 'function' || typeof uiKarteBildschirm !== 'function' || typeof uiKarteZeige !== 'function') return;
  if (typeof setTimeout !== 'function' || typeof document === 'undefined') return;
  const pruefen = function () {
    try {
      if (!uipanel_laeuft() || state.auswahl.region !== regionId || uiDialogArt()) return;
      if (uipanel_istVerdeckt(regionId)) uiKarteZeige(regionId);
    } catch (f) { /* nur Komfort */ }
  };
  // zweimal: gleich nach dem Umbau des Layouts und noch einmal, wenn die Karte ihre neue Größe verarbeitet hat
  setTimeout(pruefen, 250);
  setTimeout(pruefen, 800);
}

// Öffnet die Gefechtsvorschau für die gewählten Einheiten
function uipanel_vorschau(zielId) {
  setzeModus('angreifen');
  // Ziel merken: Für dieses Ziel darf die Vorschau Verstärkung aus Nachbarregionen dazunehmen (Zangenangriff)
  if (typeof setzeAngriffsziel === 'function') setzeAngriffsziel(zielId);
  oeffneDialog('gefecht', { ziel: zielId });
  uiTon('auswahl');
}

// Die Karte meldet einen Tipp auf eine Region (id) oder auf die leere Karte (null). Liefert true, wenn etwas geschah.
function uiRegionGeklickt(id) {
  if (!uipanel_laeuft()) return false;
  const geschehen = uipanel_klick(id);
  if (geschehen && typeof render === 'function') render();
  return geschehen;
}
function uipanel_klick(id) {
  if (UI.sicht.gegnerzugLaeuft || uiDialogArt()) return false;
  const istReg = typeof id === 'string' && uipanel_reg(id) !== null;

  // 1. Zielwahl eines anderen Moduls hat Vorrang
  const z = uipanel_zielwahl();
  if (z !== null) {
    if (!istReg || z.ziele.indexOf(id) < 0) { if (istReg) uiTon('fehler'); return false; }
    delete UI.sicht.zielwahl;
    if (typeof z.fn === 'function') { try { z.fn(id); } catch (f) { /* fremder Rückruf darf die Karte nicht anhalten */ } }
    return true;
  }
  if (!uipanel_spielerDran()) return false;

  const a = uipanel_auswahl();
  // Leere Karte: Modus abbrechen, sonst Auswahl aufheben
  if (!istReg) {
    if (a.modus !== null) { setzeModus(null); return true; }
    if (a.region !== null) { auswahlLeeren(); return true; }
    return false;
  }

  // 2. Modus Bewegen: ein Tipp auf ein Ziel zieht sofort
  if (a.modus === 'bewegen') {
    if (id === a.region) { setzeModus(null); return true; }
    const gueltig = bewegungsZiele(a.einheiten).indexOf(id) >= 0;
    const ergebnis = befehlBewegen(a.einheiten, id);   // bei ungültigem Ziel meldet die Logik den Grund
    if (gueltig && ergebnis && ergebnis.ok) { uiTon('bewegen'); auswahlLeeren(); } else uiTon('fehler');
    return true;
  }

  // 3. Gegner nebenan antippen = Gefechtsvorschau (im Modus Angreifen und als Abkürzung ohne Modus)
  if (a.region !== null && uipanel_eigen(a.region) && a.einheiten.length > 0 && angriffsZiele(a.einheiten).indexOf(id) >= 0) {
    uipanel_vorschau(id);
    return true;
  }
  if (a.modus === 'angreifen') {
    if (id === a.region) { setzeModus(null); return true; }
    // kein mögliches Ziel: Grund als Meldung (der Befehl selbst lehnt ab, es wird nichts ausgeführt)
    if (!befehlStatus('angreifen', { einheiten: a.einheiten, ziel: id }).erlaubt) { befehlAngreifen(a.einheiten, id); uiTon('fehler'); }
    return true;
  }

  // 4. Sonst: Region wählen; dieselbe Region noch einmal hebt die Auswahl auf
  if (a.region === id) { auswahlLeeren(); return true; }
  waehleRegion(id);
  uiTon('klick');
  uipanel_haltImBild(id);
  return true;
}

// Esc: erst Zielwahl, dann Modus, dann Auswahl
function uipanel_esc() {
  if (!uipanel_laeuft() || UI.sicht.gegnerzugLaeuft) return false;
  if (uipanel_zielwahl() !== null) { delete UI.sicht.zielwahl; return true; }
  if (!uipanel_spielerDran()) return false;
  const a = uipanel_auswahl();
  if (a.modus !== null) { setzeModus(null); return true; }
  if (a.region !== null) { auswahlLeeren(); return true; }
  return false;
}

// ---------- Anmeldung ----------
uiAktion('panel-einheit', function (d) {
  if (!uipanel_spielerDran() || typeof d.id !== 'string') return;
  if (waehleEinheit(d.id)) uiTon('klick');
});
uiAktion('panel-modus', function (d) {
  if (!uipanel_spielerDran() || (d.m !== 'bewegen' && d.m !== 'angreifen')) return;
  const a = uipanel_auswahl();
  if (!befehlStatus(d.m, { einheiten: a.einheiten }).erlaubt) return;
  if (setzeModus(d.m)) uiTon('klick');
});
uiAktion('panel-abbrechen', function () {
  if (!uipanel_laeuft()) return;
  setzeModus(null);
  uiTon('klick');
});
uiAktion('panel-angriff-von', function (d) {
  if (!uipanel_spielerDran() || !uipanel_eigen(d.von) || uipanel_reg(d.ziel) === null || uipanel_eigen(d.ziel)) return;
  const ids = uipanel_bereite(d.von).map(function (e) { return e.id; });
  if (ids.length === 0 || angriffsZiele(ids).indexOf(d.ziel) < 0) return;
  waehleRegion(d.von);
  uipanel_vorschau(d.ziel);
});
// Zangenangriff: Vorschau öffnen und gleich alle bereiten Einheiten aus den anderen Nachbarregionen dazunehmen
uiAktion('panel-angriff-zange', function (d) {
  if (!uipanel_spielerDran() || !uipanel_eigen(d.von) || uipanel_reg(d.ziel) === null || uipanel_eigen(d.ziel)) return;
  const ids = uipanel_bereite(d.von).map(function (e) { return e.id; });
  if (ids.length === 0 || angriffsZiele(ids).indexOf(d.ziel) < 0) return;
  waehleRegion(d.von);
  uipanel_vorschau(d.ziel);
  if (typeof waehleAlleVerstaerkung === 'function') waehleAlleVerstaerkung(d.ziel);
});
uiTaste('Escape', uipanel_esc);

uiModul({ id: 'panel', zeichne: uipanel_zeichne });
