// ===== LOGIK: KI – Russland (Agent ki, Präfix ki_) =====
// Regeln nach BAUPLAN C6. Reine Logik: verändert nur state. Alle Spielzahlen aus REGELN, TYPEN, SCHWIERIGKEITEN.
// Die KI spielt nach denselben Regeln wie der Spieler: jede Einheit zieht ODER greift an, Stapelgrenze,
// Reichweiten, Auffüllen nur ohne Gefecht in dieser Runde, neue Einheiten nur über die Bauwarteschlange.
// Ablauf ki_zug(): 1. Verstärken (auffüllen, bestellen) · 2. Angriffe (nur bei Prognose V ≥ Schwelle) · 3. Verlegen.
// Festlegungen:
// - Ein Angriff kommt aus EINER Region; reicht das nicht, greifen Einheiten aus mehreren Nachbarregionen des Ziels
//   in EINEM Angriff an (Zangenangriff, wie beim Spieler). Ein zweiter Angriff aus einer anderen Region
//   nutzt den Flankenbonus, weil vor jedem Angriff neu gerechnet wird.
// - Sperrgebiet des Szenarios (dort darf die Ukraine nicht angreifen) gilt nicht als bedrohte Front.
// - Eroberte Regionen sollen gehalten werden: Die KI rückt mit genug Kräften ein und sichert nach.
// - Raketentreffer ändern die Moral nicht selbst: sie zählen rundenMerker.treffer hoch, die Wertung rechnet ab.
// - Bestellte Einheiten meldet die Wirtschaft bei der Lieferung im Lagebericht; die Bestellung steht nur im Log.

// Vorlieben der KI (keine Spielregeln)
const ki_param = {
  SOLL_V_FAKTOR: 1.2,      // Wunsch-Verhältnis = Durchbruch × Faktor; mehr Kräfte bringen keinen Vorteil
  ZIEL_ABFALL: 0.5,        // Wert einer Region je Schritt Entfernung zu einem Szenarioziel
  INDUSTRIE_WERT: 0.05,    // kleiner Zuschlag je Industriepunkt
  WERT_HEIMAT: 8,          // verlorenes eigenes Gebiet zurückholen
  MIN_ZIELWERT: 3,         // Regionen mit geringerem Zielwert greift die KI nicht an: sie verfolgt die Ziele des Szenarios und deren Umfeld
  STUFEN_ABSCHLAG: 0.2,    // je Gefechtsstufe unter „Durchbruch“ zählt ein Ziel weniger
  NACHSETZEN: 1.3,         // Bonus für ein in dieser Runde schon angegriffenes Ziel (Flanke)
  BLEIBE_FAKTOR: 1.5,      // Frontverbände wechseln nur zu deutlich wichtigeren Abschnitten
  HALT_BEDROHT: 2,         // so viele Einheiten bleiben in einer bedrohten Frontregion
  SOLL_BEDROHT: 2,         // gewünschte Besetzung einer bedrohten Frontregion
  SOLL_ZIEL: 3,            // gewünschte Besetzung einer bedrohten Region, die selbst Szenarioziel ist
  RESERVE_SATT: 0.3,       // Anziehung einer Frontregion, die schon genug Einheiten hat
  ABLOESEN: 1.3,           // eine Reserve löst einen Frontverband ab, wenn sie um diesen Faktor kampfstärker ist
  RUECKKEHR: 0.5,          // geschlagene Verteidiger zählen beim erwarteten Gegenstoß mit diesem Anteil
  HALTE_VERLUST: 0.85,     // Verteidigungskraft der Angreifer nach dem Gefecht (Verluste eingerechnet)
  MAX_ZANGE: 8,            // so viele Einheiten nimmt ein Zangenangriff höchstens
  RESERVE_LEER: 2,         // … und einer, in der niemand steht
  AUFFUELL_ANTEIL: 0.5,    // Anteil von Geld und Rekruten fürs Auffüllen, solange neue Einheiten möglich sind
  MISCHUNG: { inf: 0.45, pz: 0.3, art: 0.25 },
  NAME_AB: 51,             // Nummern neuer Verbände
  NAMEN: { inf: 'Armeegruppe', pz: 'Panzergruppe', art: 'Artilleriegruppe' },
  MAX_GRUPPE: 6,           // technische Grenzen gegen Endlosschleifen
  MAX_ANGRIFFE: 60,
  MAX_KAEUFE: 6,
  MAX_ZEILEN_ZUEGE: 4
};

// ---------- kleine Hilfen ----------
function ki_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && typeof schluessel === 'string' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function ki_zahl(wert, ersatz) {
  return (typeof wert === 'number' && isFinite(wert)) ? wert : ersatz;
}
function ki_bereit() {
  return state !== null && typeof state === 'object' && ki_hat(state, 'regionen') && Array.isArray(state.einheiten)
    && state.ru !== null && typeof state.ru === 'object';
}
function ki_istRegion(id) { return ki_hat(REGIONEN, id) && ki_hat(state.regionen, id); }
function ki_kontrolle(id) { return ki_istRegion(id) ? state.regionen[id].kontrolle : null; }
function ki_istRu(id) { return ki_kontrolle(id) === 'ru'; }
function ki_nachbarn(id) { return ki_hat(REGIONEN, id) ? REGIONEN[id].nachbarn.filter(ki_istRegion) : []; }
function ki_truppen(id, seite) {
  return state.einheiten.filter(function (e) {
    return e !== null && typeof e === 'object' && e.region === id && e.seite === seite && e.staerke > 0 && ki_hat(TYPEN, e.typ);
  });
}
function ki_anzahl(id) { return ki_truppen(id, 'ru').length; }
// einsatzbereite russische Einheiten in russisch kontrollierten Regionen
function ki_freie() {
  return state.einheiten.filter(function (e) {
    return e !== null && typeof e === 'object' && e.seite === 'ru' && e.fertig !== true && e.staerke > 0 && ki_hat(TYPEN, e.typ) && ki_istRu(e.region);
  });
}
function ki_beitragA(e) { return e.staerke * TYPEN[e.typ].angriff * (1 + REGELN.ERFAHRUNG_BONUS * ki_zahl(e.erfahrung, 0)); }
function ki_beitragD(e) { return e.staerke * TYPEN[e.typ].verteidigung * (1 + REGELN.ERFAHRUNG_BONUS * ki_zahl(e.erfahrung, 0)); }

