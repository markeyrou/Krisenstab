// ===== LOGIK: GEFECHT (Agent gefecht, Präfix gef_) =====
// Regeln nach BAUPLAN C1. Reine Logik: verändert nur state. Alle Zahlen aus REGELN, TYPEN, GELAENDE.
// Gilt für beide Seiten (die KI ruft loeseGefecht für 'ru' auf).
// Festlegungen:
// - Verteidiger werden durch ein Gefecht NICHT 'fertig' (sonst könnte man die Front mit Mini-Angriffen lähmen),
//   sie gelten aber als 'gekaempft' (kein Auffüllen in dieser Runde).
// - Flanke zählt, wenn das Ziel in dieser Runde schon aus einer anderen Region angegriffen wurde.
// - Zangenangriff: Greifen in EINEM Angriff Einheiten aus mindestens zwei verschiedenen Regionen an, gilt derselbe
//   Bonus (REGELN.FLANKE) sofort. Beide Boni stapeln nicht (höchstens einmal ×FLANKE). Gilt für beide Seiten.
// - Erobert wird nur, wenn mindestens ein Angreifer übrig bleibt.
// - loeseGefecht liefert null, wenn kein gültiger Angriff zustande kommt (kein Ziel, keine einsatzbereite Einheit).

// ---------- kleine Hilfen ----------
function gef_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && typeof schluessel === 'string' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function gef_runde1(x) { return Math.round(x * 10) / 10; }
function gef_runde2(x) { return Math.round(x * 100) / 100; }
// deutsche Zahl mit Komma
function gef_zahlText(x, stellen) { return x.toFixed(stellen).replace('.', ','); }
function gef_faktorText(x) { return '×' + String(gef_runde2(x)).replace('.', ','); }
function gef_gegner(seite) { return seite === 'ua' ? 'ru' : 'ua'; }
function gef_mehrzahl(n, eins, viele) { return n === 1 ? '1 ' + eins : n + ' ' + viele; }

// Zustand einer Region oder null (nur echte Regions-ids)
function gef_region(id) {
  if (state === null || typeof state !== 'object' || !gef_hat(REGIONEN, id) || !gef_hat(state.regionen, id)) return null;
  return state.regionen[id];
}
function gef_regionName(id) { return gef_hat(REGIONEN, id) ? REGIONEN[id].name : 'unbekannt'; }
function gef_nachbarn(id) {
  return gef_hat(REGIONEN, id) ? REGIONEN[id].nachbarn.filter(function (n) { return gef_hat(REGIONEN, n); }) : [];
}
function gef_einheit(id) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten) || typeof id !== 'string') return null;
  for (const e of state.einheiten) { if (e && e.id === id) return e; }
  return null;
}
function gef_einheitenIn(regionId, seite) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten)) return [];
  return state.einheiten.filter(function (e) { return e && e.region === regionId && e.seite === seite && e.staerke > 0; });
}
function gef_stufeMitId(id) {
  for (const s of REGELN.STUFEN) { if (s.id === id) return s; }
  return REGELN.STUFEN[REGELN.STUFEN.length - 1];
}
// Stufe zum Verhältnis V (höchste Schwelle zuerst)
function gef_stufeFuer(V) {
  const reihe = REGELN.STUFEN.slice().sort(function (a, b) { return b.ab - a.ab; });
  for (const s of reihe) { if (V >= s.ab) return s; }
  return reihe[reihe.length - 1];
}
// Zufallsfaktor einer Seite aus dem Seed-Generator
function gef_zufall() {
  let z = rngNaechste();
  if (typeof z !== 'number' || !isFinite(z)) z = 0.5;
  if (z < 0) z = 0;
  if (z > 1) z = 1;
  return REGELN.ZUFALL_MIN + (REGELN.ZUFALL_MAX - REGELN.ZUFALL_MIN) * z;
}
function gef_erfahrungFaktor(e) {
  const erf = (typeof e.erfahrung === 'number' && isFinite(e.erfahrung)) ? e.erfahrung : 0;
  return 1 + REGELN.ERFAHRUNG_BONUS * erf;
}
function gef_zaehle(name, d) {
  const z = state.zaehler;
  if (z !== null && typeof z === 'object') z[name] = ((typeof z[name] === 'number' && isFinite(z[name])) ? z[name] : 0) + d;
}
function gef_merker() {
  let m = state.rundenMerker;
  if (m === null || typeof m !== 'object') { m = { verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 }; state.rundenMerker = m; }
  if (!Array.isArray(m.verloren)) m.verloren = [];
  if (!Array.isArray(m.befreit)) m.befreit = [];
  if (typeof m.abgewehrt !== 'number' || !isFinite(m.abgewehrt)) m.abgewehrt = 0;
  if (typeof m.fremdErobert !== 'number' || !isFinite(m.fremdErobert)) m.fremdErobert = 0;
  return m;
}

