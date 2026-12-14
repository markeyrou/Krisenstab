// ===== FORSCHUNG (Agent forschung, Präfix fo_) =====
// Eine Forschung gleichzeitig; Punkte fließen am Rundenbeginn. Logik fasst kein DOM an.
const fo_MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function fo_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function fo_zahl(w, ersatz) { return (typeof w === 'number' && isFinite(w)) ? w : ersatz; }

// Technik zu einer id oder null
function fo_tech(id) {
  if (typeof id !== 'string' || typeof TECHS === 'undefined' || !Array.isArray(TECHS)) return null;
  for (let i = 0; i < TECHS.length; i++) if (TECHS[i].id === id) return TECHS[i];
  return null;
}

// Legt state.forschung an bzw. repariert es (z. B. alter Spielstand)
function fo_sichere() {
  if (state === null || typeof state !== 'object') return null;
  let f = state.forschung;
  if (f === null || typeof f !== 'object' || Array.isArray(f)) f = state.forschung = { punkte: 0, fertig: [], aktiv: null, fortschritt: 0 };
  if (!Array.isArray(f.fertig)) f.fertig = [];
  f.fertig = f.fertig.filter(function (id, i, alle) { return fo_tech(id) !== null && alle.indexOf(id) === i; });
  if (f.aktiv !== null && (fo_tech(f.aktiv) === null || f.fertig.includes(f.aktiv))) f.aktiv = null;
  f.punkte = Math.max(0, Math.round(fo_zahl(f.punkte, 0)));
  f.fortschritt = f.aktiv === null ? 0 : Math.max(0, Math.round(fo_zahl(f.fortschritt, 0)));
  return f;
}

function fo_init() {
  if (state === null || typeof state !== 'object') return;
  state.forschung = { punkte: 0, fertig: [], aktiv: null, fortschritt: 0 };
}

// Laufender Monat als 'JJJJ-MM' (aus Szenario-Start und Runde)
function fo_monat(runde) {
  if (state === null || typeof state !== 'object') return '2022-02';
  let sz = null;
  if (typeof szenario === 'function') { try { sz = szenario(); } catch (e) { sz = null; } }
  const jahr0 = sz ? fo_zahl(sz.startJahr, 2022) : 2022, monat0 = sz ? fo_zahl(sz.startMonat, 2) : 2;
  const r = Math.max(1, Math.round(fo_zahl(runde === undefined ? state.runde : runde, 1)));
  const index = (monat0 - 1) + (r - 1);
  const jahr = jahr0 + Math.floor(index / 12), monat = (index % 12) + 1;
  return jahr + '-' + (monat < 10 ? '0' : '') + monat;
}

// 'JJJJ-MM' → „Oktober 2022“
function fo_monatText(jjjjmm) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(jjjjmm));
  if (!m) return String(jjjjmm);
  return fo_MONATE[Math.min(11, Math.max(0, Number(m[2]) - 1))] + ' ' + m[1];
}

function hatTech(id) {
  if (state === null || typeof state !== 'object' || state.forschung === null || typeof state.forschung !== 'object') return false;
  return Array.isArray(state.forschung.fertig) && state.forschung.fertig.includes(id) && fo_tech(id) !== null;
}

// Liste der fertigen Techniken (nur gültige)
function fo_fertigeTechs() {
  if (typeof TECHS === 'undefined') return [];
  return TECHS.filter(function (t) { return hatTech(t.id); });
}

// Forschungspunkte je Runde: Grundwert + Fabriken + Unterstützung + Techniken
function forschungPunkteJeRunde() {
  if (state === null || typeof state !== 'object' || typeof fo_REGELN === 'undefined') return 0;
  let p = fo_REGELN.GRUNDPUNKTE, fabriken = 0;
  if (state.regionen && typeof state.regionen === 'object') {
    for (const id in state.regionen) {
      if (!fo_hat(state.regionen, id)) continue;
      const r = state.regionen[id];
      if (r && r.kontrolle === 'ua') fabriken += Math.max(0, fo_zahl(r.fabriken, 0));
    }
  }
  p += Math.floor(fabriken / fo_REGELN.FABRIKEN_JE_PUNKT);
  if (state.ua && fo_zahl(state.ua.unterstuetzung, 0) >= fo_REGELN.UNTERSTUETZUNG_AB) p += fo_REGELN.UNTERSTUETZUNG_BONUS;
  fo_fertigeTechs().forEach(function (t) { p += fo_zahl(t.wirkung && t.wirkung.punkte, 0); });
  // Bonus aus der Kampagne (falls das Kampagnen-Modul einen setzt)
  if (state.kampagne && state.kampagne.boni && typeof state.kampagne.boni.forschung === 'number') p += Math.max(0, Math.round(state.kampagne.boni.forschung));
  return Math.max(0, Math.round(p));
}