// Ortsangaben in ganzen Sätzen („von der Krim“, „nach Belgorod“)
function ki_ort(id, fall) {
  const name = ki_hat(REGIONEN, id) ? REGIONEN[id].name : 'unbekannt';
  if (id === 'krim') {
    if (fall === 'von') return 'von der Krim';
    if (fall === 'nach' || fall === 'auf') return 'auf die Krim';
    if (fall === 'in') return 'auf der Krim';
    return 'die Krim';
  }
  if (fall === 'von') return 'von ' + name;
  if (fall === 'nach') return 'nach ' + name;
  if (fall === 'auf') return 'auf ' + name;
  if (fall === 'in') return 'in ' + name;
  return name;
}

// Reicht einen Wert durch die Ausbau-Module (ausbau.js)
function ki_ausbau(name, seite, wert) {
  if (typeof ausbauWert !== 'function') return wert;
  let w = wert;
  try { w = ausbauWert(name, seite, wert); } catch (fehler) { w = wert; }
  return (typeof w === 'number' && isFinite(w)) ? w : wert;
}
// Zahl aus regelAb des laufenden Szenarios (z. B. kiSchwelleFaktor, kiZangeFaktor) oder Ersatz
function ki_regelAb(name, ersatz) {
  let sz = null;
  for (const s of SZENARIEN) { if (s && s.id === state.szenarioId) sz = s; }
  let ab = (sz !== null && sz.regelAb !== null && typeof sz.regelAb === 'object') ? sz.regelAb : null;
  if (typeof regelAbFuerStufe === 'function') ab = regelAbFuerStufe(ab);
  return (ab !== null && ki_hat(ab, name)) ? ki_zahl(ab[name], ersatz) : ersatz;
}
// Angriffsschwelle der laufenden Schwierigkeit (Szenario und Ausbau-Module können sie verschieben)
function ki_schwelle() {
  const s = ki_hat(SCHWIERIGKEITEN, state.schwierigkeit) ? SCHWIERIGKEITEN[state.schwierigkeit] : SCHWIERIGKEITEN.normal;
  return Math.max(1, ki_ausbau('kiSchwelle', 'ru', ki_zahl(s.kiSchwelle, 1.25) * ki_regelAb('kiSchwelleFaktor', 1)));   // nie unter 1: kein Angriff mit erwartetem Patt
}
// Zangen-Bereitschaft der laufenden Schwierigkeit: Mindest-Verhältnis für einen Zangenangriff (0 = nie)
function ki_zangeAb() {
  const s = ki_hat(SCHWIERIGKEITEN, state.schwierigkeit) ? SCHWIERIGKEITEN[state.schwierigkeit] : SCHWIERIGKEITEN.normal;
  return Math.max(0, ki_zahl(s.kiZange, 0) * ki_regelAb('kiZangeFaktor', 1));
}
// Mindest-Verhältnis für Angriffe auf kaum verteidigte Regionen abseits der Szenarioziele (0 = nie)
function ki_schwachAb() {
  const s = ki_hat(SCHWIERIGKEITEN, state.schwierigkeit) ? SCHWIERIGKEITEN[state.schwierigkeit] : SCHWIERIGKEITEN.normal;
  return Math.max(0, ki_zahl(s.kiSchwach, 0));
}
// … und so viele Einheiten nimmt ein Zangenangriff auf dieser Stufe höchstens
function ki_zangeMax() {
  const s = ki_hat(SCHWIERIGKEITEN, state.schwierigkeit) ? SCHWIERIGKEITEN[state.schwierigkeit] : SCHWIERIGKEITEN.normal;
  return Math.max(2, Math.min(ki_param.MAX_ZANGE, Math.floor(ki_regelAb('kiZangeMax', ki_zahl(s.kiZangeMax, ki_param.MAX_ZANGE)))));
}
// Gefechtsstufen, höchste Schwelle zuerst
function ki_stufen() {
  return REGELN.STUFEN.slice().sort(function (a, b) { return b.ab - a.ab; });
}

// Szenarioziele: { regionId: gewicht }
function ki_gewichte() {
  const aus = {};
  let sz = null;
  for (const s of SZENARIEN) { if (s && s.id === state.szenarioId) sz = s; }
  const liste = (sz !== null && Array.isArray(sz.ziele)) ? sz.ziele : [];
  for (const z of liste) {
    if (z === null || typeof z !== 'object' || !ki_istRegion(z.region)) continue;
    const g = ki_zahl(z.gewicht, 0);
    if (g > 0) aus[z.region] = g;
  }
  return aus;
}

// Breitensuche: Schritte von den Startregionen zu allen erreichbaren Regionen (erlaubt = Filter oder null)
function ki_abstaende(start, erlaubt) {
  const d = {};
  let ring = [];
  for (const id of start) { if (ki_istRegion(id) && !ki_hat(d, id)) { d[id] = 0; ring.push(id); } }
  while (ring.length > 0) {
    const weiter = [];
    for (const id of ring) {
      for (const n of ki_nachbarn(id)) {
        if (ki_hat(d, n) || (erlaubt && !erlaubt(n))) continue;
        d[n] = d[id] + 1;
        weiter.push(n);
      }
    }
    ring = weiter;
  }
  return d;
}

// Wert jeder Region als Angriffsziel: Szenarioziele voll, ihr Umfeld abgestuft, besetztes eigenes Gebiet hoch
function ki_zielwerte(gewichte) {
  const werte = {};
  for (const id of REGION_IDS) werte[id] = 1 + REGIONEN[id].industrie * ki_param.INDUSTRIE_WERT;
  for (const z of REGION_IDS) {
    if (!ki_hat(gewichte, z) || ki_kontrolle(z) !== 'ua') continue;
    const d = ki_abstaende([z], null);
    for (const id of REGION_IDS) {
      if (!ki_hat(d, id)) continue;
      const w = gewichte[z] * Math.pow(ki_param.ZIEL_ABFALL, d[id]);
      if (w > werte[id]) werte[id] = w;
    }
  }
  for (const id of REGION_IDS) {
    if (REGIONEN[id].land !== 'ua' && ki_kontrolle(id) === 'ua' && werte[id] < ki_param.WERT_HEIMAT) werte[id] = ki_param.WERT_HEIMAT;
  }
  return werte;
}

// Sperrgebiet des Szenarios: dort darf die Ukraine nicht angreifen
function ki_sperr(id) {
  let sz = null;
  for (const s of SZENARIEN) { if (s && s.id === state.szenarioId) sz = s; }
  return sz !== null && Array.isArray(sz.sperrgebiet) && sz.sperrgebiet.indexOf(id) >= 0;
}