// ---------- Wer greift an? ----------
// Prüft die Liste und liefert die gültigen Angreifer: vorhanden, eine Seite, nicht fertig, Stärke > 0, neben dem Ziel.
// Rückgabe: { einheiten:[Objekte], seite, von:[regionIds], grund }
function gef_angreifer(einheitenIds, zielId) {
  const leer = { einheiten: [], seite: null, von: [], grund: '' };
  const ziel = gef_region(zielId);
  if (ziel === null) { leer.grund = 'Kein gültiges Ziel.'; return leer; }
  const ids = Array.isArray(einheitenIds) ? einheitenIds : (typeof einheitenIds === 'string' ? [einheitenIds] : []);
  const nachbarnZiel = gef_nachbarn(zielId);
  const liste = [], von = [], gesehen = [];
  let seite = null;
  for (const id of ids) {
    if (gesehen.indexOf(id) >= 0) continue;
    gesehen.push(id);
    const e = gef_einheit(id);
    if (e === null || e.fertig === true || !gef_hat(TYPEN, e.typ) || !(e.staerke > 0)) continue;
    if (e.seite !== 'ua' && e.seite !== 'ru') continue;
    if (seite === null) seite = e.seite;
    if (e.seite !== seite) continue;
    if (nachbarnZiel.indexOf(e.region) < 0) continue;
    liste.push(e);
    if (von.indexOf(e.region) < 0) von.push(e.region);
  }
  if (liste.length === 0) { leer.grund = 'Keine einsatzbereite Einheit neben dem Ziel.'; return leer; }
  if (ziel.kontrolle === seite) { leer.grund = 'Das Ziel ist eine eigene Region.'; return leer; }
  return { einheiten: liste, seite: seite, von: von, grund: '' };
}

// Flanke: Ziel wurde in dieser Runde schon aus einer ANDEREN Region angegriffen
function gef_flankeAktiv(von, zielId) {
  const ziel = gef_region(zielId);
  if (ziel === null || !Array.isArray(ziel.angegriffenVon)) return false;
  for (const frueher of ziel.angegriffenVon) {
    for (const jetzt of von) { if (frueher !== jetzt) return true; }
  }
  return false;
}

// ---------- Rohwerte (ohne Zufall, ungerundet) ----------
function gef_angriffSumme(einheiten) {
  let summe = 0;
  for (const e of einheiten) summe += e.staerke * TYPEN[e.typ].angriff * gef_erfahrungFaktor(e);
  return summe;
}
// Bestandteile der Verteidigung einer Region
function gef_verteidigungTeile(zielId) {
  const ziel = gef_region(zielId);
  if (ziel === null) return null;
  const verteidiger = gef_einheitenIn(zielId, ziel.kontrolle).filter(function (e) { return gef_hat(TYPEN, e.typ); });
  let summe = 0;
  for (const e of verteidiger) summe += e.staerke * TYPEN[e.typ].verteidigung * gef_erfahrungFaktor(e);
  const basis = Math.max(summe, REGELN.GARNISON);
  const gel = gef_hat(GELAENDE, REGIONEN[zielId].gelaende) ? GELAENDE[REGIONEN[zielId].gelaende] : { name: 'Offenes Land', faktor: 1 };
  const bef = (typeof ziel.befestigung === 'number' && isFinite(ziel.befestigung)) ? Math.max(0, Math.min(REGELN.BEFESTIGUNG_MAX, ziel.befestigung)) : 0;
  let moral = 1;
  if (ziel.kontrolle === 'ua' && state.ua && typeof state.ua.moral === 'number') {
    if (state.ua.moral >= REGELN.MORAL_HOCH) moral = REGELN.MORAL_HOCH_FAKTOR;
    else if (state.ua.moral < REGELN.MORAL_TIEF) moral = REGELN.MORAL_TIEF_FAKTOR;
  }
  const befFaktor = 1 + REGELN.BEFESTIGUNG_BONUS * bef;
  return {
    anzahl: verteidiger.length, summe: summe, basis: basis,
    gelaendeName: gel.name, gelaende: gel.faktor,
    befestigung: bef, befFaktor: befFaktor, moral: moral,
    roh: basis * gel.faktor * befFaktor * moral
  };
}