// Wie viele Runden bei der heutigen Punktzahl noch nötig sind
function fo_runden(rest) {
  const p = forschungPunkteJeRunde();
  if (rest <= 0) return 1;
  return p > 0 ? Math.ceil(rest / p) : 99;
}

function forschungStatus(id) {
  const t = fo_tech(id);
  if (t === null) return { zustand: 'gesperrt', grund: 'Unbekannte Technik.', rest: 0, runden: 0 };
  const f = fo_sichere();
  if (f === null) return { zustand: 'gesperrt', grund: 'Kein Spiel läuft.', rest: t.kosten, runden: 0 };
  if (hatTech(id)) return { zustand: 'fertig', grund: 'Erforscht.', rest: 0, runden: 0 };
  if (f.aktiv === id) {
    const rest = Math.max(0, t.kosten - f.fortschritt);
    const runden = fo_runden(rest);
    return { zustand: 'aktiv', grund: 'Wird erforscht – noch ' + runden + (runden === 1 ? ' Runde.' : ' Runden.'), rest: rest, runden: runden };
  }
  const fehlt = (t.voraus || []).filter(function (v) { return !hatTech(v); });
  if (fehlt.length > 0) {
    const namen = fehlt.map(function (v) { const x = fo_tech(v); return x ? x.name : v; });
    return { zustand: 'gesperrt', grund: 'Erst „' + namen.join('“ und „') + '“ erforschen.', rest: t.kosten, runden: 0 };
  }
  if (typeof t.fruehestens === 'string' && fo_monat() < t.fruehestens) {
    return { zustand: 'gesperrt', grund: 'Frühestens ab ' + fo_monatText(t.fruehestens) + ' (wie in der Realität).', rest: t.kosten, runden: 0 };
  }
  const rest = Math.max(0, t.kosten - f.punkte);
  const runden = fo_runden(rest);
  // starten lässt sich Forschung nur im eigenen Zug (wie alle anderen Befehle)
  if (state.bildschirm !== 'spiel' || state.phase !== 'spieler') {
    return { zustand: 'gesperrt', grund: 'Forschung kannst du nur in deinem Zug starten.', rest: rest, runden: runden };
  }
  return { zustand: 'frei', grund: 'Kostet ' + t.kosten + ' Punkte, etwa ' + runden + (runden === 1 ? ' Runde.' : ' Runden.'), rest: rest, runden: runden };
}

// Startet eine Forschung. Angesammelte Punkte (auch aus einer abgebrochenen Forschung) fließen ein.
function forschungStarte(id) {
  const t = fo_tech(id);
  const f = fo_sichere();
  let erg;
  if (f === null) erg = { ok: false, text: 'Kein Spiel läuft.' };
  else if (t === null) erg = { ok: false, text: 'Diese Technik gibt es nicht.' };
  else if (state.ergebnis) erg = { ok: false, text: 'Das Spiel ist vorbei.' };
  else if (state.bildschirm !== 'spiel' || state.phase !== 'spieler') erg = { ok: false, text: 'Forschung kannst du nur in deinem Zug starten.' };
  else {
    const st = forschungStatus(id);
    if (st.zustand === 'fertig') erg = { ok: false, text: '„' + t.name + '“ ist schon erforscht.' };
    else if (st.zustand === 'aktiv') erg = { ok: false, text: '„' + t.name + '“ wird bereits erforscht.' };
    else if (st.zustand === 'gesperrt') erg = { ok: false, text: st.grund };
    else {
      const alt = f.aktiv !== null ? fo_tech(f.aktiv) : null;
      f.punkte += f.fortschritt;               // nichts geht verloren
      f.aktiv = id; f.fortschritt = f.punkte; f.punkte = 0;
      const runden = fo_runden(Math.max(0, t.kosten - f.fortschritt));
      erg = { ok: true, text: 'Forschung gestartet: „' + t.name + '“ – fertig in etwa ' + runden + (runden === 1 ? ' Runde.' : ' Runden.') + (alt ? ' („' + alt.name + '“ pausiert, Punkte bleiben erhalten.)' : '') };
    }
  }
  if (state !== null && typeof state === 'object') {
    state.meldung = { text: erg.text, art: erg.ok ? 'gut' : 'schlecht' };
    if (erg.ok && typeof logge === 'function') logge('spieler', erg.text);
  }
  return erg;
}

