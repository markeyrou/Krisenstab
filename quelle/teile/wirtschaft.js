// ===== LOGIK: WIRTSCHAFT (Einkommen, Kosten, Bauwarteschlange) – Agent wirtschaft, Präfix wi_ =====
// Verändert nur state. Alle Zahlen kommen aus REGELN, TYPEN, SCHWIERIGKEITEN und DIPLO_AKTIONEN.

// --- kleine Hilfen ---
function wi_hat(obj, schluessel) {
  return typeof schluessel === 'string' && obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function wi_zahl(wert, ersatz) {
  return (typeof wert === 'number' && Number.isFinite(wert)) ? wert : ersatz;
}
function wi_seiteOk(seite) { return seite === 'ua' || seite === 'ru'; }
function wi_gegner(seite) { return seite === 'ua' ? 'ru' : 'ua'; }
function wi_regionOk(id) {
  return wi_hat(REGIONEN, id) && !!state && wi_hat(state.regionen, id);
}
function wi_vz(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
function wi_regionName(id) { return wi_hat(REGIONEN, id) ? REGIONEN[id].name : 'unbekannt'; }
function wi_eigeneRegionen(seite) {
  return REGION_IDS.filter(function (id) { return wi_regionOk(id) && state.regionen[id].kontrolle === seite; });
}
function wi_anzahlIn(regionId, seite) {
  let n = 0;
  for (const e of state.einheiten) if (e.region === regionId && e.seite === seite) n++;
  return n;
}
function wi_hatPlatz(regionId, seite) {
  return wi_regionOk(regionId) && state.regionen[regionId].kontrolle === seite && wi_anzahlIn(regionId, seite) < REGELN.STAPEL_MAX;
}
function wi_gegnerNachbarn(regionId, seite) {
  let n = 0;
  for (const nb of REGIONEN[regionId].nachbarn) if (wi_regionOk(nb) && state.regionen[nb].kontrolle !== seite) n++;
  return n;
}
function wi_diploAktion(id) {
  for (const a of DIPLO_AKTIONEN) if (a.id === id) return a;
  return null;
}

// --- Industrie ---
// Effektive Industrie = Industrie + gebaute Fabriken − Schaden (mindestens 0)
function effektiveIndustrie(regionId) {
  if (!wi_regionOk(regionId)) return 0;
  const r = state.regionen[regionId];
  return Math.max(0, REGIONEN[regionId].industrie + wi_zahl(r.fabriken, 0) - wi_zahl(r.schaden, 0));
}

// --- Einkommen ---
// Faktor auf das russische Einkommen, solange Sanktionen laufen
function wi_sanktionsFaktor() {
  if (!state || !state.ru || wi_zahl(state.ru.sanktionenRest, 0) <= 0) return 1;
  const a = wi_diploAktion('sanktionen');
  return a ? wi_zahl(a.ruFaktor, 1) : 1;
}

function wi_einkommenUa() {
  const eigene = wi_eigeneRegionen('ua');
  let grund = 0, mitFabriken = 0, effektiv = 0, bevoelkerung = 0;
  for (const id of eigene) {
    const r = state.regionen[id];
    grund += REGIONEN[id].industrie;
    mitFabriken += REGIONEN[id].industrie + wi_zahl(r.fabriken, 0);
    effektiv += effektiveIndustrie(id);
    bevoelkerung += REGIONEN[id].bevoelkerung;
  }
  // Stufenweise runden, damit die Teile genau die Summe ergeben
  const f = REGELN.GELD_JE_INDUSTRIE;
  const g0 = Math.round(grund * f), g1 = Math.round(mitFabriken * f), g2 = Math.round(effektiv * f);
  const hilfe = Math.round(wi_zahl(state.ua.unterstuetzung, 0) / REGELN.HILFSGELD_TEILER);
  const rekruten = Math.round(bevoelkerung * REGELN.REKRUTEN_JE_BEVOELKERUNG);
  const wort = eigene.length === 1 ? '1 Region' : eigene.length + ' Regionen';
  const teile = [{ text: 'Industrie in ' + wort, wert: g0, art: 'geld' }];
  if (g1 !== g0) teile.push({ text: 'Neue Fabriken', wert: g1 - g0, art: 'geld' });
  if (g2 !== g1) teile.push({ text: 'Raketenschäden', wert: g2 - g1, art: 'geld' });
  teile.push({ text: 'Hilfsgeld des Westens', wert: hilfe, art: 'geld' });
  teile.push({ text: 'Rekruten aus ' + wort, wert: rekruten, art: 'rekruten' });
  return { geld: g2 + hilfe, rekruten: rekruten, teile: teile };
}

function wi_einkommenRu() {
  const s = wi_hat(SCHWIERIGKEITEN, state.schwierigkeit) ? SCHWIERIGKEITEN[state.schwierigkeit] : SCHWIERIGKEITEN.normal;
  const faktor = wi_sanktionsFaktor();
  const geld = Math.round(s.ruGeld * faktor), rekruten = Math.round(s.ruRekruten * faktor);
  const teile = [{ text: 'Russische Wirtschaft', wert: s.ruGeld, art: 'geld' }];
  if (geld !== s.ruGeld) teile.push({ text: 'Sanktionen des Westens', wert: geld - s.ruGeld, art: 'geld' });
  teile.push({ text: 'Russische Rekruten', wert: s.ruRekruten, art: 'rekruten' });
  if (rekruten !== s.ruRekruten) teile.push({ text: 'Sanktionen des Westens', wert: rekruten - s.ruRekruten, art: 'rekruten' });
  return { geld: geld, rekruten: rekruten, teile: teile };
}

// Reicht einen Wert durch die Ausbau-Module (ausbau.js); ohne Register oder bei Unsinn bleibt er, wie er ist
function wi_ausbau(name, seite, wert) {
  if (typeof ausbauWert !== 'function') return wert;
  let w = wert;
  try { w = ausbauWert(name, seite, wert); } catch (fehler) { w = wert; }
  return (typeof w === 'number' && Number.isFinite(w)) ? Math.max(0, Math.round(w)) : wert;
}
// Geldpreis des Spielers nach Ausbau-Wirkungen; ein Preis über 0 fällt nie unter 1
function wi_preis(name, geld) {
  if (!(geld > 0)) return 0;
  return Math.max(1, wi_ausbau(name, 'ua', geld));
}

// Einkommen der nächsten Gutschrift: { geld, rekruten, teile:[{ text, wert, art:'geld'|'rekruten' }] }
function einkommen(seite) {
  if (!state || !wi_seiteOk(seite) || !state[seite]) return { geld: 0, rekruten: 0, teile: [] };
  const ein = seite === 'ua' ? wi_einkommenUa() : wi_einkommenRu();
  // Ausbau-Module (Forschung, Fernschläge, Zeitlinie …) dürfen das Einkommen verändern; die Differenz steht als eigener Teil da
  const geld = wi_ausbau('geld', seite, ein.geld), rekruten = wi_ausbau('rekruten', seite, ein.rekruten);
  if (geld !== ein.geld) ein.teile.push({ text: 'Besondere Wirkungen', wert: geld - ein.geld, art: 'geld' });
  if (rekruten !== ein.rekruten) ein.teile.push({ text: 'Besondere Wirkungen', wert: rekruten - ein.rekruten, art: 'rekruten' });
  ein.geld = geld;
  ein.rekruten = rekruten;
  return ein;
}

// --- Kosten ---
// art: 'aufstellen' (daten: { typ }) · 'auffuellen' (daten: { einheitId, punkte }) · 'befestigen' · 'flugabwehr' · 'fabrik' · sonst kostenlos
function kosten(art, daten) {
  const aus = { geld: 0, rekruten: 0 };
  const d = (daten !== null && typeof daten === 'object') ? daten : {};
  if (art === 'aufstellen' || art === 'einheit') {
    const typ = typeof daten === 'string' ? daten : d.typ;
    if (wi_hat(TYPEN, typ)) { aus.geld = wi_preis('kosten:einheit', TYPEN[typ].geld); aus.rekruten = TYPEN[typ].rekruten; }
  } else if (art === 'auffuellen') {
    let punkte = typeof daten === 'number' ? daten : d.punkte;
    const eid = typeof d.einheitId === 'string' ? d.einheitId : d.id;
    let e = null;
    if (state && typeof eid === 'string') for (const x of state.einheiten) if (x.id === eid) e = x;
    const fehlt = e ? Math.max(0, REGELN.STAERKE_MAX - wi_zahl(e.staerke, 0)) : REGELN.STAERKE_MAX;
    // ohne Angabe: ganz auffüllen
    punkte = (typeof punkte === 'number' && Number.isFinite(punkte)) ? Math.floor(punkte) : (e ? fehlt : 0);
    punkte = Math.max(0, Math.min(punkte, fehlt));
    aus.geld = punkte * wi_preis('kosten:auffuellen', REGELN.AUFFUELLEN_GELD);   // Preis je Punkt, damit Teilmengen genau aufgehen
    aus.rekruten = punkte * REGELN.AUFFUELLEN_REKRUTEN;
  } else if (art === 'befestigen') {
    aus.geld = wi_preis('kosten:befestigen', REGELN.BEFESTIGEN_GELD);
  } else if (art === 'flugabwehr') {
    aus.geld = REGELN.FLUGABWEHR_GELD;
  } else if (art === 'fabrik') {
    aus.geld = REGELN.FABRIK_GELD;
  }
  return aus;
}

// --- Bauwarteschlange ---
// Beste Region für eine Lieferung: Wunschregion, sonst die nächstgelegene eigene Region mit Platz.
// Bei gleicher Entfernung die mit den wenigsten gegnerischen Nachbarn. Rückgabe: id oder null.
function wi_lieferRegion(wunschId, seite) {
  if (wi_hatPlatz(wunschId, seite)) return wunschId;
  // Russland stellt bevorzugt auf eigenem Staatsgebiet auf
  const filter = seite === 'ru' ? [function (id) { return REGIONEN[id].land === 'ru'; }, null] : [null];
  for (const passt of filter) {
    const gefunden = wi_sucheRegion(wunschId, seite, passt);
    if (gefunden) return gefunden;
  }
  return null;
}
function wi_besteAus(liste, seite) {
  let beste = null, besteZahl = 0;
  for (const id of liste) {
    const z = wi_gegnerNachbarn(id, seite);
    if (beste === null || z < besteZahl) { beste = id; besteZahl = z; }
  }
  return beste;
}
function wi_sucheRegion(startId, seite, passt) {
  const taugt = function (id) { return wi_hatPlatz(id, seite) && (!passt || passt(id)); };
  if (!wi_regionOk(startId)) return wi_besteAus(REGION_IDS.filter(taugt), seite);
  // Breitensuche über die Nachbarschaften, Ring für Ring
  const gesehen = {};
  gesehen[startId] = true;
  let ring = [startId];
  while (ring.length) {
    const treffer = ring.filter(taugt);
    if (treffer.length) return wi_besteAus(REGION_IDS.filter(function (id) { return treffer.indexOf(id) >= 0; }), seite);
    const naechster = [];
    for (const id of ring) {
      for (const nb of REGIONEN[id].nachbarn) {
        if (wi_hat(REGIONEN, nb) && !wi_hat(gesehen, nb)) { gesehen[nb] = true; naechster.push(nb); }
      }
    }
    ring = naechster;
  }
  return null;
}

// Ersatzname, falls ein Bauauftrag keinen (freien) Namen trägt
function wi_einheitName(seite, typ, nr) {
  const worte = seite === 'ua'
    ? { inf: 'Brigade', pz: 'Panzerbrigade', art: 'Artilleriebrigade' }
    : { inf: 'Armeegruppe', pz: 'Panzergruppe', art: 'Artilleriegruppe' };
  return (100 + nr) + '. ' + (wi_hat(worte, typ) ? worte[typ] : 'Verband');
}
function wi_nameFrei(name) {
  for (const e of state.einheiten) if (e.name === name) return false;
  return true;
}
// Erster freier Ersatzname ab Nummer nr (kein Name doppelt, auch nicht unter den bestellten Einheiten außer »ausser«)
function wi_freierName(seite, typ, nr, ausser) {
  const belegt = {};
  for (const e of state.einheiten) if (e && typeof e.name === 'string') belegt[e.name] = true;
  if (Array.isArray(state.bau)) for (const b of state.bau) if (b && b !== ausser && typeof b.name === 'string') belegt[b.name] = true;
  let n = Math.max(1, Math.floor(wi_zahl(nr, 1)));
  for (let schutz = 0; schutz < 5000 && wi_hat(belegt, wi_einheitName(seite, typ, n)); schutz++) n += 1;
  return wi_einheitName(seite, typ, n);
}

// Meldung einer Lieferung: Log, und im laufenden Lagebericht (nur wenn er zu dieser Runde gehört)
function wi_melde(seite, region, text, art) {
  if (typeof logge === 'function') logge(seite === 'ua' ? 'system' : 'gegner', text);
  const b = state.bericht;
  if (b && b.runde === state.runde) {
    if (region !== null && Array.isArray(b.schritte)) b.schritte.push({ typ: 'verstaerkung', seite: seite, region: region, text: text });
    if (Array.isArray(b.zeilen)) b.zeilen.push({ art: art, text: text });
  }
  return { typ: 'verstaerkung', seite: seite, region: region, text: text };
}

// Liefert alle fälligen Bauten einer Seite aus. Rückgabe: Liste der Meldungen.
function wi_liefereBauten(seite) {
  const meldungen = [], bleibt = [];
  const alle = Array.isArray(state.bau) ? state.bau : [];
  for (const b of alle) {
    if (!b || typeof b !== 'object') continue;
    if (b.seite !== seite || wi_zahl(b.fertigRunde, 0) > state.runde) { bleibt.push(b); continue; }
    if (b.art === 'einheit') {
      if (!wi_hat(TYPEN, b.typ)) continue;
      const ziel = wi_lieferRegion(b.region, seite);
      const wunschName = (typeof b.name === 'string' && b.name) ? b.name : wi_einheitName(seite, b.typ, wi_zahl(state.naechsteNr, 1));
      if (ziel === null) {
        // nirgends Platz: der Auftrag wartet bis zur nächsten Runde
        bleibt.push(b);
        meldungen.push(wi_melde(seite, null, seite === 'ua'
          ? wunschName + ' wartet: In keiner eigenen Region ist Platz.'
          : 'Eine russische Einheit kann noch nicht aufgestellt werden.', 'neutral'));
        continue;
      }
      const nr = Math.max(1, Math.floor(wi_zahl(state.naechsteNr, 1)));
      state.naechsteNr = nr + 1;
      const name = wi_nameFrei(wunschName) ? wunschName : wi_freierName(seite, b.typ, nr, b);
      const roh = Math.floor(wi_zahl(b.staerke, REGELN.STAERKE_NEU));
      const staerke = Math.max(1, Math.min(REGELN.STAERKE_MAX, roh));
      state.einheiten.push({ id: 'e' + nr, seite: seite, typ: b.typ, name: name, staerke: staerke, erfahrung: 0, region: ziel, fertig: false, gekaempft: false });
      let text = (seite === 'ua' ? 'Neue Einheit einsatzbereit: ' : 'Russland stellt eine neue Einheit auf: ')
        + name + ' (' + TYPEN[b.typ].name + ', Stärke ' + staerke + ') in ' + wi_regionName(ziel);
      if (ziel !== b.region && wi_regionOk(b.region)) {
        text += state.regionen[b.region].kontrolle === seite
          ? ', weil in ' + wi_regionName(b.region) + ' kein Platz mehr ist'
          : ', weil ' + wi_regionName(b.region) + ' verloren ist';
      }
      meldungen.push(wi_melde(seite, ziel, text + '.', seite === 'ua' ? 'gut' : 'neutral'));
    } else if (b.art === 'fabrik') {
      if (!wi_regionOk(b.region)) continue;
      const r = state.regionen[b.region];
      if (r.kontrolle !== seite) {
        // Baustelle mit der Region verloren
        meldungen.push(wi_melde(seite, null, seite === 'ua'
          ? 'Die Fabrik-Baustelle in ' + wi_regionName(b.region) + ' ist mit der Region verloren gegangen.'
          : 'Eine russische Baustelle in ' + wi_regionName(b.region) + ' ist verloren.', seite === 'ua' ? 'schlecht' : 'neutral'));
        continue;
      }
      if (wi_zahl(r.fabriken, 0) >= REGELN.FABRIK_MAX) continue;
      r.fabriken = wi_zahl(r.fabriken, 0) + 1;
      meldungen.push(wi_melde(seite, b.region, (seite === 'ua' ? 'Neue Fabrik in ' : 'Russland nimmt eine Fabrik in Betrieb: ')
        + wi_regionName(b.region) + (seite === 'ua' ? ' fertig: Industrie +1.' : '.'), seite === 'ua' ? 'gut' : 'neutral'));
    }
  }
  state.bau = bleibt;
  return meldungen;
}

// Rundenbeginn einer Seite: Einkommen gutschreiben, Sanktionen herunterzählen, fertige Bauten ausliefern.
// Rückgabe (für Anzeige und Tests): { geld, rekruten, teile, lieferungen:[{ typ:'verstaerkung', seite, region, text }] }
function wirtschaft_rundenbeginn(seite) {
  if (!state || !wi_seiteOk(seite) || !state[seite]) return { geld: 0, rekruten: 0, teile: [], lieferungen: [] };
  const ein = einkommen(seite);
  const kasse = state[seite];
  kasse.geld = Math.max(0, wi_zahl(kasse.geld, 0) + ein.geld);
  kasse.rekruten = Math.max(0, wi_zahl(kasse.rekruten, 0) + ein.rekruten);
  if (seite === 'ru') {
    // Sanktionen gelten für dieses Einkommen und laufen danach eine Runde ab; gegner.js liest sanktionenWirkten für die Moral
    kasse.sanktionenWirkten = Math.floor(wi_zahl(kasse.sanktionenRest, 0)) > 0;
    kasse.sanktionenRest = Math.max(0, Math.floor(wi_zahl(kasse.sanktionenRest, 0)) - 1);
  } else if (typeof logge === 'function') {
    logge('system', 'Einkommen: ' + wi_vz(ein.geld) + ' Geld, ' + wi_vz(ein.rekruten) + ' Rekruten.');
  }
  const lieferungen = wi_liefereBauten(seite);
  return { geld: ein.geld, rekruten: ein.rekruten, teile: ein.teile, lieferungen: lieferungen };
}