// Faktoren der Ausbau-Module (ausbau.js). art 'angriff': seite = Angreifer, einheiten = angreifende Einheiten;
// art 'verteidigung': seite = Verteidiger, einheiten = verteidigende Einheiten. Immer dabei: ziel, von, angreifer, verteidiger
// (Einheiten sind die Objekte aus state.einheiten, nur lesen). Rückgabe { faktor, texte }.
function gef_ausbau(art, an, zielId) {
  const leer = { faktor: 1, texte: [] };
  if (typeof ausbauFaktor !== 'function') return leer;
  const ziel = gef_region(zielId);
  const verteidigerSeite = ziel !== null ? ziel.kontrolle : gef_gegner(an.seite);
  const verteidiger = gef_einheitenIn(zielId, verteidigerSeite);
  const k = {
    seite: art === 'angriff' ? an.seite : verteidigerSeite,
    einheiten: art === 'angriff' ? an.einheiten.slice() : verteidiger.slice(),
    ziel: zielId, von: an.von.slice(),
    angreiferSeite: an.seite, angreifer: an.einheiten.slice(), verteidiger: verteidiger.slice()
  };
  let r = null;
  try { r = ausbauFaktor(art, k); } catch (fehler) { r = null; }
  if (r === null || typeof r !== 'object' || typeof r.faktor !== 'number' || !isFinite(r.faktor) || !(r.faktor > 0)) return leer;
  const texte = Array.isArray(r.texte) ? r.texte.filter(function (t) { return typeof t === 'string' && t !== ''; }) : [];
  return { faktor: r.faktor, texte: texte };
}

// Zangenangriff: die Angreifer kommen aus mindestens zwei verschiedenen Regionen
function gef_zangeAktiv(von) {
  return Array.isArray(von) && von.length >= 2;
}
// Flankenbonus gilt (einmal), wenn Zange oder Flanke vorliegt
function gef_bonusAktiv(von, zielId) {
  return gef_zangeAktiv(von) || gef_flankeAktiv(von, zielId);
}

// Gemeinsame Rechnung für Prognose und Gefecht
function gef_bewerte(an, zielId, zufallA, zufallD) {
  const zange = gef_zangeAktiv(an.von);
  const flanke = zange || gef_flankeAktiv(an.von, zielId);
  const vt = gef_verteidigungTeile(zielId);
  const fa = gef_ausbau('angriff', an, zielId), fd = gef_ausbau('verteidigung', an, zielId);
  const rohA = gef_angriffSumme(an.einheiten) * (flanke ? REGELN.FLANKE : 1) * fa.faktor;
  const A = gef_runde1(rohA * zufallA);
  const D = Math.max(0.1, gef_runde1(vt.roh * fd.faktor * zufallD));
  const V = gef_runde2(A / D);
  return { A: A, D: D, V: V, stufe: gef_stufeFuer(V), flanke: flanke, zange: zange, vt: vt, ausbauA: fa, ausbauD: fd };
}

// ---------- öffentliche Werte ----------
// Angriffswert A ohne Zufall (mit Flanken- bzw. Zangenbonus); 0, wenn kein gültiger Angriff möglich ist
function angriffsWert(einheitenIds, zielId) {
  const an = gef_angreifer(einheitenIds, zielId);
  if (an.einheiten.length === 0) return 0;
  return gef_runde1(gef_angriffSumme(an.einheiten) * (gef_bonusAktiv(an.von, zielId) ? REGELN.FLANKE : 1) * gef_ausbau('angriff', an, zielId).faktor);
}

// Verteidigungswert D der Region ohne Zufall (für den, der sie gerade kontrolliert)
function verteidigungsWert(zielId) {
  const vt = gef_verteidigungTeile(zielId);
  if (vt === null) return 0;
  // ohne bekannten Angreifer: Ausbau-Faktoren mit leerer Angreiferliste
  const an = { einheiten: [], seite: gef_gegner(gef_region(zielId).kontrolle), von: [] };
  return Math.max(0.1, gef_runde1(vt.roh * gef_ausbau('verteidigung', an, zielId).faktor));
}