// Stärkster möglicher ukrainischer Angriff auf eine Region aus EINER Nachbarregion (ohne = diese Region nicht mitzählen)
function ki_bedrohung(id, ohne) {
  if (ki_sperr(id)) return 0;                                     // Sperrgebiet ist nie bedroht
  let hoechste = 0;
  for (const n of ki_nachbarn(id)) {
    if (n === ohne || ki_kontrolle(n) !== 'ua') continue;
    let summe = 0;
    for (const e of ki_truppen(n, 'ua')) summe += ki_beitragA(e);
    if (summe > hoechste) hoechste = summe;
  }
  return hoechste;
}

// Lage aller russisch kontrollierten Frontregionen: { id: { wert, bedrohung, soll, halt } }
function ki_lage(werte, gewichte) {
  const lage = {};
  for (const id of REGION_IDS) {
    if (!ki_istRu(id)) continue;
    let front = false, wert = 0, stoss = false;
    for (const n of ki_nachbarn(id)) {
      if (ki_kontrolle(n) !== 'ua') continue;
      front = true;
      if (werte[n] > wert) wert = werte[n];
      if (ki_hat(gewichte, n) || REGIONEN[n].land !== 'ua') stoss = true;   // direkt neben einem Ziel
    }
    if (!front) continue;
    const bedrohung = ki_bedrohung(id, null);
    const selbstZiel = ki_hat(gewichte, id);
    if (selbstZiel && bedrohung > 0 && gewichte[id] > wert) wert = gewichte[id];
    let soll = 1;
    if (stoss) soll = REGELN.STAPEL_MAX;
    else if (bedrohung > 0) soll = selbstZiel ? ki_param.SOLL_ZIEL : ki_param.SOLL_BEDROHT;
    lage[id] = {
      wert: wert, bedrohung: bedrohung,
      soll: Math.min(REGELN.STAPEL_MAX, soll),
      halt: bedrohung > 0 ? Math.min(REGELN.STAPEL_MAX, ki_param.HALT_BEDROHT) : 1
    };
  }
  return lage;
}

// Darf die Einheit ihre Region verlassen, ohne eine Frontregion zu entblößen?
function ki_darfWeg(e, lage) {
  if (!ki_hat(lage, e.region)) return true;                       // Hinterland
  return ki_anzahl(e.region) - 1 >= lage[e.region].halt;
}

// Regionen, die die Einheit in diesem Zug erreichen kann: nur durch und in russisch kontrollierte Regionen,
// innerhalb der Reichweite ihres Typs, Ziel mit freiem Platz. Rückgabe { id: schritte }
function ki_erreichbar(e, ohnePlatz) {
  const aus = {};
  if (!ki_hat(TYPEN, e.typ) || !ki_istRu(e.region)) return aus;
  const weite = Math.max(0, Math.floor(ki_zahl(TYPEN[e.typ].reichweite, 1)));
  const d = {};
  d[e.region] = 0;
  let ring = [e.region];
  for (let schritt = 1; schritt <= weite && ring.length > 0; schritt++) {
    const weiter = [];
    for (const id of ring) {
      for (const n of ki_nachbarn(id)) {
        if (ki_hat(d, n) || !ki_istRu(n)) continue;
        d[n] = schritt;
        weiter.push(n);
        if (ohnePlatz === true || ki_anzahl(n) < REGELN.STAPEL_MAX) aus[n] = schritt;
      }
    }
    ring = weiter;
  }
  return aus;
}

// ---------- Meldungen ----------
// Schritt in den laufenden Lagebericht (nur wenn er zu dieser Runde gehört)
function ki_schritt(schritt) {
  const b = state.bericht;
  if (b === null || typeof b !== 'object' || b.runde !== state.runde || !Array.isArray(b.schritte)) return;
  if (b.schritte.indexOf(schritt) < 0) b.schritte.push(schritt);
}
// Satz in Lagebericht und Log; art aus Sicht des Spielers: 'gut' | 'schlecht' | 'neutral'
function ki_zeile(text, art) {
  if (typeof text !== 'string' || text === '') return;
  const b = state.bericht;
  if (b !== null && typeof b === 'object' && b.runde === state.runde && Array.isArray(b.zeilen)) b.zeilen.push({ art: art, text: text });
  if (typeof logge === 'function') logge('gegner', text);
}

// ---------- Raketen ----------
// Je Runde 1–2 Angriffe auf ukrainisch kontrollierte Regionen, gewichtet nach Industrie. Rückgabe: Liste der Schritte.
function ki_raketen() {
  const schritte = [];
  if (!ki_bereit()) return schritte;
  const ziele = REGION_IDS.filter(function (id) { return ki_kontrolle(id) === 'ua'; });
  const wurfAnzahl = rngGanz(REGELN.RAKETEN_MIN, REGELN.RAKETEN_MAX);
  const anzahl = Math.min(ziele.length, Math.max(0, Math.round(ki_ausbau('raketen', 'ru', wurfAnzahl))));
  for (let i = 0; i < anzahl && ziele.length > 0; i++) {
    // gewichtete Wahl nach wirksamer Industrie; jede Region höchstens einmal je Runde
    const gewichte = ziele.map(function (id) {
      const r = state.regionen[id];
      return Math.max(0, REGIONEN[id].industrie + ki_zahl(r.fabriken, 0) - ki_zahl(r.schaden, 0));
    });
    let summe = 0;
    for (const g of gewichte) summe += g;
    let stelle = 0;
    if (summe > 0) {
      let wurf = rngNaechste() * summe;
      for (stelle = 0; stelle < ziele.length - 1; stelle++) {
        wurf -= gewichte[stelle];
        if (wurf < 0) break;
      }
    } else {
      stelle = Math.min(ziele.length - 1, Math.floor(rngNaechste() * ziele.length));
    }
    const ziel = ziele.splice(stelle, 1)[0];
    const r = state.regionen[ziel];
    const abwehr = Math.max(0, Math.min(REGELN.FLUGABWEHR_MAX, Math.floor(ki_zahl(r.flugabwehr, 0))));
    const chance = Math.max(0, Math.min(100, ki_ausbau('abfang', 'ua', abwehr * REGELN.FLUGABWEHR_CHANCE)));
    const abgefangen = chance > 0 && rngChance(chance);
    let text;
    if (abgefangen) {
      text = 'Raketenangriff ' + ki_ort(ziel, 'auf') + ': Die Flugabwehr fängt ihn ab.';
    } else {
      r.schaden = Math.max(0, Math.floor(ki_zahl(r.schaden, 0))) + 1;
      r.schadenRest = REGELN.SCHADEN_DAUER;
      let m = state.rundenMerker;
      if (m === null || typeof m !== 'object') { m = { verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 }; state.rundenMerker = m; }
      m.treffer = Math.max(0, ki_zahl(m.treffer, 0)) + 1;
      text = 'Raketenangriff ' + ki_ort(ziel, 'auf') + ': Infrastruktur getroffen, Industrie −1 für ' + REGELN.SCHADEN_DAUER + ' Runden.';
    }
    const schritt = { typ: 'rakete', ziel: ziel, abgefangen: abgefangen, text: text };
    ki_schritt(schritt);
    ki_zeile(text, abgefangen ? 'gut' : 'schlecht');
    schritte.push(schritt);
  }
  return schritte;
}

