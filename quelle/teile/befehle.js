// ===== LOGIK: BEFEHLE DES SPIELERS (Agent gefecht, Präfix bef_) =====
// Regeln nach BAUPLAN C2 (Bewegung) und C3 (Kaufen). Reine Logik: verändert nur state.
// Jede befehl…-Funktion prüft selbst, liefert { ok, text }, setzt state.meldung und loggt Erfolge.
// befehlStatus(art, daten) prüft ohne etwas zu ändern. daten je art (Schreibweisen in Klammern werden ebenfalls verstanden):
//   'bewegen' | 'angreifen'            { einheiten:[ids], ziel }   (ohne einheiten: aktuelle Auswahl; ohne ziel: „gibt es überhaupt ein Ziel?“)
//   'auffuellen'                        { einheit:id, punkte }      (ohne punkte: so viel wie möglich; Antwort trägt zusätzlich punkte)
//   'befestigen' | 'flugabwehr' | 'fabrik'  { region:id }           (oder einfach die id als Text)
//   'aufstellen'                        { typ, region }             (ohne region: nur Typ und Kasse)
//   'mobilisieren'                      –
// Preise kommen aus kosten() der Wirtschaft.

const bef_SPIELER = 'ua';

// ---------- kleine Hilfen ----------
function bef_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && typeof schluessel === 'string' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function bef_region(id) {
  if (state === null || typeof state !== 'object' || !bef_hat(REGIONEN, id) || !bef_hat(state.regionen, id)) return null;
  return state.regionen[id];
}
function bef_name(id) { return bef_hat(REGIONEN, id) ? REGIONEN[id].name : 'unbekannt'; }
function bef_einheit(id) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten) || typeof id !== 'string') return null;
  for (const e of state.einheiten) { if (e && e.id === id) return e; }
  return null;
}
function bef_anzahlIn(regionId, seite) {
  let n = 0;
  for (const e of state.einheiten) { if (e && e.region === regionId && e.seite === seite) n += 1; }
  return n;
}
// Liste eindeutiger ids aus Liste oder einzelner id
function bef_ids(wert) {
  const roh = Array.isArray(wert) ? wert : (typeof wert === 'string' ? [wert] : []);
  const aus = [];
  for (const id of roh) { if (typeof id === 'string' && aus.indexOf(id) < 0) aus.push(id); }
  return aus;
}
function bef_ganz(wert) { return (typeof wert === 'number' && isFinite(wert)) ? Math.floor(wert) : null; }
function bef_kostenText(k) {
  const teile = [];
  if (k.geld > 0) teile.push('−' + k.geld + ' Geld');
  if (k.rekruten > 0) teile.push('−' + k.rekruten + ' ' + (k.rekruten === 1 ? 'Rekrut' : 'Rekruten'));
  return teile.length > 0 ? ' (' + teile.join(', ') + ')' : '';
}
function bef_rundenText(n) { return n <= 1 ? 'nächste Runde' : 'in ' + n + ' Runden'; }

// Eingaben vereinheitlichen: versteht Objekt, id-Text oder id-Liste
function bef_daten(art, daten) {
  const d = { einheiten: null, ziel: null, einheit: null, punkte: null, region: null, typ: null };
  if (Array.isArray(daten)) { d.einheiten = bef_ids(daten); return d; }
  if (typeof daten === 'string') {
    if (art === 'auffuellen') d.einheit = daten;
    else if (art === 'aufstellen') d.typ = daten;
    else if (art === 'bewegen' || art === 'angreifen') d.ziel = daten;
    else d.region = daten;
    return d;
  }
  if (daten === null || typeof daten !== 'object') return d;
  for (const k of ['einheiten', 'einheitenIds', 'ids']) { if (Array.isArray(daten[k])) { d.einheiten = bef_ids(daten[k]); break; } }
  for (const k of ['ziel', 'zielId', 'nach']) { if (typeof daten[k] === 'string') { d.ziel = daten[k]; break; } }
  for (const k of ['einheit', 'einheitId', 'id']) { if (typeof daten[k] === 'string') { d.einheit = daten[k]; break; } }
  for (const k of ['region', 'regionId']) { if (typeof daten[k] === 'string') { d.region = daten[k]; break; } }
  if (typeof daten.typ === 'string') d.typ = daten.typ;
  if (typeof daten.punkte === 'number') d.punkte = daten.punkte;
  if (d.ziel === null && (art === 'bewegen' || art === 'angreifen')) d.ziel = d.region;
  if (d.region === null && art !== 'bewegen' && art !== 'angreifen') d.region = d.ziel;
  if (d.einheit === null && d.einheiten !== null && d.einheiten.length === 1) d.einheit = d.einheiten[0];
  return d;
}

