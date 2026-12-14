// ===== BERATER (Agent berater, Präfix ber_) =====
// beraterTipp(): EIN Satz – was sollte der Spieler JETZT tun?   bedrohung(regionId): 0–3.
// Liest state nur: keine Änderung am Spielstand, kein Verbrauch des Zufallsgenerators.

// Faustwerte des Beraters (keine Spielregeln; alle Spielzahlen kommen aus REGELN/TYPEN)
const ber_cfg = {
  SEITE: 'ua',            // der Berater spricht zum Spieler
  ANGRIFF_RESERVE: 1.1,   // Angriff erst empfehlen, wenn die Prognose etwas über der Sieg-Schwelle liegt
  SCHWACH_ANTEIL: 0.5,    // Einheit gilt als geschwächt unter diesem Anteil der Höchststärke
  MOBIL_MORAL_MIN: 50,    // Mobilisierung nur empfehlen, wenn die Moral das aushält
  FLAK_INDUSTRIE_MIN: 4,  // Flugabwehr nur für Regionen mit viel Industrie empfehlen
  MISCHUNG: 3             // auf so viele Infanterie-Einheiten soll je 1 Panzer und 1 Artillerie kommen
};

// Ortsnamen mit Artikel
const ber_orte = {
  krim: { nom: 'die Krim', in: 'auf der Krim', nach: 'auf die Krim', aus: 'von der Krim', von: 'von der Krim aus' }
};

// ---------- kleine Lesehilfen ----------
function ber_hat(obj, k) {
  return obj !== null && typeof obj === 'object' && typeof k === 'string' && Object.prototype.hasOwnProperty.call(obj, k);
}
function ber_zahl(w, ersatz) { return typeof w === 'number' && isFinite(w) ? w : ersatz; }
function ber_spielAktiv() {
  return state !== null && typeof state === 'object' && state.bildschirm === 'spiel' &&
    state.regionen !== null && typeof state.regionen === 'object' && Array.isArray(state.einheiten) &&
    state.ua !== null && typeof state.ua === 'object';
}
// Zustand einer echten Region oder null
function ber_reg(id) {
  if (!ber_hat(REGIONEN, id) || state === null || typeof state !== 'object') return null;
  return ber_hat(state.regionen, id) ? state.regionen[id] : null;
}
function ber_gegner(seite) { return seite === 'ua' ? 'ru' : 'ua'; }
function ber_nachbarn(id) {
  if (!ber_hat(REGIONEN, id)) return [];
  return REGIONEN[id].nachbarn.filter(function (n) { return ber_reg(n) !== null; });
}
function ber_einheitenIn(id, seite, ohne) {
  return state.einheiten.filter(function (e) {
    return e && e.region === id && e.seite === seite && e.staerke > 0 && !(ohne && ohne.indexOf(e.id) >= 0);
  });
}
function ber_frei(id) {   // noch nicht verbrauchte eigene Einheiten einer Region
  return ber_einheitenIn(id, ber_cfg.SEITE).filter(function (e) { return !e.fertig; });
}
function ber_kampfwert(e, feld) {
  if (!e || !ber_hat(TYPEN, e.typ)) return 0;
  return ber_zahl(e.staerke, 0) * TYPEN[e.typ][feld] * (1 + REGELN.ERFAHRUNG_BONUS * ber_zahl(e.erfahrung, 0));
}
function ber_stufeAb(id, ersatz) {
  for (let i = 0; i < REGELN.STUFEN.length; i++) if (REGELN.STUFEN[i].id === id) return REGELN.STUFEN[i].ab;
  return ersatz;
}
function ber_geld() { return ber_zahl(state.ua.geld, 0); }
function ber_rekruten() { return ber_zahl(state.ua.rekruten, 0); }
function ber_runde() { return ber_zahl(state.runde, 1); }
// Gewicht einer Region als Ziel des Szenarios (0 = kein Ziel)
function ber_gewicht(id) {
  for (let i = 0; i < SZENARIEN.length; i++) {
    if (SZENARIEN[i].id !== state.szenarioId) continue;
    const z = SZENARIEN[i].ziele || [];
    for (let j = 0; j < z.length; j++) if (z[j].region === id) return ber_zahl(z[j].gewicht, 0);
  }
  return 0;
}
function ber_industrie(id) {
  const r = ber_reg(id);
  return r ? REGIONEN[id].industrie + ber_zahl(r.fabriken, 0) : 0;
}