// Rundenbeginn: Punkte gutschreiben, Abschluss prüfen
function fo_rundenbeginn() {
  const f = fo_sichere();
  if (f === null) return;
  const p = forschungPunkteJeRunde();
  if (f.aktiv === null) { f.punkte += p; return; }
  f.fortschritt += p;
  const t = fo_tech(f.aktiv);
  if (t !== null && f.fortschritt >= t.kosten) {
    f.punkte += f.fortschritt - t.kosten;
    f.fertig.push(t.id);
    f.aktiv = null; f.fortschritt = 0;
    if (typeof logge === 'function') logge('spieler', 'Forschung abgeschlossen: „' + t.name + '“. ' + t.text);
  }
}

// Drohnenstufe einer Seite: ua = Anzahl erforschter Drohnen-Techniken, ru = ruDrohnenstufe() aus gegner.js
function fo_drohnenstufe(seite) {
  if (seite === 'ua') return fo_fertigeTechs().filter(function (t) { return t.zweig === 'drohnen'; }).length;
  if (seite === 'ru' && typeof ruDrohnenstufe === 'function') {
    let s = 0;
    try { s = ruDrohnenstufe(); } catch (e) { s = 0; }
    return Math.max(0, Math.round(fo_zahl(s, 0)));
  }
  return 0;
}

// Produkt bzw. Summe eines Wirkungs-Schlüssels über alle fertigen Techniken
function fo_produkt(schluessel) {
  let f = 1;
  fo_fertigeTechs().forEach(function (t) { const w = t.wirkung && t.wirkung[schluessel]; if (typeof w === 'number' && w > 0) f *= w; });
  return f;
}
function fo_summe(schluessel) {
  let s = 0;
  fo_fertigeTechs().forEach(function (t) { const w = t.wirkung && t.wirkung[schluessel]; if (typeof w === 'number') s += w; });
  return s;
}
function fo_hatWirkung(schluessel) {
  return fo_fertigeTechs().some(function (t) { return t.wirkung && t.wirkung[schluessel] === true; });
}

// Freischaltungen (z. B. 'op:fernschlag') – für Geheimdienst/Oberfläche
function fo_freigeschaltet(schluessel) {
  return fo_fertigeTechs().some(function (t) { return t.wirkung && t.wirkung.schaltetFrei === schluessel; });
}

// Einheiten aus k.einheiten (ids oder Objekte) auflösen
function fo_einheiten(liste) {
  if (!Array.isArray(liste)) return [];
  const aus = [];
  liste.forEach(function (x) {
    let e = null;
    if (typeof x === 'string' && typeof einheit === 'function') e = einheit(x);
    else if (x !== null && typeof x === 'object') e = x;
    if (e && typeof TYPEN !== 'undefined' && fo_hat(TYPEN, e.typ)) aus.push(e);
  });
  return aus;
}

// Anteil eines Typs am Angriffswert der Einheiten (0–1)
function fo_anteil(einheiten, typ) {
  let alle = 0, teil = 0;
  einheiten.forEach(function (e) {
    const w = Math.max(0, fo_zahl(e.staerke, 0)) * TYPEN[e.typ].angriff * (1 + 0.1 * Math.max(0, fo_zahl(e.erfahrung, 0)));
    alle += w; if (e.typ === typ) teil += w;
  });
  return alle > 0 ? teil / alle : 0;
}

function fo_prozent(f) {
  const p = Math.round((f - 1) * 100);
  return (p >= 0 ? '+' : '−') + Math.abs(p) + ' %';
}