// Preis über die Wirtschaft; fehlt sie oder kennt sie die Art nicht, aus den Regeldaten
function bef_ersatzKosten(art, d) {
  const k = { geld: 0, rekruten: 0 };
  if (art === 'aufstellen' && bef_hat(TYPEN, d.typ)) { k.geld = TYPEN[d.typ].geld; k.rekruten = TYPEN[d.typ].rekruten; }
  else if (art === 'auffuellen') { k.geld = d.punkte * REGELN.AUFFUELLEN_GELD; k.rekruten = d.punkte * REGELN.AUFFUELLEN_REKRUTEN; }
  else if (art === 'befestigen') k.geld = REGELN.BEFESTIGEN_GELD;
  else if (art === 'flugabwehr') k.geld = REGELN.FLUGABWEHR_GELD;
  else if (art === 'fabrik') k.geld = REGELN.FABRIK_GELD;
  return k;
}
function bef_kosten(art, d) {
  const ersatz = bef_ersatzKosten(art, d);
  if (typeof kosten !== 'function') return ersatz;
  let k = null;
  try {
    k = kosten(art, { typ: d.typ, region: d.region, regionId: d.region, einheit: d.einheit, einheitId: d.einheit, id: d.einheit, punkte: d.punkte });
  } catch (fehler) { k = null; }
  if (k === null || typeof k !== 'object' || typeof k.geld !== 'number' || typeof k.rekruten !== 'number'
    || !isFinite(k.geld) || !isFinite(k.rekruten) || k.geld < 0 || k.rekruten < 0) return ersatz;
  if (k.geld === 0 && k.rekruten === 0 && (ersatz.geld > 0 || ersatz.rekruten > 0)) return ersatz;   // Art dort unbekannt
  return { geld: Math.round(k.geld), rekruten: Math.round(k.rekruten) };
}
function bef_kasseGrund(k) {
  if (k.geld > state.ua.geld) return 'Nicht genug Geld: ' + k.geld + ' nötig, ' + state.ua.geld + ' vorhanden.';
  if (k.rekruten > state.ua.rekruten) return 'Nicht genug Rekruten: ' + k.rekruten + ' nötig, ' + state.ua.rekruten + ' vorhanden.';
  return '';
}
function bef_zahle(k) {
  state.ua.geld -= k.geld;
  state.ua.rekruten -= k.rekruten;
}

// Sperrgebiet (optionales Szenariofeld sperrgebiet:[regionIds]): für den Spieler weder angreifbar noch betretbar
const bef_SPERR_GRUND = 'Sperrgebiet in diesem Szenario';
function bef_istSperrgebiet(id) {
  if (state === null || typeof state !== 'object' || typeof id !== 'string') return false;
  for (const sz of SZENARIEN) {
    if (sz && sz.id === state.szenarioId) return Array.isArray(sz.sperrgebiet) && sz.sperrgebiet.indexOf(id) >= 0;
  }
  return false;
}

// Darf der Spieler gerade Befehle geben? '' = ja, sonst der Grund
function bef_phaseGrund() {
  if (state === null || typeof state !== 'object' || !bef_hat(state, 'regionen') || !Array.isArray(state.einheiten) || !state.ua) return 'Es läuft kein Spiel.';
  if (state.ergebnis) return 'Das Spiel ist beendet.';
  if (state.phase === 'ereignis') return 'Entscheide zuerst das Ereignis.';
  if (state.phase === 'bericht') return 'Die Runde ist beendet. Lies zuerst den Lagebericht.';
  if (state.phase !== 'spieler') return 'Jetzt sind keine Befehle möglich.';
  return '';
}