// ---------- Rechnen nach BAUPLAN C1 (ohne Zufall) ----------
// opt: { ohne:[einheitIds], dazu:[{typ,staerke,erfahrung}], befestigungPlus:n }  – für „Was wäre, wenn …“
function ber_verteidigung(id, opt) {
  const r = ber_reg(id);
  if (!r) return REGELN.GARNISON;
  const o = opt || {};
  const hier = ber_einheitenIn(id, r.kontrolle, o.ohne).concat(o.dazu || []);
  let summe = 0;
  for (let i = 0; i < hier.length; i++) summe += ber_kampfwert(hier[i], 'verteidigung');
  summe = Math.max(summe, REGELN.GARNISON);                       // Heimatschutz als Untergrenze, wie im Gefecht
  const g = REGIONEN[id].gelaende;
  const gelaende = ber_hat(GELAENDE, g) ? GELAENDE[g].faktor : 1;
  const stufe = Math.min(REGELN.BEFESTIGUNG_MAX, ber_zahl(r.befestigung, 0) + ber_zahl(o.befestigungPlus, 0));
  let moral = 1;
  if (r.kontrolle === 'ua') {
    const m = ber_zahl(state.ua.moral, 50);
    if (m >= REGELN.MORAL_HOCH) moral = REGELN.MORAL_HOCH_FAKTOR;
    else if (m < REGELN.MORAL_TIEF) moral = REGELN.MORAL_TIEF_FAKTOR;
  }
  return Math.max(0.01, summe * gelaende * (1 + REGELN.BEFESTIGUNG_BONUS * stufe) * moral);
}
// Wie gefährdet ist die Region für ihren Besitzer? → { V, stufe 0–3 }
// 0 keine gegnerischen Truppen nebenan · 1 Angriff würde abgewehrt · 2 Ausgang offen · 3 Region würde fallen
function ber_lage(id, opt) {
  const r = ber_reg(id);
  if (!r) return { V: 0, stufe: 0 };
  const feind = ber_gegner(r.kontrolle);
  const werte = [];
  const nb = ber_nachbarn(id);
  for (let i = 0; i < nb.length; i++) {
    if (state.regionen[nb[i]].kontrolle !== feind) continue;
    const dort = ber_einheitenIn(nb[i], feind);
    let a = 0;
    for (let j = 0; j < dort.length; j++) a += ber_kampfwert(dort[j], 'angriff');
    if (a > 0) werte.push(a);
  }
  if (werte.length === 0) return { V: 0, stufe: 0 };
  werte.sort(function (x, y) { return y - x; });
  // stärkster Einzelangriff, oder der zweitstärkste mit Flankenbonus
  let angriff = werte[0];
  if (werte.length > 1) angriff = Math.max(angriff, werte[1] * REGELN.FLANKE);
  const V = angriff / ber_verteidigung(id, opt);
  const stufe = V >= ber_stufeAb('sieg', 1.3) ? 3 : (V >= ber_stufeAb('patt', 0.8) ? 2 : 1);
  return { V: V, stufe: stufe };
}
// Prognose für einen eigenen Angriff: bevorzugt gefechtPrognose (rechnet laut Bauplan ohne Zufall)
function ber_prognose(ids, zielId) {
  if (typeof gefechtPrognose === 'function') {
    try {
      const p = gefechtPrognose(ids, zielId);
      if (p && typeof p.V === 'number' && isFinite(p.V)) return p.V;
    } catch (fehler) { /* dann eigene Rechnung */ }
  }
  const r = ber_reg(zielId);
  if (!r) return 0;
  let a = 0, flanke = false;
  const schon = Array.isArray(r.angegriffenVon) ? r.angegriffenVon : [];
  for (let i = 0; i < state.einheiten.length; i++) {
    const e = state.einheiten[i];
    if (!e || ids.indexOf(e.id) < 0) continue;
    a += ber_kampfwert(e, 'angriff');
    for (let j = 0; j < schon.length; j++) if (schon[j] !== e.region) flanke = true;
  }
  if (flanke) a *= REGELN.FLANKE;
  return a / ber_verteidigung(zielId);
}

