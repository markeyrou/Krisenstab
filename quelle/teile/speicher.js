// ===== SPEICHER: Spielstand als Text, 3 Speicherplätze und Autosave (Agent speicher, Präfix sp_) =====
// Ein Spielstand ist kompaktes JSON: {"spiel":"krisenstab-europa","version":2,"pruef":"<Prüfsumme>","stand":{ …state… }}
// Geladen wird nur, was die vollständige Prüfung besteht. Bei jedem Fehler bleibt der laufende state unberührt.
// localStorage wird nur in try/catch angefasst; ohne ihn bleiben Export und Import als Text.

const sp_KENNUNG = 'krisenstab-europa';
const sp_SLOTS = 3;
const sp_MAX_ZEICHEN = 2000000;     // längerer Text ist kein Spielstand (ein echter hat unter 200 000 Zeichen)
const sp_MAX_TIEFE = 16;            // Verschachtelung
const sp_MAX_KNOTEN = 250000;       // Werte insgesamt
const sp_MAX_TEXT = 20000;          // längster einzelner Text
const sp_MAX_FEHLER = 12;
const sp_VERBOTEN = ['__proto__', 'constructor', 'prototype'];
const sp_SCHRIFTEN = ['mittel', 'gross', 'riesig'];
const sp_KANN_LEER = ['dialog', 'ereignis', 'meldung', 'gefecht', 'bericht', 'ergebnis'];
const sp_ZAEHLER = ['gefechteGewonnen', 'gefechteVerloren', 'abgewehrt', 'befreit', 'verloren', 'einheitenVerloren', 'einheitenZerschlagen'];
const sp_TEXT_KEIN_LAGER = 'Speichern im Browser ist hier nicht möglich. Sichere den Spielstand stattdessen als Text.';
let sp_autoMerker = { roh: null, ok: false };   // Prüfergebnis des zuletzt gelesenen Autosaves (kein Spielzustand)

// ---------- kleine Hilfen ----------
function sp_hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function sp_lies(o, k) { return sp_hat(o, k) ? o[k] : undefined; }
function sp_istObjekt(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v) && Object.prototype.toString.call(v) === '[object Object]';
}
function sp_istRegion(id) { return typeof id === 'string' && sp_hat(REGIONEN, id); }
function sp_istSeite(v) { return v === 'ua' || v === 'ru'; }
function sp_istZahl(v, min, max) { return typeof v === 'number' && isFinite(v) && v >= min && v <= max; }
function sp_istGanz(v, min, max) { return sp_istZahl(v, min, max) && Math.floor(v) === v; }
function sp_antwort(ok, fehler, text) { return { ok: ok, fehler: fehler || '', text: text || '' }; }