// Prüft gewählte Einheiten für Zug oder Angriff: vorhanden, eigene, noch nicht gehandelt
function bef_pruefeEinheiten(ids) {
  const aus = { einheiten: [], grund: '' };
  if (ids.length === 0) { aus.grund = 'Wähle zuerst eine Einheit.'; return aus; }
  for (const id of ids) {
    const e = bef_einheit(id);
    if (e === null) { aus.grund = 'Diese Einheit gibt es nicht mehr.'; return aus; }
    if (e.seite !== bef_SPIELER) { aus.grund = 'Das ist keine eigene Einheit.'; return aus; }
    if (e.fertig === true) {
      aus.grund = ids.length === 1 ? 'Diese Einheit hat diese Runde schon gehandelt.' : '„' + e.name + '“ hat diese Runde schon gehandelt.';
      return aus;
    }
    if (!bef_hat(TYPEN, e.typ)) { aus.grund = 'Diese Einheit kann nicht handeln.'; return aus; }
    aus.einheiten.push(e);
  }
  return aus;
}

// ---------- Bewegung ----------
// Regionen, die eine Einheit erreichen kann: bis Reichweite, nur durch und in Regionen eigener Kontrolle
function bef_erreichbar(e) {
  const weite = bef_hat(TYPEN, e.typ) ? TYPEN[e.typ].reichweite : 1;
  const gesehen = [e.region];
  let rand = [e.region];
  const aus = [];
  for (let schritt = 0; schritt < weite; schritt++) {
    const neu = [];
    for (const id of rand) {
      if (!bef_hat(REGIONEN, id)) continue;
      for (const n of REGIONEN[id].nachbarn) {
        const r = bef_region(n);
        if (r === null || r.kontrolle !== e.seite || gesehen.indexOf(n) >= 0) continue;
        if (e.seite === bef_SPIELER && bef_istSperrgebiet(n)) continue;
        gesehen.push(n);
        neu.push(n);
        aus.push(n);
      }
    }
    rand = neu;
  }
  return aus;
}

// Ziele, in die ALLE genannten Einheiten gemeinsam ziehen können (Reichweite und Stapelgrenze)
function bewegungsZiele(einheitenIds) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten) || !bef_hat(state, 'regionen')) return [];
  const ids = bef_ids(einheitenIds);
  if (ids.length === 0) return [];
  const einheiten = [];
  for (const id of ids) {
    const e = bef_einheit(id);
    if (e === null || e.fertig === true || !bef_hat(TYPEN, e.typ)) return [];
    if (einheiten.length > 0 && e.seite !== einheiten[0].seite) return [];
    einheiten.push(e);
  }
  const seite = einheiten[0].seite;
  let gemeinsam = null;
  for (const e of einheiten) {
    const r = bef_erreichbar(e);
    gemeinsam = gemeinsam === null ? r : gemeinsam.filter(function (id) { return r.indexOf(id) >= 0; });
  }
  return REGION_IDS.filter(function (id) {
    return gemeinsam.indexOf(id) >= 0 && bef_anzahlIn(id, seite) + einheiten.length <= REGELN.STAPEL_MAX;
  });
}

// Gegnerisch kontrollierte Regionen, die ALLE genannten Einheiten angreifen können (benachbart)
function angriffsZiele(einheitenIds) {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.einheiten) || !bef_hat(state, 'regionen')) return [];
  const ids = bef_ids(einheitenIds);
  if (ids.length === 0) return [];
  const einheiten = [];
  for (const id of ids) {
    const e = bef_einheit(id);
    if (e === null || e.fertig === true || !bef_hat(TYPEN, e.typ) || !bef_hat(REGIONEN, e.region)) return [];
    if (einheiten.length > 0 && e.seite !== einheiten[0].seite) return [];
    einheiten.push(e);
  }
  const seite = einheiten[0].seite;
  return REGION_IDS.filter(function (id) {
    const r = bef_region(id);
    if (r === null || r.kontrolle === seite) return false;
    if (seite === bef_SPIELER && bef_istSperrgebiet(id)) return false;
    return einheiten.every(function (e) { return REGIONEN[e.region].nachbarn.indexOf(id) >= 0; });
  });
}