// ---------- 1. Verstärken ----------
// Füllt Einheiten auf (Front zuerst, erfahrene zuerst), höchstens bis zu den Grenzen. merk: { regionId: punkte }
function ki_fuelleAuf(geldGrenze, rekrutenGrenze, lage, merk) {
  const kG = REGELN.AUFFUELLEN_GELD, kR = REGELN.AUFFUELLEN_REKRUTEN;
  const ru = state.ru;
  let geld = Math.min(geldGrenze, ki_zahl(ru.geld, 0)), rekruten = Math.min(rekrutenGrenze, ki_zahl(ru.rekruten, 0));
  const liste = state.einheiten.filter(function (e) {
    return e !== null && typeof e === 'object' && e.seite === 'ru' && e.gekaempft !== true && ki_hat(TYPEN, e.typ)
      && e.staerke > 0 && e.staerke < REGELN.STAERKE_MAX && ki_istRu(e.region);
  });
  liste.sort(function (a, b) {
    const fa = ki_hat(lage, a.region) ? 1 : 0, fb = ki_hat(lage, b.region) ? 1 : 0;
    if (fa !== fb) return fb - fa;
    if (a.erfahrung !== b.erfahrung) return b.erfahrung - a.erfahrung;
    const wa = fa ? lage[a.region].wert : 0, wb = fb ? lage[b.region].wert : 0;
    if (wa !== wb) return wb - wa;
    return a.staerke - b.staerke;
  });
  let gesamt = 0;
  for (const e of liste) {
    let punkte = REGELN.STAERKE_MAX - Math.floor(e.staerke);
    if (kG > 0) punkte = Math.min(punkte, Math.floor(geld / kG));
    if (kR > 0) punkte = Math.min(punkte, Math.floor(rekruten / kR));
    if (punkte <= 0) continue;
    e.staerke = Math.floor(e.staerke) + punkte;
    geld -= punkte * kG; rekruten -= punkte * kR;
    ru.geld -= punkte * kG; ru.rekruten -= punkte * kR;
    merk[e.region] = (ki_hat(merk, e.region) ? merk[e.region] : 0) + punkte;
    gesamt += punkte;
  }
  return gesamt;
}

// laufende Bestellungen russischer Einheiten für eine Region
function ki_bestellt(id) {
  let n = 0;
  if (Array.isArray(state.bau)) {
    for (const b of state.bau) { if (b && b.seite === 'ru' && b.art === 'einheit' && b.region === id) n += 1; }
  }
  return n;
}

// Beste Region für eine neue Einheit: russisch kontrolliert, Land ru, Platz frei; möglichst nah an einer wichtigen Front
function ki_aufstellOrt(lage) {
  let beste = null, besteNote = -1;
  const fronten = REGION_IDS.filter(function (id) { return ki_hat(lage, id); });
  for (const id of REGION_IDS) {
    if (REGIONEN[id].land !== 'ru' || !ki_istRu(id)) continue;
    if (ki_anzahl(id) + ki_bestellt(id) >= REGELN.STAPEL_MAX) continue;
    const d = ki_abstaende([id], ki_istRu);
    let note = 0;
    for (const f of fronten) {
      if (!ki_hat(d, f)) continue;
      const da = ki_anzahl(f) + ki_bestellt(f);
      const faktor = da < lage[f].soll ? 1 : ki_param.RESERVE_SATT;
      const n = lage[f].wert * faktor / (1 + d[f]);
      if (n > note) note = n;
    }
    if (note > besteNote) { besteNote = note; beste = id; }
  }
  return beste;
}

// Welcher Typ fehlt am meisten (gemessen an der Wunschmischung) und ist bezahlbar?
function ki_wunschTyp() {
  const zahl = {};
  let gesamt = 0;
  for (const t of Object.keys(TYPEN)) zahl[t] = 0;
  for (const e of state.einheiten) { if (e && e.seite === 'ru' && ki_hat(zahl, e.typ)) { zahl[e.typ] += 1; gesamt += 1; } }
  if (Array.isArray(state.bau)) {
    for (const b of state.bau) { if (b && b.seite === 'ru' && b.art === 'einheit' && ki_hat(zahl, b.typ)) { zahl[b.typ] += 1; gesamt += 1; } }
  }
  let bester = null, groessteLuecke = 0;
  for (const t of Object.keys(TYPEN)) {
    if (ki_zahl(state.ru.geld, 0) < TYPEN[t].geld || ki_zahl(state.ru.rekruten, 0) < TYPEN[t].rekruten) continue;
    const soll = ki_hat(ki_param.MISCHUNG, t) ? ki_param.MISCHUNG[t] : 0;
    const luecke = soll - (gesamt > 0 ? zahl[t] / gesamt : 0);
    if (bester === null || luecke > groessteLuecke) { bester = t; groessteLuecke = luecke; }
  }
  return bester;
}

// Freier Name für einen neuen Verband
function ki_neuerName(typ) {
  const wort = ki_hat(ki_param.NAMEN, typ) ? ki_param.NAMEN[typ] : 'Verband';
  const belegt = {};
  for (const e of state.einheiten) { if (e && typeof e.name === 'string') belegt[e.name] = true; }
  if (Array.isArray(state.bau)) { for (const b of state.bau) { if (b && typeof b.name === 'string') belegt[b.name] = true; } }
  let nr = ki_param.NAME_AB;
  while (ki_hat(belegt, nr + '. ' + wort)) nr += 1;
  return nr + '. ' + wort;
}