// ---------- Was ist möglich? (nur prüfen) ----------
function ber_platz(id, mitBau) {
  let n = ber_einheitenIn(id, ber_cfg.SEITE).length;
  if (mitBau && Array.isArray(state.bau)) {
    for (let i = 0; i < state.bau.length; i++) {
      const b = state.bau[i];
      if (b && b.seite === ber_cfg.SEITE && b.art === 'einheit' && b.region === id) n++;
    }
  }
  return REGELN.STAPEL_MAX - n;
}
function ber_eigen(id) { const r = ber_reg(id); return r !== null && r.kontrolle === ber_cfg.SEITE; }
function ber_kannBefestigen(id) {
  return ber_eigen(id) && ber_zahl(state.regionen[id].befestigung, 0) < REGELN.BEFESTIGUNG_MAX && ber_geld() >= REGELN.BEFESTIGEN_GELD;
}
function ber_kannAufstellen(typ, id) {
  return ber_hat(TYPEN, typ) && ber_eigen(id) && ber_platz(id, true) > 0 &&
    ber_geld() >= TYPEN[typ].geld && ber_rekruten() >= TYPEN[typ].rekruten;
}
function ber_kannAuffuellen(e) {
  return !e.gekaempft && e.staerke < REGELN.STAERKE_MAX &&
    ber_geld() >= REGELN.AUFFUELLEN_GELD && ber_rekruten() >= REGELN.AUFFUELLEN_REKRUTEN;
}
function ber_kannFlugabwehr(id) {
  return ber_eigen(id) && ber_zahl(state.regionen[id].flugabwehr, 0) < REGELN.FLUGABWEHR_MAX && ber_geld() >= REGELN.FLUGABWEHR_GELD;
}
function ber_kannFabrik(id) {
  if (!ber_eigen(id) || ber_geld() < REGELN.FABRIK_GELD) return false;
  let n = ber_zahl(state.regionen[id].fabriken, 0);
  if (Array.isArray(state.bau)) {
    for (let i = 0; i < state.bau.length; i++) {
      const b = state.bau[i];
      if (b && b.seite === ber_cfg.SEITE && b.art === 'fabrik' && b.region === id) n++;
    }
  }
  return n < REGELN.FABRIK_MAX;
}
// Wohin kann die Einheit in diesem Zug ziehen?
function ber_ziele(e) {
  if (!e || e.fertig || !ber_hat(TYPEN, e.typ)) return [];
  if (typeof bewegungsZiele === 'function') {
    try {
      const z = bewegungsZiele([e.id]);
      if (Array.isArray(z)) return z.filter(function (id) { return ber_eigen(id); });
    } catch (fehler) { /* dann eigene Rechnung */ }
  }
  const weit = TYPEN[e.typ].reichweite;
  const gesehen = {}; gesehen[e.region] = 0;
  let rand = [e.region];
  const aus = [];
  for (let s = 1; s <= weit; s++) {
    const neu = [];
    for (let i = 0; i < rand.length; i++) {
      const nb = ber_nachbarn(rand[i]);
      for (let j = 0; j < nb.length; j++) {
        if (ber_hat(gesehen, nb[j]) || !ber_eigen(nb[j])) continue;
        gesehen[nb[j]] = s; neu.push(nb[j]);
        if (ber_platz(nb[j], false) > 0) aus.push(nb[j]);
      }
    }
    rand = neu;
  }
  return aus;
}
// Darf die Einheit ihre Region verlassen, ohne dort eine Lücke zu reißen?
function ber_darfWeg(e) {
  const danach = ber_lage(e.region, { ohne: [e.id] }).stufe;
  if (danach === 0) return true;
  return danach <= 1 && ber_einheitenIn(e.region, ber_cfg.SEITE, [e.id]).length >= 1;
}
// Beste freie Einheit, die in dieser Runde nach zielId ziehen kann. maxStufe: so sicher muss das Ziel danach sein.
function ber_findeVerstaerkung(zielId, maxStufe) {
  let beste = null, besterWert = -1;
  for (let i = 0; i < state.einheiten.length; i++) {
    const e = state.einheiten[i];
    if (!e || e.seite !== ber_cfg.SEITE || e.fertig || !(e.staerke > 0) || e.region === zielId) continue;
    if (ber_ziele(e).indexOf(zielId) < 0 || !ber_darfWeg(e)) continue;
    if (typeof maxStufe === 'number' && ber_lage(zielId, { dazu: [e] }).stufe > maxStufe) continue;
    const w = ber_kampfwert(e, 'verteidigung');
    if (w > besterWert) { besterWert = w; beste = e; }
  }
  return beste;
}
// Bester eigener Angriff auf zielId aus EINER Nachbarregion → { von, ids, V } oder null
function ber_besterAngriff(zielId) {
  const r = ber_reg(zielId);
  if (!r || r.kontrolle === ber_cfg.SEITE) return null;
  let bester = null;
  const nb = ber_nachbarn(zielId);
  for (let i = 0; i < nb.length; i++) {
    if (!ber_eigen(nb[i])) continue;
    const ids = ber_frei(nb[i]).map(function (e) { return e.id; });
    if (ids.length === 0) continue;
    if (typeof angriffsZiele === 'function') {
      try {
        const z = angriffsZiele(ids);
        if (Array.isArray(z) && z.indexOf(zielId) < 0) continue;
      } catch (fehler) { /* dann ohne diese Prüfung */ }
    }
    const V = ber_prognose(ids, zielId);
    if (!bester || V > bester.V) bester = { von: nb[i], ids: ids, V: V };
  }
  return bester;
}
// Zangenangriff auf zielId: freie Einheiten aus mindestens ZWEI eigenen Nachbarregionen zugleich
// (nicht aus der bedrohten Hauptstadt; in jeder bedrohten Herkunft bleibt der beste Verteidiger zurück)
// → { regionen:[ids], ids, V, bleibt:bool } oder null
function ber_zangenAngriff(zielId) {
  const r = ber_reg(zielId);
  if (!r || r.kontrolle === ber_cfg.SEITE) return null;
  const h = REGELN.HAUPTSTADT;
  const regionen = [];
  let ids = [], bleibt = false;
  const nb = ber_nachbarn(zielId);
  for (let i = 0; i < nb.length; i++) {
    if (!ber_eigen(nb[i])) continue;
    if (nb[i] === h && ber_lage(h).stufe >= 1) continue;
    let freie = ber_frei(nb[i]);
    // bedrohte Herkunft nicht entblößen: Steht dort sonst niemand mehr, bleibt die beste verteidigende Einheit zurück
    if (ber_lage(nb[i]).stufe >= 1 && ber_einheitenIn(nb[i], ber_cfg.SEITE).length === freie.length && freie.length > 0) {
      let wache = freie[0];
      for (let j = 1; j < freie.length; j++) { if (ber_kampfwert(freie[j], 'verteidigung') > ber_kampfwert(wache, 'verteidigung')) wache = freie[j]; }
      freie = freie.filter(function (e) { return e !== wache; });
      bleibt = true;
    }
    const dort = freie.map(function (e) { return e.id; });
    if (dort.length === 0) continue;
    if (typeof angriffsZiele === 'function') {
      try {
        const z = angriffsZiele(dort);
        if (Array.isArray(z) && z.indexOf(zielId) < 0) continue;
      } catch (fehler) { /* dann ohne diese Prüfung */ }
    }
    regionen.push(nb[i]);
    ids = ids.concat(dort);
  }
  if (regionen.length < 2) return null;
  return { regionen: regionen, ids: ids, V: ber_prognose(ids, zielId), bleibt: bleibt };
}
// Reihenfolge von Regionen: gefährdetste und wichtigste zuerst
function ber_sortiere(ids) {
  const mit = ids.map(function (id) { return { id: id, stufe: ber_lage(id).stufe, gewicht: ber_gewicht(id), ind: ber_industrie(id), nr: REGION_IDS.indexOf(id) }; });
  mit.sort(function (a, b) { return (b.stufe - a.stufe) || (b.gewicht - a.gewicht) || (b.ind - a.ind) || (a.nr - b.nr); });
  return mit.map(function (m) { return m.id; });
}
function ber_eigeneRegionen() { return REGION_IDS.filter(function (id) { return ber_eigen(id); }); }

// ---------- Sprache ----------
function ber_ort(id, fall) {
  if (ber_hat(ber_orte, id) && ber_hat(ber_orte[id], fall)) return ber_orte[id][fall];
  const name = ber_hat(REGIONEN, id) ? REGIONEN[id].name : 'die Region';
  if (fall === 'in') return 'in ' + name;
  if (fall === 'nach') return 'nach ' + name;
  if (fall === 'aus') return 'aus ' + name;
  if (fall === 'von') return 'von ' + name + ' aus';
  return name;
}
function ber_einheitName(e) {
  const n = (e && typeof e.name === 'string' && e.name) ? e.name : ((e && ber_hat(TYPEN, e.typ)) ? TYPEN[e.typ].name : 'Einheit');
  return '„' + n + '“';
}
// Formulierung wechselt je Runde – ohne Zufallsgenerator
function ber_var(liste, schluessel) {
  let h = 0;
  const s = String(schluessel || '');
  for (let i = 0; i < s.length; i++) h += s.charCodeAt(i);
  return liste[(Math.abs(Math.floor(ber_zahl(state && state.runde, 1))) + h) % liste.length];
}
function ber_t(lage, text, wichtig, region, daten) {
  const t = String(text);
  return {
    lage: lage, text: t.charAt(0).toUpperCase() + t.slice(1), wichtig: wichtig === true,
    region: ber_hat(REGIONEN, region) ? region : null, daten: daten || {}
  };
}

