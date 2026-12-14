// ===== PRUEFSTAND: Selbsttests, Automatik-Spieler, Simulation (Agent pruefstand, Präfix pr_) =====
// Reine Logik: fasst document/window nie an, Zufall nur über Seed-Generatoren.
// Der Zufallsspieler hat einen eigenen Seed-Zustand, damit state.rng nur vom Spiel selbst verbraucht wird.

// Stellschrauben des Automatik-Spielers (Spielweise, keine Spielregeln)
const pr_KONFIG = {
  ANGRIFF_AB: 1.45,        // ab dieser Prognose greift er an
  ANGRIFF_GENUG: 1.9,      // mehr Einheiten setzt er auf ein Ziel nicht an
  GEFAHR_HOCH: 0.75,       // Druck / Verteidigung, ab dem er verstärkt
  GEFAHR_AKUT: 0.95,       // ab hier füllt er sofort auf
  GEFAHR_VERLOREN: 2.5,    // hier gibt er kein Geld mehr aus (außer in der Hauptstadt)
  WACHE_HAUPTSTADT: 2,     // so viele Einheiten bleiben immer in der Hauptstadt
  GELD_POLSTER: 40,        // erst darüber kauft er Flugabwehr und Fabriken
  BEFEHLE_MAX: 60,         // Schutz gegen Endlosschleifen je Schritt
  VERSTOESSE_MAX: 40,      // so viele verschiedene Verstöße meldet die Simulation höchstens
  SPEICHER_PRAEFIX: 'krisenstab-europa-'
};
const pr_SEITEN = ['ua', 'ru'];
const pr_NOTEN = ['S', 'A', 'B', 'C', 'D'];
const pr_STUFEN = ['durchbruch', 'sieg', 'patt', 'abgewehrt'];

// ---------- kleine Hilfen ----------
function pr_hat(obj, schluessel) {
  return obj !== null && typeof obj === 'object' && typeof schluessel === 'string' && Object.prototype.hasOwnProperty.call(obj, schluessel);
}
function pr_zahl(x) { return typeof x === 'number' && isFinite(x); }
function pr_ganz(x, min, max) { return pr_zahl(x) && Math.floor(x) === x && x >= min && x <= max; }
function pr_text(x) { return typeof x === 'string' && x.trim() !== ''; }
function pr_regionOk(id) { return typeof id === 'string' && pr_hat(REGIONEN, id); }
function pr_rund(x, stellen) { const f = Math.pow(10, stellen); return Math.round(x * f) / f; }
function pr_diplo(id) {
  for (const a of DIPLO_AKTIONEN) { if (a && a.id === id) return a; }
  return null;
}
function pr_szenario(id) {
  if (typeof SZENARIEN === 'undefined' || !Array.isArray(SZENARIEN)) return null;
  for (const s of SZENARIEN) { if (s && s.id === id) return s; }
  return null;
}

// =====================================================================
// 1. SELBSTTESTS (prüfen Daten und reine Funktionen, verändern state nie)
// =====================================================================

function pr_testeRegionen() {
  const f = [];
  if (typeof REGION_IDS === 'undefined' || !Array.isArray(REGION_IDS) || typeof REGIONEN === 'undefined') return ['REGION_IDS oder REGIONEN fehlt'];
  if (REGION_IDS.length !== 33) f.push(REGION_IDS.length + ' statt 33 Regionen');
  if (Object.keys(REGIONEN).length !== REGION_IDS.length) f.push('REGIONEN und REGION_IDS sind verschieden lang');
  const land = { ua: 0, ru: 0, by: 0 };
  REGION_IDS.forEach(function (id, i) {
    if (REGION_IDS.indexOf(id) !== i) f.push('id doppelt: ' + id);
    if (!pr_regionOk(id)) { f.push('REGIONEN ohne ' + id); return; }
    const r = REGIONEN[id];
    if (r.id !== id) f.push(id + ': Feld id passt nicht');
    if (!pr_text(r.name) || !pr_text(r.hauptort)) f.push(id + ': Name oder Hauptort fehlt');
    if (!pr_hat(land, r.land)) f.push(id + ': Land ' + r.land); else land[r.land] += 1;
    if (typeof GELAENDE === 'undefined' || !pr_hat(GELAENDE, r.gelaende)) f.push(id + ': Gelände ' + r.gelaende);
    if (!pr_ganz(r.industrie, 1, 6)) f.push(id + ': Industrie ' + r.industrie);
    if (!pr_ganz(r.bevoelkerung, 1, 5)) f.push(id + ': Bevölkerung ' + r.bevoelkerung);
  });
  if (land.ua !== 25 || land.ru !== 6 || land.by !== 2) f.push('Länder ' + land.ua + '/' + land.ru + '/' + land.by + ' statt 25/6/2');
  return f;
}

function pr_testeNachbarn() {
  const f = [];
  for (const id of REGION_IDS) {
    const nb = REGIONEN[id] && REGIONEN[id].nachbarn;
    if (!Array.isArray(nb) || nb.length === 0) { f.push(id + ': keine Nachbarn'); continue; }
    nb.forEach(function (n, i) {
      if (!pr_regionOk(n)) { f.push(id + ': unbekannter Nachbar ' + n); return; }
      if (n === id) f.push(id + ': Nachbar von sich selbst');
      if (nb.indexOf(n) !== i) f.push(id + ': Nachbar doppelt ' + n);
      if (!Array.isArray(REGIONEN[n].nachbarn) || REGIONEN[n].nachbarn.indexOf(id) < 0) f.push(id + ' → ' + n + ' nicht symmetrisch');
    });
  }
  // alle Regionen müssen von der Hauptstadt aus erreichbar sein
  const start = REGELN.HAUPTSTADT;
  if (!pr_regionOk(start)) return f.concat(['Hauptstadt ' + start + ' ist keine Region']);
  const gesehen = [start];
  for (let i = 0; i < gesehen.length; i++) {
    for (const n of (REGIONEN[gesehen[i]].nachbarn || [])) { if (pr_regionOk(n) && gesehen.indexOf(n) < 0) gesehen.push(n); }
  }
  if (gesehen.length !== REGION_IDS.length) f.push('Karte nicht zusammenhängend: ' + gesehen.length + ' von ' + REGION_IDS.length + ' erreichbar');
  return f;
}

function pr_testeRegeln() {
  const f = [];
  if (typeof REGELN === 'undefined' || REGELN === null) return ['REGELN fehlt'];
  for (const k of Object.keys(REGELN)) {
    const w = REGELN[k];
    if (k === 'STUFEN' || k === 'HAUPTSTADT' || k === 'WAFFEN_REGION') continue;
    if (!pr_zahl(w)) f.push(k + ' ist keine Zahl');
  }
  if (!pr_regionOk(REGELN.HAUPTSTADT)) f.push('HAUPTSTADT ungültig');
  if (!pr_regionOk(REGELN.WAFFEN_REGION)) f.push('WAFFEN_REGION ungültig');
  if (!(REGELN.ZUFALL_MIN > 0 && REGELN.ZUFALL_MIN <= REGELN.ZUFALL_MAX)) f.push('Zufallsbereich ungültig');
  if (!pr_ganz(REGELN.STAPEL_MAX, 1, 99) || !pr_ganz(REGELN.STAERKE_MAX, 1, 99) || !pr_ganz(REGELN.STAERKE_NEU, 1, REGELN.STAERKE_MAX)) f.push('Stapel- oder Stärkegrenzen ungültig');
  const st = REGELN.STUFEN;
  if (!Array.isArray(st) || st.length !== 4) return f.concat(['STUFEN braucht 4 Einträge']);
  st.forEach(function (s, i) {
    if (!s || pr_STUFEN.indexOf(s.id) !== i) f.push('Stufe ' + i + ': id ' + (s && s.id));
    if (!s || !pr_text(s.name) || !pr_zahl(s.ab) || !pr_ganz(s.verlustVerteidiger, 0, 99) || !pr_ganz(s.verlustAngreifer, 0, 99) || typeof s.erobert !== 'boolean') f.push('Stufe ' + i + ' unvollständig');
    if (i > 0 && s && st[i - 1] && !(s.ab < st[i - 1].ab)) f.push('Stufen nicht absteigend sortiert');
  });
  if (st[3] && st[3].ab !== 0) f.push('letzte Stufe muss ab 0 gelten');
  return f;
}

function pr_testeTypen() {
  const f = [];
  if (typeof TYPEN === 'undefined' || TYPEN === null) return ['TYPEN fehlt'];
  const ids = Object.keys(TYPEN);
  for (const soll of ['inf', 'pz', 'art']) { if (!pr_hat(TYPEN, soll)) f.push('Typ ' + soll + ' fehlt'); }
  for (const id of ids) {
    const t = TYPEN[id];
    if (!t || t.id !== id) { f.push(id + ': id passt nicht'); continue; }
    if (!pr_text(t.name) || !pr_text(t.kurz) || !pr_text(t.text)) f.push(id + ': Name, Kürzel oder Text fehlt');
    if (!(pr_zahl(t.angriff) && t.angriff > 0) || !(pr_zahl(t.verteidigung) && t.verteidigung > 0)) f.push(id + ': Angriff/Verteidigung');
    if (!pr_ganz(t.reichweite, 1, 9) || !pr_ganz(t.bauzeit, 1, 99)) f.push(id + ': Reichweite/Bauzeit');
    if (!pr_ganz(t.geld, 1, 9999) || !pr_ganz(t.rekruten, 0, 9999)) f.push(id + ': Kosten');
  }
  return f;
}

function pr_testeGelaendeUndStufen() {
  const f = [];
  if (typeof GELAENDE === 'undefined' || typeof SCHWIERIGKEITEN === 'undefined') return ['GELAENDE oder SCHWIERIGKEITEN fehlt'];
  for (const id of ['ebene', 'wald', 'stadt', 'engpass']) {
    if (!pr_hat(GELAENDE, id)) { f.push('Gelände ' + id + ' fehlt'); continue; }
    if (!pr_text(GELAENDE[id].name) || !(pr_zahl(GELAENDE[id].faktor) && GELAENDE[id].faktor >= 1)) f.push('Gelände ' + id + ' unvollständig');
  }
  let davor = null;
  for (const id of ['leicht', 'normal', 'schwer']) {
    if (!pr_hat(SCHWIERIGKEITEN, id)) { f.push('Schwierigkeit ' + id + ' fehlt'); continue; }
    const s = SCHWIERIGKEITEN[id];
    if (!pr_text(s.name) || !pr_text(s.text)) f.push(id + ': Name oder Text fehlt');
    if (!(pr_zahl(s.uaGeldFaktor) && s.uaGeldFaktor > 0) || !pr_ganz(s.ruGeld, 0, 9999) || !pr_ganz(s.ruRekruten, 0, 9999) || !(pr_zahl(s.kiSchwelle) && s.kiSchwelle > 0)) f.push(id + ': Zahlen unvollständig');
    if (davor && !(s.kiSchwelle < davor.kiSchwelle && s.ruGeld > davor.ruGeld && s.uaGeldFaktor < davor.uaGeldFaktor)) f.push(id + ' ist nicht schwerer als die Stufe davor');
    davor = s;
  }
  return f;
}

function pr_testeDiplo() {
  const f = [];
  if (typeof DIPLO_AKTIONEN === 'undefined' || !Array.isArray(DIPLO_AKTIONEN)) return ['DIPLO_AKTIONEN fehlt'];
  for (const soll of ['rede', 'geld', 'waffen', 'sanktionen']) { if (!pr_diplo(soll)) f.push('Aktion ' + soll + ' fehlt'); }
  DIPLO_AKTIONEN.forEach(function (a, i) {
    if (!a || !pr_text(a.id)) { f.push('Aktion ' + i + ' ohne id'); return; }
    if (!pr_text(a.name) || !pr_text(a.text)) f.push(a.id + ': Name oder Text fehlt');
    if (!pr_ganz(a.ab, 0, 100)) f.push(a.id + ': Schwelle ab');
    if (!pr_zahl(a.unterstuetzung) || a.unterstuetzung === 0) f.push(a.id + ': Unterstützung');
    if (a.id === 'geld' && !pr_ganz(a.geld, 1, 9999)) f.push('geld: Betrag fehlt');
    if (a.id === 'waffen' && !pr_ganz(a.staerke, 1, REGELN.STAERKE_MAX)) f.push('waffen: Stärke fehlt');
    if (a.id === 'sanktionen' && (!(pr_zahl(a.ruFaktor) && a.ruFaktor > 0 && a.ruFaktor < 1) || !pr_ganz(a.runden, 1, 99))) f.push('sanktionen: Faktor oder Dauer fehlt');
    if (a.unterstuetzung < 0 && a.ab + a.unterstuetzung < 0) f.push(a.id + ': kostet mehr Unterstützung als die Schwelle');
  });
  return f;
}