// ---------- Prüfungen (ändern nichts) ----------
function bef_antwort(grund, k, zusatz) {
  const a = { erlaubt: grund === '', grund: grund, kosten: { geld: k ? k.geld : 0, rekruten: k ? k.rekruten : 0 } };
  if (zusatz) { for (const name of Object.keys(zusatz)) a[name] = zusatz[name]; }
  return a;
}
function bef_auswahlIds() {
  return (state && state.auswahl && Array.isArray(state.auswahl.einheiten)) ? bef_ids(state.auswahl.einheiten) : [];
}

function bef_statusBewegen(d) {
  const ids = d.einheiten !== null ? d.einheiten : (d.einheit !== null ? [d.einheit] : bef_auswahlIds());
  const p = bef_pruefeEinheiten(ids);
  if (p.grund !== '') return bef_antwort(p.grund);
  const ziele = bewegungsZiele(ids);
  if (d.ziel === null) return bef_antwort(ziele.length > 0 ? '' : 'Kein freies Ziel in Reichweite.');
  const r = bef_region(d.ziel);
  if (r === null) return bef_antwort('Wähle eine Region als Ziel.');
  if (ziele.indexOf(d.ziel) >= 0) return bef_antwort('');
  if (bef_istSperrgebiet(d.ziel)) return bef_antwort(bef_SPERR_GRUND + ': ' + bef_name(d.ziel) + ' kann nicht betreten werden.');
  if (p.einheiten.every(function (e) { return e.region === d.ziel; })) return bef_antwort(ids.length === 1 ? 'Die Einheit steht schon dort.' : 'Die Einheiten stehen schon dort.');
  if (r.kontrolle !== bef_SPIELER) return bef_antwort(bef_name(d.ziel) + ' ist vom Gegner besetzt. Dorthin kannst du nur angreifen.');
  for (const e of p.einheiten) {
    if (bef_erreichbar(e).indexOf(d.ziel) < 0) {
      const t = TYPEN[e.typ];
      return bef_antwort('Zu weit: ' + t.name + ' zieht höchstens ' + (t.reichweite === 1 ? '1 Region' : t.reichweite + ' Regionen') + ' weit und nur durch eigene Regionen.');
    }
  }
  const dort = bef_anzahlIn(d.ziel, bef_SPIELER);
  return bef_antwort('Kein Platz: In ' + bef_name(d.ziel) + ' ' + (dort === 1 ? 'steht schon 1 Einheit' : 'stehen schon ' + dort + ' Einheiten')
    + '. Höchstens ' + REGELN.STAPEL_MAX + ' je Region.');
}

function bef_statusAngreifen(d) {
  const ids = d.einheiten !== null ? d.einheiten : (d.einheit !== null ? [d.einheit] : bef_auswahlIds());
  const p = bef_pruefeEinheiten(ids);
  if (p.grund !== '') return bef_antwort(p.grund);
  const ziele = angriffsZiele(ids);
  if (d.ziel === null) return bef_antwort(ziele.length > 0 ? '' : 'Keine gegnerische Region in Reichweite.');
  const r = bef_region(d.ziel);
  if (r === null) return bef_antwort('Wähle eine Region als Ziel.');
  if (ziele.indexOf(d.ziel) >= 0) return bef_antwort('');
  if (bef_istSperrgebiet(d.ziel)) return bef_antwort(bef_SPERR_GRUND + ': ' + bef_name(d.ziel) + ' kann nicht angegriffen werden.');
  if (r.kontrolle === bef_SPIELER) return bef_antwort(bef_name(d.ziel) + ' ist eine eigene Region. Dorthin kannst du ziehen, nicht angreifen.');
  return bef_antwort('Zu weit: Angriffe gehen nur auf benachbarte Regionen.');
}