// Text für Anzeigen entschärfen (keine Steuerzeichen, keine spitzen Klammern)
function sp_sauber(text, laenge) {
  return String(text).slice(0, laenge).replace(/[<>&"'`\u0000-\u001f\u007f]/g, '');
}

// Wert für eine Fehlermeldung beschreiben
function sp_zeige(v) {
  if (typeof v === 'number') return isFinite(v) ? String(v).replace('-', '−').replace('.', ',') : 'keine Zahl';
  if (typeof v === 'string') return '„' + sp_sauber(v, 24) + (v.length > 24 ? '…' : '') + '“';
  if (typeof v === 'boolean') return v ? 'ja' : 'nein';
  if (v === null || v === undefined) return 'nichts';
  return Array.isArray(v) ? 'eine Liste' : 'kein einfacher Wert';
}

function sp_regionName(id) { return sp_istRegion(id) ? REGIONEN[id].name : sp_zeige(id); }

// Prüfsumme (FNV-1a, 32 Bit) als 8 Hex-Zeichen
function sp_pruefsumme(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= text.length;
  h = Math.imul(h, 0x01000193);
  return ('0000000' + (h >>> 0).toString(16)).slice(-8);
}

function sp_spielLaeuft() {
  try {
    return sp_istObjekt(state) && typeof state.szenarioId === 'string' && state.bildschirm !== 'start' && sp_istObjekt(state.regionen);
  } catch (e) { return false; }
}

// ---------- Prüfung ----------
// Grobprüfung des ganzen Baums: nur JSON-Werte, keine gefährlichen Schlüssel, nicht zu groß. Liefert '' oder eine Fehlermeldung.
function sp_durchsuche(w, tiefe, z) {
  z.n += 1;
  if (z.n > sp_MAX_KNOTEN) return 'Der Spielstand ist viel zu umfangreich.';
  if (w === null) return '';
  const art = typeof w;
  if (art === 'boolean') return '';
  if (art === 'number') return isFinite(w) ? '' : 'Im Spielstand steht eine ungültige Zahl.';
  if (art === 'string') return w.length <= sp_MAX_TEXT ? '' : 'Im Spielstand steht ein viel zu langer Text.';
  if (art !== 'object') return 'Im Spielstand steht ein unzulässiger Wert.';
  if (tiefe >= sp_MAX_TIEFE) return 'Der Spielstand ist zu tief verschachtelt.';
  if (Array.isArray(w)) {
    for (let i = 0; i < w.length; i++) {
      const f = sp_durchsuche(w[i], tiefe + 1, z);
      if (f) return f;
    }
    return '';
  }
  if (!sp_istObjekt(w)) return 'Im Spielstand steht ein unzulässiger Wert.';
  for (const k of Object.keys(w)) {
    if (sp_VERBOTEN.includes(k)) return 'Der Spielstand enthält einen unzulässigen Eintrag („' + k + '“).';
    if (k.length > 80) return 'Der Spielstand enthält einen unzulässigen Eintrag.';
    const f = sp_durchsuche(w[k], tiefe + 1, z);
    if (f) return f;
  }
  return '';
}

function sp_versionsFehler(v) {
  if (typeof v === 'number' && isFinite(v)) {
    return 'Dieser Spielstand stammt aus einer anderen Spielversion (Version ' + sp_zeige(v) + ', gebraucht wird Version ' + REGELN.VERSION + ') und kann nicht geladen werden.';
  }
  return 'Im Spielstand fehlt die Versionsangabe.';
}

// Liste von Regions-ids?
function sp_regionListe(v) {
  return Array.isArray(v) && v.length <= 200 && v.every(sp_istRegion);
}

// Schritt des Lageberichts bzw. Gefechtsergebnis (Format G): Form locker, Regions-ids streng
function sp_schrittOk(s) {
  if (!sp_istObjekt(s)) return false;
  for (const k of ['ziel', 'nach', 'region', 'rueckzugNach']) {
    const v = sp_lies(s, k);
    if (v !== undefined && v !== null && !sp_istRegion(v)) return false;
  }
  const von = sp_lies(s, 'von');
  if (von !== undefined && von !== null && !sp_istRegion(von) && !sp_regionListe(von)) return false;
  const seite = sp_lies(s, 'seite'), angreifer = sp_lies(s, 'angreifer');
  if (seite !== undefined && !sp_istSeite(seite)) return false;
  if (angreifer !== undefined && !sp_istSeite(angreifer)) return false;
  return true;
}

// Ausbau-Felder (Forschung, Geheimdienst, Effekte, Systeme, russische Moral, Kampagne): Typ und sinnvoller Bereich.
// Fehlende Felder sind erlaubt (die Module legen sie an); f(text) meldet einen Fehler.
function sp_pruefeAusbau(s, f) {
  const endlich = function (v, min, max) { return typeof v === 'number' && isFinite(v) && v >= min && v <= max; };
  const kennt = function (liste, id) {
    if (!Array.isArray(liste)) return typeof id === 'string';
    for (const x of liste) { if (x && x.id === id) return true; }
    return false;
  };
  const techs = (typeof TECHS !== 'undefined') ? TECHS : null, systeme = (typeof SYSTEME !== 'undefined') ? SYSTEME : null;
  const fo = sp_lies(s, 'forschung');
  if (fo !== undefined) {
    if (!sp_istObjekt(fo)) f('Die Forschung im Spielstand ist ungültig.');
    else {
      const p = sp_lies(fo, 'punkte'), fs = sp_lies(fo, 'fortschritt'), ak = sp_lies(fo, 'aktiv'), fe = sp_lies(fo, 'fertig');
      if ((p !== undefined && !endlich(p, 0, 9999)) || (fs !== undefined && !endlich(fs, 0, 9999))) f('Die Forschungspunkte liegen außerhalb des erlaubten Bereichs.');
      if (ak !== undefined && ak !== null && !kennt(techs, ak)) f('Die laufende Forschung ist unbekannt.');
      if (fe !== undefined && (!Array.isArray(fe) || fe.length > 200 || !fe.every(function (id) { return kennt(techs, id); }))) f('Die Liste der erforschten Techniken ist ungültig.');
    }
  }
  const ge = sp_lies(s, 'geheim');
  if (ge !== undefined) {
    if (!sp_istObjekt(ge)) f('Der Geheimdienst im Spielstand ist ungültig.');
    else {
      const p = sp_lies(ge, 'punkte'), a = sp_lies(ge, 'aufklaerung');
      if (p !== undefined && !endlich(p, 0, 999)) f('Die Geheimdienstpunkte liegen außerhalb des erlaubten Bereichs.');
      if (a !== undefined && (!sp_istObjekt(a) || !Object.keys(a).every(function (id) { return sp_istRegion(id) && endlich(a[id], 0, 99); }))) f('Die Aufklärung im Spielstand ist ungültig.');
    }
  }
  const ef = sp_lies(s, 'effekte');
  if (ef !== undefined) {
    if (!Array.isArray(ef) || ef.length > 500) f('Die Liste der Wirkungen ist ungültig.');
    else {
      for (const e of ef) {
        if (!sp_istObjekt(e) || !endlich(sp_lies(e, 'rest'), 0, 24)) { f('Eine Wirkung hat eine ungültige Laufzeit.'); break; }
        const w = sp_lies(e, 'wert'), z = sp_lies(e, 'ziel');
        if (w !== undefined && w !== null && !endlich(w, -1000, 1000)) { f('Eine Wirkung hat einen ungültigen Wert.'); break; }
        if (z !== undefined && z !== null && !sp_istRegion(z)) { f('Eine Wirkung nennt eine unbekannte Region.'); break; }
      }
    }
  }
  const sy = sp_lies(s, 'systeme');
  if (sy !== undefined) {
    if (!sp_istObjekt(sy)) f('Die Liste der gelieferten Systeme ist ungültig.');
    else {
      const g = sp_lies(sy, 'geliefert'), u = sp_lies(sy, 'unterwegs');
      if (g !== undefined && (!Array.isArray(g) || g.length > 200 || !g.every(function (id) { return kennt(systeme, id); }))) f('Die Liste der gelieferten Systeme ist ungültig.');
      if (u !== undefined && (!Array.isArray(u) || u.length > 200 || !u.every(function (x) { return sp_istObjekt(x) && kennt(systeme, sp_lies(x, 'id')); }))) f('Die Liste der bestellten Systeme ist ungültig.');
    }
  }
  const ru = sp_lies(s, 'ru');
  if (sp_istObjekt(ru)) {
    const m = sp_lies(ru, 'moral');
    if (m !== undefined && !endlich(m, 0, 100)) f('Die russische Moral liegt außerhalb des erlaubten Bereichs.');
  }
  const ka = sp_lies(s, 'kampagne');
  if (ka !== undefined) {
    if (!sp_istObjekt(ka)) f('Die Kampagne im Spielstand ist ungültig.');
    else {
      const b = sp_lies(ka, 'boni');
      if (b !== undefined && b !== null) {
        let gut = sp_istObjekt(b);
        const zahlenOk = function (o) {
          for (const k of Object.keys(o)) { if (typeof o[k] === 'number' && !endlich(o[k], -500, 500)) return false; }
          return true;
        };
        if (gut) gut = zahlenOk(b);
        if (gut && sp_lies(b, 'summe') !== undefined) gut = sp_istObjekt(b.summe) && zahlenOk(b.summe);
        if (!gut) f('Die Boni der Kampagne liegen außerhalb des erlaubten Bereichs.');
      }
    }
  }
}

// vollständige Prüfung; f(text) meldet einen Fehler
function sp_pruefeAlles(s, f) {
  if (!sp_istObjekt(s)) { f('Das ist kein Spielstand von Krisenstab Europa.'); return; }
  if (sp_lies(s, 'version') !== REGELN.VERSION) { f(sp_versionsFehler(sp_lies(s, 'version'))); return; }
  const grob = sp_durchsuche(s, 0, { n: 0 });
  if (grob) { f(grob); return; }

  const zahl = function (o, k, min, max, name, ganz) {
    const v = sp_lies(o, k);
    if (typeof v !== 'number' || !isFinite(v) || (ganz && Math.floor(v) !== v)) { f(name + ' fehlt oder ist keine ' + (ganz ? 'ganze ' : '') + 'Zahl.'); return false; }
    if (v < min || v > max) { f(name + ' liegt außerhalb des erlaubten Bereichs (' + sp_zeige(v) + ', erlaubt ' + sp_zeige(min) + ' bis ' + sp_zeige(max) + ').'); return false; }
    return true;
  };
  const wahr = function (o, k, name) {
    if (typeof sp_lies(o, k) !== 'boolean') { f(name + ' fehlt oder ist ungültig.'); return false; }
    return true;
  };

  // --- Rahmen ---
  const bildschirm = sp_lies(s, 'bildschirm');
  if (bildschirm === 'start') { f('Dieser Spielstand enthält kein laufendes Spiel.'); return; }
  if (bildschirm !== 'spiel' && bildschirm !== 'ende') f('Im Spielstand fehlt die Angabe, ob das Spiel läuft oder beendet ist.');

  const ein = sp_lies(s, 'einstellungen');
  if (!sp_istObjekt(ein) || typeof sp_lies(ein, 'ton') !== 'boolean' || typeof sp_lies(ein, 'animation') !== 'boolean' || !sp_SCHRIFTEN.includes(sp_lies(ein, 'schrift'))) {
    f('Die Einstellungen im Spielstand fehlen oder sind ungültig.');
  }

  const szId = sp_lies(s, 'szenarioId');
  let sz = null;
  if (typeof szId === 'string') { for (const x of SZENARIEN) { if (x && x.id === szId) sz = x; } }
  if (typeof szId !== 'string' || szId === '') f('Im Spielstand fehlt das Szenario.');
  else if (sz === null) f('Das Szenario dieses Spielstands (' + sp_zeige(szId) + ') gibt es in dieser Spielversion nicht.');

  const schw = sp_lies(s, 'schwierigkeit');
  if (typeof schw !== 'string' || !sp_hat(SCHWIERIGKEITEN, schw)) f('Der Schwierigkeitsgrad im Spielstand fehlt oder ist unbekannt (' + sp_zeige(schw) + ').');

  if (!sp_istGanz(sp_lies(s, 'seed'), 0, 4294967295)) f('Der Startwert des Zufalls (Seed) fehlt oder ist ungültig.');
  if (!sp_istGanz(sp_lies(s, 'rng'), 0, 4294967295)) f('Der Zustand des Zufallsgenerators fehlt oder ist ungültig.');

  let rundenMax = 9999;
  if (zahl(s, 'rundenMax', 1, 9999, 'Die Zahl der Runden', true)) rundenMax = s.rundenMax;
  zahl(s, 'runde', 1, rundenMax, 'Die laufende Runde', true);
  const phase = sp_lies(s, 'phase');
  if (phase !== 'ereignis' && phase !== 'spieler' && phase !== 'bericht') f('Die Spielphase im Spielstand fehlt oder ist unbekannt (' + sp_zeige(phase) + ').');

  // --- Kennzahlen ---
  const ua = sp_lies(s, 'ua');
  if (!sp_istObjekt(ua)) f('Im Spielstand fehlen die Kennzahlen der Ukraine.');
  else {
    zahl(ua, 'geld', 0, 999999, 'Das Geld der Ukraine', false);
    zahl(ua, 'rekruten', 0, 999999, 'Die Zahl der Rekruten', false);
    zahl(ua, 'moral', 0, 100, 'Die Moral', false);
    zahl(ua, 'unterstuetzung', 0, 100, 'Die Unterstützung des Westens', false);
    wahr(ua, 'diploFrei', 'Die Angabe zur Diplomatie-Aktion');
    zahl(ua, 'letzteMobilisierung', -99, 9999, 'Die Runde der letzten Mobilisierung', false);
  }
  const ru = sp_lies(s, 'ru');
  if (!sp_istObjekt(ru)) f('Im Spielstand fehlen die Kennzahlen Russlands.');
  else {
    zahl(ru, 'geld', 0, 999999, 'Das Geld Russlands', false);
    zahl(ru, 'rekruten', 0, 999999, 'Die Zahl der russischen Rekruten', false);
    zahl(ru, 'sanktionenRest', 0, 99, 'Die Restdauer der Sanktionen', false);
  }

  // --- Regionen: genau die 33 bekannten ---
  const regionen = sp_lies(s, 'regionen');
  let regionenOk = false;
  if (!sp_istObjekt(regionen)) f('Im Spielstand fehlen die Regionen.');
  else {
    regionenOk = true;
    for (const k of Object.keys(regionen)) {
      if (!sp_istRegion(k)) { f('Im Spielstand steht eine unbekannte Region (' + sp_zeige(k) + ').'); regionenOk = false; }
    }
    for (const id of REGION_IDS) {
      const name = REGIONEN[id].name;
      const r = sp_lies(regionen, id);
      if (r === undefined) { f('Im Spielstand fehlt die Region ' + name + '.'); regionenOk = false; continue; }
      if (!sp_istObjekt(r)) { f('Die Region ' + name + ' ist im Spielstand beschädigt.'); regionenOk = false; continue; }
      if (!sp_istSeite(sp_lies(r, 'kontrolle'))) { f('Bei der Region ' + name + ' fehlt, wer sie kontrolliert.'); regionenOk = false; }
      zahl(r, 'befestigung', 0, REGELN.BEFESTIGUNG_MAX, 'Die Befestigung von ' + name, true);
      zahl(r, 'flugabwehr', 0, REGELN.FLUGABWEHR_MAX, 'Die Flugabwehr von ' + name, true);
      zahl(r, 'fabriken', 0, REGELN.FABRIK_MAX, 'Die Zahl der Fabriken in ' + name, true);
      zahl(r, 'schaden', 0, 99, 'Der Schaden in ' + name, true);
      zahl(r, 'schadenRest', 0, 99, 'Die Restdauer des Schadens in ' + name, true);
      if (!sp_regionListe(sp_lies(r, 'angegriffenVon'))) f('Bei der Region ' + name + ' ist die Liste der Angriffe ungültig.');
    }
  }

  // --- Einheiten ---
  const einheiten = sp_lies(s, 'einheiten');
  let hoechsteNr = 0;
  if (!Array.isArray(einheiten)) f('Im Spielstand fehlen die Einheiten.');
  else if (einheiten.length > REGION_IDS.length * REGELN.STAPEL_MAX * 2) f('Im Spielstand stehen mehr Einheiten, als auf die Karte passen.');
  else {
    const ids = new Set(), stapel = new Map();
    for (let i = 0; i < einheiten.length; i++) {
      const e = einheiten[i];
      let wer = 'Die ' + (i + 1) + '. Einheit';
      if (!sp_istObjekt(e)) { f(wer + ' im Spielstand ist beschädigt.'); continue; }
      const name = sp_lies(e, 'name');
      if (typeof name !== 'string' || name === '' || name.length > 60 || /[<>\u0000-\u001f\u007f]/.test(name)) f(wer + ' hat keinen gültigen Namen.');
      else wer = 'Die Einheit „' + name + '“';
      const id = sp_lies(e, 'id');
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,16}$/.test(id)) f(wer + ' hat keine gültige Kennung.');
      else if (ids.has(id)) f(wer + ' kommt im Spielstand doppelt vor.');
      else {
        ids.add(id);
        const m = /^e([0-9]{1,7})$/.exec(id);
        if (m) hoechsteNr = Math.max(hoechsteNr, Number(m[1]));
      }
      const seite = sp_lies(e, 'seite'), typ = sp_lies(e, 'typ'), region = sp_lies(e, 'region');
      if (!sp_istSeite(seite)) f(wer + ' gehört zu keiner gültigen Seite.');
      if (typeof typ !== 'string' || !sp_hat(TYPEN, typ)) f(wer + ' hat einen unbekannten Typ (' + sp_zeige(typ) + ').');
      zahl(e, 'staerke', 0, REGELN.STAERKE_MAX, 'Die Stärke von ' + wer.replace(/^Die /, 'der ').replace(/^der Einheit/, 'Einheit'), true);
      zahl(e, 'erfahrung', 0, REGELN.ERFAHRUNG_MAX, 'Die Erfahrung von ' + wer.replace(/^Die /, 'der ').replace(/^der Einheit/, 'Einheit'), true);
      wahr(e, 'fertig', 'Bei ' + wer.replace(/^Die /, 'der ').replace(/^der Einheit/, 'Einheit') + ': die Angabe „fertig“');
      wahr(e, 'gekaempft', 'Bei ' + wer.replace(/^Die /, 'der ').replace(/^der Einheit/, 'Einheit') + ': die Angabe „gekämpft“');
      if (!sp_istRegion(region)) { f(wer + ' steht in einer unbekannten Region (' + sp_zeige(region) + ').'); continue; }
      if (!sp_istSeite(seite)) continue;
      const platz = seite + ' ' + region;
      stapel.set(platz, (stapel.get(platz) || 0) + 1);
      if (stapel.get(platz) === REGELN.STAPEL_MAX + 1) {
        f('In ' + REGIONEN[region].name + ' stehen mehr als ' + REGELN.STAPEL_MAX + ' Einheiten einer Seite.');
      }
      if (regionenOk && regionen[region].kontrolle !== seite) {
        f(wer + ' steht in ' + REGIONEN[region].name + ', obwohl die Gegenseite diese Region kontrolliert.');
      }
    }
  }
  if (zahl(s, 'naechsteNr', 1, 999999, 'Der Zähler für neue Einheiten', true) && s.naechsteNr <= hoechsteNr) {
    f('Der Zähler für neue Einheiten passt nicht zu den vorhandenen Einheiten.');
  }
  sp_pruefeAusbau(s, f);

  // --- Bauaufträge ---
  const bau = sp_lies(s, 'bau');
  if (!Array.isArray(bau) || bau.length > 500) f('Die Liste der Bauaufträge fehlt oder ist ungültig.');
  else {
    for (let i = 0; i < bau.length; i++) {
      const b = bau[i];
      const wer = 'Der ' + (i + 1) + '. Bauauftrag';
      if (!sp_istObjekt(b)) { f(wer + ' ist beschädigt.'); continue; }
      const art = sp_lies(b, 'art'), typ = sp_lies(b, 'typ'), name = sp_lies(b, 'name');
      if (!sp_istSeite(sp_lies(b, 'seite'))) f(wer + ' gehört zu keiner gültigen Seite.');
      if (art !== 'einheit' && art !== 'fabrik') f(wer + ' hat eine unbekannte Art (' + sp_zeige(art) + ').');
      if (art === 'einheit' && (typeof typ !== 'string' || !sp_hat(TYPEN, typ))) f(wer + ' nennt einen unbekannten Einheitentyp (' + sp_zeige(typ) + ').');
      if (!sp_istRegion(sp_lies(b, 'region'))) f(wer + ' nennt eine unbekannte Region (' + sp_zeige(sp_lies(b, 'region')) + ').');
      zahl(b, 'fertigRunde', 1, 9999, 'Die Fertigstellung beim ' + (i + 1) + '. Bauauftrag', true);
      if (name !== undefined && name !== null && (typeof name !== 'string' || name.length > 60 || /[<>\u0000-\u001f\u007f]/.test(name))) f(wer + ' hat keinen gültigen Namen.');
      const st = sp_lies(b, 'staerke');
      if (st !== undefined && st !== null && !sp_istGanz(st, 1, REGELN.STAERKE_MAX)) f(wer + ' nennt eine ungültige Stärke (' + sp_zeige(st) + ').');
    }
  }

  // --- Auswahl ---
  const aus = sp_lies(s, 'auswahl');
  const ausRegion = sp_istObjekt(aus) ? sp_lies(aus, 'region') : undefined;
  const ausModus = sp_istObjekt(aus) ? sp_lies(aus, 'modus') : undefined;
  const ausListe = sp_istObjekt(aus) ? sp_lies(aus, 'einheiten') : undefined;
  if (!sp_istObjekt(aus) || (ausRegion !== null && !sp_istRegion(ausRegion)) || (ausModus !== null && ausModus !== 'bewegen' && ausModus !== 'angreifen')
    || !Array.isArray(ausListe) || ausListe.length > 50 || !ausListe.every(function (x) { return typeof x === 'string' && x.length <= 16; })) {
    f('Die Auswahl im Spielstand fehlt oder ist ungültig.');
  }

  zahl(s, 'kyjiwVerlorenSeit', 0, 9999, 'Der Zähler für die besetzte Hauptstadt', true);

  // --- Ereignis ---
  const er = sp_lies(s, 'ereignis');
  if (er !== undefined && er !== null) {
    const opt = sp_istObjekt(er) ? sp_lies(er, 'optionen') : undefined;
    const gew = sp_istObjekt(er) ? sp_lies(er, 'gewaehlt') : undefined;
    if (!sp_istObjekt(er) || typeof sp_lies(er, 'titel') !== 'string' || typeof sp_lies(er, 'text') !== 'string'
      || !Array.isArray(opt) || opt.length < 1 || opt.length > 8
      || !opt.every(function (o) { return sp_istObjekt(o) && typeof sp_lies(o, 'label') === 'string' && (sp_lies(o, 'effekte') === undefined || Array.isArray(o.effekte)) && (sp_lies(o, 'folgen') === undefined || Array.isArray(o.folgen)); })
      || (gew !== undefined && gew !== null && !sp_istGanz(gew, 0, opt.length - 1))) {
      f('Das Ereignis im Spielstand ist beschädigt.');
    }
  } else if (phase === 'ereignis') f('Der Spielstand wartet auf eine Entscheidung, enthält aber kein Ereignis.');
  if (!sp_istObjekt(sp_lies(s, 'ereignisLog'))) f('Das Verzeichnis der Ereignisse fehlt oder ist ungültig.');

  // --- Meldung, Gefecht, Bericht ---
  const meldung = sp_lies(s, 'meldung');
  if (meldung !== undefined && meldung !== null && (!sp_istObjekt(meldung) || typeof sp_lies(meldung, 'text') !== 'string')) f('Die letzte Meldung im Spielstand ist beschädigt.');
  const gefecht = sp_lies(s, 'gefecht');
  if (gefecht !== undefined && gefecht !== null && !sp_schrittOk(gefecht)) f('Das letzte Gefecht im Spielstand ist beschädigt.');
  const bericht = sp_lies(s, 'bericht');
  if (bericht !== undefined && bericht !== null) {
    const schritte = sp_istObjekt(bericht) ? sp_lies(bericht, 'schritte') : undefined;
    const zeilen = sp_istObjekt(bericht) ? sp_lies(bericht, 'zeilen') : undefined;
    if (!sp_istObjekt(bericht) || !Array.isArray(schritte) || !Array.isArray(zeilen) || schritte.length > 2000 || zeilen.length > 2000
      || !schritte.every(sp_schrittOk)
      || !zeilen.every(function (z) { return sp_istObjekt(z) && typeof sp_lies(z, 'text') === 'string'; })
      || (sp_lies(bericht, 'vorher') !== undefined && !sp_istObjekt(bericht.vorher)) || (sp_lies(bericht, 'nachher') !== undefined && !sp_istObjekt(bericht.nachher))) {
      f('Der Lagebericht im Spielstand ist beschädigt.');
    }
  } else if (phase === 'bericht') f('Der Spielstand steht beim Lagebericht, enthält aber keinen.');

  // --- Log und Verlauf ---
  const log = sp_lies(s, 'log');
  if (!Array.isArray(log) || log.length > 5000 || !log.every(function (z) { return sp_istObjekt(z) && typeof sp_lies(z, 'text') === 'string'; })) f('Das Protokoll im Spielstand fehlt oder ist beschädigt.');
  const verlauf = sp_lies(s, 'verlauf');
  if (!Array.isArray(verlauf) || verlauf.length > 5000 || !verlauf.every(sp_istObjekt)) f('Der Verlauf im Spielstand fehlt oder ist beschädigt.');

  // --- Zähler ---
  const zaehler = sp_lies(s, 'zaehler');
  if (!sp_istObjekt(zaehler)) f('Die Statistik im Spielstand fehlt.');
  else {
    for (const k of sp_ZAEHLER) {
      if (!sp_istGanz(sp_lies(zaehler, k), 0, 999999)) { f('Die Statistik im Spielstand ist beschädigt.'); break; }
    }
  }
  const merker = sp_lies(s, 'rundenMerker');
  if (!sp_istObjekt(merker) || !sp_regionListe(sp_lies(merker, 'verloren')) || !sp_regionListe(sp_lies(merker, 'befreit'))
    || !sp_istGanz(sp_lies(merker, 'abgewehrt'), 0, 999999) || !sp_istGanz(sp_lies(merker, 'treffer'), 0, 999999) || !sp_istGanz(sp_lies(merker, 'fremdErobert'), 0, 999999)) {
    f('Die Merkliste der laufenden Runde fehlt oder ist beschädigt.');
  }
  const tut = sp_lies(s, 'tutorial');
  if (!sp_istObjekt(tut) || typeof sp_lies(tut, 'aktiv') !== 'boolean' || !sp_istGanz(sp_lies(tut, 'schritt'), 0, 999)) f('Der Stand der Einführung fehlt oder ist ungültig.');

  // --- Ergebnis ---
  const erg = sp_lies(s, 'ergebnis');
  if (erg !== undefined && erg !== null) {
    const art = sp_istObjekt(erg) ? sp_lies(erg, 'art') : undefined;
    if (!sp_istObjekt(erg) || (art !== 'sieg' && art !== 'niederlage') || (sp_lies(erg, 'punkte') !== undefined && typeof erg.punkte !== 'number')
      || (sp_lies(erg, 'teile') !== undefined && !Array.isArray(erg.teile))) {
      f('Das Spielergebnis im Spielstand ist beschädigt.');
    }
  } else if (bildschirm === 'ende') f('Der Spielstand ist beendet, enthält aber kein Ergebnis.');
}