function pr_testeSzenario(sz) {
  const f = [];
  if (!sz || typeof sz !== 'object') return ['kein Objekt'];
  for (const k of ['id', 'name', 'kurz', 'beschreibung', 'startText']) { if (!pr_text(sz[k])) f.push('Text ' + k + ' fehlt'); }
  if (!pr_ganz(sz.rundenMax, 1, 999)) f.push('rundenMax');
  if (!pr_ganz(sz.startJahr, 1900, 2100) || !pr_ganz(sz.startMonat, 1, 12)) f.push('Startdatum');
  const ua = sz.start && sz.start.ua, ru = sz.start && sz.start.ru;
  if (!ua || !pr_ganz(ua.geld, 0, 9999) || !pr_ganz(ua.rekruten, 0, 9999) || !pr_ganz(ua.moral, 1, 100) || !pr_ganz(ua.unterstuetzung, 0, 100)) f.push('Startwerte ua');
  if (!ru || !pr_ganz(ru.geld, 0, 9999) || !pr_ganz(ru.rekruten, 0, 9999)) f.push('Startwerte ru');
  // Kontrolle
  const kRu = Array.isArray(sz.kontrolleRu) ? sz.kontrolleRu : null;
  if (!kRu) return f.concat(['kontrolleRu fehlt']);
  kRu.forEach(function (id, i) {
    if (!pr_regionOk(id)) f.push('kontrolleRu: unbekannte Region ' + id);
    if (kRu.indexOf(id) !== i) f.push('kontrolleRu: doppelt ' + id);
  });
  if (kRu.indexOf(REGELN.HAUPTSTADT) >= 0) f.push('Hauptstadt ist zu Beginn besetzt');
  if (!REGION_IDS.some(function (id) { return REGIONEN[id].land === 'ua' && kRu.indexOf(id) >= 0; })) f.push('keine ukrainische Region besetzt: sofortiger Sieg');
  for (const id of REGION_IDS) { if (REGIONEN[id].land !== 'ua' && kRu.indexOf(id) < 0) f.push(id + ' (fremdes Gebiet) ist zu Beginn ukrainisch kontrolliert'); }
  // Befestigung
  const bef = (sz.befestigung && typeof sz.befestigung === 'object') ? sz.befestigung : {};
  for (const id of Object.keys(bef)) {
    if (!pr_regionOk(id)) f.push('befestigung: unbekannte Region ' + id);
    else if (!pr_ganz(bef[id], 0, REGELN.BEFESTIGUNG_MAX)) f.push('befestigung ' + id + ': Stufe ' + bef[id]);
  }
  // Einheiten: gültig, in eigener Kontrolle, Stapelgrenze
  const liste = Array.isArray(sz.einheiten) ? sz.einheiten : [];
  const stapel = {}, namen = {}, anzahl = { ua: 0, ru: 0 };
  liste.forEach(function (e, i) {
    if (!e || pr_SEITEN.indexOf(e.seite) < 0 || !pr_hat(TYPEN, e.typ) || !pr_regionOk(e.region)) { f.push('Einheit ' + (i + 1) + ': Seite, Typ oder Region ungültig'); return; }
    if (!pr_text(e.name)) f.push('Einheit ' + (i + 1) + ' ohne Namen');
    else if (pr_hat(namen, e.name)) f.push('Einheitenname doppelt: ' + e.name); else namen[e.name] = true;
    if (!pr_ganz(e.staerke, 1, REGELN.STAERKE_MAX)) f.push(e.name + ': Stärke ' + e.staerke);
    if (!pr_ganz(e.erfahrung, 0, REGELN.ERFAHRUNG_MAX)) f.push(e.name + ': Erfahrung ' + e.erfahrung);
    const kontrolle = kRu.indexOf(e.region) >= 0 ? 'ru' : 'ua';
    if (kontrolle !== e.seite) f.push(e.name + ' steht in gegnerisch kontrollierter Region ' + e.region);
    const k = e.seite + ':' + e.region;
    stapel[k] = (pr_hat(stapel, k) ? stapel[k] : 0) + 1;
    if (stapel[k] === REGELN.STAPEL_MAX + 1) f.push('Stapelgrenze überschritten in ' + e.region + ' (' + e.seite + ')');
    anzahl[e.seite] += 1;
  });
  if (anzahl.ua === 0 || anzahl.ru === 0) f.push('eine Seite hat keine Einheiten');
  // Ziele der KI
  const ziele = Array.isArray(sz.ziele) ? sz.ziele : [];
  if (ziele.length === 0) f.push('ziele fehlen');
  for (const z of ziele) { if (!z || !pr_regionOk(z.region) || !(pr_zahl(z.gewicht) && z.gewicht > 0)) f.push('Ziel ungültig: ' + (z && z.region)); }
  // Siegstufen und Noten
  const st = Array.isArray(sz.siegstufen) ? sz.siegstufen : [];
  if (st.length < 2) f.push('siegstufen fehlen');
  let sieg = false, niederlage = false;
  st.forEach(function (s, i) {
    if (!s || !pr_ganz(s.ab, 0, 25) || !pr_text(s.stufe) || !pr_text(s.titel) || (s.art !== 'sieg' && s.art !== 'niederlage')) { f.push('Siegstufe ' + i + ' unvollständig'); return; }
    if (i > 0 && st[i - 1] && !(s.ab < st[i - 1].ab)) f.push('Siegstufen nicht absteigend');
    if (i > 0 && st[i - 1] && st[i - 1].art === 'niederlage' && s.art === 'sieg') f.push('Sieg unterhalb einer Niederlage');
    if (s.art === 'sieg') sieg = true; else niederlage = true;
  });
  if (st.length && st[st.length - 1] && st[st.length - 1].ab !== 0) f.push('letzte Siegstufe muss ab 0 gelten');
  if (!sieg || !niederlage) f.push('Sieg und Niederlage müssen beide erreichbar sein');
  const n = sz.noten;
  if (!n || !pr_zahl(n.S) || !pr_zahl(n.A) || !pr_zahl(n.B) || !pr_zahl(n.C) || !(n.S > n.A && n.A > n.B && n.B > n.C && n.C > 0)) f.push('Notenschwellen ungültig');
  return f;
}

// Effekt-Format nach Bauplan G; liefert '' oder die Beanstandung
function pr_effektFehler(e) {
  if (!e || typeof e !== 'object') return 'kein Objekt';
  if (e.typ === 'ua') return (['geld', 'rekruten', 'moral', 'unterstuetzung'].indexOf(e.feld) >= 0 && pr_zahl(e.d) && e.d !== 0) ? '' : 'ua-Effekt ungültig';
  if (e.typ === 'ru') return (['geld', 'rekruten'].indexOf(e.feld) >= 0 && pr_zahl(e.d) && e.d !== 0) ? '' : 'ru-Effekt ungültig';
  if (e.typ === 'region') {
    const ort = pr_regionOk(e.region) || ['zufallUa', 'front', 'hauptstadt'].indexOf(e.region) >= 0;
    return (ort && ['befestigung', 'flugabwehr', 'schaden'].indexOf(e.feld) >= 0 && pr_zahl(e.d) && e.d !== 0) ? '' : 'Regions-Effekt ungültig';
  }
  if (e.typ === 'einheit') {
    const ort = pr_regionOk(e.region) || ['hauptstadt', 'west'].indexOf(e.region) >= 0;
    return (ort && pr_hat(TYPEN, e.einheitTyp) && pr_ganz(e.staerke, 1, REGELN.STAERKE_MAX)) ? '' : 'Einheiten-Effekt ungültig';
  }
  return 'unbekannter Effekt-Typ ' + e.typ;
}

function pr_testeEreignisse() {
  const f = [];
  if (typeof EREIGNISSE === 'undefined' || !Array.isArray(EREIGNISSE)) return ['EREIGNISSE fehlt'];
  if (EREIGNISSE.length < 4) f.push('nur ' + EREIGNISSE.length + ' Ereignisse');
  const ids = {};
  EREIGNISSE.forEach(function (ev, i) {
    if (!ev || !pr_text(ev.id)) { f.push('Ereignis ' + i + ' ohne id'); return; }
    if (pr_hat(ids, ev.id)) f.push('id doppelt: ' + ev.id); else ids[ev.id] = true;
    if (!pr_text(ev.titel) || !pr_text(ev.text)) f.push(ev.id + ': Titel oder Text fehlt');
    if (ev.bedingung !== null && ev.bedingung !== undefined && typeof ev.bedingung !== 'function') f.push(ev.id + ': Bedingung ist keine Funktion');
    if (!Array.isArray(ev.optionen) || ev.optionen.length !== 2) { f.push(ev.id + ': braucht genau 2 Optionen'); return; }
    ev.optionen.forEach(function (o, k) {
      if (!o || !pr_text(o.label)) { f.push(ev.id + ': Option ' + (k + 1) + ' ohne Beschriftung'); return; }
      if (!Array.isArray(o.effekte) || o.effekte.length === 0) { f.push(ev.id + ': Option ' + (k + 1) + ' ohne Effekte'); return; }
      for (const e of o.effekte) { const t = pr_effektFehler(e); if (t) f.push(ev.id + ', Option ' + (k + 1) + ': ' + t); }
    });
    if (ev.optionen[0] && ev.optionen[1] && ev.optionen[0].label === ev.optionen[1].label) f.push(ev.id + ': beide Optionen heißen gleich');
  });
  return f;
}

function pr_testeSeed() {
  const f = [];
  if (typeof mulberry32 !== 'function') return ['mulberry32 fehlt'];
  // gleiche Saat → gleiche Folge; Werte in [0, 1); Zustand ist eine ganze Zahl
  const folge = function (saat, n) {
    const aus = [];
    let z = saat;
    for (let i = 0; i < n; i++) { const p = mulberry32(z); aus.push(p[0]); z = p[1]; }
    return aus;
  };
  const a = folge(12345, 500), b = folge(12345, 500), c = folge(12346, 500);
  let summe = 0, gleich = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) { f.push('gleiche Saat liefert verschiedene Werte'); break; }
    if (!(pr_zahl(a[i]) && a[i] >= 0 && a[i] < 1)) { f.push('Wert außerhalb [0, 1): ' + a[i]); break; }
    if (a[i] === c[i]) gleich += 1;
    summe += a[i];
  }
  if (gleich > 5) f.push('benachbarte Saaten liefern fast dieselbe Folge');
  const mittel = summe / a.length;
  if (!(mittel > 0.42 && mittel < 0.58)) f.push('Mittelwert ' + pr_rund(mittel, 3) + ' ist schief');
  const p = mulberry32(7);
  if (!Array.isArray(p) || p.length !== 2 || !pr_ganz(p[1], 0, 4294967295)) f.push('Rückgabe ist nicht [wert, neuerZustand]');
  if (typeof seedAusEingabe === 'function') {
    const s1 = seedAusEingabe('Kyjiw'), s2 = seedAusEingabe('Kyjiw'), s3 = seedAusEingabe('Odessa');
    if (s1 !== s2) f.push('seedAusEingabe ist nicht reproduzierbar');
    if (!pr_ganz(s1, 0, 4294967295)) f.push('seedAusEingabe liefert keine ganze Zahl');
    if (s1 === s3) f.push('verschiedene Eingaben ergeben denselben Seed');
    if (seedAusEingabe(42) !== 42 || seedAusEingabe('42') !== 42) f.push('Zahlen-Seed wird nicht übernommen');
  } else {
    f.push('seedAusEingabe fehlt');
  }
  return f;
}