function bef_statusAuffuellen(d) {
  const e = bef_einheit(d.einheit);
  if (d.einheit === null) return bef_antwort('Wähle zuerst eine Einheit.');
  if (e === null) return bef_antwort('Diese Einheit gibt es nicht mehr.');
  if (e.seite !== bef_SPIELER) return bef_antwort('Das ist keine eigene Einheit.');
  if (e.gekaempft === true) return bef_antwort('Diese Einheit hat diese Runde gekämpft. Auffüllen geht erst nächste Runde.');
  const fehlt = REGELN.STAERKE_MAX - e.staerke;
  if (fehlt <= 0) return bef_antwort('Diese Einheit hat schon volle Stärke.');
  const eins = bef_kosten('auffuellen', { einheit: e.id, punkte: 1, typ: null, region: null });
  let punkte;
  if (d.punkte === null) {
    // ohne Angabe: so viel, wie fehlt und bezahlbar ist
    punkte = fehlt;
    if (eins.geld > 0) punkte = Math.min(punkte, Math.floor(state.ua.geld / eins.geld));
    if (eins.rekruten > 0) punkte = Math.min(punkte, Math.floor(state.ua.rekruten / eins.rekruten));
    if (punkte < 1) return bef_antwort(bef_kasseGrund(eins) || 'Auffüllen ist gerade nicht möglich.', eins, { punkte: 0 });
  } else {
    punkte = bef_ganz(d.punkte);
    if (punkte === null || punkte < 1) return bef_antwort('Wähle mindestens 1 Stärkepunkt.');
    if (punkte > fehlt) punkte = fehlt;
  }
  const k = bef_kosten('auffuellen', { einheit: e.id, punkte: punkte, typ: null, region: null });
  return bef_antwort(bef_kasseGrund(k), k, { punkte: punkte });
}

function bef_eigeneRegionGrund(id) {
  const r = bef_region(id);
  if (r === null) return 'Wähle zuerst eine Region.';
  if (r.kontrolle !== bef_SPIELER) return bef_name(id) + ' ist nicht unter deiner Kontrolle.';
  return '';
}

function bef_statusAusbau(art, d) {
  const k = bef_kosten(art, d);
  const g = bef_eigeneRegionGrund(d.region);
  if (g !== '') return bef_antwort(g, k);
  const r = bef_region(d.region);
  if (art === 'befestigen' && r.befestigung >= REGELN.BEFESTIGUNG_MAX) {
    return bef_antwort(bef_name(d.region) + ' ist schon voll befestigt (Stufe ' + REGELN.BEFESTIGUNG_MAX + ').', k);
  }
  if (art === 'flugabwehr' && r.flugabwehr >= REGELN.FLUGABWEHR_MAX) {
    return bef_antwort('Die Flugabwehr in ' + bef_name(d.region) + ' ist schon voll ausgebaut (Stufe ' + REGELN.FLUGABWEHR_MAX + ').', k);
  }
  if (art === 'fabrik') {
    let imBau = 0;
    for (const b of state.bau) { if (b && b.seite === bef_SPIELER && b.art === 'fabrik' && b.region === d.region) imBau += 1; }
    if (r.fabriken + imBau >= REGELN.FABRIK_MAX) {
      return bef_antwort('In ' + bef_name(d.region) + ' ist kein Platz für weitere Fabriken (höchstens ' + REGELN.FABRIK_MAX + ' je Region'
        + (imBau > 0 ? ', ' + imBau + ' im Bau' : '') + ').', k);
    }
  }
  return bef_antwort(bef_kasseGrund(k), k);
}

function bef_statusAufstellen(d) {
  if (!bef_hat(TYPEN, d.typ)) return bef_antwort('Diesen Einheitentyp gibt es nicht.');
  const k = bef_kosten('aufstellen', d);
  if (d.region !== null) {
    const g = bef_eigeneRegionGrund(d.region);
    if (g !== '') return bef_antwort(g, k);
    let imBau = 0;
    for (const b of state.bau) { if (b && b.seite === bef_SPIELER && b.art === 'einheit' && b.region === d.region) imBau += 1; }
    if (bef_anzahlIn(d.region, bef_SPIELER) + imBau >= REGELN.STAPEL_MAX) {
      return bef_antwort('Kein Platz in ' + bef_name(d.region) + ': höchstens ' + REGELN.STAPEL_MAX + ' Einheiten je Region'
        + (imBau > 0 ? ' (' + imBau + ' schon bestellt)' : '') + '.', k);
    }
  }
  return bef_antwort(bef_kasseGrund(k), k);
}