// ---------- Stufe 2: Hauptstadt ----------
function ber_tippHauptstadt() {
  const h = REGELN.HAUPTSTADT;
  const r = ber_reg(h);
  if (!r) return null;
  const H = ber_ort(h, 'nom');
  if (r.kontrolle !== ber_cfg.SEITE) {
    // besetzt: zurückerobern, Truppen sammeln oder Panzer kaufen
    const rest = REGELN.KYJIW_NIEDERLAGE_NACH - ber_zahl(state.kyjiwVerlorenSeit, 0);
    const a = ber_besterAngriff(h);
    if (a && a.V >= ber_stufeAb('sieg', 1.3)) {
      return ber_t('hauptstadt_besetzt_angriff', ber_var([
        H + ' ist besetzt: Greife jetzt ' + ber_ort(a.von, 'von') + ' an und befreie die Hauptstadt.',
        'Hol dir ' + H + ' zurück: Ein Angriff ' + ber_ort(a.von, 'von') + ' hat gute Chancen.'
      ], h), true, h, { von: a.von, ziel: h, einheiten: a.ids });
    }
    if (a && rest <= 1 && a.V >= ber_stufeAb('patt', 0.8)) {
      return ber_t('hauptstadt_besetzt_wagnis', 'Letzte Chance für ' + H + ': Greife ' + ber_ort(a.von, 'von') + ' an, sonst ist das Spiel verloren.', true, h, { von: a.von, ziel: h, einheiten: a.ids });
    }
    const ring = ber_nachbarn(h).filter(function (n) { return ber_eigen(n); });
    let wahl = null, wert = -1;
    for (let i = 0; i < state.einheiten.length; i++) {
      const e = state.einheiten[i];
      if (!e || e.seite !== ber_cfg.SEITE || e.fertig || !(e.staerke > 0) || ring.indexOf(e.region) >= 0 || !ber_darfWeg(e)) continue;
      const z = ber_ziele(e).filter(function (id) { return ring.indexOf(id) >= 0; });
      if (z.length === 0) continue;
      z.sort(function (x, y) { return (ber_einheitenIn(y, ber_cfg.SEITE).length - ber_einheitenIn(x, ber_cfg.SEITE).length) || (REGION_IDS.indexOf(x) - REGION_IDS.indexOf(y)); });
      const w = ber_kampfwert(e, 'angriff');
      if (w > wert) { wert = w; wahl = { e: e, nach: z[0] }; }
    }
    if (wahl) {
      return ber_t('hauptstadt_besetzt_sammeln', H + ' ist besetzt: Ziehe ' + ber_einheitName(wahl.e) + ' ' + ber_ort(wahl.e.region, 'aus') + ' ' + ber_ort(wahl.nach, 'nach') + ' und bereite den Gegenangriff vor.', true, wahl.nach, { einheit: wahl.e.id, von: wahl.e.region, nach: wahl.nach });
    }
    const kauf = ['pz', 'art'];
    for (let k = 0; k < kauf.length; k++) {
      for (let i = 0; i < ring.length; i++) {
        if (!ber_kannAufstellen(kauf[k], ring[i])) continue;
        return ber_t('hauptstadt_besetzt_kaufen', H + ' ist besetzt: Stelle ' + ber_ort(ring[i], 'in') + ' ' + TYPEN[kauf[k]].name + ' für den Gegenangriff auf.', true, ring[i], { typ: kauf[k], region: ring[i] });
      }
    }
    if (a && a.V >= ber_stufeAb('patt', 0.8)) {
      return ber_t('hauptstadt_besetzt_wagnis', H + ' ist besetzt: Greife ' + ber_ort(a.von, 'von') + ' an, auch wenn es knapp wird.', true, h, { von: a.von, ziel: h, einheiten: a.ids });
    }
    return null;
  }
  if (ber_lage(h).stufe < 2) return null;
  // bedroht: erst kostenlos verlegen, dann sofort wirksame Käufe, zuletzt neue Truppen
  const v = ber_findeVerstaerkung(h);
  if (v) {
    return ber_t('hauptstadt_verlegen', ber_var([
      H + ' ist in Gefahr: Ziehe ' + ber_einheitName(v) + ' ' + ber_ort(v.region, 'aus') + ' in die Hauptstadt.',
      'Die Hauptstadt braucht Verstärkung: Ziehe ' + ber_einheitName(v) + ' ' + ber_ort(v.region, 'aus') + ' ' + ber_ort(h, 'nach') + '.'
    ], h), true, h, { einheit: v.id, von: v.region, nach: h });
  }
  if (ber_kannBefestigen(h)) {
    return ber_t('hauptstadt_befestigen', ber_var([
      H + ' ist in Gefahr: Befestige die Hauptstadt, das wirkt sofort.',
      'Starke russische Truppen stehen vor ' + H + ': Baue dort die Befestigung aus.'
    ], h), true, h, { region: h });
  }
  const dort = ber_einheitenIn(h, ber_cfg.SEITE).filter(ber_kannAuffuellen);
  if (dort.length > 0) {
    dort.sort(function (x, y) { return x.staerke - y.staerke; });
    return ber_t('hauptstadt_auffuellen', H + ' ist in Gefahr: Fülle ' + ber_einheitName(dort[0]) + ' in der Hauptstadt auf.', true, h, { einheit: dort[0].id });
  }
  if (ber_kannAufstellen('inf', h)) {
    return ber_t('hauptstadt_aufstellen', H + ' ist in Gefahr: Stelle in der Hauptstadt neue ' + TYPEN.inf.name + ' auf.', true, h, { typ: 'inf', region: h });
  }
  return null;
}

// ---------- Stufe 3: Frontregion ohne Truppen (nur wenn sich die Lücke wirklich schließen lässt) ----------
function ber_tippFrontLeer() {
  const leer = ber_sortiere(ber_eigeneRegionen().filter(function (id) {
    return ber_einheitenIn(id, ber_cfg.SEITE).length === 0 && ber_lage(id).stufe >= 2;
  }));
  for (let i = 0; i < leer.length; i++) {
    const id = leer[i], X = ber_ort(id, 'nom');
    const stufe = ber_lage(id).stufe;
    const v = ber_findeVerstaerkung(id, 2);
    if (v) {
      return ber_t('front_leer_verlegen', ber_var([
        X + ' ist ungeschützt: Ziehe ' + ber_einheitName(v) + ' ' + ber_ort(v.region, 'aus') + ' dorthin.',
        'An der Front ' + ber_ort(id, 'in') + ' steht niemand: Ziehe ' + ber_einheitName(v) + ' ' + ber_ort(v.region, 'aus') + ' ' + ber_ort(id, 'nach') + '.'
      ], id), true, id, { einheit: v.id, von: v.region, nach: id });
    }
    const neu = { typ: 'inf', staerke: REGELN.STAERKE_NEU, erfahrung: 0 };
    if (ber_kannAufstellen('inf', id) && ber_lage(id, { dazu: [neu] }).stufe <= 2) {
      return ber_t('front_leer_aufstellen', ber_var([
        X + ' ist ungeschützt: Stelle dort ' + TYPEN.inf.name + ' auf.',
        ber_ort(id, 'in') + ' steht keine einzige Einheit: Stelle dort ' + TYPEN.inf.name + ' auf.'
      ], id), true, id, { typ: 'inf', region: id });
    }
    if (ber_kannBefestigen(id) && ber_lage(id, { befestigungPlus: 1 }).stufe < stufe) {
      return ber_t('front_leer_befestigen', X + ' ist ungeschützt: Befestige die Region, damit sie nicht kampflos fällt.', true, id, { region: id });
    }
  }
  return null;
}