// alle Namen der Logik-Schnittstelle aus Bauplan G
function pr_testeSchnittstelle() {
  const liste = [
    ['mulberry32', typeof mulberry32], ['rngNaechste', typeof rngNaechste], ['rngGanz', typeof rngGanz], ['rngChance', typeof rngChance],
    ['rngWahl', typeof rngWahl], ['seedAusEingabe', typeof seedAusEingabe], ['erzeugeStartState', typeof erzeugeStartState],
    ['neuesSpiel', typeof neuesSpiel], ['beendeRunde', typeof beendeRunde], ['schliesseBericht', typeof schliesseBericht],
    ['zurueckZumStart', typeof zurueckZumStart], ['clampAll', typeof clampAll], ['logge', typeof logge], ['datumText', typeof datumText],
    ['rundeText', typeof rundeText], ['oeffneDialog', typeof oeffneDialog], ['schliesseDialog', typeof schliesseDialog],
    ['setzeEinstellung', typeof setzeEinstellung], ['istRegion', typeof istRegion], ['szenario', typeof szenario], ['nachbarn', typeof nachbarn],
    ['einheit', typeof einheit], ['einheitenIn', typeof einheitenIn], ['istFront', typeof istFront], ['regionenVon', typeof regionenVon],
    ['anzahlUaRegionen', typeof anzahlUaRegionen], ['staerkeSumme', typeof staerkeSumme], ['waehleRegion', typeof waehleRegion],
    ['waehleEinheit', typeof waehleEinheit], ['setzeModus', typeof setzeModus], ['auswahlLeeren', typeof auswahlLeeren],
    ['gefechtPrognose', typeof gefechtPrognose], ['loeseGefecht', typeof loeseGefecht], ['rueckzugsZiel', typeof rueckzugsZiel],
    ['verteidigungsWert', typeof verteidigungsWert], ['angriffsWert', typeof angriffsWert],
    ['bewegungsZiele', typeof bewegungsZiele], ['angriffsZiele', typeof angriffsZiele], ['befehlBewegen', typeof befehlBewegen],
    ['befehlAngreifen', typeof befehlAngreifen], ['befehlAuffuellen', typeof befehlAuffuellen], ['befehlBefestigen', typeof befehlBefestigen],
    ['befehlFlugabwehr', typeof befehlFlugabwehr], ['befehlFabrik', typeof befehlFabrik], ['befehlAufstellen', typeof befehlAufstellen],
    ['befehlMobilisieren', typeof befehlMobilisieren], ['befehlStatus', typeof befehlStatus],
    ['effektiveIndustrie', typeof effektiveIndustrie], ['einkommen', typeof einkommen], ['wirtschaft_rundenbeginn', typeof wirtschaft_rundenbeginn],
    ['kosten', typeof kosten], ['diploStatus', typeof diploStatus], ['diploAktion', typeof diploAktion], ['diplomatie_rundenende', typeof diplomatie_rundenende],
    ['ki_raketen', typeof ki_raketen], ['ki_zug', typeof ki_zug],
    ['ereignis_ziehe', typeof ereignis_ziehe], ['waehleEreignisOption', typeof waehleEreignisOption], ['wendeEffekteAn', typeof wendeEffekteAn],
    ['effektText', typeof effektText], ['wertung_rundenende', typeof wertung_rundenende], ['pruefeEnde', typeof pruefeEnde], ['berechnePunkte', typeof berechnePunkte],
    ['speicherExport', typeof speicherExport], ['pruefeSpielstand', typeof pruefeSpielstand], ['speicherImport', typeof speicherImport],
    ['speicherSlots', typeof speicherSlots], ['speichereSlot', typeof speichereSlot], ['ladeSlot', typeof ladeSlot], ['autosave', typeof autosave],
    ['hatAutosave', typeof hatAutosave], ['ladeAutosave', typeof ladeAutosave],
    ['beraterTipp', typeof beraterTipp], ['bedrohung', typeof bedrohung],
    ['runSelfTests', typeof runSelfTests], ['autoSpielerZug', typeof autoSpielerZug], ['simuliere', typeof simuliere]
  ];
  const fehlt = liste.filter(function (p) { return p[1] !== 'function'; }).map(function (p) { return p[0]; });
  return fehlt.length ? ['fehlt: ' + fehlt.join(', ')] : [];
}

// Karte: jede Spielregion braucht Umriss und Mittelpunkt (nur wenn die Geodaten geladen sind)
function pr_testeGeo() {
  const f = [];
  if (!GEO || typeof GEO !== 'object' || !GEO.regionen) return ['GEO.regionen fehlt'];
  for (const id of REGION_IDS) {
    if (!pr_hat(GEO.regionen, id)) { f.push('Umriss fehlt: ' + id); continue; }
    const g = GEO.regionen[id];
    if (!g || !pr_text(g.d)) f.push(id + ': Pfad leer');
    if (!g || !Array.isArray(g.mitte) || g.mitte.length !== 2 || !pr_zahl(g.mitte[0]) || !pr_zahl(g.mitte[1])) f.push(id + ': Mittelpunkt ungültig');
  }
  for (const id of Object.keys(GEO.regionen)) { if (!pr_regionOk(id)) f.push('Umriss ohne Region: ' + id); }
  return f;
}

function pr_stateAbdruck() {
  try { return JSON.stringify(state === undefined ? null : state); } catch (fehler) { return 'nicht JSON-fähig'; }
}

// Führt alle Selbsttests aus. Rückgabe { bestanden, gesamt, ergebnisse:[{ name, ok, info }] }; state bleibt unverändert.
function runSelfTests() {
  const vorher = pr_stateAbdruck();
  const ergebnisse = [];
  const pruefe = function (name, fn) {
    let fehler;
    try { fehler = fn(); } catch (ausnahme) { fehler = ['Ausnahme: ' + (ausnahme && ausnahme.message ? ausnahme.message : String(ausnahme))]; }
    if (!Array.isArray(fehler)) fehler = ['Test liefert keine Liste'];
    const mehr = fehler.length > 3 ? ' … (+' + (fehler.length - 3) + ')' : '';
    ergebnisse.push({ name: name, ok: fehler.length === 0, info: fehler.slice(0, 3).join('; ') + mehr });
  };
  pruefe('33 Regionen mit vollständigen Angaben', pr_testeRegionen);
  pruefe('Nachbarschaften symmetrisch, Karte zusammenhängend', pr_testeNachbarn);
  pruefe('Regeln: alle Zahlen und Gefechtsstufen', pr_testeRegeln);
  pruefe('Einheitentypen vollständig', pr_testeTypen);
  pruefe('Gelände und Schwierigkeitsgrade', pr_testeGelaendeUndStufen);
  pruefe('Diplomatie-Aktionen vollständig', pr_testeDiplo);
  pruefe('Szenarien vorhanden, ids eindeutig', function () {
    if (typeof SZENARIEN === 'undefined' || !Array.isArray(SZENARIEN) || SZENARIEN.length === 0) return ['kein Szenario'];
    const ids = SZENARIEN.map(function (s) { return s && s.id; });
    return ids.filter(function (id, i) { return ids.indexOf(id) !== i; }).map(function (id) { return 'id doppelt: ' + id; });
  });
  if (typeof SZENARIEN !== 'undefined' && Array.isArray(SZENARIEN)) {
    SZENARIEN.forEach(function (sz, i) {
      pruefe('Szenario „' + (sz && pr_text(sz.name) ? sz.name : i + 1) + '“ gültig', function () { return pr_testeSzenario(sz); });
    });
  }
  pruefe('Ereignisse: je 2 Optionen, gültige Effekte', pr_testeEreignisse);
  pruefe('Seed-Generator reproduzierbar', pr_testeSeed);
  pruefe('Logik-Schnittstelle vollständig', pr_testeSchnittstelle);
  if (typeof GEO !== 'undefined') pruefe('Karte: Umriss und Mittelpunkt je Region', pr_testeGeo);
  pruefe('Selbsttests lassen state unverändert', function () { return pr_stateAbdruck() === vorher ? [] : ['state wurde verändert']; });

  const bestanden = ergebnisse.filter(function (e) { return e.ok; }).length;
  const zeilen = ['Selbsttests: ' + bestanden + ' von ' + ergebnisse.length + ' bestanden'];
  for (const e of ergebnisse) { if (!e.ok) zeilen.push('  ✗ ' + e.name + ': ' + e.info); }
  // im Browser nur melden, wenn etwas fehlschlägt (das Spiel soll ohne Konsolenmeldungen laufen); in Node immer
  const imBrowser = typeof document !== 'undefined';
  if ((!imBrowser || bestanden < ergebnisse.length) && typeof console !== 'undefined' && console && typeof console.log === 'function') console.log(zeilen.join('\n'));
  return { bestanden: bestanden, gesamt: ergebnisse.length, ergebnisse: ergebnisse };
}

// =====================================================================
// 2. ZUSTANDSPRÜFUNG (Bereiche, NaN, Format) – nach jedem Simulationsschritt
// =====================================================================

// kein undefined, kein NaN/Infinity, keine Funktionen
function pr_pruefeJson(wert, pfad, f, tiefe) {
  if (f.length > 20 || tiefe > 12) return;
  if (wert === undefined) { f.push(pfad + ' ist undefined'); return; }
  if (typeof wert === 'function') { f.push(pfad + ' ist eine Funktion'); return; }
  if (typeof wert === 'number') { if (!isFinite(wert)) f.push(pfad + ' ist ' + wert); return; }
  if (wert === null || typeof wert !== 'object') return;
  if (Array.isArray(wert)) {
    for (let i = 0; i < wert.length; i++) pr_pruefeJson(wert[i], pfad + '[' + i + ']', f, tiefe + 1);
    return;
  }
  for (const k of Object.keys(wert)) pr_pruefeJson(wert[k], pfad + '.' + k, f, tiefe + 1);
}

// Format G
function pr_pruefeGefecht(g, wo, f) {
  if (!g || typeof g !== 'object') { f.push(wo + ': kein Gefechtsobjekt'); return; }
  if (g.typ !== 'gefecht') f.push(wo + ': typ ist ' + g.typ);
  if (pr_SEITEN.indexOf(g.angreifer) < 0) f.push(wo + ': angreifer ' + g.angreifer);
  if (!Array.isArray(g.von) || g.von.length === 0 || !g.von.every(pr_regionOk)) f.push(wo + ': von ungültig');
  if (!pr_regionOk(g.ziel)) f.push(wo + ': ziel ' + g.ziel);
  if (!(pr_zahl(g.A) && g.A >= 0) || !(pr_zahl(g.D) && g.D > 0) || !(pr_zahl(g.V) && g.V >= 0)) f.push(wo + ': A/D/V ungültig');
  if (pr_STUFEN.indexOf(g.stufe) < 0) f.push(wo + ': stufe ' + g.stufe);
  if (typeof g.erobert !== 'boolean' || typeof g.eingekesselt !== 'boolean') f.push(wo + ': erobert/eingekesselt nicht boolesch');
  if (!pr_ganz(g.verlusteAngreifer, 0, 99) || !pr_ganz(g.verlusteVerteidiger, 0, 99)) f.push(wo + ': Verluste ungültig');
  if (!Array.isArray(g.aufgeloest)) f.push(wo + ': aufgeloest fehlt');
  if (g.rueckzugNach !== null && !pr_regionOk(g.rueckzugNach)) f.push(wo + ': rueckzugNach ' + g.rueckzugNach);
  if (!pr_text(g.text)) f.push(wo + ': text fehlt');
  // Stufe muss zum Verhältnis passen
  if (pr_zahl(g.V) && pr_STUFEN.indexOf(g.stufe) >= 0) {
    let soll = REGELN.STUFEN[REGELN.STUFEN.length - 1];
    for (const s of REGELN.STUFEN) { if (g.V >= s.ab) { soll = s; break; } }
    if (soll.id !== g.stufe) f.push(wo + ': Stufe ' + g.stufe + ' passt nicht zu V ' + pr_rund(g.V, 2));
    else if (soll.erobert !== g.erobert) f.push(wo + ': erobert passt nicht zur Stufe ' + g.stufe);
  }
}

function pr_pruefeBericht(b, f) {
  if (!b || typeof b !== 'object') { f.push('bericht fehlt'); return; }
  if (!Array.isArray(b.schritte) || !Array.isArray(b.zeilen)) { f.push('bericht ohne schritte/zeilen'); return; }
  if (b.runde !== state.runde) f.push('bericht.runde ' + b.runde + ' statt ' + state.runde);
  for (const teil of ['vorher', 'nachher']) {
    const t = b[teil];
    if (!t || !pr_zahl(t.geld) || !pr_zahl(t.rekruten) || !pr_zahl(t.moral) || !pr_zahl(t.unterstuetzung) || !pr_zahl(t.regionen)) f.push('bericht.' + teil + ' unvollständig');
  }
  if (b.zeilen.length === 0) f.push('bericht ohne Zeilen');
  for (const z of b.zeilen) {
    if (!z || !pr_text(z.text) || ['gut', 'schlecht', 'neutral'].indexOf(z.art) < 0) { f.push('Berichtszeile ungültig: ' + (z ? z.art + ' / ' + z.text : z)); break; }
  }
  b.schritte.forEach(function (s, i) {
    const wo = 'bericht.schritte[' + i + ']';
    if (!s || typeof s !== 'object') { f.push(wo + ' ist kein Objekt'); return; }
    if (s.typ === 'gefecht') pr_pruefeGefecht(s, wo, f);
    else if (s.typ === 'bewegung') {
      if (pr_SEITEN.indexOf(s.seite) < 0 || !Array.isArray(s.einheiten) || !pr_regionOk(s.von) || !pr_regionOk(s.nach)) f.push(wo + ' (bewegung) unvollständig');
    } else if (s.typ === 'rakete') {
      if (!pr_regionOk(s.ziel) || typeof s.abgefangen !== 'boolean' || !pr_text(s.text)) f.push(wo + ' (rakete) unvollständig');
    } else if (s.typ === 'verstaerkung') {
      if (pr_SEITEN.indexOf(s.seite) < 0 || !pr_regionOk(s.region) || !pr_text(s.text)) f.push(wo + ' (verstaerkung) unvollständig');
    } else f.push(wo + ': unbekannter typ ' + s.typ);
  });
}