function bef_statusMobilisieren() {
  const naechste = state.ua.letzteMobilisierung + REGELN.MOBILISIERUNG_ABSTAND;
  if (state.runde < naechste) return bef_antwort('Eine Mobilisierung ist erst wieder in Runde ' + naechste + ' möglich.');
  if (state.ua.moral + REGELN.MOBILISIERUNG_MORAL <= 0) return bef_antwort('Die Moral ist zu niedrig für eine Mobilisierung.');
  return bef_antwort('');
}

// Prüft einen Befehl, ohne etwas zu ändern: { erlaubt, grund, kosten:{geld,rekruten} }
function befehlStatus(art, daten) {
  const phase = bef_phaseGrund();
  if (phase !== '') return bef_antwort(phase);
  const d = bef_daten(art, daten);
  if (art === 'bewegen') return bef_statusBewegen(d);
  if (art === 'angreifen') return bef_statusAngreifen(d);
  if (art === 'auffuellen') return bef_statusAuffuellen(d);
  if (art === 'befestigen' || art === 'flugabwehr' || art === 'fabrik') return bef_statusAusbau(art, d);
  if (art === 'aufstellen') return bef_statusAufstellen(d);
  if (art === 'mobilisieren') return bef_statusMobilisieren();
  return bef_antwort('Diesen Befehl gibt es nicht.');
}

// ---------- Ausführen ----------
// Rückmeldung: setzt state.meldung, loggt Erfolge, liefert { ok, text }
function bef_melde(ok, text, art) {
  if (state !== null && typeof state === 'object' && bef_hat(state, 'regionen')) {
    state.meldung = { text: text, art: art || (ok ? 'gut' : 'schlecht') };
    if (ok && typeof logge === 'function') logge('spieler', text);
  }
  return { ok: ok, text: text };
}

// Nach Zug oder Angriff: verbrauchte Einheiten aus der Auswahl nehmen, Modus beenden
function bef_auswahlAufraeumen() {
  const a = state.auswahl;
  if (a === null || typeof a !== 'object') return;
  if (Array.isArray(a.einheiten)) {
    a.einheiten = a.einheiten.filter(function (id) {
      const e = bef_einheit(id);
      return e !== null && e.fertig !== true && e.region === a.region;
    });
  } else {
    a.einheiten = [];
  }
  a.modus = null;
  delete a.ziel;   // gemerktes Ziel eines Zangenangriffs (optionales Zusatzfeld) ist erledigt
}

// Freier Name für eine neue Einheit, z. B. „101. Brigade“
function bef_neuerName(typ) {
  const wort = typ === 'pz' ? 'Panzerbrigade' : (typ === 'art' ? 'Artilleriebrigade' : 'Brigade');
  const vergeben = [];
  for (const e of state.einheiten) { if (e && typeof e.name === 'string') vergeben.push(e.name); }
  for (const b of state.bau) { if (b && typeof b.name === 'string') vergeben.push(b.name); }
  let nr = 101;
  while (vergeben.indexOf(nr + '. ' + wort) >= 0) nr += 1;
  return nr + '. ' + wort;
}

function befehlBewegen(einheitenIds, zielId) {
  const ids = bef_ids(einheitenIds);
  const s = befehlStatus('bewegen', { einheiten: ids, ziel: typeof zielId === 'string' ? zielId : '' });
  if (!s.erlaubt) return bef_melde(false, s.grund);
  const namen = [];
  for (const id of ids) {
    const e = bef_einheit(id);
    e.region = zielId;
    e.fertig = true;
    namen.push(e.name);
  }
  bef_auswahlAufraeumen();
  const text = namen.length === 1 ? namen[0] + ' zieht nach ' + bef_name(zielId) + '.' : namen.length + ' Einheiten ziehen nach ' + bef_name(zielId) + '.';
  return bef_melde(true, text, 'neutral');
}

function befehlAngreifen(einheitenIds, zielId) {
  const ids = bef_ids(einheitenIds);
  const s = befehlStatus('angreifen', { einheiten: ids, ziel: typeof zielId === 'string' ? zielId : '' });
  if (!s.erlaubt) return bef_melde(false, s.grund);
  const g = loeseGefecht(ids, zielId);
  if (g === null || typeof g !== 'object') return bef_melde(false, 'Der Angriff ist nicht möglich.');
  state.gefecht = g;
  bef_auswahlAufraeumen();
  return bef_melde(true, g.text, g.erobert ? 'gut' : (g.stufe === 'abgewehrt' ? 'schlecht' : 'neutral'));
}