function ki_verstaerken(aus) {
  const ru = state.ru;
  ru.geld = Math.max(0, Math.floor(ki_zahl(ru.geld, 0)));
  ru.rekruten = Math.max(0, Math.floor(ki_zahl(ru.rekruten, 0)));
  if (!Array.isArray(state.bau)) state.bau = [];
  const gewichte = ki_gewichte();
  const lage = ki_lage(ki_zielwerte(gewichte), gewichte);
  const merk = {};
  // a) auffüllen – solange neue Einheiten möglich sind, nur mit einem Teil der Mittel
  const kaufMoeglich = ki_aufstellOrt(lage) !== null;
  const anteil = kaufMoeglich ? ki_param.AUFFUELL_ANTEIL : 1;
  ki_fuelleAuf(Math.floor(ru.geld * anteil), Math.floor(ru.rekruten * anteil), lage, merk);
  // b) neue Einheiten bestellen (kommen über die Bauwarteschlange, wie beim Spieler)
  for (let i = 0; i < ki_param.MAX_KAEUFE; i++) {
    const typ = ki_wunschTyp();
    if (typ === null) break;
    const ort = ki_aufstellOrt(lage);
    if (ort === null) break;
    ru.geld -= TYPEN[typ].geld;
    ru.rekruten -= TYPEN[typ].rekruten;
    state.bau.push({ seite: 'ru', art: 'einheit', typ: typ, region: ort, fertigRunde: state.runde + TYPEN[typ].bauzeit, name: ki_neuerName(typ) });
    if (typeof logge === 'function') logge('gegner', 'Russland beginnt ' + ki_ort(ort, 'in') + ' mit der Aufstellung einer neuen Einheit (' + TYPEN[typ].name + ').');
    aus.bestellt += 1;
  }
  // c) mit dem Rest weiter auffüllen
  ki_fuelleAuf(ru.geld, ru.rekruten, lage, merk);
  // Meldung: ein Schritt je Region, ein gemeinsamer Satz
  const teile = [];
  for (const id of REGION_IDS) {
    if (!ki_hat(merk, id)) continue;
    aus.aufgefuellt += merk[id];
    ki_schritt({ typ: 'verstaerkung', seite: 'ru', region: id, text: 'Russland füllt seine Verbände ' + ki_ort(id, 'in') + ' auf (Stärke +' + merk[id] + ').' });
    teile.push(REGIONEN[id].name + ' +' + merk[id]);
  }
  if (teile.length > 0) ki_zeile('Russland füllt Verbände auf: ' + teile.join(', ') + '.', 'neutral');
}

// ---------- 2. Angriffe ----------
// Niedrigste Schwelle, ab der ein Angriff die Region erobert („Sieg“)
function ki_siegAb() {
  let ab = null;
  for (const s of REGELN.STUFEN) { if (s.erobert === true && (ab === null || s.ab < ab)) ab = s.ab; }
  return ab === null ? 1.3 : ab;
}
// Kraft, mit der die Ukraine eine gerade eroberte Region im nächsten Zug zurückholen könnte:
// alle Nachbarregionen zugleich (Zange), dazu anteilig die geschlagenen Verteidiger
function ki_gegenstoss(ziel) {
  if (ki_sperr(ziel)) return 0;
  let summe = 0, quellen = 0;
  for (const n of ki_nachbarn(ziel)) {
    if (ki_kontrolle(n) !== 'ua') continue;
    let s = 0;
    for (const e of ki_truppen(n, 'ua')) s += ki_beitragA(e);
    if (s > 0) { summe += s; quellen += 1; }
  }
  if (ki_kontrolle(ziel) === 'ua') {
    for (const e of ki_truppen(ziel, 'ua')) summe += ki_beitragA(e) * ki_param.RUECKKEHR;
  }
  return summe * (quellen >= 2 ? REGELN.FLANKE : 1);
}
// Verteidigungswert, mit dem die genannten Einheiten das Ziel nach dem Einrücken halten (ohne Befestigung)
function ki_haltewert(einheiten, ziel, abzug) {
  const teile = einheiten.map(ki_beitragD).sort(function (a, b) { return b - a; }).slice(0, REGELN.STAPEL_MAX);
  let summe = 0;
  for (const t of teile) summe += t;
  const gel = ki_hat(GELAENDE, REGIONEN[ziel].gelaende) ? ki_zahl(GELAENDE[REGIONEN[ziel].gelaende].faktor, 1) : 1;
  return Math.max(summe * abzug, REGELN.GARNISON) * gel;
}
// Verhältnis erwarteter Gegenstoß / Haltewert: unter der Sieg-Schwelle gilt das Ziel als zu halten
function ki_halteV(einheiten, ziel, stoss) {
  return stoss / Math.max(0.1, ki_haltewert(einheiten, ziel, ki_param.HALTE_VERLUST));
}
// Kaum verteidigt: Die Verteidiger bringen nicht mehr auf die Waage als der Heimatschutz
function ki_schwach(ziel) {
  let summe = 0;
  for (const e of ki_truppen(ziel, 'ua')) summe += ki_beitragD(e);
  return summe <= REGELN.GARNISON;
}

// Kann nach dem Angriff eine andere freie Einheit in die geräumte Region nachrücken?
function ki_reserveFuer(von, gruppe, lage) {
  for (const e of ki_freie()) {
    if (e.region === von || gruppe.indexOf(e) >= 0) continue;
    if (!ki_darfWeg(e, lage)) continue;
    if (ki_hat(ki_erreichbar(e, true), von)) return true;
  }
  return false;
}