// Einschätzung aus V und der möglichen Zufallsspanne
function gef_einschaetzung(V) {
  const spanne = REGELN.ZUFALL_MAX / REGELN.ZUFALL_MIN;
  const sieg = gef_stufeMitId('sieg').ab, patt = gef_stufeMitId('patt').ab;
  if (V / spanne >= sieg) return 'sehr gut';        // Eroberung auch bei Pech
  if (V >= sieg) return 'gut';                      // Eroberung zu erwarten
  if (V * spanne >= sieg) return 'offen';           // Eroberung mit Glück möglich
  if (V * spanne >= patt) return 'riskant';         // bestenfalls ein Patt
  return 'aussichtslos';
}

// Prognose für die Anzeige: rechnet ohne Zufall und verändert nichts
function gefechtPrognose(einheitenIds, zielId) {
  const an = gef_angreifer(einheitenIds, zielId);
  if (an.einheiten.length === 0) {
    return { A: 0, D: verteidigungsWert(zielId), V: 0, stufe: 'abgewehrt', einschaetzung: 'aussichtslos', teile: [an.grund] };
  }
  const w = gef_bewerte(an, zielId, 1, 1);
  const vt = w.vt, teile = [];
  const herkunft = an.von.map(gef_regionName).join(' und ');
  teile.push('Angriff ' + gef_zahlText(w.A, 1) + ': ' + gef_mehrzahl(an.einheiten.length, 'Einheit', 'Einheiten') + ' aus ' + herkunft);
  if (w.zange) teile.push('Zangenangriff: Angriff ' + gef_faktorText(REGELN.FLANKE));
  else if (w.flanke) teile.push('Flankenangriff: Angriff ' + gef_faktorText(REGELN.FLANKE));
  for (const t of w.ausbauA.texte) teile.push(t);
  teile.push('Verteidigung ' + gef_zahlText(w.D, 1) + ': ' + (vt.anzahl === 0 ? 'nur Garnison' : gef_mehrzahl(vt.anzahl, 'Einheit', 'Einheiten')));
  if (vt.gelaende !== 1) teile.push(vt.gelaendeName + ': Verteidigung ' + gef_faktorText(vt.gelaende));
  if (vt.befestigung > 0) teile.push('Befestigung Stufe ' + vt.befestigung + ': Verteidigung ' + gef_faktorText(vt.befFaktor));
  if (vt.moral > 1) teile.push('Hohe Moral: Verteidigung ' + gef_faktorText(vt.moral));
  if (vt.moral < 1) teile.push('Niedrige Moral: Verteidigung ' + gef_faktorText(vt.moral));
  for (const t of w.ausbauD.texte) teile.push(t);
  teile.push('Erwartet: ' + w.stufe.name + ' (Verhältnis ' + gef_zahlText(w.V, 2) + ')');
  teile.push('Stärke voraussichtlich: Angreifer −' + w.stufe.verlustAngreifer + ', Verteidiger −' + w.stufe.verlustVerteidiger);
  return { A: w.A, D: w.D, V: w.V, stufe: w.stufe.id, einschaetzung: gef_einschaetzung(w.V), teile: teile };
}

// ---------- Rückzug ----------
// Beste Ausweichregion neben regionId: eigene Kontrolle, freier Platz, möglichst wenige gegnerisch kontrollierte Nachbarn.
// Rückgabe: regionId oder null (eingekesselt)
function rueckzugsZiel(regionId, seite) {
  if (gef_region(regionId) === null || (seite !== 'ua' && seite !== 'ru')) return null;
  let beste = null, besteGegner = 0, besterPlatz = 0;
  for (const n of gef_nachbarn(regionId)) {
    const r = gef_region(n);
    if (r === null || r.kontrolle !== seite) continue;
    const platz = REGELN.STAPEL_MAX - gef_einheitenIn(n, seite).length;
    if (platz <= 0) continue;
    let gegner = 0;
    for (const m of gef_nachbarn(n)) {
      const rm = gef_region(m);
      if (rm !== null && rm.kontrolle !== seite) gegner += 1;
    }
    if (beste === null || gegner < besteGegner || (gegner === besteGegner && platz > besterPlatz)) {
      beste = n; besteGegner = gegner; besterPlatz = platz;
    }
  }
  return beste;
}