// ---------- Stufe 3b: Region droht zu fallen und eine Reserve kann sie retten (kostenlos) ----------
function ber_tippVerstaerken() {
  const schwach = ber_sortiere(ber_eigeneRegionen().filter(function (id) {
    return ber_einheitenIn(id, ber_cfg.SEITE).length > 0 && ber_platz(id, false) > 0 && ber_lage(id).stufe === 3;
  }));
  for (let i = 0; i < schwach.length; i++) {
    const id = schwach[i];
    const v = ber_findeVerstaerkung(id, 2);
    if (!v) continue;
    return ber_t('front_verstaerken', ber_var([
      ber_ort(id, 'nom') + ' droht zu fallen: Ziehe ' + ber_einheitName(v) + ' ' + ber_ort(v.region, 'aus') + ' dorthin.',
      'Die Front ' + ber_ort(id, 'in') + ' ist zu schwach: Verstärke sie mit ' + ber_einheitName(v) + ' ' + ber_ort(v.region, 'aus') + '.'
    ], id), true, id, { einheit: v.id, von: v.region, nach: id });
  }
  return null;
}

// ---------- Stufe 4: lohnender Angriff (nur zum Befreien ukrainischer Regionen) ----------
function ber_tippAngriff() {
  const noetig = ber_stufeAb('sieg', 1.3) * ber_cfg.ANGRIFF_RESERVE;
  const h = REGELN.HAUPTSTADT;
  let bester = null;
  for (let i = 0; i < REGION_IDS.length; i++) {
    const z = REGION_IDS[i], r = ber_reg(z);
    if (!r || r.kontrolle === ber_cfg.SEITE || REGIONEN[z].land !== 'ua') continue;
    const a = ber_besterAngriff(z);
    // nicht aus der bedrohten Hauptstadt heraus angreifen (die Angreifer rücken ins Ziel ein)
    const allein = !!a && a.V >= noetig && !(a.von === h && ber_lage(h).stufe >= 1);
    if (!allein) {
      // reicht eine Region allein nicht, dann vielleicht der Zangenangriff aus mehreren Regionen zugleich
      const zg = ber_zangenAngriff(z);
      if (!zg || zg.V < noetig) continue;
      const wertZ = zg.V + ber_gewicht(z) / 10;
      if (!bester || wertZ > bester.wert) bester = { ziel: z, von: zg.regionen[0], regionen: zg.regionen, ids: zg.ids, V: zg.V, flanke: false, zange: true, wert: wertZ, bleibt: zg.bleibt === true };
      continue;
    }
    const schon = Array.isArray(r.angegriffenVon) ? r.angegriffenVon : [];
    const flanke = schon.some(function (q) { return q !== a.von; });
    const wert = a.V + ber_gewicht(z) / 10 + (flanke ? 1 : 0);
    if (!bester || wert > bester.wert) bester = { ziel: z, von: a.von, ids: a.ids, V: a.V, flanke: flanke, zange: false, wert: wert };
  }
  if (!bester) return null;
  const Z = ber_ort(bester.ziel, 'nom'), von = ber_ort(bester.von, 'von');
  const daten = { von: bester.von, ziel: bester.ziel, einheiten: bester.ids };
  if (bester.zange) {
    daten.regionen = bester.regionen;
    const namen = bester.regionen.map(function (id) { return ber_ort(id, 'nom'); });
    const liste = namen.length === 2 ? namen.join(' und ') : namen.slice(0, -1).join(', ') + ' und ' + namen[namen.length - 1];
    return ber_t('angriff_zange', ber_var([
      'Zangenangriff auf ' + Z + ': Greife aus ' + liste + ' zugleich an, gemeinsam stehen die Chancen gut.',
      'Allein reicht es nicht, gemeinsam schon: Greife ' + Z + ' aus ' + liste + ' zugleich an (Zangenangriff).'
    ], bester.ziel) + (bester.bleibt ? ' Lass in bedrohten Regionen eine Einheit als Wache zurück.' : ''), false, bester.ziel, daten);
  }
  if (bester.flanke) {
    return ber_t('angriff_flanke', Z + ' wurde schon angegriffen: Setze ' + von + ' nach, der zweite Angriff bekommt den Flankenbonus.', false, bester.ziel, daten);
  }
  if (bester.V >= ber_stufeAb('durchbruch', 2.0)) {
    return ber_t('angriff_sehr_gut', ber_var([
      'Gute Gelegenheit: Greife ' + Z + ' ' + von + ' an, die Chancen stehen sehr gut.',
      Z + ' ist schwach verteidigt: Greife ' + von + ' an.'
    ], bester.ziel), false, bester.ziel, daten);
  }
  return ber_t('angriff_gut', ber_var([
    'Ein Angriff ' + von + ' auf ' + Z + ' hat gute Chancen: Befreie die Region.',
    'Du kannst ' + Z + ' befreien: Greife ' + von + ' an.'
  ], bester.ziel), false, bester.ziel, daten);
}