// Prüft einen Spielstand (das state-Objekt). Liefert { ok, fehler } – fehler ist ein deutscher Satz, liste nennt alle Funde.
function pruefeSpielstand(obj) {
  const liste = [];
  try {
    sp_pruefeAlles(obj, function (text) { if (liste.length < sp_MAX_FEHLER) liste.push(text); });
  } catch (e) {
    liste.length = 0;
    liste.push('Der Spielstand ist beschädigt und lässt sich nicht prüfen.');
  }
  if (liste.length === 0) return { ok: true, fehler: '', liste: liste };
  const mehr = liste.length - 1;
  return { ok: false, fehler: liste[0] + (mehr > 0 ? ' (und ' + mehr + (mehr === 1 ? ' weiterer Fehler)' : ' weitere Fehler)') : ''), liste: liste };
}

// ---------- Text <-> Spielstand ----------
// Der laufende Spielstand als kompakter Text; '' wenn kein Spiel läuft.
function speicherExport() {
  if (!sp_spielLaeuft()) return '';
  try {
    const kopie = Object.assign({}, state, { dialog: null });   // ein offener Dialog (z. B. „Speichern“) wird nicht mitgespeichert
    const stand = JSON.stringify(kopie);
    if (typeof stand !== 'string') return '';
    return '{"spiel":"' + sp_KENNUNG + '","version":' + REGELN.VERSION + ',"pruef":"' + sp_pruefsumme(stand) + '","stand":' + stand + '}';
  } catch (e) {
    return '';
  }
}

