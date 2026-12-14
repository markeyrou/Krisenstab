// ===== LOGIK: KAMPAGNE 2014 → 2022 → heute (Agent kampagne, Präfix ka_) =====
// Reine Logik: verändert nur state. Zahlen in daten-kampagne.js (KAMPAGNE, ZWISCHENJAHRE) und im Szenario (regelAb, verlauf).
// Öffentlich: kampagneMoeglich() · kampagneEntscheidungen() · kampagneStarte2022(wahl[], lang)
// Hilfen für Oberfläche und Integration: ka_istSperrgebiet(id) · ka_boniBerechnen(wahl) · ka_wirkungTexte(wirkung)
// state.kampagne = { aus2014, ergebnis2014, wahl, boni:{ liste:[{quelle,text}], einkommenProzent, summe:{…} }, verlaufErledigt:[monate], waffenruheRest, meldungen:[{runde,text}] }

// ---------- kleine Hilfen ----------
function ka_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && typeof schluessel === 'string' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function ka_zahl(wert, ersatz) {
  return (typeof wert === 'number' && isFinite(wert)) ? wert : ersatz;
}
function ka_istReg(id) {
  return typeof id === 'string' && typeof REGIONEN !== 'undefined' && ka_hat(REGIONEN, id);
}
function ka_laeuft() {
  return state !== null && typeof state === 'object' && ka_hat(state, 'regionen') && Array.isArray(state.einheiten);
}
function ka_szenarioMitId(id) {
  if (typeof SZENARIEN === 'undefined' || !Array.isArray(SZENARIEN)) return null;
  for (const s of SZENARIEN) { if (s && s.id === id) return s; }
  return null;
}
function ka_sz() {
  return (state !== null && typeof state === 'object') ? ka_szenarioMitId(state.szenarioId) : null;
}
function ka_regelAb() {
  const sz = ka_sz();
  const ab = (sz && sz.regelAb !== null && typeof sz.regelAb === 'object') ? sz.regelAb : null;
  return regelAbFuerStufe(ab);
}
// Sonderzahlen eines Szenarios; unter regelAb.stufe.<schwierigkeit> dürfen einzelne Zahlen je Stufe abweichen
function regelAbFuerStufe(ab) {
  if (ab === null || typeof ab !== 'object') return null;
  const st = (ab.stufe !== null && typeof ab.stufe === 'object' && state !== null && typeof state === 'object' && typeof state.schwierigkeit === 'string'
    && Object.prototype.hasOwnProperty.call(ab.stufe, state.schwierigkeit)) ? ab.stufe[state.schwierigkeit] : null;
  return (st !== null && typeof st === 'object') ? Object.assign({}, ab, st) : ab;
}
function ka_vz(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
function ka_name(id) { return ka_istReg(id) ? REGIONEN[id].name : 'unbekannt'; }
function ka_typName(typ) { return (typeof TYPEN !== 'undefined' && ka_hat(TYPEN, typ)) ? TYPEN[typ].name : 'Verband'; }
function ka_kopie(x) { return JSON.parse(JSON.stringify(x)); }
function ka_log(art, text) { if (typeof logge === 'function') logge(art, text); }

// Monat einer Runde des laufenden Szenarios als 'JJJJ-MM'
function ka_monat(runde) {
  const sz = ka_sz();
  if (!sz) return '';
  const index = Math.round(ka_zahl(sz.startMonat, 1)) - 1 + Math.round(ka_zahl(runde, 1)) - 1;
  const jahr = Math.round(ka_zahl(sz.startJahr, 2022)) + Math.floor(index / 12);
  const monat = (index % 12) + 1;
  return jahr + '-' + (monat < 10 ? '0' : '') + monat;
}

// Für die Ukraine gesperrte Region im laufenden Szenario (nicht angreifbar)
function ka_istSperrgebiet(regionId) {
  const sz = ka_sz();
  return !!(sz && Array.isArray(sz.sperrgebiet) && ka_istReg(regionId) && sz.sperrgebiet.indexOf(regionId) !== -1);
}

function ka_leer() {
  return { aus2014: false, ergebnis2014: null, wahl: [], boni: { liste: [], einkommenProzent: 0, summe: {} }, verlaufErledigt: [], waffenruheRest: 0, meldungen: [] };
}
function ka_sicher() {
  if (!ka_laeuft()) return null;
  if (state.kampagne === null || typeof state.kampagne !== 'object') state.kampagne = ka_leer();
  const k = state.kampagne, leer = ka_leer();
  for (const f of Object.keys(leer)) { if (!ka_hat(k, f)) k[f] = leer[f]; }
  if (!Array.isArray(k.verlaufErledigt)) k.verlaufErledigt = [];
  if (!Array.isArray(k.meldungen)) k.meldungen = [];
  if (k.boni === null || typeof k.boni !== 'object') k.boni = leer.boni;
  return k;
}

// ---------- Einheiten setzen (für Verlauf und Boni) ----------
function ka_platz(regionId, seite) {
  if (!ka_istReg(regionId) || !ka_hat(state.regionen, regionId) || state.regionen[regionId].kontrolle !== seite) return false;
  let n = 0;
  for (const e of state.einheiten) { if (e.region === regionId && e.seite === seite) n += 1; }
  return n < REGELN.STAPEL_MAX;
}
// Wunschregion, dann Ersatzliste, dann die nächste eigene Region mit Platz (Breitensuche)
function ka_ort(wunsch, seite, ersatz) {
  const kandidaten = [wunsch].concat(Array.isArray(ersatz) ? ersatz : []);
  for (const id of kandidaten) { if (ka_platz(id, seite)) return id; }
  if (!ka_istReg(wunsch)) return null;
  const gesehen = {}; gesehen[wunsch] = true;
  let ring = [wunsch];
  while (ring.length > 0) {
    const weiter = [];
    for (const id of ring) {
      for (const n of REGIONEN[id].nachbarn) {
        if (!ka_istReg(n) || gesehen[n]) continue;
        gesehen[n] = true;
        if (ka_platz(n, seite)) return n;
        weiter.push(n);
      }
    }
    ring = weiter;
  }
  return null;
}
function ka_neueEinheit(v, seite) {
  if (v === null || typeof v !== 'object' || typeof TYPEN === 'undefined' || !ka_hat(TYPEN, v.typ)) return null;
  const ort = ka_ort(v.region, seite, v.ersatz);
  if (ort === null) return null;
  const e = {
    id: 'e' + state.naechsteNr, seite: seite, typ: v.typ,
    name: (typeof v.name === 'string' && v.name !== '') ? v.name : ka_typName(v.typ),
    staerke: Math.max(1, Math.min(REGELN.STAERKE_MAX, Math.round(ka_zahl(v.staerke, REGELN.STAERKE_NEU)))),
    erfahrung: Math.max(0, Math.min(REGELN.ERFAHRUNG_MAX, Math.round(ka_zahl(v.erfahrung, 0)))),
    region: ort, fertig: false, gekaempft: false
  };
  state.einheiten.push(e);
  state.naechsteNr += 1;
  return e;
}

// ---------- Wirkungen (Ergebnis 2014, Zwischenjahre) ----------
function ka_wirkungTexte(w) {
  const aus = [];
  if (w === null || typeof w !== 'object') return aus;
  const zahl = [['geld', 'Startgeld'], ['rekruten', 'Rekruten'], ['moral', 'Moral'], ['unterstuetzung', 'Unterstützung des Westens'],
    ['geheimPunkte', 'Geheimdienst-Punkte'], ['forschungPunkte', 'Forschungspunkte'], ['ruGeld', 'Russlands Startgeld']];
  for (const z of zahl) { if (typeof w[z[0]] === 'number' && w[z[0]] !== 0) aus.push(z[1] + ' ' + ka_vz(w[z[0]])); }
  const orte = [['befestigung', 'Befestigung'], ['flugabwehr', 'Flugabwehr']];
  for (const o of orte) {
    if (w[o[0]] && typeof w[o[0]] === 'object') for (const id of Object.keys(w[o[0]])) { if (ka_istReg(id)) aus.push(o[1] + ' ' + ka_name(id) + ' ' + ka_vz(w[o[0]][id])); }
  }
  if (w.fabriken && typeof w.fabriken === 'object') for (const id of Object.keys(w.fabriken)) { if (ka_istReg(id)) aus.push('Fabrik in ' + ka_name(id) + ' ' + ka_vz(w.fabriken[id])); }
  const einh = [['erfahrung', 'Erfahrung'], ['staerke', 'Stärke']];
  for (const x of einh) {
    if (!w[x[0]] || typeof w[x[0]] !== 'object') continue;
    for (const id of Object.keys(w[x[0]])) {
      if (id === 'alle') aus.push(x[1] + ' ' + ka_vz(w[x[0]][id]) + ' für alle Verbände');
      else if (ka_istReg(id)) aus.push(x[1] + ' ' + ka_vz(w[x[0]][id]) + ' für die Verbände in ' + ka_name(id));
    }
  }
  if (Array.isArray(w.einheiten)) for (const v of w.einheiten) {
    if (v && ka_istReg(v.region)) aus.push('Neuer Verband: ' + v.name + ' (' + ka_typName(v.typ) + ', Stärke ' + v.staerke + ') in ' + ka_name(v.region));
  }
  if (typeof w.einkommenProzent === 'number' && w.einkommenProzent !== 0) aus.push('Geld-Einkommen ' + ka_vz(w.einkommenProzent) + ' % für die ganze Partie');
  return aus;
}

// wendet eine Wirkung auf den laufenden (2022-)Spielstand an; summe sammelt die Zahlen
function ka_wendeAn(w, summe) {
  if (w === null || typeof w !== 'object' || !ka_laeuft()) return;
  const add = function (feld, d) { summe[feld] = ka_zahl(summe[feld], 0) + d; };
  for (const f of ['geld', 'rekruten', 'moral', 'unterstuetzung']) {
    if (typeof w[f] === 'number') { state.ua[f] = ka_zahl(state.ua[f], 0) + w[f]; add(f, w[f]); }
  }
  state.ua.moral = Math.max(0, Math.min(100, state.ua.moral));
  state.ua.unterstuetzung = Math.max(0, Math.min(100, state.ua.unterstuetzung));
  state.ua.geld = Math.max(0, state.ua.geld); state.ua.rekruten = Math.max(0, state.ua.rekruten);
  if (typeof w.ruGeld === 'number') { state.ru.geld = Math.max(0, ka_zahl(state.ru.geld, 0) + w.ruGeld); add('ruGeld', w.ruGeld); }
  if (typeof w.geheimPunkte === 'number') {
    add('geheimPunkte', w.geheimPunkte);
    if (state.geheim && typeof state.geheim.punkte === 'number') state.geheim.punkte = Math.max(0, state.geheim.punkte + w.geheimPunkte);
  }
  if (typeof w.forschungPunkte === 'number') {
    add('forschungPunkte', w.forschungPunkte);
    if (state.forschung && typeof state.forschung.punkte === 'number') state.forschung.punkte = Math.max(0, state.forschung.punkte + w.forschungPunkte);
  }
  const grenzen = { befestigung: REGELN.BEFESTIGUNG_MAX, flugabwehr: REGELN.FLUGABWEHR_MAX, fabriken: REGELN.FABRIK_MAX };
  for (const feld of Object.keys(grenzen)) {
    if (!w[feld] || typeof w[feld] !== 'object') continue;
    for (const id of Object.keys(w[feld])) {
      if (!ka_istReg(id) || !ka_hat(state.regionen, id) || state.regionen[id].kontrolle !== 'ua') continue;
      const r = state.regionen[id];
      r[feld] = Math.max(0, Math.min(grenzen[feld], ka_zahl(r[feld], 0) + Math.round(ka_zahl(w[feld][id], 0))));
    }
  }
  const einh = { erfahrung: REGELN.ERFAHRUNG_MAX, staerke: REGELN.STAERKE_MAX };
  for (const feld of Object.keys(einh)) {
    if (!w[feld] || typeof w[feld] !== 'object') continue;
    for (const ziel of Object.keys(w[feld])) {
      const d = Math.round(ka_zahl(w[feld][ziel], 0));
      for (const e of state.einheiten) {
        if (e.seite !== 'ua' || (ziel !== 'alle' && e.region !== ziel)) continue;
        e[feld] = Math.max(feld === 'staerke' ? 1 : 0, Math.min(einh[feld], ka_zahl(e[feld], 0) + d));
      }
    }
  }
  if (Array.isArray(w.einheiten)) for (const v of w.einheiten) ka_neueEinheit(v, 'ua');
  if (typeof w.einkommenProzent === 'number') add('einkommenProzent', w.einkommenProzent);
}

// ---------- Kampagne ----------
// Fortsetzung möglich, sobald eine Partie „Donbass 2014“ beendet ist (gleich mit welchem Ergebnis)
function kampagneMoeglich() {
  return ka_laeuft() && state.szenarioId === KAMPAGNE.start2014 && state.ergebnis !== null && typeof state.ergebnis === 'object'
    && ka_szenarioMitId('invasion2022') !== null;
}

// Entscheidungen der Zwischenjahre für die Anzeige
function kampagneEntscheidungen() {
  return ZWISCHENJAHRE.map(function (z) {
    return {
      id: z.id, jahr: z.jahr, titel: z.titel, text: z.text,
      optionen: z.optionen.map(function (o) { return { label: o.label, text: o.text, folgen: ka_wirkungTexte(o.wirkung) }; })
    };
  });
}

function ka_wahlOk(wahl) {
  if (!Array.isArray(wahl) || wahl.length !== ZWISCHENJAHRE.length) return false;
  for (let i = 0; i < wahl.length; i++) {
    if (wahl[i] !== 0 && wahl[i] !== 1) return false;
    if (!ZWISCHENJAHRE[i].optionen[wahl[i]]) return false;
  }
  return true;
}

// Plan der Boni aus dem beendeten Spiel 2014 und der Wahl: [{ quelle, wirkung }] (liest nur)
function ka_plan(wahl) {
  const plan = [];
  const erg = state.ergebnis || {};
  const e = ka_hat(KAMPAGNE.ergebnis, erg.stufe) ? KAMPAGNE.ergebnis[erg.stufe] : KAMPAGNE.ergebnis.verloren;
  plan.push({ quelle: '2014: ' + e.text, wirkung: e.wirkung });
  const gewonnen = (state.zaehler && typeof state.zaehler.gefechteGewonnen === 'number') ? state.zaehler.gefechteGewonnen : 0;
  if (gewonnen >= KAMPAGNE.gefechteFuerErfahrung) {
    const w = { erfahrung: {} }; w.erfahrung[KAMPAGNE.ostRegion] = 1;
    plan.push({ quelle: '2014: ' + gewonnen + ' Gefechte gewonnen', wirkung: w });
  }
  const ruecklage = Math.min(KAMPAGNE.ruecklageMax, Math.round(ka_zahl(state.ua && state.ua.geld, 0) * KAMPAGNE.ruecklageAnteil));
  if (ruecklage > 0) plan.push({ quelle: '2014: Rücklage aus gutem Haushalten', wirkung: { geld: ruecklage } });
  for (let i = 0; i < ZWISCHENJAHRE.length; i++) {
    const z = ZWISCHENJAHRE[i], o = z.optionen[wahl[i]];
    plan.push({ quelle: z.jahr + ' ' + z.titel + ': ' + o.label, wirkung: o.wirkung });
  }
  return plan;
}

// Vorschau der Boni ohne Start: { ok, text, liste:[{quelle,text}] }
function ka_boniBerechnen(wahl) {
  if (!kampagneMoeglich()) return { ok: false, text: 'Die Kampagne geht erst nach dem Ende von „Donbass 2014“ weiter.', liste: [] };
  if (!ka_wahlOk(wahl)) return { ok: false, text: 'Bitte für jedes der ' + ZWISCHENJAHRE.length + ' Jahre eine Entscheidung treffen.', liste: [] };
  const liste = [];
  for (const p of ka_plan(wahl)) for (const t of ka_wirkungTexte(p.wirkung)) liste.push({ quelle: p.quelle, text: t });
  return { ok: true, text: liste.length + ' Folgen für den Start 2022.', liste: liste };
}

// Startet „Invasion 2022“ (lang = true: „Invasion 2022 – bis heute“) mit den Boni. Liefert { ok, text, liste }
function kampagneStarte2022(wahl, lang) {
  const vorschau = ka_boniBerechnen(wahl);
  if (!vorschau.ok) return vorschau;
  const plan = ka_plan(wahl);
  const erg = state.ergebnis;
  const ergebnis2014 = { stufe: String(erg.stufe), titel: String(erg.titel), regionen: typeof anzahlUaRegionen === 'function' ? anzahlUaRegionen() : 0,
    punkte: ka_zahl(erg.punkte, 0), note: typeof erg.note === 'string' ? erg.note : '' };
  const schwierigkeit = state.schwierigkeit;
  const seed = ((ka_zahl(state.rng, 0) ^ 0x9E3779B9) >>> 0);
  const szId = (lang === true && ka_szenarioMitId(KAMPAGNE.lang.id) !== null) ? KAMPAGNE.lang.id : 'invasion2022';
  if (typeof neuesSpiel !== 'function' || !neuesSpiel(szId, schwierigkeit, seed)) return { ok: false, text: 'Das Szenario 2022 ließ sich nicht starten.', liste: [] };
  // ruft der Kern die Ausbau-Inits (noch) nicht auf, holen wir das nach
  if ((state.kampagne === null || typeof state.kampagne !== 'object') && typeof ausbauRufe === 'function') ausbauRufe('init');
  const k = ka_sicher();
  const summe = {};
  for (const p of plan) ka_wendeAn(p.wirkung, summe);
  k.aus2014 = true;
  k.ergebnis2014 = ergebnis2014;
  k.wahl = wahl.slice();
  k.boni = { liste: vorschau.liste, einkommenProzent: ka_zahl(summe.einkommenProzent, 0), summe: summe };
  ka_log('system', 'Kampagne: Acht Jahre nach 2014 beginnt der große Angriff. ' + vorschau.liste.length + ' Folgen deiner Entscheidungen wirken jetzt.');
  if (typeof clampAll === 'function') clampAll();
  if (typeof autosave === 'function') { try { autosave(); } catch (f) { /* Speichern ist optional */ } }
  return { ok: true, text: 'Die Kampagne geht weiter: Februar 2022.', liste: vorschau.liste };
}

// ---------- Verlauf (feste Wendepunkte eines Szenarios) ----------
function ka_verlaufAnwenden(schritt) {
  const w = schritt.wirkung || {};
  if (w.ua && typeof w.ua === 'object') {
    for (const f of ['geld', 'rekruten', 'moral', 'unterstuetzung']) {
      if (typeof w.ua[f] === 'number') state.ua[f] = ka_zahl(state.ua[f], 0) + w.ua[f];
    }
    state.ua.moral = Math.max(0, Math.min(100, state.ua.moral));
    state.ua.unterstuetzung = Math.max(0, Math.min(100, state.ua.unterstuetzung));
  }
  if (typeof w.sanktionen === 'number') state.ru.sanktionenRest = Math.max(ka_zahl(state.ru.sanktionenRest, 0), w.sanktionen);
  if (typeof w.waffenruhe === 'number') state.kampagne.waffenruheRest = Math.max(ka_zahl(state.kampagne.waffenruheRest, 0), w.waffenruhe);
  if (Array.isArray(w.einheiten)) for (const v of w.einheiten) { if (v && (v.seite === 'ua' || v.seite === 'ru')) ka_neueEinheit(v, v.seite); }
  // Rückschlag: nur wenn die Ukraine die Region hält (Stärke je Verband, mindestens 1; Befestigung)
  const vl = w.verlust;
  if (vl && typeof vl === 'object' && ka_istReg(vl.region) && state.regionen[vl.region].kontrolle === 'ua') {
    for (const e of state.einheiten) {
      if (e.seite === 'ua' && e.region === vl.region) e.staerke = Math.max(1, e.staerke - Math.round(ka_zahl(vl.staerke, 0)));
    }
    const r = state.regionen[vl.region];
    r.befestigung = Math.max(0, ka_zahl(r.befestigung, 0) - Math.round(ka_zahl(vl.befestigung, 0)));
  }
}

function ka_rundenbeginn() {
  const k = ka_sicher();
  const sz = ka_sz();
  if (!k || !sz || !Array.isArray(sz.verlauf)) return;
  const jetzt = ka_monat(state.runde);
  for (const s of sz.verlauf) {
    if (!s || typeof s.monat !== 'string' || s.monat > jetzt || k.verlaufErledigt.indexOf(s.monat) !== -1) continue;
    k.verlaufErledigt.push(s.monat);
    ka_verlaufAnwenden(s);
    k.meldungen.push({ runde: state.runde, text: String(s.text) });
    ka_log('ereignis', String(s.text));
  }
}

function ka_rundenende() {
  const k = ka_sicher();
  if (k && k.waffenruheRest > 0) k.waffenruheRest -= 1;
}

// ---------- Andockstellen ----------
AUSBAU.init.push(function () { if (ka_laeuft()) state.kampagne = ka_leer(); });
AUSBAU.rundenbeginn.push(ka_rundenbeginn);
AUSBAU.rundenende.push(ka_rundenende);

AUSBAU.faktor.push(function (art, k) {
  if (art !== 'angriff' || !k || !ka_istReg(k.ziel)) return null;
  const ab = ka_regelAb();
  if (k.seite === 'ua' && ka_istSperrgebiet(k.ziel)) {
    return { faktor: KAMPAGNE.sperrFaktor, text: ka_name(k.ziel) + ' ist Sperrgebiet: hier wird in diesem Szenario nicht gekämpft' };
  }
  if (k.seite === 'ru' && ab && Array.isArray(ab.kampfgebiet) && typeof ab.angriffAusserhalb === 'number' && ab.kampfgebiet.indexOf(k.ziel) === -1) {
    return { faktor: ab.angriffAusserhalb, text: 'Kein offener Angriff außerhalb des Donbass' };
  }
  return null;
});

AUSBAU.wert.push(function (name, seite, wert) {
  if (!ka_laeuft() || typeof wert !== 'number') return undefined;
  const ab = ka_regelAb();
  if (name === 'geld' && seite === 'ua') {
    const p = (state.kampagne && state.kampagne.boni) ? ka_zahl(state.kampagne.boni.einkommenProzent, 0) : 0;
    let w = wert;
    if (p !== 0) w = Math.round(w * (1 + p / 100));
    return w;
  }
  if (!ab) {
    if (name === 'kiSchwelle' && state.kampagne && state.kampagne.waffenruheRest > 0) return wert + KAMPAGNE.waffenruheSchwelle;
    return undefined;
  }
  if (name === 'geld' && seite === 'ru' && typeof ab.ruGeldFaktor === 'number') return Math.round(wert * ab.ruGeldFaktor);
  if (name === 'rekruten' && seite === 'ru' && typeof ab.ruRekrutenFaktor === 'number') return Math.round(wert * ab.ruRekrutenFaktor);
  if (name === 'raketen' && typeof ab.raketen === 'number') return ab.raketen;
  if (name === 'kosten:befestigen' && typeof ab.befestigenGeld === 'number') return ab.befestigenGeld;
  if (name === 'kiSchwelle' && state.kampagne && state.kampagne.waffenruheRest > 0) return wert + KAMPAGNE.waffenruheSchwelle;
  return undefined;
});

// ---------- Szenarien: lange Fassung anhängen, Reihenfolge ordnen ----------
(function ka_szenarienOrdnen() {
  if (typeof SZENARIEN === 'undefined' || !Array.isArray(SZENARIEN)) return;
  const basis = ka_szenarioMitId(KAMPAGNE.lang.basis);
  if (basis !== null && ka_szenarioMitId(KAMPAGNE.lang.id) === null) {
    const voll = ka_kopie(basis);
    const bis = String(KAMPAGNE.bis).split('-');
    const runden = (Number(bis[0]) - voll.startJahr) * 12 + (Number(bis[1]) - voll.startMonat) + 1;
    voll.id = KAMPAGNE.lang.id;
    voll.basis = KAMPAGNE.lang.basis;
    voll.name = KAMPAGNE.lang.name;
    voll.kurz = KAMPAGNE.lang.kurz;
    voll.beschreibung = String(voll.beschreibung) + KAMPAGNE.lang.zusatz;
    voll.rundenMax = Math.max(voll.rundenMax, runden);
    SZENARIEN.splice(SZENARIEN.indexOf(basis) + 1, 0, voll);
  }
  // Feste Reihenfolge überall (Startbildschirm, Standard von neuesSpiel): „Invasion 2022“ zuerst und vorgewählt,
  // dann die lange Fassung, „Donbass 2014“, „Gegenoffensive“; unbekannte Szenarien bleiben dahinter in ihrer Reihenfolge
  const reihe = [KAMPAGNE.lang.basis, KAMPAGNE.lang.id, KAMPAGNE.start2014, 'gegenoffensive'];
  const rang = function (sz) { const i = sz ? reihe.indexOf(sz.id) : -1; return i < 0 ? reihe.length : i; };
  const geordnet = SZENARIEN.map(function (sz, i) { return { sz: sz, i: i }; })
    .sort(function (a, b) { return (rang(a.sz) - rang(b.sz)) || (a.i - b.i); })
    .map(function (x) { return x.sz; });
  SZENARIEN.splice(0, SZENARIEN.length);
  for (const sz of geordnet) SZENARIEN.push(sz);
})();