// ---------- Verluste ----------
// Verteilt Stärkepunkte reihum, beginnend bei der stärksten Einheit. Liefert die tatsächlich verteilten Punkte.
function gef_verteileVerluste(einheiten, punkte) {
  const reihe = einheiten.slice().sort(function (a, b) { return b.staerke - a.staerke; });
  let lebend = 0;
  for (const e of reihe) { if (e.staerke > 0) lebend += 1; }
  let rest = punkte, verteilt = 0, i = 0;
  while (rest > 0 && lebend > 0) {
    const e = reihe[i % reihe.length];
    i += 1;
    if (e.staerke <= 0) continue;
    e.staerke -= 1;
    rest -= 1;
    verteilt += 1;
    if (e.staerke <= 0) { e.staerke = 0; lebend -= 1; }
  }
  return verteilt;
}

// Entfernt eine Einheit aus dem Spiel und zählt sie
function gef_loeseAuf(e, namen) {
  const stelle = state.einheiten.indexOf(e);
  if (stelle >= 0) state.einheiten.splice(stelle, 1);
  namen.push(e.name);
  gef_zaehle(e.seite === 'ua' ? 'einheitenVerloren' : 'einheitenZerschlagen', 1);
}

function gef_erfahrungPlus(e) {
  const alt = (typeof e.erfahrung === 'number' && isFinite(e.erfahrung)) ? e.erfahrung : 0;
  e.erfahrung = Math.min(REGELN.ERFAHRUNG_MAX, alt + 1);
}

// ---------- Text zum Ergebnis ----------
function gef_text(g, besetzungFehlt) {
  const name = gef_regionName(g.ziel);
  const ukrainisch = REGIONEN[g.ziel].land === 'ua';
  let t;
  if (g.angreifer === 'ua') {
    if (g.erobert) t = gef_stufeMitId(g.stufe).name + ': ' + name + (ukrainisch ? ' ist befreit.' : ' ist eingenommen.');
    else if (besetzungFehlt) t = 'Der Angriff auf ' + name + ' gelingt, aber es bleibt keine Einheit übrig, um die Region zu besetzen.';
    else if (g.stufe === 'patt') t = 'Patt bei ' + name + ': Der Angriff bleibt stecken, die Front bewegt sich nicht.';
    else t = 'Der Angriff auf ' + name + ' wurde abgewehrt.';
  } else {
    if (g.erobert && !ukrainisch) t = 'Russland erobert ' + name + ' zurück.';
    else if (g.erobert && g.stufe === 'durchbruch') t = 'Russland durchbricht die Front: ' + name + ' ist verloren.';
    else if (g.erobert) t = 'Russland nimmt ' + name + ' ein.';
    else if (besetzungFehlt) t = 'Russischer Angriff auf ' + name + ': Die Region hält, dem Angreifer fehlen die Kräfte zur Besetzung.';
    else if (g.stufe === 'patt') t = 'Russischer Angriff auf ' + name + ': Patt, die Front hält.';
    else t = 'Russischer Angriff auf ' + name + ' abgewehrt.';
  }
  if (g.erobert && g.eingekesselt) t += ' Die Verteidiger waren eingekesselt und sind aufgelöst.';
  else if (g.erobert && g.rueckzugNach !== null) t += ' Die Verteidiger weichen nach ' + gef_regionName(g.rueckzugNach) + ' aus.';
  t += ' Stärke: Angreifer −' + g.verlusteAngreifer + ', Verteidiger −' + g.verlusteVerteidiger + '.';
  if (g.aufgeloest.length > 0 && !g.eingekesselt) t += ' Aufgelöst: ' + g.aufgeloest.join(', ') + '.';
  return t;
}