// Text lesen und vollständig prüfen. Liefert { ok, fehler, stand }; fasst state nicht an.
function sp_entziffere(text) {
  const nein = function (fehler) { return { ok: false, fehler: fehler, stand: null }; };
  if (typeof text !== 'string') return nein('Es wurde kein Text eingefügt.');
  if (text.length > sp_MAX_ZEICHEN) return nein('Der Text ist viel zu lang für einen Spielstand.');
  let t = text.trim();
  while (t.charAt(0) === '​') t = t.slice(1).trim();
  if (t === '') return nein('Das Feld ist leer. Füge zuerst den gesicherten Spielstand ein.');
  // Mail- und Notizprogramme brechen die lange Zeile um oder setzen etwas davor/dahinter: Umbrüche entfernen (der Export
  // enthält nie rohe Umbrüche) und nur den Teil von der ersten bis zur letzten geschweiften Klammer nehmen
  t = t.replace(/[\r\n]+/g, '');
  const erste = t.indexOf('{'), letzte = t.lastIndexOf('}');
  if (erste > 0 && erste < 40 && letzte > erste) t = t.slice(erste, letzte + 1);
  else if (erste === 0 && letzte > 0 && letzte < t.length - 1 && t.length - letzte < 40) t = t.slice(0, letzte + 1);
  const kopf = '{"spiel":"' + sp_KENNUNG + '"';
  if (t.charAt(0) !== '{') return nein('Das ist kein Spielstand von Krisenstab Europa. Füge den gesicherten Text vollständig und unverändert ein.');
  let huelle = null;
  try {
    huelle = JSON.parse(t);
  } catch (e) {
    if (t.slice(0, kopf.length) === kopf) return nein('Der Spielstand ist unvollständig oder beschädigt. Vermutlich wurde er nicht ganz kopiert.');
    return nein('Das ist kein Spielstand von Krisenstab Europa. Füge den gesicherten Text vollständig und unverändert ein.');
  }
  if (!sp_istObjekt(huelle) || sp_lies(huelle, 'spiel') !== sp_KENNUNG) return nein('Das ist kein Spielstand von Krisenstab Europa.');
  if (sp_lies(huelle, 'version') !== REGELN.VERSION) return nein(sp_versionsFehler(sp_lies(huelle, 'version')));
  const stand = sp_lies(huelle, 'stand'), pruef = sp_lies(huelle, 'pruef');
  if (!sp_istObjekt(stand) || typeof pruef !== 'string') return nein('Der Spielstand ist unvollständig: Es fehlen Teile.');
  let neuText = '';
  try { neuText = JSON.stringify(stand); } catch (e) { return nein('Der Spielstand ist beschädigt.'); }
  if (sp_pruefsumme(neuText) !== pruef) return nein('Der Spielstand wurde verändert oder beim Kopieren beschädigt (die Prüfsumme stimmt nicht).');
  const p = pruefeSpielstand(stand);
  if (!p.ok) return nein(p.fehler);
  return { ok: true, fehler: '', stand: stand };
}