// Liefert die Liste aller Verstöße im aktuellen state (leer = alles in Ordnung)
function pr_pruefeState() {
  const f = [];
  const s = state;
  if (s === null || typeof s !== 'object') return ['state fehlt'];
  pr_pruefeJson(s, 'state', f, 0);
  if (['start', 'spiel', 'ende'].indexOf(s.bildschirm) < 0) f.push('bildschirm ' + s.bildschirm);
  if (!pr_hat(s, 'regionen')) return f;
  if (['ereignis', 'spieler', 'bericht'].indexOf(s.phase) < 0) f.push('phase ' + s.phase);
  if (!pr_ganz(s.rundenMax, 1, 999) || !pr_ganz(s.runde, 1, s.rundenMax)) f.push('runde ' + s.runde + ' von ' + s.rundenMax);
  if (!pr_ganz(s.rng, 0, 4294967295)) f.push('rng ' + s.rng);
  const ua = s.ua, ru = s.ru;
  if (!ua || !ru || typeof ua !== 'object' || typeof ru !== 'object') return f.concat(['state.ua oder state.ru fehlt']);
  if (!pr_ganz(ua.geld, 0, 99999)) f.push('ua.geld ' + ua.geld);
  if (!pr_ganz(ua.rekruten, 0, 99999)) f.push('ua.rekruten ' + ua.rekruten);
  if (!pr_ganz(ua.moral, 0, 100)) f.push('ua.moral ' + ua.moral);
  if (!pr_ganz(ua.unterstuetzung, 0, 100)) f.push('ua.unterstuetzung ' + ua.unterstuetzung);
  if (typeof ua.diploFrei !== 'boolean') f.push('ua.diploFrei ' + ua.diploFrei);
  if (!pr_ganz(ua.letzteMobilisierung, -99, 999)) f.push('ua.letzteMobilisierung ' + ua.letzteMobilisierung);
  if (!pr_ganz(ru.geld, 0, 99999)) f.push('ru.geld ' + ru.geld);
  if (!pr_ganz(ru.rekruten, 0, 99999)) f.push('ru.rekruten ' + ru.rekruten);
  if (!pr_ganz(ru.sanktionenRest, 0, 99)) f.push('ru.sanktionenRest ' + ru.sanktionenRest);
  if (!pr_ganz(s.kyjiwVerlorenSeit, 0, 999)) f.push('kyjiwVerlorenSeit ' + s.kyjiwVerlorenSeit);
  // Regionen
  if (Object.keys(s.regionen).length !== REGION_IDS.length) f.push(Object.keys(s.regionen).length + ' Regionen im state');
  for (const id of REGION_IDS) {
    const r = pr_hat(s.regionen, id) ? s.regionen[id] : null;
    if (!r || typeof r !== 'object') { f.push('Region ' + id + ' fehlt im state'); continue; }
    if (pr_SEITEN.indexOf(r.kontrolle) < 0) f.push(id + ': kontrolle ' + r.kontrolle);
    if (!pr_ganz(r.befestigung, 0, REGELN.BEFESTIGUNG_MAX)) f.push(id + ': befestigung ' + r.befestigung);
    if (!pr_ganz(r.flugabwehr, 0, REGELN.FLUGABWEHR_MAX)) f.push(id + ': flugabwehr ' + r.flugabwehr);
    if (!pr_ganz(r.fabriken, 0, REGELN.FABRIK_MAX)) f.push(id + ': fabriken ' + r.fabriken);
    if (!pr_ganz(r.schaden, 0, 99) || !pr_ganz(r.schadenRest, 0, 99)) f.push(id + ': schaden ' + r.schaden + '/' + r.schadenRest);
    if (!Array.isArray(r.angegriffenVon) || !r.angegriffenVon.every(pr_regionOk)) f.push(id + ': angegriffenVon ungültig');
  }
  // Einheiten
  if (!Array.isArray(s.einheiten)) return f.concat(['einheiten ist keine Liste']);
  const ids = {}, namen = {}, stapel = {};
  for (const e of s.einheiten) {
    if (!e || typeof e !== 'object' || !pr_text(e.id)) { f.push('Einheit ohne id'); continue; }
    if (pr_hat(ids, e.id)) f.push('Einheiten-id doppelt: ' + e.id); else ids[e.id] = true;
    if (!pr_text(e.name)) f.push(e.id + ' ohne Namen'); else if (pr_hat(namen, e.name)) f.push('Einheitenname doppelt: ' + e.name); else namen[e.name] = true;
    if (pr_SEITEN.indexOf(e.seite) < 0 || !pr_hat(TYPEN, e.typ) || !pr_regionOk(e.region)) { f.push(e.id + ': Seite, Typ oder Region ungültig'); continue; }
    if (!pr_ganz(e.staerke, 1, REGELN.STAERKE_MAX)) f.push(e.id + ' (' + e.seite + '): Stärke ' + e.staerke);
    if (!pr_ganz(e.erfahrung, 0, REGELN.ERFAHRUNG_MAX)) f.push(e.id + ': Erfahrung ' + e.erfahrung);
    if (typeof e.fertig !== 'boolean' || typeof e.gekaempft !== 'boolean') f.push(e.id + ': fertig/gekaempft nicht boolesch');
    if (pr_hat(s.regionen, e.region) && s.regionen[e.region].kontrolle !== e.seite) f.push('Einheit (' + e.seite + ') steht in gegnerisch kontrollierter Region');
    const k = e.seite + ':' + e.region;
    stapel[k] = (pr_hat(stapel, k) ? stapel[k] : 0) + 1;
    if (stapel[k] === REGELN.STAPEL_MAX + 1) f.push('Stapelgrenze überschritten (' + e.seite + ')');
  }
  if (!pr_ganz(s.naechsteNr, 1, 999999)) f.push('naechsteNr ' + s.naechsteNr);
  // Bauaufträge
  if (!Array.isArray(s.bau)) f.push('bau ist keine Liste');
  else for (const b of s.bau) {
    if (!b || pr_SEITEN.indexOf(b.seite) < 0 || (b.art !== 'einheit' && b.art !== 'fabrik') || !pr_regionOk(b.region) || !pr_ganz(b.fertigRunde, 1, 9999)) { f.push('Bauauftrag ungültig'); continue; }
    if (b.art === 'einheit' && !pr_hat(TYPEN, b.typ)) f.push('Bauauftrag mit unbekanntem Typ ' + b.typ);
  }
  // Auswahl, Zähler, Listen
  const a = s.auswahl;
  if (!a || typeof a !== 'object' || !Array.isArray(a.einheiten) || (a.region !== null && !pr_regionOk(a.region)) || [null, 'bewegen', 'angreifen'].indexOf(a.modus) < 0) f.push('auswahl ungültig');
  if (!s.zaehler || typeof s.zaehler !== 'object') f.push('zaehler fehlt');
  else for (const k of Object.keys(s.zaehler)) { if (!pr_ganz(s.zaehler[k], 0, 99999)) f.push('zaehler.' + k + ' ' + s.zaehler[k]); }
  if (!Array.isArray(s.log) || !Array.isArray(s.verlauf)) f.push('log oder verlauf fehlt');
  if (s.meldung !== null && (!s.meldung || !pr_text(s.meldung.text) || ['gut', 'schlecht', 'neutral'].indexOf(s.meldung.art) < 0)) f.push('meldung ungültig');
  if (s.gefecht !== null && s.gefecht !== undefined) pr_pruefeGefecht(s.gefecht, 'state.gefecht', f);
  if (s.phase === 'bericht' && s.bildschirm === 'spiel') pr_pruefeBericht(s.bericht, f);
  if (s.phase === 'ereignis') {
    const ev = s.ereignis;
    if (!ev || !pr_text(ev.id) || !pr_text(ev.titel) || !pr_text(ev.text) || !Array.isArray(ev.optionen) || ev.optionen.length !== 2) f.push('Phase ereignis ohne gültiges Ereignis');
  }
  // Ergebnis
  const e = s.ergebnis;
  if (e !== null && e !== undefined) {
    if (typeof e !== 'object' || (e.art !== 'sieg' && e.art !== 'niederlage') || !pr_text(e.stufe) || !pr_text(e.titel) || !pr_text(e.grund) || !pr_zahl(e.punkte) || pr_NOTEN.indexOf(e.note) < 0 || !Array.isArray(e.teile)) f.push('ergebnis unvollständig');
  }
  if (s.bildschirm === 'ende' && !e) f.push('Bildschirm ende ohne ergebnis');
  return f;
}

// =====================================================================
// 3. AUTOMATIK-SPIELER
// =====================================================================

function pr_uaEinheitenIn(regionId) {
  return state.einheiten.filter(function (e) { return e.seite === 'ua' && e.region === regionId; });
}
function pr_kraftAngriff(e) { return e.staerke * TYPEN[e.typ].angriff * (1 + REGELN.ERFAHRUNG_BONUS * e.erfahrung); }
function pr_kraftAbwehr(e) { return e.staerke * TYPEN[e.typ].verteidigung * (1 + REGELN.ERFAHRUNG_BONUS * e.erfahrung); }
function pr_regionenUa() {
  return REGION_IDS.filter(function (id) { return state.regionen[id].kontrolle === 'ua'; });
}

// Angriffskraft aller russischen Einheiten in russisch kontrollierten Nachbarregionen (ohne die Region »ausser«)
function pr_druck(regionId, ausser) {
  let summe = 0;
  for (const n of REGIONEN[regionId].nachbarn) {
    if (n === ausser || !pr_hat(state.regionen, n) || state.regionen[n].kontrolle !== 'ru') continue;
    for (const e of state.einheiten) { if (e.seite === 'ru' && e.region === n) summe += pr_kraftAngriff(e); }
  }
  return summe;
}

// Verhältnis aus gegnerischem Druck und eigener Verteidigung (entspricht der Prognose V eines Großangriffs)
function pr_gefahr(regionId) {
  const druck = pr_druck(regionId, null);
  if (druck <= 0) return 0;
  const d = verteidigungsWert(regionId);
  return druck / (pr_zahl(d) && d > 0 ? d : 0.1);
}

// Bedeutung einer Region: Hauptstadt, Industrie, Ziel des Gegners
function pr_wert(regionId) {
  let w = 1 + REGIONEN[regionId].industrie / 6;
  if (regionId === REGELN.HAUPTSTADT) w += 2;
  const sz = pr_szenario(state.szenarioId);
  if (sz && Array.isArray(sz.ziele)) {
    for (const z of sz.ziele) { if (z && z.region === regionId && pr_zahl(z.gewicht)) w += z.gewicht / 20; }
  }
  return w;
}

// Entfernungen (in Regionen) über ukrainisch kontrolliertes Gebiet; Liste in der Reihenfolge von REGION_IDS, −1 = unerreichbar
function pr_abstaende(startId) {
  const aus = REGION_IDS.map(function () { return -1; });
  const reihe = [startId];
  aus[REGION_IDS.indexOf(startId)] = 0;
  for (let i = 0; i < reihe.length; i++) {
    const d = aus[REGION_IDS.indexOf(reihe[i])];
    for (const n of REGIONEN[reihe[i]].nachbarn) {
      const k = REGION_IDS.indexOf(n);
      if (k < 0 || aus[k] >= 0 || state.regionen[n].kontrolle !== 'ua') continue;
      aus[k] = d + 1;
      reihe.push(n);
    }
  }
  return aus;
}

// Steht ein Gegner höchstens zwei Regionen entfernt?
function pr_gegnerNah(regionId) {
  for (const n of REGIONEN[regionId].nachbarn) {
    if (state.regionen[n].kontrolle === 'ru') return true;
    for (const m of REGIONEN[n].nachbarn) { if (state.regionen[m].kontrolle === 'ru') return true; }
  }
  return false;
}

function pr_offeneBauten(regionId) {
  let n = 0;
  for (const b of state.bau) { if (b && b.seite === 'ua' && b.art === 'einheit' && b.region === regionId) n += 1; }
  return n;
}