// Bester Angriff aus einer Region auf ein Ziel oder null. Jede Gruppe muss die Schwelle erreichen.
function ki_planeAngriff(von, ziel, frei, schwelle, werte, lage, gewichte) {
  const alle = ki_anzahl(von);
  const wahl = frei.slice(0, ki_param.MAX_GRUPPE);
  const stufen = ki_stufen();
  const sollV = stufen[0].ab * ki_param.SOLL_V_FAKTOR;
  // bleibt die Herkunft nach einer Eroberung Front und steht dort ein Gegner bereit, soll jemand zurückbleiben
  const bedroht = ki_bedrohung(von, ziel) > 0;
  const hauptziel = ki_hat(gewichte, ziel) || REGIONEN[ziel].land !== 'ua';
  const stoss = ki_gegenstoss(ziel), siegAb = ki_siegAb();
  let sparsam = null, staerkste = null, alleMann = null;
  for (let maske = 1; maske < (1 << wahl.length); maske++) {
    const gruppe = wahl.filter(function (e, i) { return ((maske >> i) & 1) === 1; });
    const p = gefechtPrognose(gruppe.map(function (e) { return e.id; }), ziel);
    if (p === null || typeof p !== 'object' || !(p.V >= schwelle)) continue;
    let kraft = 0;
    for (const e of gruppe) kraft += ki_beitragA(e);
    const halteV = ki_halteV(gruppe, ziel, stoss);
    const k = { von: von, ziel: ziel, einheiten: gruppe, V: p.V, kraft: kraft, note: 0, halteV: halteV, haltbar: halteV < siegAb };
    if (bedroht && gruppe.length === alle) { alleMann = k; continue; }
    if (staerkste === null || (k.haltbar && !staerkste.haltbar) || (k.haltbar === staerkste.haltbar && k.V > staerkste.V)) staerkste = k;
    if (k.V >= sollV && k.haltbar && (sparsam === null || k.kraft < sparsam.kraft)) sparsam = k;
  }
  // Szenarioziele mit voller Kraft, sonst so sparsam, wie es geht, ohne dass die Region gleich wieder verloren geht
  let k = hauptziel ? staerkste : (sparsam !== null ? sparsam : staerkste);
  if (alleMann !== null && (k === null || (!k.haltbar && alleMann.haltbar)) && (hauptziel || ki_reserveFuer(von, alleMann.einheiten, lage))) k = alleMann;
  if (k === null) return null;
  // Nebenziel, das der Gegner sofort mit einem Durchbruch zurückholen würde: verzichten
  if (!hauptziel && k.halteV >= stufen[0].ab) return null;
  return ki_benote(k, werte, stufen);
}

// Note eines Angriffsplans: Wert des Ziels, erwartete Gefechtsstufe, Nachsetzen
function ki_benote(k, werte, stufen) {
  const ziel = k.ziel;
  let rang = stufen.length - 1;
  for (let i = 0; i < stufen.length; i++) { if (k.V >= stufen[i].ab) { rang = i; break; } }
  const schon = Array.isArray(state.regionen[ziel].angegriffenVon) && state.regionen[ziel].angegriffenVon.length > 0;
  k.note = ki_zahl(werte[ziel], 1) * Math.max(0.1, 1 - ki_param.STUFEN_ABSCHLAG * rang) * (schon ? ki_param.NACHSETZEN : 1);
  return k;
}

// Zangenangriff: Einheiten aus mehreren russisch kontrollierten Nachbarregionen des Ziels in EINEM Angriff.
// Aus einer Herkunft, die auch danach bedroht bleibt, bleibt der beste Verteidiger zurück. Rückgabe: Plan oder null.
function ki_planeZange(ziel, schwelle, werte, gewichte) {
  const stufen = ki_stufen();
  const sollV = stufen[0].ab * ki_param.SOLL_V_FAKTOR;
  const hauptziel = ki_hat(gewichte, ziel) || REGIONEN[ziel].land !== 'ua';
  let pool = [];
  const herkunft = [];
  for (const von of ki_nachbarn(ziel)) {
    if (!ki_istRu(von)) continue;
    const alle = ki_truppen(von, 'ru');
    const frei = alle.filter(function (e) { return e.fertig !== true; });
    if (frei.length === 0) continue;
    let bleiben = 0;
    if (ki_bedrohung(von, ziel) > 0) bleiben = Math.max(0, 1 - (alle.length - frei.length));
    // wer am meisten zur Verteidigung und am wenigsten zum Angriff beiträgt, bleibt
    frei.sort(function (a, b) { return (ki_beitragD(b) - ki_beitragA(b)) - (ki_beitragD(a) - ki_beitragA(a)); });
    const mit = frei.slice(bleiben);
    if (mit.length === 0) continue;
    herkunft.push(von);
    for (const e of mit) pool.push(e);
  }
  if (herkunft.length < 2) return null;
  pool.sort(function (a, b) { return ki_beitragA(b) - ki_beitragA(a); });
  // die stärkste Einheit einer zweiten Region nach vorn: so ist schon die kleinste Gruppe eine Zange
  for (let i = 1; i < pool.length; i++) {
    if (pool[i].region !== pool[0].region) { const e = pool.splice(i, 1)[0]; pool.splice(1, 0, e); break; }
  }
  pool = pool.slice(0, ki_zangeMax());
  const stoss = ki_gegenstoss(ziel), siegAb = ki_siegAb();
  const gruppe = [];
  let bester = null;
  for (const e of pool) {
    gruppe.push(e);
    if (gruppe.length < 2) continue;
    const p = gefechtPrognose(gruppe.map(function (x) { return x.id; }), ziel);
    if (p === null || typeof p !== 'object' || !(p.V >= schwelle)) continue;
    let kraft = 0;
    const von = [];
    for (const x of gruppe) { kraft += ki_beitragA(x); if (von.indexOf(x.region) < 0) von.push(x.region); }
    const halteV = ki_halteV(gruppe, ziel, stoss);
    bester = { von: von[0], ziel: ziel, einheiten: gruppe.slice(), V: p.V, kraft: kraft, note: 0, halteV: halteV, haltbar: halteV < siegAb, zange: true };
    if (p.V >= sollV && bester.haltbar) break;                    // genug: mehr Kräfte bringen keinen Vorteil
  }
  if (bester === null) return null;
  if (!hauptziel && bester.halteV >= stufen[0].ab) return null;
  return ki_benote(bester, werte, stufen);
}

// Satz zum Gefecht für Lagebericht und Log
function ki_gefechtText(g, von) {
  const ziel = g.ziel;
  const herkunft = (Array.isArray(g.von) && g.von.length > 0 ? g.von : [von]).map(function (id) { return ki_ort(id, 'von'); }).join(' und ');
  let t = 'Russische Verbände greifen ' + herkunft + ' aus ' + (g.zange === true ? 'zugleich ' : '') + ki_ort(ziel, 'akk') + ' an' + (g.zange === true ? ' (Zangenangriff)' : '') + ': ';
  const name = ki_ort(ziel, 'akk');
  const gross = name.charAt(0).toUpperCase() + name.slice(1);
  if (g.erobert === true) {
    const verlust = REGIONEN[ziel].land === 'ua' ? gross + ' geht verloren.' : gross + ' ist wieder russisch kontrolliert.';
    t += (g.stufe === 'durchbruch' ? 'Durchbruch. ' : '') + verlust;
    if (g.eingekesselt === true) t += ' Die Verteidiger waren eingekesselt und sind aufgelöst.';
    else if (ki_hat(REGIONEN, g.rueckzugNach)) t += ' Die Verteidiger weichen ' + ki_ort(g.rueckzugNach, 'nach') + ' aus.';
  } else if (g.stufe === 'abgewehrt') {
    t += 'abgewehrt.';
  } else if (g.stufe === 'patt') {
    t += 'Patt, die Front hält.';
  } else {
    t += 'Die Region hält.';
  }
  return t;
}

