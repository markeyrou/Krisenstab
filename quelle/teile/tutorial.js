// ===== TUTORIAL (Agent ui-tutorial, Logik) – geführte erste Runde nach TUTORIAL; fasst kein DOM an =====
// state.tutorial = { aktiv, schritt, runde?, erzwungen?, basis? }  (runde/erzwungen/basis sind optionale Zusatzfelder)

// Wird von tutorialNeu() gesetzt, damit die Oberfläche eine gespeicherte „schon gesehen“-Marke löscht
let tut_neuGewuenscht = false;

function tut_liste() { return (typeof TUTORIAL !== 'undefined' && Array.isArray(TUTORIAL)) ? TUTORIAL : []; }
function tut_t() { return (state !== null && typeof state === 'object' && state.tutorial !== null && typeof state.tutorial === 'object') ? state.tutorial : null; }

// Index eines Schritts nach id, sonst −1
function tut_index(id) {
  const l = tut_liste();
  for (let i = 0; i < l.length; i++) if (l[i] && l[i].id === id) return i;
  return -1;
}

// Läuft das Tutorial gerade (Spielbildschirm, aktiv, passendes Szenario)?
function tut_laeuft() {
  const t = tut_t();
  if (t === null || t.aktiv !== true || state.bildschirm !== 'spiel' || state.ergebnis) return false;
  if (state.szenarioId !== 'invasion2022' && t.erzwungen !== true) return false;
  const n = typeof t.schritt === 'number' ? t.schritt : -1;
  return n >= 0 && n < tut_liste().length;
}

// Ausbaustand der eigenen Regionen und Bauaufträge: steigt bei jedem Kauf
function tut_kaufMass() {
  let m = 0;
  if (state.regionen && typeof state.regionen === 'object') {
    for (const id of Object.keys(state.regionen)) {
      const r = state.regionen[id];
      if (!r || r.kontrolle !== 'ua') continue;
      m += (Number(r.befestigung) || 0) + (Number(r.flugabwehr) || 0) + (Number(r.fabriken) || 0);
    }
  }
  if (Array.isArray(state.bau)) for (const b of state.bau) if (b && b.seite === 'ua') m += 1;
  return m;
}

function tut_basisJetzt() {
  const ua = state.ua || {};
  return { geld: Number(ua.geld) || 0, rekruten: Number(ua.rekruten) || 0, mass: tut_kaufMass() };
}

function tut_setzeSchritt(n) {
  const t = tut_t();
  if (t === null) return;
  t.schritt = n;
  t.basis = tut_basisJetzt();
  if (n >= tut_liste().length) { t.aktiv = false; t.schritt = tut_liste().length; }
}

// Aktueller Schritt (Kopie mit nr/anzahl) oder null
function tutorialSchritt() {
  if (!tut_laeuft()) return null;
  const l = tut_liste(), t = state.tutorial, s = l[t.schritt];
  if (!s || typeof s !== 'object') return null;
  return { id: s.id, titel: s.titel, text: s.text, warteAuf: s.warteAuf || 'weiter', nr: t.schritt + 1, anzahl: l.length };
}

// Ein Schritt vor (Knopf „Weiter“); nach dem letzten endet das Tutorial
function tutorialWeiter() {
  if (!tut_laeuft()) return false;
  tut_setzeSchritt(state.tutorial.schritt + 1);
  return true;
}

function tutorialBeenden() {
  const t = tut_t();
  if (t === null) return false;
  t.aktiv = false;
  return true;
}

// Startet die Einführung neu (auch in anderen Szenarien, dann ab der laufenden Runde)
function tutorialNeu() {
  if (state === null || typeof state !== 'object') return false;
  state.tutorial = { aktiv: true, schritt: 0, runde: typeof state.runde === 'number' ? state.runde : 1, erzwungen: true };
  if (state.regionen && state.ua) state.tutorial.basis = tut_basisJetzt();
  tut_neuGewuenscht = true;
  return true;
}

// Ist die Bedingung des Schritts laut state erfüllt?
function tut_erfuellt(schritt, t) {
  const w = schritt.warteAuf || 'weiter';
  const b = (t.basis && typeof t.basis === 'object') ? t.basis : tut_basisJetzt();
  if (w === 'regionGewaehlt') {
    const id = state.auswahl ? state.auswahl.region : null;
    return typeof id === 'string' && typeof istRegion === 'function' && istRegion(id) && !!state.regionen[id] && state.regionen[id].kontrolle === 'ua';
  }
  if (w === 'bewegt') {
    return Array.isArray(state.einheiten) && state.einheiten.some(function (e) { return e && e.seite === 'ua' && e.fertig === true; });
  }
  if (w === 'gekauft') {
    const j = tut_basisJetzt();
    return j.geld < b.geld || j.rekruten < b.rekruten || j.mass > b.mass;
  }
  if (w === 'diplomatie') return !!state.ua && state.ua.diploFrei === false;
  if (w === 'rundeBeendet') return state.phase === 'bericht' || state.runde > (typeof t.runde === 'number' ? t.runde : 1);
  return false;   // 'weiter' und Unbekanntes: nur über den Knopf
}

// Rückt automatisch vor; liefert true, wenn sich etwas geändert hat
function tutorialPruefe() {
  if (!tut_laeuft()) return false;
  const t = state.tutorial, l = tut_liste();
  const vorher = JSON.stringify(t);
  if (typeof t.runde !== 'number') t.runde = state.runde;
  if (!t.basis || typeof t.basis !== 'object') t.basis = tut_basisJetzt();
  // Basis folgt Einnahmen nach oben, damit ein späterer Kauf erkannt wird
  const j = tut_basisJetzt();
  if (j.geld > t.basis.geld) t.basis.geld = j.geld;
  if (j.rekruten > t.basis.rekruten) t.basis.rekruten = j.rekruten;
  // Runde schon beendet? Dann direkt zum Lagebericht bzw. fertig
  const iBericht = tut_index('bericht');
  const rundeVorbei = state.runde > t.runde;
  if (rundeVorbei && state.phase !== 'bericht') { t.aktiv = false; return true; }
  if (state.phase === 'bericht' && iBericht >= 0 && t.schritt < iBericht) tut_setzeSchritt(iBericht);
  // Erfüllte Schritte überspringen
  for (let k = 0; k < l.length && t.aktiv && t.schritt < l.length; k++) {
    const s = l[t.schritt];
    if (!s || !tut_erfuellt(s, t)) break;
    tut_setzeSchritt(t.schritt + 1);
  }
  return JSON.stringify(t) !== vorher;
}