// führt einen Befehl aus und führt Buch
function pr_fuehreAus(protokoll, art, ergebnis) {
  const ok = !!(ergebnis && ergebnis.ok === true);
  if (ok) { protokoll.befehle += 1; protokoll.arten[art] = (pr_hat(protokoll.arten, art) ? protokoll.arten[art] : 0) + 1; }
  else { protokoll.abgelehnt += 1; protokoll.ablehnungen.push(art + ': ' + (ergebnis && ergebnis.text ? ergebnis.text : 'ohne Begründung')); }
  return ok;
}

// --- Ereignis: Option mit dem besseren Gesamtnutzen ---
function pr_effektNutzen(e) {
  if (!e || typeof e !== 'object') return 0;
  const d = pr_zahl(e.d) ? e.d : 0;
  if (e.typ === 'ua') {
    if (e.feld === 'geld') return d;
    if (e.feld === 'rekruten') return d * 2.5;
    if (e.feld === 'moral') return d * (state.ua.moral < 40 ? 5 : 2.5);
    if (e.feld === 'unterstuetzung') return d * 2;
    return 0;
  }
  if (e.typ === 'ru') return e.feld === 'rekruten' ? -d * 2 : -d * 0.8;
  if (e.typ === 'region') {
    if (e.feld === 'befestigung') return d * 12;
    if (e.feld === 'flugabwehr') return d * 8;
    if (e.feld === 'schaden') return -d * 8;
    return 0;
  }
  if (e.typ === 'einheit') return (pr_zahl(e.staerke) ? e.staerke : 0) * 5;
  return 0;
}

function pr_autoEreignis(protokoll) {
  const ev = state.ereignis;
  if (!ev || !Array.isArray(ev.optionen) || ev.optionen.length === 0) return;
  let beste = 0, besterNutzen = -Infinity;
  ev.optionen.forEach(function (o, i) {
    let nutzen = 0;
    for (const e of (o && Array.isArray(o.effekte) ? o.effekte : [])) nutzen += pr_effektNutzen(e);
    // nie etwas wählen, das die Moral auf 0 drückt
    for (const e of (o && Array.isArray(o.effekte) ? o.effekte : [])) { if (e && e.typ === 'ua' && e.feld === 'moral' && state.ua.moral + e.d <= 5) nutzen -= 1000; }
    if (nutzen > besterNutzen) { besterNutzen = nutzen; beste = i; }
  });
  pr_fuehreAus(protokoll, 'ereignis', waehleEreignisOption(beste));
}

// --- Diplomatie: Unterstützung aufbauen, dann in Waffen, Sanktionen oder Geld umsetzen ---
function pr_autoDiplomatie(protokoll) {
  if (state.ua.diploFrei !== true) return;
  const u = state.ua.unterstuetzung;
  const ab = function (id) { const a = pr_diplo(id); return a ? a.ab : 999; };
  const preis = function (id) { const a = pr_diplo(id); return a && a.unterstuetzung < 0 ? -a.unterstuetzung : 0; };
  const wunsch = [];
  // nach der Aktion soll die Unterstützung für die nächste Waffenlieferung noch fast reichen
  if (u >= ab('sanktionen') + preis('sanktionen') + 4 && state.ru.sanktionenRest <= 0) wunsch.push('sanktionen');
  if (u >= ab('waffen') + preis('waffen') - 2) wunsch.push('waffen');
  if (state.ua.geld < 15 && u >= ab('geld') + preis('geld')) wunsch.push('geld');
  wunsch.push('rede', 'waffen', 'geld', 'sanktionen');
  for (const id of wunsch) {
    const st = diploStatus(id);
    if (st && st.erlaubt === true) { pr_fuehreAus(protokoll, 'diplomatie', diploAktion(id)); return; }
  }
}

function pr_autoMobilisierung(protokoll) {
  if (state.ua.rekruten >= 4 || state.ua.moral < 45) return;
  if (state.runde - state.ua.letzteMobilisierung < REGELN.MOBILISIERUNG_ABSTAND) return;
  const st = befehlStatus('mobilisieren', {});
  if (st && st.erlaubt === true) pr_fuehreAus(protokoll, 'mobilisieren', befehlMobilisieren());
}

// --- Auffüllen einer Region: stärkste Abwehr zuerst; liefert true, wenn ein Befehl gelang ---
function pr_fuelleAuf(protokoll, regionId, geldGrenze) {
  const kandidaten = pr_uaEinheitenIn(regionId).filter(function (e) { return !e.gekaempft && e.staerke < REGELN.STAERKE_MAX; });
  kandidaten.sort(function (a, b) { return TYPEN[b.typ].verteidigung * (1 + b.erfahrung) - TYPEN[a.typ].verteidigung * (1 + a.erfahrung); });
  for (const e of kandidaten) {
    const geld = state.ua.geld - geldGrenze;
    const punkte = Math.min(REGELN.STAERKE_MAX - e.staerke,
      Math.floor(geld / REGELN.AUFFUELLEN_GELD),
      REGELN.AUFFUELLEN_REKRUTEN > 0 ? Math.floor(state.ua.rekruten / REGELN.AUFFUELLEN_REKRUTEN) : 99);
    if (punkte < 1) return false;
    if (pr_fuehreAus(protokoll, 'auffuellen', befehlAuffuellen(e.id, punkte))) return true;
  }
  return false;
}

// vor den Angriffen: akut bedrohte Regionen sofort stärken (höchstens bis zur halben Kasse)
function pr_autoSofortAuffuellen(protokoll) {
  const grenze = Math.floor(state.ua.geld / 2);
  let schutz = 0;
  while (schutz++ < pr_KONFIG.BEFEHLE_MAX) {
    const lage = pr_frontLage().filter(function (l) {
      return l.gefahr >= pr_KONFIG.GEFAHR_AKUT && (l.gefahr <= pr_KONFIG.GEFAHR_VERLOREN || l.id === REGELN.HAUPTSTADT);
    });
    let getan = false;
    for (const l of lage) { if (pr_fuelleAuf(protokoll, l.id, grenze)) { getan = true; break; } }
    if (!getan) break;
  }
}

// bedrohte eigene Regionen, die gefährlichste und wichtigste zuerst
function pr_frontLage() {
  const aus = [];
  for (const id of pr_regionenUa()) {
    const druck = pr_druck(id, null);
    if (druck <= 0) continue;
    const gefahr = pr_gefahr(id);
    const n = pr_uaEinheitenIn(id).length;
    aus.push({ id: id, druck: druck, gefahr: gefahr, wert: pr_wert(id), n: n, frei: REGELN.STAPEL_MAX - n - pr_offeneBauten(id) });
  }
  aus.sort(function (a, b) { return b.gefahr * b.wert - a.gefahr * a.wert; });
  return aus;
}

// Verhältnis V der Prognose OHNE den Zangenbonus (Angriff aus mehreren Regionen zugleich). Die Automatik entscheidet
// vorsichtig, als gäbe es den Bonus nicht, und nimmt ihn im Gefecht als Zugabe mit – so wird sie durch ihn nicht leichtsinnig.
function pr_vOhneZange(p, truppe, ziel) {
  const von = [];
  for (const e of truppe) { if (von.indexOf(e.region) < 0) von.push(e.region); }
  if (von.length < 2) return p.V;
  const schon = Array.isArray(state.regionen[ziel].angegriffenVon) ? state.regionen[ziel].angegriffenVon : [];
  // gilt ohnehin der Flankenbonus (Ziel wurde schon aus anderer Richtung angegriffen), ändert die Zange nichts
  if (schon.some(function (f) { return von.some(function (j) { return f !== j; }); })) return p.V;
  return p.V / REGELN.FLANKE;
}

// --- Angriffe: nur bei guter Prognose, ukrainisches Gebiet zuerst, Wachen bleiben zurück ---
function pr_besterAngriff(gesperrt) {
  const frei = state.einheiten.filter(function (e) { return e.seite === 'ua' && !e.fertig; });
  if (frei.length === 0) return null;
  const ziele = frei.map(function (e) { const z = angriffsZiele([e.id]); return Array.isArray(z) ? z : []; });
  let bester = null;
  for (const ziel of REGION_IDS) {
    if (state.regionen[ziel].kontrolle !== 'ru' || gesperrt.indexOf(ziel) >= 0) continue;
    if (REGIONEN[ziel].land !== 'ua') continue;   // fremdes Staatsgebiet kostet Unterstützung
    let truppe = frei.filter(function (e, i) { return ziele[i].indexOf(ziel) >= 0; });
    if (truppe.length === 0) continue;
    // Wachen je Ausgangsregion zurücklassen
    const herkunft = [];
    for (const e of truppe) { if (herkunft.indexOf(e.region) < 0) herkunft.push(e.region); }
    for (const r of herkunft) {
      let halte = 0;
      if (r === REGELN.HAUPTSTADT) halte = pr_gegnerNah(r) ? pr_KONFIG.WACHE_HAUPTSTADT : 1;
      else if (pr_druck(r, ziel) > 0) halte = 1;
      const bleiben = pr_uaEinheitenIn(r).filter(function (e) { return truppe.indexOf(e) < 0; }).length;
      halte -= bleiben;
      if (halte <= 0) continue;
      // als Wache bleibt der beste Verteidiger; ist die Region kaum bedroht, bleibt, wer im Angriff am wenigsten fehlt
      const ernst = r === REGELN.HAUPTSTADT || pr_gefahr(r) >= pr_KONFIG.GEFAHR_HOCH * 0.5;
      const ausR = truppe.filter(function (e) { return e.region === r; }).sort(function (a, b) {
        return ernst ? pr_kraftAbwehr(b) - pr_kraftAbwehr(a) : pr_kraftAngriff(a) - pr_kraftAngriff(b);
      });
      const wachen = ausR.slice(0, halte);
      truppe = truppe.filter(function (e) { return wachen.indexOf(e) < 0; });
    }
    if (truppe.length === 0) continue;
    truppe.sort(function (a, b) { return pr_kraftAngriff(b) - pr_kraftAngriff(a); });
    if (truppe.length > REGELN.STAPEL_MAX * 3) truppe = truppe.slice(0, REGELN.STAPEL_MAX * 3);
    let p = gefechtPrognose(truppe.map(function (e) { return e.id; }), ziel);
    if (!p || !pr_zahl(p.V) || pr_vOhneZange(p, truppe, ziel) < pr_KONFIG.ANGRIFF_AB) continue;
    // so wenige Einheiten wie nötig
    for (let k = 1; k < truppe.length; k++) {
      const teil = truppe.slice(0, k);
      const q = gefechtPrognose(teil.map(function (e) { return e.id; }), ziel);
      if (q && pr_zahl(q.V) && pr_vOhneZange(q, teil, ziel) >= pr_KONFIG.ANGRIFF_GENUG) { truppe = teil; p = q; break; }
    }
    const nutzen = pr_wert(ziel) * Math.min(p.V, 3);
    if (bester === null || nutzen > bester.nutzen) bester = { ziel: ziel, einheiten: truppe.map(function (e) { return e.id; }), nutzen: nutzen, V: p.V };
  }
  return bester;
}

function pr_autoAngriffe(protokoll) {
  const gesperrt = [];
  let schutz = 0;
  while (schutz++ < pr_KONFIG.BEFEHLE_MAX) {
    const plan = pr_besterAngriff(gesperrt);
    if (!plan) break;
    const ok = pr_fuehreAus(protokoll, 'angreifen', befehlAngreifen(plan.einheiten, plan.ziel));
    // ein Ziel je Runde nur einmal angehen, außer es ist gefallen
    if (!ok || state.regionen[plan.ziel].kontrolle === 'ru') gesperrt.push(plan.ziel);
  }
}

// --- Bewegung: Reserven aus dem Hinterland an die gefährlichsten Frontabschnitte ---
// Gefahr für die Region, wenn die Einheit e sie verlässt (rechnet mit verteidigungsWert, ändert nichts)
function pr_gefahrOhne(e) {
  const r = e.region;
  const staerke = e.staerke;
  e.staerke = 0;                       // zählt so nicht als Verteidiger
  let gefahr = 0;
  try { gefahr = pr_gefahr(r); } finally { e.staerke = staerke; }
  return gefahr;
}

function pr_entbehrlich(e) {
  const r = e.region;
  const dort = pr_uaEinheitenIn(r).length;
  const bedroht = pr_druck(r, null) > 0;
  // eine bedrohte Region gibt niemanden ab, wenn sie danach selbst Verstärkung bräuchte
  if (bedroht && (dort < 2 || pr_gefahrOhne(e) >= pr_KONFIG.GEFAHR_HOCH * 0.8)) return false;
  if (r === REGELN.HAUPTSTADT) return dort > (pr_gegnerNah(r) ? pr_KONFIG.WACHE_HAUPTSTADT : 1);
  if (bedroht) return true;
  const front = REGIONEN[r].nachbarn.some(function (n) { return state.regionen[n].kontrolle === 'ru'; });
  return front ? dort >= 2 : true;
}