// Gefechtsfaktoren: Forschungsboni und die Regel „Panzer gegen Drohnen“ (gilt für beide Seiten)
function fo_faktor(art, k) {
  if (state === null || typeof state !== 'object' || k === null || typeof k !== 'object') return null;
  const ziel = (typeof k.ziel === 'string' && state.regionen && fo_hat(state.regionen, k.ziel)) ? state.regionen[k.ziel] : null;
  let f = 1; const texte = [];
  if (art === 'angriff') {
    const seite = (k.seite === 'ua' || k.seite === 'ru') ? k.seite : (ziel ? (ziel.kontrolle === 'ua' ? 'ru' : 'ua') : null);
    if (seite === null) return null;
    const einheiten = fo_einheiten(k.einheiten);
    if (seite === 'ua') {
      const fa = fo_produkt('angriff');
      if (fa !== 1) { f *= fa; texte.push('Forschung: Angriff ' + fo_prozent(fa)); }
      const art_ = fo_produkt('artillerie'), anteil = fo_anteil(einheiten, 'art');
      if (art_ !== 1 && anteil > 0) { const fx = 1 + anteil * (art_ - 1); f *= fx; texte.push('Munitionsfertigung: Angriff ' + fo_prozent(fx)); }
    } else {
      const fr = fo_produkt('ruAngriff');
      if (fr !== 1) { f *= fr; texte.push('Nachschub gestört: Angriff ' + fo_prozent(fr)); }
    }
    // Panzer gegen Drohnen
    const gegner = seite === 'ua' ? 'ru' : 'ua';
    const stufe = fo_drohnenstufe(gegner);
    const anteilPz = fo_anteil(einheiten, 'pz');
    if (stufe > 0 && anteilPz > 0) {
      const ew = seite === 'ua' ? fo_hatWirkung('ew') : fo_REGELN.RU_EW_IMMER === true;
      const malus = Math.min(fo_REGELN.MALUS_MAX, stufe * fo_REGELN.DROHNEN_MALUS * (ew ? fo_REGELN.EW_TEILER : 1));
      const fx = 1 - anteilPz * malus;
      f *= fx;
      texte.push('Drohnen des Verteidigers (Stufe ' + stufe + '): Panzer −' + Math.round(malus * 100) + ' %' + (ew ? ', Störsender halbieren' : ''));
    }
  } else if (art === 'verteidigung') {
    const seite = ziel ? ziel.kontrolle : null;
    if (seite === 'ua') {
      const fv = fo_produkt('verteidigung');
      if (fv !== 1) { f *= fv; texte.push('Forschung: Verteidigung ' + fo_prozent(fv)); }
    }
  } else return null;
  if (f === 1 || !isFinite(f) || f <= 0) return null;
  return { faktor: Math.round(f * 1000) / 1000, text: texte.join(' · ') };
}

// Benannte Werte: Einkommen, Abfangchance, Kosten des Auffüllens
function fo_wert(name, seite, wert) {
  if (state === null || typeof state !== 'object' || typeof wert !== 'number' || !isFinite(wert)) return undefined;
  if (name === 'geld') {
    const f = seite === 'ua' ? fo_produkt('geld') : (seite === 'ru' ? fo_produkt('ruGeld') : 1);
    return f === 1 ? undefined : Math.max(0, Math.round(wert * f));
  }
  if (name === 'abfang' && seite !== 'ru') {
    const plus = fo_summe('abfang');
    return plus === 0 ? undefined : Math.min(Math.max(wert, fo_REGELN.ABFANG_MAX), wert + plus);
  }
  if (name === 'kosten:auffuellen' && seite !== 'ru') {
    const f = fo_produkt('auffuellen');
    return f === 1 ? undefined : Math.max(0, Math.round(wert * f));
  }
  return undefined;
}

// Übersicht für die Oberfläche: Zweige mit Techniken und Status
function fo_uebersicht() {
  const zweige = typeof fo_ZWEIGE !== 'undefined' ? fo_ZWEIGE : [];
  return zweige.map(function (z) {
    return {
      id: z.id, name: z.name, text: z.text,
      techs: TECHS.filter(function (t) { return t.zweig === z.id; }).map(function (t) {
        const st = forschungStatus(t.id);
        return { id: t.id, name: t.name, kosten: t.kosten, text: t.text, fruehestens: t.fruehestens, zustand: st.zustand, grund: st.grund, rest: st.rest, runden: st.runden };
      })
    };
  });
}

// Beim Ausbau-Register eintragen
if (typeof AUSBAU === 'object' && AUSBAU !== null) {
  AUSBAU.init.push(fo_init);
  AUSBAU.rundenbeginn.push(fo_rundenbeginn);
  AUSBAU.faktor.push(fo_faktor);
  AUSBAU.wert.push(fo_wert);
}