// ---------- Stufe 5: geschwächte Einheit an der Front auffüllen ----------
function ber_tippAuffuellen() {
  let wahl = null;
  for (let i = 0; i < state.einheiten.length; i++) {
    const e = state.einheiten[i];
    if (!e || e.seite !== ber_cfg.SEITE || !(e.staerke > 0) || !ber_eigen(e.region)) continue;
    if (e.staerke >= REGELN.STAERKE_MAX * ber_cfg.SCHWACH_ANTEIL || !ber_kannAuffuellen(e)) continue;
    const stufe = ber_lage(e.region).stufe;
    if (stufe === 0) continue;
    if (!wahl || stufe > wahl.stufe || (stufe === wahl.stufe && e.staerke < wahl.e.staerke)) wahl = { e: e, stufe: stufe };
  }
  if (!wahl) return null;
  const e = wahl.e;
  return ber_t('auffuellen', ber_var([
    'Fülle ' + ber_einheitName(e) + ' ' + ber_ort(e.region, 'in') + ' auf, die Einheit hat nur noch Stärke ' + e.staerke + '.',
    ber_einheitName(e) + ' ' + ber_ort(e.region, 'in') + ' ist geschwächt: Fülle die Einheit auf.'
  ], e.id), false, e.region, { einheit: e.id });
}

// ---------- Stufe 6: Geld übrig – was kaufen? ----------
function ber_tippKauf() {
  const eigene = ber_eigeneRegionen();
  const front = ber_sortiere(eigene.filter(function (id) { return ber_lage(id).stufe >= 1; }));
  const neu = { typ: 'inf', staerke: REGELN.STAERKE_NEU, erfahrung: 0 };
  // a) die am stärksten bedrohte Region sichern, wenn es etwas bringt
  for (let i = 0; i < front.length; i++) {
    const id = front[i], stufe = ber_lage(id).stufe;
    if (stufe < 2) break;
    if (ber_kannBefestigen(id) && (stufe === 2 || ber_lage(id, { befestigungPlus: 1 }).stufe < stufe)) {
      return ber_t('kauf_befestigen', ber_var([
        'Du hast noch Geld: Befestige ' + ber_ort(id, 'nom') + ', dort ist die Front bedroht.',
        'Nutze dein Geld: Eine Befestigung ' + ber_ort(id, 'in') + ' macht die Verteidigung sofort stärker.'
      ], id), false, id, { region: id });
    }
    if (ber_kannAufstellen('inf', id) && (stufe === 2 || ber_lage(id, { dazu: [neu] }).stufe < stufe)) {
      return ber_t('kauf_infanterie_front', 'Du hast noch Geld: Stelle ' + ber_ort(id, 'in') + ' ' + TYPEN.inf.name + ' auf, dort wird sie gebraucht.', false, id, { typ: 'inf', region: id });
    }
  }
  // b) Truppen aufstellen: auf eine gute Mischung achten
  const anzahl = { inf: 0, pz: 0, art: 0 };
  for (let i = 0; i < state.einheiten.length; i++) {
    const e = state.einheiten[i];
    if (e && e.seite === ber_cfg.SEITE && e.staerke > 0 && ber_hat(anzahl, e.typ)) anzahl[e.typ]++;
  }
  if (Array.isArray(state.bau)) {
    for (let i = 0; i < state.bau.length; i++) {
      const b = state.bau[i];
      if (b && b.seite === ber_cfg.SEITE && b.art === 'einheit' && ber_hat(anzahl, b.typ)) anzahl[b.typ]++;
    }
  }
  // Angriffsbasis: eigene Region neben einer besetzten ukrainischen Region, die nicht gleich fällt
  const basis = eigene.filter(function (id) {
    return ber_lage(id).stufe < 3 && ber_nachbarn(id).some(function (n) { return !ber_eigen(n) && REGIONEN[n].land === 'ua'; });
  });
  basis.sort(function (x, y) {
    return (ber_einheitenIn(y, ber_cfg.SEITE).length - ber_einheitenIn(x, ber_cfg.SEITE).length) || (REGION_IDS.indexOf(x) - REGION_IDS.indexOf(y));
  });
  const halten = front.filter(function (id) { return ber_lage(id).stufe < 3; });
  halten.sort(function (x, y) {
    return (ber_einheitenIn(x, ber_cfg.SEITE).length - ber_einheitenIn(y, ber_cfg.SEITE).length) || (ber_gewicht(y) - ber_gewicht(x)) || (REGION_IDS.indexOf(x) - REGION_IDS.indexOf(y));
  });
  const ersatz = [REGELN.HAUPTSTADT, REGELN.WAFFEN_REGION];
  const plan = [
    { typ: 'pz', wenn: anzahl.pz * ber_cfg.MISCHUNG <= anzahl.inf, orte: basis.concat(halten, ersatz), lage: 'kauf_panzer', grund: ', damit du angreifen kannst.' },
    { typ: 'art', wenn: anzahl.art * ber_cfg.MISCHUNG <= anzahl.inf, orte: basis.concat(halten, ersatz), lage: 'kauf_artillerie', grund: ', sie verstärkt jeden Angriff.' },
    { typ: 'inf', wenn: true, orte: halten.concat(ersatz), lage: 'kauf_infanterie', grund: ', sie hält die Front.' }
  ];
  for (let p = 0; p < plan.length; p++) {
    if (!plan[p].wenn) continue;
    for (let i = 0; i < plan[p].orte.length; i++) {
      const id = plan[p].orte[i];
      if (!ber_kannAufstellen(plan[p].typ, id)) continue;
      return ber_t(plan[p].lage, ber_var(['Du hast Geld übrig: ', 'Nutze dein Geld: '], id) + 'Stelle ' + ber_ort(id, 'in') + ' ' + TYPEN[plan[p].typ].name + ' auf' + plan[p].grund, false, id, { typ: plan[p].typ, region: id });
    }
  }
  // c) Rekruten fehlen: mobilisieren
  const seit = ber_runde() - ber_zahl(state.ua.letzteMobilisierung, -99);
  if (ber_rekruten() < TYPEN.inf.rekruten && ber_geld() >= TYPEN.inf.geld && seit >= REGELN.MOBILISIERUNG_ABSTAND &&
      ber_zahl(state.ua.moral, 0) >= ber_cfg.MOBIL_MORAL_MIN) {
    return ber_t('mobilisieren', 'Dir fehlen Rekruten: Eine Mobilisierung bringt +' + REGELN.MOBILISIERUNG_REKRUTEN + ' Rekruten, kostet aber ' + Math.abs(REGELN.MOBILISIERUNG_MORAL) + ' Moral.', false, null, {});
  }
  // d) Raketen treffen: Flugabwehr für die größten Industrieregionen
  const getroffen = eigene.some(function (id) { return ber_zahl(state.regionen[id].schaden, 0) > 0; });
  if (getroffen) {
    const flak = eigene.filter(function (id) {
      return ber_zahl(state.regionen[id].flugabwehr, 0) === 0 && ber_industrie(id) >= ber_cfg.FLAK_INDUSTRIE_MIN && ber_kannFlugabwehr(id);
    });
    flak.sort(function (x, y) { return (ber_industrie(y) - ber_industrie(x)) || (REGION_IDS.indexOf(x) - REGION_IDS.indexOf(y)); });
    if (flak.length > 0) {
      return ber_t('kauf_flugabwehr', 'Raketen treffen deine Industrie: Baue ' + ber_ort(flak[0], 'in') + ' Flugabwehr.', false, flak[0], { region: flak[0] });
    }
  }
  // e) Restgeld in Befestigungen an der Front
  for (let i = 0; i < front.length; i++) {
    if (ber_lage(front[i]).stufe < 3 && ber_kannBefestigen(front[i])) {
      return ber_t('kauf_befestigen', 'Du hast noch Geld: Befestige ' + ber_ort(front[i], 'nom') + ', das macht die Front sicherer.', false, front[i], { region: front[i] });
    }
  }
  // f) Fabrik nur, wenn sie sich bis zum Spielende bezahlt macht
  const rundenNutzen = ber_zahl(state.rundenMax, 0) - ber_runde() - REGELN.FABRIK_DAUER;
  if (rundenNutzen * REGELN.GELD_JE_INDUSTRIE >= REGELN.FABRIK_GELD) {
    const hinten = eigene.filter(function (id) { return ber_lage(id).stufe === 0 && ber_kannFabrik(id); });
    hinten.sort(function (x, y) { return (ber_industrie(y) - ber_industrie(x)) || (REGION_IDS.indexOf(x) - REGION_IDS.indexOf(y)); });
    if (hinten.length > 0) {
      return ber_t('kauf_fabrik', 'Du hast Geld übrig: Baue ' + ber_ort(hinten[0], 'in') + ' eine Fabrik, das bringt dauerhaft mehr Einkommen.', false, hinten[0], { region: hinten[0] });
    }
  }
  return null;
}