function pr_autoBewegung(protokoll) {
  const versucht = [];
  let schutz = 0;
  while (schutz++ < pr_KONFIG.BEFEHLE_MAX) {
    const bedarf = pr_frontLage().filter(function (l) {
      return l.frei > 0 && l.gefahr >= pr_KONFIG.GEFAHR_HOCH * 0.8 && (l.gefahr <= pr_KONFIG.GEFAHR_VERLOREN * 1.5 || l.id === REGELN.HAUPTSTADT);
    });
    if (bedarf.length === 0) break;
    const reserven = state.einheiten.filter(function (e) { return e.seite === 'ua' && !e.fertig && versucht.indexOf(e.id) < 0 && pr_entbehrlich(e); });
    if (reserven.length === 0) break;
    // bestes Paar aus Reserve und Zielregion: hoher Bedarf, kurzer Weg
    let bestes = null;
    for (const e of reserven) {
      const ab = pr_abstaende(e.region);
      for (const l of bedarf) {
        if (l.id === e.region) continue;
        const d = ab[REGION_IDS.indexOf(l.id)];
        if (d < 1) continue;
        const nutzen = l.gefahr * l.wert * (TYPEN[e.typ].verteidigung + 1) / (d * d + 1);
        if (bestes === null || nutzen > bestes.nutzen) bestes = { e: e, ziel: l.id, nutzen: nutzen, abstand: d };
      }
    }
    if (bestes === null) break;
    versucht.push(bestes.e.id);
    const erreichbar = bewegungsZiele([bestes.e.id]);
    if (!Array.isArray(erreichbar) || erreichbar.length === 0) continue;
    let schritt = null;
    if (erreichbar.indexOf(bestes.ziel) >= 0) schritt = bestes.ziel;
    else {
      // Zwischenschritt: die erreichbare Region, die dem Ziel am nächsten liegt
      const zumZiel = pr_abstaende(bestes.ziel);
      let nah = bestes.abstand;
      for (const z of erreichbar) {
        const d = zumZiel[REGION_IDS.indexOf(z)];
        if (d >= 0 && d < nah) { nah = d; schritt = z; }
      }
    }
    if (schritt !== null) pr_fuehreAus(protokoll, 'bewegen', befehlBewegen([bestes.e.id], schritt));
  }
}

// --- Offensive vorbereiten: freie Reserven sammeln sich neben dem lohnendsten besetzten ukrainischen Gebiet ---
function pr_autoSammeln(protokoll) {
  // Ziel: besetzte ukrainische Region mit eigener Nachbarregion, beste Aussicht (Wert / Verteidigung)
  let ziel = null, besteNote = 0;
  for (const id of REGION_IDS) {
    if (state.regionen[id].kontrolle !== 'ru' || REGIONEN[id].land !== 'ua') continue;
    // nur Ziele mit freiem Platz in einem eigenen Nachbarraum (sonst kann sich niemand mehr dazustellen)
    if (!REGIONEN[id].nachbarn.some(function (n) {
      return state.regionen[n].kontrolle === 'ua' && pr_uaEinheitenIn(n).length + pr_offeneBauten(n) < REGELN.STAPEL_MAX;
    })) continue;
    const d = verteidigungsWert(id);
    const note = pr_wert(id) / (pr_zahl(d) && d > 0 ? d : 0.1);
    if (ziel === null || note > besteNote) { ziel = id; besteNote = note; }
  }
  if (ziel === null) return;
  let schutz = 0;
  const versucht = [];
  while (schutz++ < pr_KONFIG.BEFEHLE_MAX) {
    const raeume = REGIONEN[ziel].nachbarn.filter(function (n) {
      return state.regionen[n].kontrolle === 'ua' && pr_uaEinheitenIn(n).length + pr_offeneBauten(n) < REGELN.STAPEL_MAX;
    });
    if (raeume.length === 0) return;
    // stärkste Angriffskraft zuerst; wer schon neben dem Ziel steht, bleibt
    const reserven = state.einheiten.filter(function (e) {
      return e.seite === 'ua' && !e.fertig && versucht.indexOf(e.id) < 0 && REGIONEN[ziel].nachbarn.indexOf(e.region) < 0 && pr_entbehrlich(e);
    });
    if (reserven.length === 0) return;
    reserven.sort(function (x, y) { return pr_kraftAngriff(y) - pr_kraftAngriff(x); });
    const e = reserven[0];
    versucht.push(e.id);
    const erreichbar = bewegungsZiele([e.id]);
    if (!Array.isArray(erreichbar) || erreichbar.length === 0) continue;
    let schritt = null, nah = -1;
    for (const raum of raeume) {
      if (erreichbar.indexOf(raum) >= 0) { schritt = raum; break; }
      const zumRaum = pr_abstaende(raum);
      const jetzt = zumRaum[REGION_IDS.indexOf(e.region)];
      if (jetzt < 0) continue;
      for (const z of erreichbar) {
        const d = zumRaum[REGION_IDS.indexOf(z)];
        if (d >= 0 && d < jetzt && (nah < 0 || d < nah)) { nah = d; schritt = z; }
      }
    }
    if (schritt !== null) pr_fuehreAus(protokoll, 'bewegen', befehlBewegen([e.id], schritt));
  }
}

// --- Käufe ---
function pr_bezahlbar(typ) {
  return pr_hat(TYPEN, typ) && state.ua.geld >= TYPEN[typ].geld && state.ua.rekruten >= TYPEN[typ].rekruten;
}

// welcher Typ fehlt am meisten (Verhältnis Infanterie : Panzer : Artillerie etwa 3 : 1,5 : 1)
function pr_wunschTyp() {
  const n = { inf: 0, pz: 0, art: 0 };
  for (const e of state.einheiten) { if (e.seite === 'ua' && pr_hat(n, e.typ)) n[e.typ] += 1; }
  for (const b of state.bau) { if (b && b.seite === 'ua' && b.art === 'einheit' && pr_hat(n, b.typ)) n[b.typ] += 1; }
  const quote = [['inf', n.inf / 3], ['pz', n.pz / 1.5], ['art', n.art / 1]];
  quote.sort(function (a, b) { return a[1] - b[1]; });
  return quote[0][0];
}

// lohnt sich eine Fabrik noch bis zum Spielende? (rechnet mit den Zahlen aus REGELN)
function pr_fabrikLohnt() {
  const runden = state.rundenMax - state.runde - REGELN.FABRIK_DAUER;
  return runden * REGELN.GELD_JE_INDUSTRIE > REGELN.FABRIK_GELD;
}

// ein Kauf; liefert true, wenn etwas gekauft wurde
function pr_einKauf(protokoll, gesperrt) {
  const hs = REGELN.HAUPTSTADT;
  const lage = pr_frontLage();
  const frei = function (schluessel) { return gesperrt.indexOf(schluessel) < 0; };
  const versuche = function (schluessel, art, ergebnisFn) {
    if (!frei(schluessel)) return false;
    if (pr_fuehreAus(protokoll, art, ergebnisFn())) return true;
    gesperrt.push(schluessel);
    return false;
  };
  // 1. bedrohte Regionen: befestigen, Infanterie, auffüllen
  for (const l of lage) {
    if (l.gefahr < pr_KONFIG.GEFAHR_HOCH) continue;
    if (l.gefahr > pr_KONFIG.GEFAHR_VERLOREN && l.id !== hs) continue;
    const r = state.regionen[l.id];
    if (l.n > 0 && r.befestigung < REGELN.BEFESTIGUNG_MAX && state.ua.geld >= REGELN.BEFESTIGEN_GELD) {
      if (versuche('bef:' + l.id, 'befestigen', function () { return befehlBefestigen(l.id); })) return true;
    }
    if (l.frei > 0 && pr_bezahlbar('inf')) {
      if (versuche('inf:' + l.id, 'aufstellen', function () { return befehlAufstellen('inf', l.id); })) return true;
    }
    if (frei('auf:' + l.id)) {
      if (pr_fuelleAuf(protokoll, l.id, 0)) return true;
      gesperrt.push('auf:' + l.id);
    }
  }
  // 2. Hauptstadt ausbauen, solange der Gegner in der Nähe steht
  if (state.regionen[hs].kontrolle === 'ua' && pr_gegnerNah(hs)) {
    if (state.regionen[hs].befestigung < REGELN.BEFESTIGUNG_MAX && state.ua.geld >= REGELN.BEFESTIGEN_GELD) {
      if (versuche('bef:' + hs, 'befestigen', function () { return befehlBefestigen(hs); })) return true;
    }
  }
  // 3. Schlagkraft für Gegenangriffe: neben besetzten ukrainischen Regionen aufstellen
  let platz = null;
  for (const id of pr_regionenUa()) {
    const n = pr_uaEinheitenIn(id).length + pr_offeneBauten(id);
    if (n >= REGELN.STAPEL_MAX || !frei('neu:' + id)) continue;
    let nutzen = 0;
    for (const nb of REGIONEN[id].nachbarn) {
      if (state.regionen[nb].kontrolle === 'ru' && REGIONEN[nb].land === 'ua') nutzen = Math.max(nutzen, pr_wert(nb));
    }
    if (nutzen <= 0 || pr_gefahr(id) > pr_KONFIG.GEFAHR_VERLOREN) continue;
    nutzen += n * 0.2;   // Kräfte bündeln
    if (platz === null || nutzen > platz.nutzen) platz = { id: id, nutzen: nutzen };
  }
  if (platz !== null) {
    const typ = pr_wunschTyp();
    const wahl = pr_bezahlbar(typ) ? typ : (pr_bezahlbar('inf') ? 'inf' : null);
    if (wahl !== null && versuche('neu:' + platz.id, 'aufstellen', function () { return befehlAufstellen(wahl, platz.id); })) return true;
  }
  // 4. alle Fronteinheiten auffüllen
  for (const l of lage) {
    if (l.gefahr > pr_KONFIG.GEFAHR_VERLOREN || !frei('auf:' + l.id)) continue;
    if (pr_fuelleAuf(protokoll, l.id, 0)) return true;
    gesperrt.push('auf:' + l.id);
  }
  // 5. mit Polster: Flugabwehr für die wichtigsten Regionen, Fabrik nur wenn sie sich noch rechnet
  if (state.ua.geld >= REGELN.FLUGABWEHR_GELD + pr_KONFIG.GELD_POLSTER) {
    const ziele = pr_regionenUa().filter(function (id) { return state.regionen[id].flugabwehr < 1 && REGIONEN[id].industrie >= 5 && frei('flak:' + id); });
    ziele.sort(function (a, b) { return pr_wert(b) - pr_wert(a); });
    if (ziele.length && versuche('flak:' + ziele[0], 'flugabwehr', function () { return befehlFlugabwehr(ziele[0]); })) return true;
  }
  if (state.ua.geld >= REGELN.FABRIK_GELD + pr_KONFIG.GELD_POLSTER && pr_fabrikLohnt()) {
    const ziele = pr_regionenUa().filter(function (id) {
      const imBau = state.bau.filter(function (b) { return b && b.art === 'fabrik' && b.region === id; }).length;
      return !pr_gegnerNah(id) && state.regionen[id].fabriken + imBau < REGELN.FABRIK_MAX && frei('fab:' + id);
    });
    if (ziele.length && versuche('fab:' + ziele[0], 'fabrik', function () { return befehlFabrik(ziele[0]); })) return true;
  }
  return false;
}

function pr_autoKaeufe(protokoll) {
  const gesperrt = [];
  let schutz = 0;
  while (schutz++ < pr_KONFIG.BEFEHLE_MAX) { if (!pr_einKauf(protokoll, gesperrt)) break; }
}

// Spielt die komplette Spielerphase einer Runde (ein offenes Ereignis eingeschlossen), beendet die Runde aber nicht.
// Rückgabe: { befehle, abgelehnt, arten:{ art: anzahl }, ablehnungen:[Texte] }
function autoSpielerZug() {
  const protokoll = { befehle: 0, abgelehnt: 0, arten: {}, ablehnungen: [] };
  if (typeof state === 'undefined' || state === null || typeof state !== 'object' || state.bildschirm !== 'spiel' || !pr_hat(state, 'regionen') || state.ergebnis) return protokoll;
  if (state.phase === 'ereignis') pr_autoEreignis(protokoll);
  if (state.phase !== 'spieler') return protokoll;
  pr_autoDiplomatie(protokoll);
  pr_autoMobilisierung(protokoll);
  pr_autoSofortAuffuellen(protokoll);
  pr_autoAngriffe(protokoll);
  pr_autoBewegung(protokoll);
  pr_autoSammeln(protokoll);
  pr_autoKaeufe(protokoll);
  return protokoll;
}