// Einstellungen, die der Spieler in dieser Sitzung selbst geändert hat, gelten weiter; sonst zählen die gespeicherten.
function sp_mischeEinstellungen(neu) {
  try {
    if (!sp_istObjekt(state) || !sp_istObjekt(state.einstellungen)) return;
    const jetzt = state.einstellungen;
    let standard = null;
    if (typeof erzeugeStartState === 'function') standard = erzeugeStartState().einstellungen;
    if (!sp_istObjekt(standard)) return;
    if (typeof jetzt.ton === 'boolean' && jetzt.ton !== standard.ton) neu.einstellungen.ton = jetzt.ton;
    if (typeof jetzt.animation === 'boolean' && jetzt.animation !== standard.animation) neu.einstellungen.animation = jetzt.animation;
    if (sp_SCHRIFTEN.includes(jetzt.schrift) && jetzt.schrift !== standard.schrift) neu.einstellungen.schrift = jetzt.schrift;
  } catch (e) { /* dann gelten die gespeicherten Einstellungen */ }
}

// Geprüften Text als laufendes Spiel übernehmen
function sp_uebernehme(text) {
  const r = sp_entziffere(text);
  if (!r.ok) return sp_antwort(false, r.fehler);
  const neu = r.stand;                    // frisch aus JSON.parse: gehört niemandem sonst
  for (const k of sp_KANN_LEER) { if (!sp_hat(neu, k)) neu[k] = null; }
  neu.dialog = null;
  sp_mischeEinstellungen(neu);
  const wo = 'Runde ' + neu.runde + ' von ' + neu.rundenMax;
  neu.meldung = { text: 'Spielstand geladen: ' + wo + '.', art: 'gut' };
  state = neu;
  try { if (typeof clampAll === 'function') clampAll(); } catch (e) { /* der Stand ist geprüft, Aufräumen ist nur Zugabe */ }
  return sp_antwort(true, '', 'Spielstand geladen: ' + wo + '.');
}