// ---------- Stufe 7: Diplomatie noch frei ----------
function ber_diplo(id) {
  for (let i = 0; i < DIPLO_AKTIONEN.length; i++) if (DIPLO_AKTIONEN[i].id === id) return DIPLO_AKTIONEN[i];
  return null;
}
function ber_diploErlaubt(id) {
  const a = ber_diplo(id);
  if (!a) return false;
  if (typeof diploStatus === 'function') {
    try {
      const s = diploStatus(id);
      if (s && typeof s.erlaubt === 'boolean') return s.erlaubt;
    } catch (fehler) { /* dann eigene Prüfung */ }
  }
  if (ber_zahl(state.ua.unterstuetzung, 0) < a.ab) return false;
  if (id === 'rede' && !ber_eigen(REGELN.HAUPTSTADT)) return false;
  return true;
}
function ber_tippDiplomatie() {
  if (state.ua.diploFrei !== true) return null;
  const u = ber_zahl(state.ua.unterstuetzung, 0);
  let wahl = null, lage = '';
  const sanktionenLaufen = ber_zahl(state.ru && state.ru.sanktionenRest, 0) > 0;
  if (ber_geld() < TYPEN.inf.geld && ber_diploErlaubt('geld')) { wahl = ber_diplo('geld'); lage = 'diplo_geld'; }
  else if (!sanktionenLaufen && ber_diploErlaubt('sanktionen')) { wahl = ber_diplo('sanktionen'); lage = 'diplo_sanktionen'; }
  else if (ber_diploErlaubt('waffen') && u >= ber_diplo('waffen').ab + 5) { wahl = ber_diplo('waffen'); lage = 'diplo_waffen'; }
  else if (ber_diploErlaubt('rede')) { wahl = ber_diplo('rede'); lage = 'diplo_rede'; }
  else if (ber_diploErlaubt('waffen')) { wahl = ber_diplo('waffen'); lage = 'diplo_waffen'; }
  else if (ber_diploErlaubt('geld')) { wahl = ber_diplo('geld'); lage = 'diplo_geld'; }
  if (!wahl) return null;
  const knopf = '„' + wahl.name + '“';
  const texte = {
    diplo_geld: ['Dein Geld ist knapp: Wähle in der Diplomatie ' + knopf + '.', 'Die Kasse ist fast leer: Nutze deine Diplomatie-Aktion für ' + knopf + '.'],
    diplo_sanktionen: ['Der Westen steht fest zu dir: Wähle in der Diplomatie ' + knopf + ', das schwächt Russlands Einkommen.', 'Deine Diplomatie-Aktion ist noch frei: ' + knopf + ' bremst Russlands Nachschub.'],
    diplo_waffen: ['Deine Diplomatie-Aktion ist noch frei: Wähle ' + knopf + ', dann kommt nächste Runde eine neue Einheit.', 'Nutze die Hilfe des Westens: Wähle in der Diplomatie ' + knopf + '.'],
    diplo_rede: ['Deine Diplomatie-Aktion ist noch frei: Die ' + knopf + ' bringt mehr Unterstützung des Westens.', 'Vergiss die Diplomatie nicht: Wähle ' + knopf + ', das stärkt die Unterstützung des Westens.']
  };
  return ber_t(lage, ber_var(texte[lage], lage), false, null, { aktion: wahl.id });
}