function befehlAuffuellen(einheitId, punkte) {
  const s = befehlStatus('auffuellen', { einheit: typeof einheitId === 'string' ? einheitId : '', punkte: typeof punkte === 'number' ? punkte : null });
  if (!s.erlaubt) return bef_melde(false, s.grund);
  const e = bef_einheit(einheitId);
  const alt = e.staerke;
  bef_zahle(s.kosten);
  e.staerke = Math.min(REGELN.STAERKE_MAX, e.staerke + s.punkte);
  return bef_melde(true, e.name + ' aufgefüllt: Stärke ' + alt + ' → ' + e.staerke + bef_kostenText(s.kosten) + '.');
}

function befehlBefestigen(regionId) {
  const s = befehlStatus('befestigen', { region: typeof regionId === 'string' ? regionId : '' });
  if (!s.erlaubt) return bef_melde(false, s.grund);
  const r = bef_region(regionId);
  bef_zahle(s.kosten);
  r.befestigung += 1;
  return bef_melde(true, bef_name(regionId) + ' befestigt: jetzt Stufe ' + r.befestigung + bef_kostenText(s.kosten) + '.');
}

function befehlFlugabwehr(regionId) {
  const s = befehlStatus('flugabwehr', { region: typeof regionId === 'string' ? regionId : '' });
  if (!s.erlaubt) return bef_melde(false, s.grund);
  const r = bef_region(regionId);
  bef_zahle(s.kosten);
  r.flugabwehr += 1;
  return bef_melde(true, 'Flugabwehr in ' + bef_name(regionId) + ' ausgebaut: jetzt Stufe ' + r.flugabwehr + bef_kostenText(s.kosten) + '.');
}

function befehlFabrik(regionId) {
  const s = befehlStatus('fabrik', { region: typeof regionId === 'string' ? regionId : '' });
  if (!s.erlaubt) return bef_melde(false, s.grund);
  bef_zahle(s.kosten);
  state.bau.push({ seite: bef_SPIELER, art: 'fabrik', typ: null, region: regionId, fertigRunde: state.runde + REGELN.FABRIK_DAUER, name: 'Fabrik' });
  return bef_melde(true, 'Fabrik in ' + bef_name(regionId) + ' im Bau, fertig ' + bef_rundenText(REGELN.FABRIK_DAUER) + bef_kostenText(s.kosten) + '.');
}

function befehlAufstellen(typ, regionId) {
  const s = befehlStatus('aufstellen', { typ: typeof typ === 'string' ? typ : '', region: typeof regionId === 'string' ? regionId : '' });
  if (!s.erlaubt) return bef_melde(false, s.grund);
  const t = TYPEN[typ];
  const name = bef_neuerName(typ);
  bef_zahle(s.kosten);
  state.bau.push({ seite: bef_SPIELER, art: 'einheit', typ: typ, region: regionId, fertigRunde: state.runde + t.bauzeit, name: name });
  return bef_melde(true, t.name + ' „' + name + '“ wird in ' + bef_name(regionId) + ' aufgestellt, bereit ' + bef_rundenText(t.bauzeit) + bef_kostenText(s.kosten) + '.');
}

function befehlMobilisieren() {
  const s = befehlStatus('mobilisieren', null);
  if (!s.erlaubt) return bef_melde(false, s.grund);
  state.ua.rekruten += REGELN.MOBILISIERUNG_REKRUTEN;
  state.ua.moral = Math.max(0, Math.min(100, state.ua.moral + REGELN.MOBILISIERUNG_MORAL));
  state.ua.letzteMobilisierung = state.runde;
  const m = REGELN.MOBILISIERUNG_MORAL;
  return bef_melde(true, 'Mobilisierung: +' + REGELN.MOBILISIERUNG_REKRUTEN + ' Rekruten, Moral ' + (m < 0 ? '−' : '+') + Math.abs(m) + '.', 'neutral');
}