// Spielstand aus Text laden. Liefert { ok, fehler }; bei Fehler bleibt das laufende Spiel unverändert.
function speicherImport(text) {
  try {
    return sp_uebernehme(text);
  } catch (e) {
    return sp_antwort(false, 'Der Spielstand konnte nicht geladen werden.');
  }
}

// ---------- Speicher des Browsers ----------
// liefert localStorage, wenn er wirklich benutzbar ist, sonst null
function sp_lager() {
  try {
    if (typeof localStorage === 'undefined' || localStorage === null) return null;
    const lager = localStorage;
    const probe = sp_KENNUNG + '-probe';
    lager.setItem(probe, '1');
    const ok = lager.getItem(probe) === '1';
    lager.removeItem(probe);
    return ok ? lager : null;
  } catch (e) {
    return null;
  }
}

// Nur lesen: prüft nicht, ob sich schreiben lässt (ein voller Speicher darf das Laden nicht verhindern)
function sp_leseLager() {
  try {
    if (typeof localStorage === 'undefined' || localStorage === null) return null;
    const lager = localStorage;
    lager.getItem(sp_KENNUNG + '-probe');
    return lager;
  } catch (e) {
    return null;
  }
}

function sp_slotNr(nr) {
  const n = (typeof nr === 'string' && /^[0-9]$/.test(nr)) ? Number(nr) : nr;
  return (typeof n === 'number' && Math.floor(n) === n && n >= 1 && n <= sp_SLOTS) ? n : 0;
}