function ki_fuehreAus(k, aus, erobert) {
  const ids = k.einheiten.map(function (e) { return e.id; });
  const g = loeseGefecht(ids, k.ziel);
  // nach den Regeln ist jede beteiligte Einheit verbraucht (auch als Sicherung gegen Endlosschleifen)
  for (const e of k.einheiten) { e.fertig = true; }
  if (g === null || typeof g !== 'object') return;
  aus.angriffe += 1;
  if (g.erobert === true) { aus.erobert += 1; if (Array.isArray(erobert) && erobert.indexOf(k.ziel) < 0) erobert.push(k.ziel); }
  ki_schritt(g);
  ki_zeile(ki_gefechtText(g, k.von), g.erobert === true ? 'schlecht' : (g.stufe === 'abgewehrt' ? 'gut' : 'neutral'));
}

function ki_angriffe(aus, erobert) {
  if (typeof gefechtPrognose !== 'function' || typeof loeseGefecht !== 'function') return;
  const schwelle = ki_schwelle();
  const gewichte = ki_gewichte();
  const zangeAb = ki_zangeAb(), schwachAb = ki_schwachAb();
  let hoechstesGewicht = ki_param.MIN_ZIELWERT;
  for (const z of Object.keys(gewichte)) { if (gewichte[z] > hoechstesGewicht) hoechstesGewicht = gewichte[z]; }
  for (let runde = 0; runde < ki_param.MAX_ANGRIFFE; runde++) {
    // nach jedem Gefecht neu rechnen: Kontrolle, Verluste und Flankenbonus haben sich geändert
    const werte = ki_zielwerte(gewichte);
    const lage = ki_lage(werte, gewichte);
    // eine unverteidigte Hauptstadt ist immer ein erstrangiges Ziel
    if (ki_kontrolle(REGELN.HAUPTSTADT) === 'ua' && ki_truppen(REGELN.HAUPTSTADT, 'ua').length === 0 && ki_zahl(werte[REGELN.HAUPTSTADT], 0) < hoechstesGewicht) {
      werte[REGELN.HAUPTSTADT] = hoechstesGewicht;
    }
    let bester = null;
    for (const ziel of REGION_IDS) {
      if (ki_kontrolle(ziel) !== 'ua') continue;
      // Ziele des Szenarios und ihr Umfeld ab der Schwelle; alles andere nur, wenn es kaum verteidigt ist und ein Durchbruch winkt
      let noetig = schwelle;
      if (ki_zahl(werte[ziel], 0) < ki_param.MIN_ZIELWERT) {
        if (!(schwachAb > 0) || !ki_schwach(ziel)) continue;
        noetig = Math.max(schwelle, schwachAb);
      }
      let plan = null;
      for (const von of ki_nachbarn(ziel)) {
        if (!ki_istRu(von)) continue;
        const frei = ki_truppen(von, 'ru').filter(function (e) { return e.fertig !== true; });
        if (frei.length === 0) continue;
        const k = ki_planeAngriff(von, ziel, frei, noetig, werte, lage, gewichte);
        if (k !== null && (plan === null || k.note > plan.note)) plan = k;
      }
      // Zangenangriff, wenn es aus einer Region allein nicht reicht oder das Ziel so nicht zu halten wäre
      if (zangeAb > 0 && (plan === null || !plan.haltbar)) {
        const z = ki_planeZange(ziel, Math.max(noetig, zangeAb), werte, gewichte);
        if (z !== null && (plan === null || z.haltbar)) plan = z;
      }
      if (plan !== null && (bester === null || plan.note > bester.note)) bester = plan;
    }
    if (bester === null) break;
    ki_fuehreAus(bester, aus, erobert);
  }
}

// ---------- 3. Verlegen ----------
function ki_ziehe(e, nach, zuege) {
  if (e.fertig === true || !ki_hat(ki_erreichbar(e, false), nach)) return false;
  zuege.push({ id: e.id, von: e.region, nach: nach });
  e.region = nach;
  e.fertig = true;
  return true;
}