// ---------- das Gefecht ----------
// Führt den Angriff aus (verändert state, pflegt zaehler und rundenMerker). Rückgabe: Format G oder null.
function loeseGefecht(einheitenIds, zielId) {
  const an = gef_angreifer(einheitenIds, zielId);
  if (an.einheiten.length === 0) return null;
  const seite = an.seite, gegner = gef_gegner(seite);
  const ziel = gef_region(zielId);
  const angreifer = an.einheiten;
  const verteidiger = gef_einheitenIn(zielId, gegner);

  const zufallA = gef_zufall(), zufallD = gef_zufall();
  const w = gef_bewerte(an, zielId, zufallA, zufallD);
  const stufe = w.stufe;

  // alle Beteiligten haben gekämpft; nur die Angreifer sind für die Runde verbraucht
  for (const e of angreifer) { e.fertig = true; e.gekaempft = true; }
  for (const e of verteidiger) { e.gekaempft = true; }
  if (w.zange && seite === 'ua') gef_zaehle('zangen', 1);   // Statistik: Zangenangriffe des Spielers

  // Verluste
  const verlusteAngreifer = gef_verteileVerluste(angreifer, stufe.verlustAngreifer);
  const verlusteVerteidiger = gef_verteileVerluste(verteidiger, stufe.verlustVerteidiger);
  const aufgeloest = [];
  const angreiferRest = [], verteidigerRest = [];
  for (const e of angreifer) { if (e.staerke > 0) angreiferRest.push(e); else gef_loeseAuf(e, aufgeloest); }
  for (const e of verteidiger) { if (e.staerke > 0) verteidigerRest.push(e); else gef_loeseAuf(e, aufgeloest); }

  const erobert = stufe.erobert === true && angreiferRest.length > 0;
  const besetzungFehlt = stufe.erobert === true && !erobert;
  let rueckzugNach = null, eingekesselt = false;
  const ukrainisch = REGIONEN[zielId].land === 'ua';
  const merker = gef_merker();

  if (erobert) {
    // Rückzug der überlebenden Verteidiger, stärkste zuerst
    const reihe = verteidigerRest.slice().sort(function (a, b) { return b.staerke - a.staerke; });
    let entkommen = 0;
    for (const e of reihe) {
      const wohin = rueckzugsZiel(zielId, gegner);
      if (wohin === null) { gef_loeseAuf(e, aufgeloest); continue; }
      e.region = wohin;
      entkommen += 1;
      if (rueckzugNach === null) rueckzugNach = wohin;
    }
    eingekesselt = reihe.length > 0 && entkommen === 0;
    // Kontrolle wechselt
    ziel.kontrolle = seite;
    ziel.befestigung = 0;
    ziel.angegriffenVon = [];
    // Angreifer rücken ein, stärkste zuerst, bis zur Stapelgrenze
    let platz = REGELN.STAPEL_MAX - gef_einheitenIn(zielId, seite).length;
    const einzug = angreiferRest.slice().sort(function (a, b) { return b.staerke - a.staerke; });
    for (const e of einzug) {
      if (platz <= 0) break;
      e.region = zielId;
      platz -= 1;
    }
    for (const e of angreiferRest) gef_erfahrungPlus(e);
    if (seite === 'ua') {
      gef_zaehle('gefechteGewonnen', 1);
      if (ukrainisch) { gef_zaehle('befreit', 1); merker.befreit.push(zielId); }
      else merker.fremdErobert += 1;
    } else {
      gef_zaehle('gefechteVerloren', 1);
      if (ukrainisch) { gef_zaehle('verloren', 1); merker.verloren.push(zielId); }
    }
  } else {
    // Front bleibt: Herkunft für den Flankenbonus merken
    if (!Array.isArray(ziel.angegriffenVon)) ziel.angegriffenVon = [];
    for (const r of an.von) { if (ziel.angegriffenVon.indexOf(r) < 0) ziel.angegriffenVon.push(r); }
    if (stufe.id === 'abgewehrt') {
      for (const e of verteidigerRest) gef_erfahrungPlus(e);
      if (seite === 'ru') {
        gef_zaehle('abgewehrt', 1);
        gef_zaehle('gefechteGewonnen', 1);
        merker.abgewehrt += 1;
      } else {
        gef_zaehle('gefechteVerloren', 1);
      }
    }
  }

  const g = {
    typ: 'gefecht', angreifer: seite, von: an.von.slice(), ziel: zielId,
    A: w.A, D: w.D, V: w.V, stufe: stufe.id, erobert: erobert,
    verlusteAngreifer: verlusteAngreifer, verlusteVerteidiger: verlusteVerteidiger,
    aufgeloest: aufgeloest, rueckzugNach: rueckzugNach, eingekesselt: eingekesselt,
    text: '',
    flanke: w.flanke,                                             // Zusatz: Flankenbonus hat gewirkt (auch bei Zange)
    zange: w.zange,                                               // Zusatz: Angriff aus mindestens zwei Regionen zugleich
    einheiten: angreifer.map(function (e) { return e.id; })       // Zusatz: ids der Angreifer (auch aufgelöste)
  };
  g.text = gef_text(g, besetzungFehlt);
  return g;
}