function sp_zwei(n) { return (n < 10 ? '0' : '') + n; }

// Kurzbeschreibung des laufenden Spiels für die Liste der Speicherplätze
function sp_beschreibung() {
  const teile = [];
  for (const x of SZENARIEN) { if (x && x.id === state.szenarioId && typeof x.name === 'string') teile.push(x.name); }
  let runde = 'Runde ' + state.runde + ' von ' + state.rundenMax;
  try {
    if (typeof rundeText === 'function') { const t = rundeText(); if (typeof t === 'string' && t !== '') runde = t; }
  } catch (e) { /* dann die einfache Fassung */ }
  teile.push(runde);
  if (typeof state.schwierigkeit === 'string' && sp_hat(SCHWIERIGKEITEN, state.schwierigkeit)) teile.push(SCHWIERIGKEITEN[state.schwierigkeit].name);
  if (state.bildschirm === 'ende') teile.push('beendet');
  return teile.join(' · ');
}

// laufendes Spiel unter einem Schlüssel ablegen (mit Kurzbeschreibung daneben)
function sp_schreibe(schluessel) {
  if (!sp_spielLaeuft()) return sp_antwort(false, 'Es läuft kein Spiel, das gespeichert werden könnte.');
  const lager = sp_lager();
  if (lager === null) return sp_antwort(false, sp_TEXT_KEIN_LAGER);
  const text = speicherExport();
  if (text === '') return sp_antwort(false, 'Der Spielstand konnte nicht erstellt werden.');
  try {
    lager.setItem(schluessel, text);
    if (lager.getItem(schluessel) !== text) return sp_antwort(false, 'Der Browser hat den Spielstand nicht angenommen. Sichere ihn stattdessen als Text.');
  } catch (e) {
    return sp_antwort(false, 'Der Speicher des Browsers ist voll oder gesperrt. Sichere den Spielstand stattdessen als Text.');
  }
  try {
    lager.setItem(schluessel + '-info', JSON.stringify({ text: sp_beschreibung(), zeit: Date.now() }));
  } catch (e) { /* die Beschreibung ist nur Zugabe */ }
  return sp_antwort(true, '', 'Gespeichert.');
}