function ki_verlegen(aus, erobert) {
  const gewichte = ki_gewichte();
  const lage = ki_lage(ki_zielwerte(gewichte), gewichte);
  const fronten = REGION_IDS.filter(function (id) { return ki_hat(lage, id); });
  const zuege = [], unterwegs = {};
  const da = function (id) { return ki_anzahl(id) + (ki_hat(unterwegs, id) ? unterwegs[id] : 0); };

  // a) leere Frontregionen besetzen: bedrohte zuerst; Reserven vor Frontverbänden
  const leere = fronten.filter(function (id) { return ki_anzahl(id) === 0 && !ki_sperr(id); });
  leere.sort(function (a, b) { return (lage[b].bedrohung - lage[a].bedrohung) || (lage[b].wert - lage[a].wert); });
  for (const f of leere) {
    let beste = null, besteKosten = 0;
    for (const e of ki_freie()) {
      if (!ki_darfWeg(e, lage) || !ki_hat(ki_erreichbar(e, false), f)) continue;
      let kosten = (ki_hat(lage, e.region) ? lage[e.region].wert : 0) * ki_beitragA(e);
      if (lage[f].bedrohung > 0) kosten -= ki_beitragD(e);
      if (beste === null || kosten < besteKosten) { beste = e; besteKosten = kosten; }
    }
    if (beste !== null) ki_ziehe(beste, f, zuege);
  }

  // a2) gerade eroberte Regionen sichern: nachrücken, bis der erwartete Gegenstoß abgewehrt würde
  const siegAb = ki_siegAb();
  for (const id of (Array.isArray(erobert) ? erobert : [])) {
    if (!ki_istRu(id)) continue;
    for (let i = 0; i < REGELN.STAPEL_MAX && ki_anzahl(id) < REGELN.STAPEL_MAX; i++) {
      const stoss = ki_gegenstoss(id);
      if (stoss / Math.max(0.1, ki_haltewert(ki_truppen(id, 'ru'), id, 1)) < siegAb) break;
      let beste = null;
      for (const e of ki_freie()) {
        if (e.region === id || !ki_darfWeg(e, lage) || !ki_hat(ki_erreichbar(e, false), id)) continue;
        if (beste === null || ki_beitragD(e) > ki_beitragD(beste)) beste = e;
      }
      if (beste === null || !ki_ziehe(beste, id, zuege)) break;
    }
  }

  const kampfkraft = function (x) { return ki_beitragA(x) + ki_beitragD(x); };
  const schwaechste = function (id) { let s = null; for (const w of ki_truppen(id, 'ru')) { if (s === null || kampfkraft(w) < s) s = kampfkraft(w); } return s === null ? 0 : s; };
  // b) Ablösung: Steht eine deutlich stärkere Reserve vor einem vollen Abschnitt, tauscht sie mit dem schwächsten Verband dort
  for (const e of ki_freie()) {
    if (ki_hat(lage, e.region)) continue;
    const erreich = ki_erreichbar(e, true);
    let ziel = null;
    for (const f of fronten) {
      if (!ki_hat(erreich, f) || ki_anzahl(f) < REGELN.STAPEL_MAX || ki_sperr(f) && lage[f].soll < REGELN.STAPEL_MAX) continue;
      if (ziel === null || lage[f].wert > lage[ziel].wert) ziel = f;
    }
    if (ziel === null) continue;
    let schwach = null;
    for (const w of ki_truppen(ziel, 'ru')) {
      if (w.fertig === true || !ki_hat(ki_erreichbar(w, false), e.region)) continue;
      if (schwach === null || kampfkraft(w) < kampfkraft(schwach)) schwach = w;
    }
    if (schwach === null || kampfkraft(e) < kampfkraft(schwach) * ki_param.ABLOESEN) continue;
    const zurueck = e.region;
    if (ki_ziehe(schwach, zurueck, zuege)) ki_ziehe(e, ziel, zuege);
  }

  // b2) Reserven aus dem Hinterland Richtung Front: zu Abschnitten mit freiem Platz – oder zu vollen, wenn sie dort ablösen können
  for (const e of ki_freie()) {
    if (ki_hat(lage, e.region)) continue;
    const d = ki_abstaende([e.region], ki_istRu);
    const weite = Math.max(1, Math.floor(ki_zahl(TYPEN[e.typ].reichweite, 1)));
    let ziel = null, hoechster = 0;
    for (const f of fronten) {
      if (!ki_hat(d, f)) continue;
      const n = da(f);
      // voller Abschnitt: nur ein Ziel, wenn die Reserve dort einen schwächeren Verband ablösen kann (sonst pendeln Reserven davor)
      if (n >= REGELN.STAPEL_MAX && kampfkraft(e) < schwaechste(f) * ki_param.ABLOESEN) continue;
      let faktor = n < lage[f].soll ? 1 : ki_param.RESERVE_SATT;
      if (n === 0 && !ki_sperr(f)) faktor *= ki_param.RESERVE_LEER;
      const gewinn = lage[f].wert * faktor / (1 + Math.ceil(d[f] / weite));
      if (gewinn > hoechster) { hoechster = gewinn; ziel = f; }
    }
    if (ziel === null) continue;
    const dz = ki_abstaende([ziel], ki_istRu);
    const erreich = ki_erreichbar(e, false);
    let halt = null;
    for (const x of REGION_IDS) {
      if (!ki_hat(erreich, x) || !ki_hat(dz, x) || dz[x] >= dz[e.region]) continue;
      if (halt === null || dz[x] < dz[halt] || (dz[x] === dz[halt] && ki_anzahl(x) < ki_anzahl(halt))) halt = x;
    }
    if (halt === null) continue;
    if (ki_ziehe(e, halt, zuege) && halt !== ziel) unterwegs[ziel] = (ki_hat(unterwegs, ziel) ? unterwegs[ziel] : 0) + 1;
  }

  // c) Frontverbände zu deutlich wichtigeren Abschnitten, ohne die eigene Region zu entblößen (kein Rückzug ins Hinterland)
  const vorn = ki_freie().filter(function (e) { return ki_hat(lage, e.region); });
  vorn.sort(function (a, b) { return ki_beitragA(b) - ki_beitragA(a); });
  for (const e of vorn) {
    if (!ki_darfWeg(e, lage)) continue;
    const hier = lage[e.region];
    const erreich = ki_erreichbar(e, false);
    let ziel = null;
    for (const f of fronten) {
      if (f === e.region || !ki_hat(erreich, f)) continue;
      if (da(f) >= lage[f].soll || lage[f].wert < hier.wert * ki_param.BLEIBE_FAKTOR) continue;
      if (ziel === null || lage[f].wert > lage[ziel].wert) ziel = f;
    }
    if (ziel !== null) ki_ziehe(e, ziel, zuege);
  }

  // Meldung: ein Schritt je Strecke, ein gemeinsamer Satz
  const gruppen = [];
  for (const z of zuege) {
    let g = null;
    for (const x of gruppen) { if (x.von === z.von && x.nach === z.nach) g = x; }
    if (g === null) { g = { typ: 'bewegung', seite: 'ru', einheiten: [], von: z.von, nach: z.nach, text: '' }; gruppen.push(g); }
    g.einheiten.push(z.id);
  }
  for (const g of gruppen) {
    const n = g.einheiten.length;
    g.text = 'Russland verlegt ' + (n === 1 ? 'einen Verband' : n + ' Verbände') + ' ' + ki_ort(g.von, 'von') + ' ' + ki_ort(g.nach, 'nach') + '.';
    ki_schritt(g);
  }
  aus.verlegt += zuege.length;
  if (gruppen.length === 1) {
    ki_zeile(gruppen[0].text, 'neutral');
  } else if (gruppen.length > 1 && gruppen.length <= ki_param.MAX_ZEILEN_ZUEGE) {
    ki_zeile('Russland verlegt Verbände: ' + gruppen.map(function (g) { return REGIONEN[g.von].name + ' → ' + REGIONEN[g.nach].name; }).join(', ') + '.', 'neutral');
  } else if (gruppen.length > 1) {
    ki_zeile('Russland verlegt ' + zuege.length + ' Verbände in Richtung Front.', 'neutral');
  }
}

// ---------- der Zug Russlands ----------
// Rückgabe (für Tests und Simulation): { aufgefuellt, bestellt, angriffe, erobert, verlegt }
function ki_zug() {
  const aus = { aufgefuellt: 0, bestellt: 0, angriffe: 0, erobert: 0, verlegt: 0 };
  if (!ki_bereit()) return aus;
  const erobert = [];                                             // in diesem Zug eroberte Regionen
  ki_verstaerken(aus);
  ki_angriffe(aus, erobert);
  ki_verlegen(aus, erobert);
  return aus;
}