// ---------- Stufe 8: ungenutzte Einheiten im Hinterland näher an die Front ----------
function ber_tippReserve() {
  // Abstand jeder eigenen Region zum nächsten Brennpunkt (eigene Region mit gegnerischen Truppen nebenan)
  const abstand = {};
  let rand = ber_eigeneRegionen().filter(function (id) { return ber_lage(id).stufe >= 1; });
  for (let i = 0; i < rand.length; i++) abstand[rand[i]] = 0;
  for (let s = 1; rand.length > 0; s++) {
    const neu = [];
    for (let i = 0; i < rand.length; i++) {
      const nb = ber_nachbarn(rand[i]);
      for (let j = 0; j < nb.length; j++) {
        if (ber_hat(abstand, nb[j]) || !ber_eigen(nb[j])) continue;
        abstand[nb[j]] = s; neu.push(nb[j]);
      }
    }
    rand = neu;
  }
  const h = REGELN.HAUPTSTADT;
  for (let i = 0; i < state.einheiten.length; i++) {
    const e = state.einheiten[i];
    if (!e || e.seite !== ber_cfg.SEITE || e.fertig || !(e.staerke > 0) || !ber_hat(abstand, e.region)) continue;
    const hier = abstand[e.region];
    if (hier === 0) continue;
    if (e.region === h && ber_einheitenIn(h, ber_cfg.SEITE).length <= 2) continue;   // Hauptstadt nie entblößen
    const z = ber_ziele(e).filter(function (id) {
      if (!ber_hat(abstand, id) || abstand[id] >= hier) return false;
      return abstand[id] > 0 || ber_lage(id, { dazu: [e] }).stufe <= 2;   // nicht in eine verlorene Stellung schicken
    });
    if (z.length === 0) continue;
    z.sort(function (x, y) { return (abstand[x] - abstand[y]) || (ber_gewicht(y) - ber_gewicht(x)) || (REGION_IDS.indexOf(x) - REGION_IDS.indexOf(y)); });
    return ber_t('reserve_vor', ber_var([
      ber_einheitName(e) + ' steht ungenutzt ' + ber_ort(e.region, 'in') + ': Ziehe die Einheit ' + ber_ort(z[0], 'nach') + ', näher an die Front.',
      'Im Hinterland wartet ' + ber_einheitName(e) + ': Ziehe die Einheit ' + ber_ort(e.region, 'aus') + ' ' + ber_ort(z[0], 'nach') + '.'
    ], e.id), false, z[0], { einheit: e.id, von: e.region, nach: z[0] });
  }
  return null;
}

// ---------- Stufe 9: alles erledigt ----------
function ber_tippEnde() {
  if (ber_runde() >= ber_zahl(state.rundenMax, 24)) {
    return ber_t('letzte_runde', 'Das ist die letzte Runde: Beende sie und sieh dir danach die Wertung an.', false, null, {});
  }
  const offen = state.einheiten.some(function (e) { return e && e.seite === ber_cfg.SEITE && e.staerke > 0 && !e.fertig; });
  if (offen) {
    return ber_t('halten', ber_var([
      'Deine übrigen Truppen halten die Stellung: Beende jetzt die Runde.',
      'Kein lohnender Zug mehr in Sicht: Lass die Truppen stehen und beende die Runde.'
    ], 'halten'), false, null, {});
  }
  return ber_t('runde_beenden', ber_var([
    'Alles erledigt: Beende die Runde.',
    'Deine Befehle sind erteilt: Beende jetzt die Runde.',
    'Mehr ist im Moment nicht zu tun: Beende die Runde.'
  ], 'ende'), false, null, {});
}

// ---------- Gesamtablauf nach Dringlichkeit; liefert zusätzlich lage und daten (für Tests) ----------
function ber_tipp() {
  if (state === null || typeof state !== 'object') {
    return ber_t('start', 'Wähle ein Szenario und starte ein neues Spiel.', false, null, {});
  }
  if (state.bildschirm === 'ende') {
    return ber_t('ende', 'Die Partie ist vorbei: Sieh dir die Wertung an oder starte ein neues Spiel.', false, null, {});
  }
  if (!ber_spielAktiv()) {
    return ber_t('start', 'Wähle ein Szenario und starte ein neues Spiel.', false, null, {});
  }
  if (state.phase === 'bericht') {
    if (state.ergebnis) return ber_t('bericht_schluss', 'Lies den letzten Lagebericht und sieh dir danach die Wertung an.', false, null, {});
    return ber_t('bericht', ber_var([
      'Lies den Lagebericht und schließe ihn, dann beginnt die nächste Runde.',
      'Sieh dir an, was Russland getan hat, und schließe dann den Lagebericht.'
    ], 'bericht'), false, null, {});
  }
  // Stufe 1: offene Entscheidung
  const er = state.ereignis;
  if (state.phase === 'ereignis' || (er !== null && typeof er === 'object' && (er.gewaehlt === null || er.gewaehlt === undefined) && state.phase !== 'spieler')) {
    if (er !== null && typeof er === 'object' && er.gewaehlt !== null && er.gewaehlt !== undefined) {
      return ber_t('ereignis_folgen', 'Deine Entscheidung steht: Lies die Folgen und mach dann mit deinem Zug weiter.', true, null, {});
    }
    return ber_t('ereignis', ber_var([
      'Eine Entscheidung wartet auf dich: Lies die Meldung und wähle eine der beiden Antworten.',
      'Triff zuerst die anstehende Entscheidung, danach führst du deine Truppen.'
    ], 'ereignis'), true, null, {});
  }
  const pruefer = [ber_tippHauptstadt, ber_tippFrontLeer, ber_tippVerstaerken, ber_tippAngriff, ber_tippAuffuellen, ber_tippKauf, ber_tippDiplomatie, ber_tippReserve];
  for (let i = 0; i < pruefer.length; i++) {
    const t = pruefer[i]();
    if (t) return t;
  }
  return ber_tippEnde();
}

// ===== Öffentliche Schnittstelle (BAUPLAN G) =====
function beraterTipp() {
  try {
    const t = ber_tipp();
    return { text: t.text, wichtig: t.wichtig, region: t.region };
  } catch (fehler) {
    return { text: 'Sieh dir die Karte in Ruhe an und beende dann die Runde.', wichtig: false, region: null };
  }
}
// 0 = keine gegnerischen Truppen nebenan · 1 = Angriff würde abgewehrt · 2 = Ausgang offen · 3 = Region würde fallen
// Gilt für den jeweiligen Besitzer der Region (bei russisch kontrollierten Regionen: Gefahr durch ukrainische Truppen).
function bedrohung(regionId) {
  try {
    if (state === null || typeof state !== 'object' || !ber_reg(regionId) || !Array.isArray(state.einheiten) || !state.ua) return 0;
    return ber_lage(regionId).stufe;
  } catch (fehler) {
    return 0;
  }
}