// Kurzbeschreibung eines belegten Schlüssels lesen
function sp_infoText(lager, schluessel) {
  let text = 'Spielstand';
  try {
    const info = JSON.parse(lager.getItem(schluessel + '-info'));
    if (sp_istObjekt(info)) {
      const t = sp_lies(info, 'text'), zeit = sp_lies(info, 'zeit');
      if (typeof t === 'string' && t !== '') text = sp_sauber(t, 120);
      if (sp_istZahl(zeit, 1, 8e15)) {
        const d = new Date(zeit);
        text += ' · gespeichert am ' + sp_zwei(d.getDate()) + '.' + sp_zwei(d.getMonth() + 1) + '. um ' + sp_zwei(d.getHours()) + ':' + sp_zwei(d.getMinutes()) + ' Uhr';
      }
    }
  } catch (e) { /* ohne Beschreibung bleibt „Spielstand“ */ }
  return text;
}

function sp_lade(schluessel, leerText) {
  const lager = sp_leseLager();
  if (lager === null) return sp_antwort(false, 'Laden aus dem Browser ist hier nicht möglich. Füge stattdessen einen als Text gesicherten Spielstand ein.');
  let roh = null;
  try { roh = lager.getItem(schluessel); } catch (e) { roh = null; }
  if (typeof roh !== 'string' || roh === '') return sp_antwort(false, leerText);
  return sp_uebernehme(roh);
}

// Die 3 Speicherplätze: [{ nr, belegt, text, verfuegbar }]. Ohne Browser-Speicher: text „nicht verfügbar“.
function speicherSlots() {
  const aus = [];
  let lager = null;
  try { lager = sp_leseLager(); } catch (e) { lager = null; }
  for (let nr = 1; nr <= sp_SLOTS; nr++) {
    const eintrag = { nr: nr, belegt: false, text: 'nicht verfügbar', verfuegbar: false };
    if (lager !== null) {
      try {
        const schluessel = sp_KENNUNG + '-slot-' + nr;
        const roh = lager.getItem(schluessel);
        eintrag.verfuegbar = true;
        eintrag.belegt = typeof roh === 'string' && roh !== '';
        eintrag.text = eintrag.belegt ? sp_infoText(lager, schluessel) : 'leer';
      } catch (e) {
        eintrag.verfuegbar = false; eintrag.belegt = false; eintrag.text = 'nicht verfügbar';
      }
    }
    aus.push(eintrag);
  }
  return aus;
}

// Laufendes Spiel auf Platz 1–3 speichern. Liefert { ok, fehler, text } und setzt state.meldung.
function speichereSlot(nr) {
  try {
    const n = sp_slotNr(nr);
    if (n === 0) return sp_antwort(false, 'Diesen Speicherplatz gibt es nicht.');
    const r = sp_schreibe(sp_KENNUNG + '-slot-' + n);
    if (r.ok) r.text = 'Spiel auf Speicherplatz ' + n + ' gespeichert.';
    if (sp_spielLaeuft()) state.meldung = { text: r.ok ? r.text : r.fehler, art: r.ok ? 'gut' : 'schlecht' };
    return r;
  } catch (e) {
    return sp_antwort(false, 'Das Speichern hat nicht geklappt.');
  }
}

// Spiel von Platz 1–3 laden. Liefert { ok, fehler, text }; bei Fehler bleibt das laufende Spiel unverändert.
function ladeSlot(nr) {
  try {
    const n = sp_slotNr(nr);
    if (n === 0) return sp_antwort(false, 'Diesen Speicherplatz gibt es nicht.');
    return sp_lade(sp_KENNUNG + '-slot-' + n, 'Speicherplatz ' + n + ' ist leer.');
  } catch (e) {
    return sp_antwort(false, 'Der Spielstand konnte nicht geladen werden.');
  }
}

// Automatische Sicherung am Rundenbeginn: still, wirft nie.
function autosave() {
  try {
    sp_autoMerker = { roh: null, ok: false };
    return sp_schreibe(sp_KENNUNG + '-auto');
  } catch (e) {
    return sp_antwort(false, 'Die automatische Sicherung hat nicht geklappt.');
  }
}

// Gibt es eine automatische Sicherung, die sich laden lässt?
function hatAutosave() {
  try {
    const lager = sp_leseLager();
    if (lager === null) return false;
    const roh = lager.getItem(sp_KENNUNG + '-auto');
    if (typeof roh !== 'string' || roh === '') return false;
    if (sp_autoMerker.roh !== roh) sp_autoMerker = { roh: roh, ok: sp_entziffere(roh).ok };
    return sp_autoMerker.ok;
  } catch (e) {
    return false;
  }
}

// Kurzbeschreibung der automatischen Sicherung („Invasion 2022 · Runde 5 von 24 · …“) oder ''
function sp_autosaveText() {
  try {
    if (!hatAutosave()) return '';
    return sp_infoText(sp_leseLager(), sp_KENNUNG + '-auto');
  } catch (e) {
    return '';
  }
}

function ladeAutosave() {
  try {
    return sp_lade(sp_KENNUNG + '-auto', 'Es gibt keine automatische Sicherung.');
  } catch (e) {
    return sp_antwort(false, 'Die automatische Sicherung konnte nicht geladen werden.');
  }
}