// =====================================================================
// 4. ZUFALLSSPIELER (nur erlaubte Befehle, zufällig gewählt)
// =====================================================================

function pr_wuerfel(zs) { const p = mulberry32(zs.z); zs.z = p[1]; return p[0]; }
function pr_wuerfelGanz(zs, n) { return Math.min(n - 1, Math.floor(pr_wuerfel(zs) * n)); }
function pr_wuerfelWahl(zs, liste) { return liste.length ? liste[pr_wuerfelGanz(zs, liste.length)] : null; }

// Ein zufälliger erlaubter Befehl. melde(text) nimmt Verstöße entgegen (erlaubt gemeldet, aber abgelehnt).
function pr_zufallsBefehl(zs, protokoll, melde) {
  const arten = ['bewegen', 'bewegen', 'angreifen', 'angreifen', 'auffuellen', 'befestigen', 'flugabwehr', 'fabrik', 'aufstellen', 'aufstellen', 'mobilisieren', 'diplomatie'];
  const art = pr_wuerfelWahl(zs, arten);
  const eigene = state.einheiten.filter(function (e) { return e.seite === 'ua'; });
  const frei = eigene.filter(function (e) { return !e.fertig; });
  const regionen = pr_regionenUa();
  const erwarte = function (ergebnis, was) {
    if (!pr_fuehreAus(protokoll, art, ergebnis)) melde('Befehl ' + art + ' wurde als erlaubt gemeldet, aber abgelehnt (' + was + '): ' + (ergebnis && ergebnis.text));
  };
  if (art === 'bewegen' || art === 'angreifen') {
    const e = pr_wuerfelWahl(zs, frei);
    if (!e) return;
    // die Einheit allein oder mit zufälligen Kameraden aus derselben Region
    const gruppe = [e.id];
    for (const k of frei) { if (k !== e && k.region === e.region && pr_wuerfel(zs) < 0.5) gruppe.push(k.id); }
    const ziele = art === 'bewegen' ? bewegungsZiele(gruppe) : angriffsZiele(gruppe);
    if (!Array.isArray(ziele)) { melde(art + ': Zielliste ist keine Liste'); return; }
    const ziel = pr_wuerfelWahl(zs, ziele);
    if (ziel === null) return;
    if (!pr_regionOk(ziel)) { melde(art + ': Zielliste enthält keine Region: ' + ziel); return; }
    const st = befehlStatus(art, { einheitenIds: gruppe, zielId: ziel });
    if (!st || st.erlaubt !== true) { melde('befehlStatus(' + art + ') verbietet ein Ziel aus der Zielliste: ' + (st && st.grund)); return; }
    if (art === 'bewegen') erwarte(befehlBewegen(gruppe, ziel), 'Ziel aus bewegungsZiele');
    else {
      const p = gefechtPrognose(gruppe, ziel);
      if (!p || !pr_zahl(p.A) || !pr_zahl(p.D) || !pr_zahl(p.V) || !pr_text(p.einschaetzung)) melde('gefechtPrognose unvollständig');
      erwarte(befehlAngreifen(gruppe, ziel), 'Ziel aus angriffsZiele');
      if (!state.gefecht) melde('befehlAngreifen setzt state.gefecht nicht');
    }
    return;
  }
  if (art === 'auffuellen') {
    const e = pr_wuerfelWahl(zs, eigene.filter(function (x) { return x.staerke < REGELN.STAERKE_MAX; }));
    if (!e) return;
    const punkte = 1 + pr_wuerfelGanz(zs, REGELN.STAERKE_MAX - e.staerke);
    const st = befehlStatus('auffuellen', { einheitId: e.id, punkte: punkte });
    if (st && st.erlaubt === true) erwarte(befehlAuffuellen(e.id, punkte), punkte + ' Punkte');
    return;
  }
  if (art === 'befestigen' || art === 'flugabwehr' || art === 'fabrik') {
    const id = pr_wuerfelWahl(zs, regionen);
    if (!id) return;
    const st = befehlStatus(art, { regionId: id });
    if (!st || st.erlaubt !== true) return;
    if (art === 'befestigen') erwarte(befehlBefestigen(id), id);
    else if (art === 'flugabwehr') erwarte(befehlFlugabwehr(id), id);
    else erwarte(befehlFabrik(id), id);
    return;
  }
  if (art === 'aufstellen') {
    const typ = pr_wuerfelWahl(zs, Object.keys(TYPEN)), id = pr_wuerfelWahl(zs, regionen);
    if (!typ || !id) return;
    const st = befehlStatus('aufstellen', { typ: typ, regionId: id });
    if (st && st.erlaubt === true) erwarte(befehlAufstellen(typ, id), typ + ' in ' + id);
    return;
  }
  if (art === 'mobilisieren') {
    const st = befehlStatus('mobilisieren', {});
    if (st && st.erlaubt === true) erwarte(befehlMobilisieren(), 'Mobilisierung');
    return;
  }
  const a = pr_wuerfelWahl(zs, DIPLO_AKTIONEN);
  if (!a) return;
  const st = diploStatus(a.id);
  if (st && st.erlaubt === true) erwarte(diploAktion(a.id), a.id);
}

// Spielerphase des Zufallsspielers; pruefe() wird nach jedem Befehl aufgerufen
function pr_zufallsZug(zs, melde, pruefe) {
  const protokoll = { befehle: 0, abgelehnt: 0, arten: {}, ablehnungen: [] };
  if (state.phase === 'ereignis') {
    const n = state.ereignis && Array.isArray(state.ereignis.optionen) ? state.ereignis.optionen.length : 0;
    const r = waehleEreignisOption(pr_wuerfelGanz(zs, Math.max(1, n)));
    if (!r || r.ok !== true) melde('Ereignis-Option wurde abgelehnt: ' + (r && r.text));
    pruefe('nach Ereigniswahl');
  }
  if (state.phase !== 'spieler') return protokoll;
  const anzahl = 3 + pr_wuerfelGanz(zs, 14);
  for (let i = 0; i < anzahl; i++) {
    pr_zufallsBefehl(zs, protokoll, melde);
    pruefe('nach Zufallsbefehl');
    if (state.phase !== 'spieler' || state.bildschirm !== 'spiel') break;
  }
  return protokoll;
}

// Unsinnige Befehle: müssen ohne Ausnahme abgelehnt werden und dürfen nichts verändern
function pr_stoerversuche(melde) {
  const eigene = state.einheiten.filter(function (e) { return e.seite === 'ua'; })[0];
  const fremde = state.einheiten.filter(function (e) { return e.seite === 'ru'; })[0];
  const eigeneRegion = pr_regionenUa()[0];
  const fremdeRegion = REGION_IDS.filter(function (id) { return state.regionen[id].kontrolle === 'ru'; })[0];
  if (!eigene || !fremde || !eigeneRegion || !fremdeRegion) return 0;
  const versuche = [
    ['Bewegen mit unbekannter Einheit', function () { return befehlBewegen(['gibtsnicht'], eigeneRegion); }],
    ['Bewegen nach nirgendwo', function () { return befehlBewegen([eigene.id], 'nirgendwo'); }],
    ['Bewegen nach __proto__', function () { return befehlBewegen([eigene.id], '__proto__'); }],
    ['Bewegen ohne Einheiten', function () { return befehlBewegen([], eigeneRegion); }],
    ['Bewegen ohne Liste', function () { return befehlBewegen(null, eigeneRegion); }],
    ['Bewegen einer gegnerischen Einheit', function () { return befehlBewegen([fremde.id], REGIONEN[fremde.region].nachbarn[0]); }],
    ['Bewegen in gegnerische Region', function () { return befehlBewegen([eigene.id], fremdeRegion); }],
    ['Angriff auf eigene Region', function () { return befehlAngreifen([eigene.id], eigene.region); }],
    ['Angriff mit gegnerischer Einheit', function () { return befehlAngreifen([fremde.id], eigeneRegion); }],
    ['Angriff auf constructor', function () { return befehlAngreifen([eigene.id], 'constructor'); }],
    ['Angriff ohne Einheiten', function () { return befehlAngreifen([], fremdeRegion); }],
    ['Auffüllen einer unbekannten Einheit', function () { return befehlAuffuellen('toString', 1); }],
    ['Auffüllen mit −3 Punkten', function () { return befehlAuffuellen(eigene.id, -3); }],
    ['Auffüllen mit NaN', function () { return befehlAuffuellen(eigene.id, NaN); }],
    ['Auffüllen einer gegnerischen Einheit', function () { return befehlAuffuellen(fremde.id, 1); }],
    ['Befestigen von toString', function () { return befehlBefestigen('toString'); }],
    ['Befestigen einer gegnerischen Region', function () { return befehlBefestigen(fremdeRegion); }],
    ['Flugabwehr in gegnerischer Region', function () { return befehlFlugabwehr(fremdeRegion); }],
    ['Fabrik in gegnerischer Region', function () { return befehlFabrik(fremdeRegion); }],
    ['Aufstellen eines unbekannten Typs', function () { return befehlAufstellen('flugzeug', eigeneRegion); }],
    ['Aufstellen des Typs __proto__', function () { return befehlAufstellen('__proto__', eigeneRegion); }],
    ['Aufstellen in gegnerischer Region', function () { return befehlAufstellen('inf', fremdeRegion); }],
    ['unbekannte Diplomatie-Aktion', function () { return diploAktion('gibtsnicht'); }],
    ['Diplomatie-Aktion hasOwnProperty', function () { return diploAktion('hasOwnProperty'); }],
    ['Ereigniswahl ohne Ereignis', function () { return waehleEreignisOption(7); }]
  ];
  const abdruck = function () {
    return JSON.stringify([state.ua.geld, state.ua.rekruten, state.ua.moral, state.ua.unterstuetzung, state.ua.diploFrei, state.einheiten, state.regionen, state.bau, state.rng, state.phase]);
  };
  for (const v of versuche) {
    const vorher = abdruck();
    let r = null;
    try { r = v[1](); } catch (fehler) { melde('Störversuch „' + v[0] + '“ wirft eine Ausnahme: ' + (fehler && fehler.message)); continue; }
    if (r && r.ok === true) melde('Störversuch „' + v[0] + '“ wurde angenommen');
    else if (!r || typeof r !== 'object' || !pr_text(r.text)) melde('Störversuch „' + v[0] + '“ liefert kein { ok, text }');
    if (abdruck() !== vorher) melde('Störversuch „' + v[0] + '“ hat den Spielstand verändert');
  }
  return versuche.length;
}

// =====================================================================
// 5. SIMULATION
// =====================================================================

// gespeicherte Spielstände des Spielers sichern, damit die Simulation (Autosave) sie nicht überschreibt
function pr_speicherSichern() {
  const aus = [];
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (typeof k === 'string' && k.indexOf(pr_KONFIG.SPEICHER_PRAEFIX) === 0) aus.push([k, localStorage.getItem(k)]);
    }
  } catch (fehler) { return null; }
  return aus;
}
function pr_speicherZurueck(liste) {
  if (!Array.isArray(liste)) return;
  try {
    const weg = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (typeof k === 'string' && k.indexOf(pr_KONFIG.SPEICHER_PRAEFIX) === 0) weg.push(k);
    }
    for (const k of weg) localStorage.removeItem(k);
    for (const p of liste) { if (typeof p[1] === 'string') localStorage.setItem(p[0], p[1]); }
  } catch (fehler) { /* ohne Speicher ist nichts zu tun */ }
}

function pr_fehlerZahl() {
  return (typeof kern_fehler !== 'undefined' && Array.isArray(kern_fehler)) ? kern_fehler.length : 0;
}

// Spielt eine Partie bis zum Ende. modus: 'auto' | 'zufall'. melde(text) sammelt Verstöße.
function pr_spielePartie(szenarioId, schwierigkeit, seed, modus, melde) {
  const gestartet = neuesSpiel(szenarioId, schwierigkeit, seed);
  if (gestartet === false || !state || state.bildschirm !== 'spiel') { melde('neuesSpiel startet keine Partie'); return null; }
  const zs = { z: (state.seed ^ 0x9E3779B9) >>> 0 };
  let fehlerZahl = pr_fehlerZahl();
  const pruefe = function (wo) {
    for (const t of pr_pruefeState()) melde(t + ' [' + wo + ']');
    const n = pr_fehlerZahl();
    for (let i = fehlerZahl; i < n; i++) melde('Fehler in einem Modul: ' + kern_fehler[i] + ' [' + wo + ']');
    fehlerZahl = n;
  };
  pruefe('nach neuesSpiel');
  if (state.runde !== 1 || state.phase !== 'spieler') melde('neuesSpiel beginnt nicht in Runde 1, Phase spieler');
  const statistik = { befehle: 0, abgelehnt: 0, arten: {} };
  const merke = function (p) {
    statistik.befehle += p.befehle; statistik.abgelehnt += p.abgelehnt;
    for (const k of Object.keys(p.arten)) statistik.arten[k] = (pr_hat(statistik.arten, k) ? statistik.arten[k] : 0) + p.arten[k];
    if (modus !== 'zufall') { for (const t of p.ablehnungen) melde('Automatik-Befehl abgelehnt – ' + t); }
  };
  let kyjiwGefallen = false, tiefsteMoral = state.ua.moral, wenigsteRegionen = anzahlUaRegionen();
  let schutz = 0;
  const grenze = (state.rundenMax + 2) * 3;
  while (state.bildschirm === 'spiel' && schutz++ < grenze) {
    const runde = state.runde;
    if (state.phase === 'ereignis' || state.phase === 'spieler') {
      merke(modus === 'zufall' ? pr_zufallsZug(zs, melde, pruefe) : autoSpielerZug());
      pruefe('nach Spielerzug');
      if (state.phase !== 'spieler') { melde('nach dem Spielerzug ist die Phase ' + state.phase); break; }
      if (state.einheiten.some(function (e) { return e.seite === 'ru' && (e.fertig || e.gekaempft) && false; })) melde('unerreichbar');
      const beendet = beendeRunde();
      if (beendet === false) { melde('beendeRunde verweigert in Phase spieler'); break; }
      pruefe('nach beendeRunde');
      if (state.runde !== runde) melde('beendeRunde verändert die Rundennummer');
      if (state.bildschirm === 'spiel' && state.phase !== 'bericht') melde('nach beendeRunde ist die Phase ' + state.phase);
      // Endbedingungen (Bauplan B)
      const n = anzahlUaRegionen();
      if (!state.ergebnis) {
        if (state.runde >= state.rundenMax) melde('letzte Runde beendet, aber kein Ergebnis');
        if (state.ua.moral <= 0) melde('Moral 0, aber kein Ergebnis');
        if (state.kyjiwVerlorenSeit >= REGELN.KYJIW_NIEDERLAGE_NACH) melde('Hauptstadt zu lange besetzt, aber kein Ergebnis');
        if (n >= 25) melde('alle 25 Regionen befreit, aber kein Ergebnis');
      }
      if (state.regionen[REGELN.HAUPTSTADT].kontrolle === 'ru') kyjiwGefallen = true;
      if ((state.regionen[REGELN.HAUPTSTADT].kontrolle === 'ru') !== (state.kyjiwVerlorenSeit > 0)) melde('kyjiwVerlorenSeit passt nicht zur Kontrolle der Hauptstadt');
      tiefsteMoral = Math.min(tiefsteMoral, state.ua.moral);
      wenigsteRegionen = Math.min(wenigsteRegionen, n);
    } else if (state.phase === 'bericht') {
      const hatte = !!state.ergebnis;
      if (schliesseBericht() === false) { melde('schliesseBericht verweigert in Phase bericht'); break; }
      pruefe('nach schliesseBericht');
      if (hatte && state.bildschirm !== 'ende') melde('Ergebnis steht fest, aber der Bildschirm ist ' + state.bildschirm);
      if (!hatte) {
        if (state.runde !== runde + 1) melde('neue Runde hat die Nummer ' + state.runde + ' statt ' + (runde + 1));
        if (state.einheiten.some(function (e) { return e.fertig || e.gekaempft; })) melde('Einheiten sind am Rundenbeginn nicht einsatzbereit');
        if (state.ua.diploFrei !== true) melde('Diplomatie ist am Rundenbeginn nicht frei');
        if (REGION_IDS.some(function (id) { return state.regionen[id].angegriffenVon.length > 0; })) melde('angegriffenVon ist am Rundenbeginn nicht leer');
      }
    } else { melde('unbekannte Phase ' + state.phase); break; }
  }
  if (state.bildschirm !== 'ende' || !state.ergebnis) { melde('Partie endet nicht (Runde ' + state.runde + ', Phase ' + state.phase + ')'); return null; }
  const e = state.ergebnis;
  if (typeof berechnePunkte === 'function') {
    const p = berechnePunkte();
    if (p && p.punkte !== e.punkte) melde('ergebnis.punkte weicht von berechnePunkte ab');
  }
  return {
    seed: seed, art: e.art, stufe: e.stufe, note: e.note, punkte: e.punkte, runden: state.runde,
    regionen: anzahlUaRegionen(), moral: state.ua.moral, unterstuetzung: state.ua.unterstuetzung,
    kyjiwGefallen: kyjiwGefallen, tiefsteMoral: tiefsteMoral, wenigsteRegionen: wenigsteRegionen,
    staerkeUa: staerkeSumme('ua'), staerkeRu: staerkeSumme('ru'),
    gefechteGewonnen: state.zaehler.gefechteGewonnen, gefechteVerloren: state.zaehler.gefechteVerloren,
    befreit: state.zaehler.befreit, verloren: state.zaehler.verloren,
    befehle: statistik.befehle, abgelehnt: statistik.abgelehnt, arten: statistik.arten, abdruck: pr_stateAbdruck().length
  };
}

// Spielt »anzahl« Partien mit dem Automatik-Spieler (optionen.modus 'zufall': Zufallsspieler) und prüft nach jedem Schritt
// Bereiche, NaN und Formate. state und gespeicherte Spielstände bleiben erhalten.
// optionen: { modus:'auto'|'zufall', seedBasis:Text, stoertest:bool, reproTest:bool }
function simuliere(anzahl, schwierigkeit, szenarioId, optionen) {
  const o = (optionen !== null && typeof optionen === 'object') ? optionen : {};
  const modus = o.modus === 'zufall' ? 'zufall' : 'auto';
  const n = pr_ganz(anzahl, 1, 100000) ? anzahl : 20;
  const stufe = (typeof schwierigkeit === 'string' && pr_hat(SCHWIERIGKEITEN, schwierigkeit)) ? schwierigkeit : 'normal';
  const sz = pr_szenario(szenarioId) || (typeof SZENARIEN !== 'undefined' && Array.isArray(SZENARIEN) ? SZENARIEN[0] : null);
  const basis = pr_text(o.seedBasis) ? o.seedBasis : 'pruefstand';
  const aus = {
    szenarioId: sz ? sz.id : null, schwierigkeit: stufe, modus: modus, partien: 0, siege: 0, niederlagen: 0, siegquote: 0,
    stufen: {}, noten: {}, punkteSchnitt: 0, regionenSchnitt: 0, rundenSchnitt: 0, moralSchnitt: 0, unterstuetzungSchnitt: 0,
    tiefsteMoralSchnitt: 0, wenigsteRegionenSchnitt: 0, kyjiwGefallen: 0, staerkeUaSchnitt: 0, staerkeRuSchnitt: 0,
    gefechteGewonnenSchnitt: 0, gefechteVerlorenSchnitt: 0, befreitSchnitt: 0, verlorenSchnitt: 0,
    befehleSchnitt: 0, befehlsArten: {}, abgebrochen: 0, verstoesseGesamt: 0, verstoesse: []
  };
  if (!sz) { aus.verstoesse.push('kein Szenario vorhanden'); return aus; }
  // Verstöße sammeln: gleiche Texte nur einmal, mit Anzahl und erstem Fundort
  const funde = [];
  let ort = '';
  const melde = function (text) {
    aus.verstoesseGesamt += 1;
    const kurz = String(text);
    for (const f of funde) { if (f.text === kurz) { f.anzahl += 1; return; } }
    if (funde.length < pr_KONFIG.VERSTOESSE_MAX) funde.push({ text: kurz, anzahl: 1, ort: ort + ', Runde ' + (state && state.runde ? state.runde : '?') });
  };
  const original = (typeof state === 'undefined') ? null : state;
  const gesichert = pr_speicherSichern();
  const summe = { punkte: 0, regionen: 0, runden: 0, moral: 0, unterstuetzung: 0, tiefsteMoral: 0, wenigsteRegionen: 0, staerkeUa: 0, staerkeRu: 0, gewonnen: 0, verlorenG: 0, befreit: 0, verloren: 0, befehle: 0 };
  try {
    for (let i = 0; i < n; i++) {
      const seed = basis + '-' + stufe + '-' + (i + 1);
      ort = 'Seed ' + seed;
      let p = null;
      try { p = pr_spielePartie(sz.id, stufe, seed, modus, melde); }
      catch (fehler) { melde('Ausnahme: ' + (fehler && fehler.message ? fehler.message : String(fehler)) + (fehler && fehler.stack ? ' @ ' + String(fehler.stack).split('\n')[1] : '')); }
      if (!p) { aus.abgebrochen += 1; continue; }
      aus.partien += 1;
      if (p.art === 'sieg') aus.siege += 1; else aus.niederlagen += 1;
      aus.stufen[p.stufe] = (pr_hat(aus.stufen, p.stufe) ? aus.stufen[p.stufe] : 0) + 1;
      aus.noten[p.note] = (pr_hat(aus.noten, p.note) ? aus.noten[p.note] : 0) + 1;
      if (p.kyjiwGefallen) aus.kyjiwGefallen += 1;
      summe.punkte += p.punkte; summe.regionen += p.regionen; summe.runden += p.runden; summe.moral += p.moral;
      summe.unterstuetzung += p.unterstuetzung; summe.tiefsteMoral += p.tiefsteMoral; summe.wenigsteRegionen += p.wenigsteRegionen;
      summe.staerkeUa += p.staerkeUa; summe.staerkeRu += p.staerkeRu; summe.gewonnen += p.gefechteGewonnen; summe.verlorenG += p.gefechteVerloren;
      summe.befreit += p.befreit; summe.verloren += p.verloren; summe.befehle += p.befehle;
      for (const k of Object.keys(p.arten)) aus.befehlsArten[k] = (pr_hat(aus.befehlsArten, k) ? aus.befehlsArten[k] : 0) + p.arten[k];
      // Reproduzierbarkeit: dieselbe Saat muss dieselbe Partie ergeben (einmal je Aufruf)
      if (i === 0 && o.reproTest !== false) {
        const erster = pr_stateAbdruck();
        ort = 'Wiederholung von Seed ' + seed;
        const still = function () {};
        try { pr_spielePartie(sz.id, stufe, seed, modus, still); } catch (fehler) { /* schon oben gemeldet */ }
        if (pr_stateAbdruck() !== erster) melde('nicht reproduzierbar: dieselbe Saat ergibt einen anderen Spielstand');
      }
    }
    // Störversuche in einer frischen Partie (einmal je Aufruf)
    if (o.stoertest !== false) {
      ort = 'Störversuche';
      try {
        if (neuesSpiel(sz.id, stufe, basis + '-stoer') !== false && state && state.bildschirm === 'spiel') {
          pr_stoerversuche(melde);
          for (const t of pr_pruefeState()) melde(t + ' [nach Störversuchen]');
        }
      } catch (fehler) { melde('Ausnahme bei den Störversuchen: ' + (fehler && fehler.message)); }
    }
  } finally {
    state = original;
    pr_speicherZurueck(gesichert);
  }
  const m = Math.max(1, aus.partien);
  aus.siegquote = pr_rund(aus.siege / m, 3);
  aus.punkteSchnitt = pr_rund(summe.punkte / m, 1);
  aus.regionenSchnitt = pr_rund(summe.regionen / m, 2);
  aus.rundenSchnitt = pr_rund(summe.runden / m, 2);
  aus.moralSchnitt = pr_rund(summe.moral / m, 1);
  aus.unterstuetzungSchnitt = pr_rund(summe.unterstuetzung / m, 1);
  aus.tiefsteMoralSchnitt = pr_rund(summe.tiefsteMoral / m, 1);
  aus.wenigsteRegionenSchnitt = pr_rund(summe.wenigsteRegionen / m, 2);
  aus.staerkeUaSchnitt = pr_rund(summe.staerkeUa / m, 1);
  aus.staerkeRuSchnitt = pr_rund(summe.staerkeRu / m, 1);
  aus.gefechteGewonnenSchnitt = pr_rund(summe.gewonnen / m, 2);
  aus.gefechteVerlorenSchnitt = pr_rund(summe.verlorenG / m, 2);
  aus.befreitSchnitt = pr_rund(summe.befreit / m, 2);
  aus.verlorenSchnitt = pr_rund(summe.verloren / m, 2);
  aus.befehleSchnitt = pr_rund(summe.befehle / m, 1);
  for (const k of Object.keys(aus.befehlsArten)) aus.befehlsArten[k] = pr_rund(aus.befehlsArten[k] / m, 1);
  aus.verstoesse = funde.map(function (f) { return f.text + ' (' + f.anzahl + '×, zuerst: ' + f.ort + ')'; });
  return aus;
}
