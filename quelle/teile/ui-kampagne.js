// ===== UI-KAMPAGNE (Agent ui-kampagne, Präfix uikampagne_): Dialoge 'kampagne', 'gegner', 'chronik' =====
// Dazu: Feld „Russland“ in der Kopfleiste (#ks-leiste-zusatz), Knöpfe auf dem Endbildschirm (eigenes Kind von #ks-ende),
// ein ruhiger Knopf „Verlauf und Realität“ im Fuß der Statistik. Liest state nur; Flüchtiges in UI.sicht.uikampagne.

function uikampagne_sicht() {
  if (!UI.sicht.uikampagne) UI.sicht.uikampagne = { schritt: 0, wahl: [], lang: false, fehler: '', partie: '' };
  return UI.sicht.uikampagne;
}
function uikampagne_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function uikampagne_zahl(x, ersatz) { return (typeof x === 'number' && isFinite(x)) ? x : ersatz; }
function uikampagne_sym(name, groesse) { try { return typeof symbol === 'function' ? symbol(name, groesse) : ''; } catch (e) { return ''; } }
function uikampagne_versuch(fn, ersatz) { try { return fn(); } catch (e) { return ersatz; } }
function uikampagne_szenarioMitId(id) {
  if (typeof SZENARIEN === 'undefined' || !Array.isArray(SZENARIEN)) return null;
  for (let i = 0; i < SZENARIEN.length; i++) { if (SZENARIEN[i] && SZENARIEN[i].id === id) return SZENARIEN[i]; }
  return null;
}
function uikampagne_szenario() { return (state && typeof szenario === 'function') ? uikampagne_versuch(szenario, null) : null; }
function uikampagne_monatName(jahr, monat) {
  const namen = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return (monat >= 1 && monat <= 12 ? namen[monat - 1] + ' ' : '') + jahr;
}
// Monat einer Runde des laufenden Szenarios: { jahr, monat }
function uikampagne_monatVon(runde) {
  const sz = uikampagne_szenario();
  const index = (sz ? uikampagne_zahl(sz.startMonat, 1) : 1) - 1 + (runde - 1);
  return { jahr: (sz ? uikampagne_zahl(sz.startJahr, 2022) : 2022) + Math.floor(index / 12), monat: (index % 12) + 1 };
}
function uikampagne_datum(runde) {
  if (typeof datumText === 'function') { const t = uikampagne_versuch(function () { return datumText(runde); }, ''); if (t) return String(t); }
  const m = uikampagne_monatVon(runde);
  return uikampagne_monatName(m.jahr, m.monat);
}
function uikampagne_uaRegionenGesamt() {
  if (typeof REGION_IDS === 'undefined' || typeof REGIONEN === 'undefined') return 25;
  return REGION_IDS.filter(function (id) { return uikampagne_hat(REGIONEN, id) && REGIONEN[id].land === 'ua'; }).length;
}

// ---------- Teil 1: Kampagne 2015–2021 ----------
function uikampagne_moeglich() {
  return !!state && typeof kampagneMoeglich === 'function' && uikampagne_versuch(function () { return !!kampagneMoeglich(); }, false);
}
function uikampagne_entscheidungen() {
  if (typeof kampagneEntscheidungen !== 'function') return [];
  const l = uikampagne_versuch(kampagneEntscheidungen, []);
  return Array.isArray(l) ? l.filter(function (z) { return z && Array.isArray(z.optionen) && z.optionen.length > 0; }) : [];
}
function uikampagne_wahlVollstaendig(wahl, anzahl) {
  if (!Array.isArray(wahl) || wahl.length !== anzahl) return false;
  for (let i = 0; i < anzahl; i++) { if (wahl[i] !== 0 && wahl[i] !== 1) return false; }
  return true;
}
// Vorschau der Folgen: [{quelle, text}] (nutzt die Hilfe der Logik, sonst leer)
function uikampagne_boni(wahl) {
  if (typeof ka_boniBerechnen !== 'function') return { ok: false, text: '', liste: [] };
  const r = uikampagne_versuch(function () { return ka_boniBerechnen(wahl); }, null);
  return (r && Array.isArray(r.liste)) ? r : { ok: false, text: '', liste: [] };
}
function uikampagne_gruppen(liste) {
  const gruppen = [];
  for (const b of liste) {
    const q = String(b.quelle || '');
    let g = gruppen.length ? gruppen[gruppen.length - 1] : null;
    if (!g || g.quelle !== q) { g = { quelle: q, texte: [] }; gruppen.push(g); }
    g.texte.push(String(b.text || ''));
  }
  return gruppen;
}
function uikampagne_folgenHtml(texte, klasse) {
  if (!texte.length) return '';
  return '<ul class="ks-kmp-folgen">' + texte.map(function (t) {
    const minus = /−\d/.test(t) !== /^Russland/.test(t);   // weniger für Russland ist gut
    return '<li class="ks-chip ' + (klasse || (minus ? 'ks-chip-schlecht' : 'ks-chip-gut')) + '">' + uiEsc(t) + '</li>';
  }).join('') + '</ul>';
}
function uikampagne_fortschritt(aktiv, anzahl, wahl) {
  let h = '<ol class="ks-kmp-punkte" aria-label="Entscheidung ' + aktiv + ' von ' + anzahl + '">';
  for (let i = 1; i <= anzahl; i++) {
    const kl = i === aktiv ? ' ks-kmp-punkt-jetzt' : ((wahl[i - 1] === 0 || wahl[i - 1] === 1) ? ' ks-kmp-punkt-fertig' : '');
    h += '<li class="ks-kmp-punkt' + kl + '" aria-hidden="true"></li>';
  }
  return h + '</ol>';
}

function uikampagne_dialogKampagne() {
  const s = uikampagne_sicht();
  const liste = uikampagne_entscheidungen();
  if (!liste.length || typeof kampagneStarte2022 !== 'function') {
    return {
      titel: 'Kampagne', kennung: 'fehlt',
      html: '<p class="ks-text">Die Kampagne 2015–2021 ist in dieser Fassung des Spiels nicht enthalten.</p>' +
        '<p class="ks-text ks-leise">Du kannst „Invasion 2022“ jederzeit vom Startbildschirm aus beginnen.</p>',
      fuss: '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uikampagne-zu">Zurück</button>'
    };
  }
  const n = liste.length;
  if (s.wahl.length !== n) s.wahl = s.wahl.slice(0, n).concat(new Array(Math.max(0, n - s.wahl.length)).fill(null));
  if (s.schritt < 0 || s.schritt > n + 1) s.schritt = 0;
  const fehler = s.fehler ? '<p class="ks-meldung ks-meldung-schlecht ks-kmp-fehler" role="alert">' + uiEsc(s.fehler) + '</p>' : '';

  // Einleitung: Ergebnis 2014 und was jetzt kommt
  if (s.schritt === 0) {
    const erg = state && state.ergebnis ? state.ergebnis : null;
    const vorab = uikampagne_boni(liste.map(function () { return 0; })).liste.filter(function (b) { return String(b.quelle).indexOf('2014') === 0; });
    let html = '<div class="ks-kmp-einleitung">' +
      '<p class="ks-kmp-jahr">April 2014 – Februar 2015</p>' +
      '<p class="ks-untertitel">Donbass 2014' + (erg && erg.titel ? ': ' + uiEsc(erg.titel) : ' ist vorbei') + '</p>' +
      '<p class="ks-text">Zwischen 2015 und 2021 stellst du in ' + n + ' Entscheidungen die Weichen. Jede Möglichkeit bringt etwas anderes – beides geht nicht. ' +
      'Im Februar 2022 beginnt dann der große Angriff – mit allem, was du bis dahin aufgebaut hast.</p>';
    if (vorab.length) {
      html += '<section class="ks-kachel ks-kmp-abschnitt"><h3 class="ks-kachel-titel">Das nimmst du aus 2014 mit</h3>' +
        uikampagne_folgenHtml(vorab.map(function (b) { return b.text; })) + '</section>';
    }
    html += '</div>' + fehler;
    return {
      titel: 'Kampagne: Zwischenjahre 2015–2021', klasse: 'ks-dialog-breit ks-kmp-dialog', kennung: 'k0', html: html,
      fuss: '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uikampagne-zu">Später</button>' +
        '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="uikampagne-schritt" data-schritt="1">Los: das Jahr 2015</button>'
    };
  }

  // Eine Entscheidung je Seite
  if (s.schritt <= n) {
    const i = s.schritt - 1, z = liste[i];
    let html = '<div class="ks-kmp-kopf">' + uikampagne_fortschritt(s.schritt, n, s.wahl) +
      '<p class="ks-kmp-jahr">' + uiEsc(z.jahr) + ' · Entscheidung ' + s.schritt + ' von ' + n + '</p></div>' +
      '<h3 class="ks-titel ks-kmp-frage">' + uiEsc(z.titel) + '</h3>' +
      '<p class="ks-text ks-kmp-text">' + uiEsc(z.text) + '</p><div class="ks-kmp-optionen">';
    z.optionen.forEach(function (o, k) {
      const folgen = Array.isArray(o.folgen) ? o.folgen : [];
      html += '<button type="button" class="ks-wahl ks-kmp-option" data-akt="uikampagne-waehle" data-nr="' + k + '" aria-pressed="' + (s.wahl[i] === k ? 'true' : 'false') + '">' +
        '<span class="ks-wahl-titel">' + uiEsc(o.label) + '</span>' +
        (folgen.length ? uikampagne_folgenHtml(folgen) : '<span class="ks-wahl-text">' + uiEsc(o.text || '') + '</span>') +
        (s.wahl[i] === k ? '<span class="ks-kmp-gewaehlt">' + uikampagne_sym('haken', 18) + 'gewählt</span>' : '') + '</button>';
    });
    html += '</div>' + fehler;
    const gewaehlt = s.wahl[i] === 0 || s.wahl[i] === 1;
    return {
      titel: 'Zwischenjahre: ' + z.jahr, klasse: 'ks-dialog-breit ks-kmp-dialog', kennung: 'k' + s.schritt, html: html,
      fuss: '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uikampagne-schritt" data-schritt="' + (s.schritt - 1) + '">Zurück</button>' +
        (gewaehlt ? '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uikampagne-schritt" data-schritt="' + (s.schritt + 1) + '">Weiter</button>'
          : '<span class="ks-leise ks-kmp-hinweis">Tippe eine der beiden Möglichkeiten an.</span>')
    };
  }

  // Übersicht und Start
  const vollstaendig = uikampagne_wahlVollstaendig(s.wahl, n);
  let html = '<p class="ks-text">So geht deine Ukraine in den Februar 2022. Antippen ändert eine Entscheidung.</p><ul class="ks-kmp-wahlliste">';
  liste.forEach(function (z, i) {
    const o = (s.wahl[i] === 0 || s.wahl[i] === 1) ? z.optionen[s.wahl[i]] : null;
    html += '<li><button type="button" class="ks-wahl ks-kmp-zeile" data-akt="uikampagne-schritt" data-schritt="' + (i + 1) + '">' +
      '<span class="ks-kmp-zeile-jahr">' + uiEsc(z.jahr) + '</span>' +
      '<span class="ks-kmp-zeile-text"><span class="ks-wahl-titel">' + uiEsc(z.titel) + '</span>' +
      '<span class="ks-wahl-text">' + (o ? uiEsc(o.label) : 'noch offen') + '</span></span></button></li>';
  });
  html += '</ul>';
  const boni = vollstaendig ? uikampagne_boni(s.wahl) : { liste: [] };
  if (boni.liste.length) {
    html += '<section class="ks-kachel ks-kmp-abschnitt"><h3 class="ks-kachel-titel">Folgen für den Start 2022</h3>';
    for (const g of uikampagne_gruppen(boni.liste)) {
      html += '<div class="ks-kmp-gruppe"><p class="ks-kmp-quelle">' + uiEsc(g.quelle) + '</p>' + uikampagne_folgenHtml(g.texte) + '</div>';
    }
    html += '</section>';
  }
  const voll = (typeof KAMPAGNE !== 'undefined' && KAMPAGNE && KAMPAGNE.lang) ? uikampagne_szenarioMitId(KAMPAGNE.lang.id) : null;
  const kurz = uikampagne_szenarioMitId('invasion2022');
  if (voll && kurz) {
    html += '<section class="ks-kmp-laenge"><h3 class="ks-untertitel">Wie lange soll die Partie dauern?</h3>' +
      '<div class="ks-segment ks-kmp-segment" role="group" aria-label="Länge der Partie">' +
      '<button type="button" data-akt="uikampagne-lang" data-lang="0" aria-pressed="' + (!s.lang) + '">' + uiEsc(kurz.rundenMax) + ' Runden</button>' +
      '<button type="button" data-akt="uikampagne-lang" data-lang="1" aria-pressed="' + (!!s.lang) + '">Bis heute · ' + uiEsc(voll.rundenMax) + ' Runden</button></div>' +
      '<p class="ks-leise ks-kmp-laenge-text">' + uiEsc(s.lang ? (voll.kurz || '') : (kurz.kurz || '')) + '</p></section>';
  }
  html += fehler;
  return {
    titel: 'Februar 2022: deine Ausgangslage', klasse: 'ks-dialog-breit ks-kmp-dialog', kennung: 'uebersicht', html: html,
    fuss: '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uikampagne-schritt" data-schritt="' + n + '">Zurück</button>' +
      '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross ks-knopf-zweizeilig" data-akt="uikampagne-starten"' + (vollstaendig ? '' : ' aria-disabled="true"') + '>' +
      'Februar 2022 beginnen<span class="ks-knopf-neben">' + (vollstaendig ? 'Invasion 2022' + (s.lang && voll ? ' – bis heute' : '') : 'Erst alle Jahre entscheiden') + '</span></button>'
  };
}
function uikampagne_oeffnen() {
  if (!state) return;
  const s = uikampagne_sicht();
  const partie = String(state.szenarioId) + '#' + String(state.seed);
  if (s.partie !== partie) { s.partie = partie; s.schritt = 0; s.wahl = []; s.lang = false; }
  s.fehler = '';
  oeffneDialog('kampagne');
}
function uikampagne_starten() {
  const s = uikampagne_sicht();
  const n = uikampagne_entscheidungen().length;
  if (!uikampagne_wahlVollstaendig(s.wahl, n) || typeof kampagneStarte2022 !== 'function') return;
  const r = uikampagne_versuch(function () { return kampagneStarte2022(s.wahl.slice(), !!s.lang); }, null);
  if (!r || !r.ok) { s.fehler = (r && r.text) || 'Das Jahr 2022 ließ sich nicht starten.'; uiTon('fehler'); return; }
  s.fehler = ''; s.schritt = 0; s.wahl = []; s.partie = '';
  uiTon('klick');
  if (state && state.dialog && state.dialog.art === 'kampagne') schliesseDialog();
  if (UI.dialoge.auftakt && typeof oeffneDialog === 'function') oeffneDialog('auftakt');
}

// ---------- Teil 2: Gegner ----------
function uikampagne_gegnerDa() {
  return typeof ruMoral === 'function' && !!state && state.bildschirm === 'spiel' && !!state.ru && typeof state.ru.moral === 'number';
}
function uikampagne_gegnerInfo() {
  if (typeof ge_info === 'function') {
    const i = uikampagne_versuch(ge_info, null);
    if (i && typeof i.moral === 'number') return i;
  }
  const m = uikampagne_versuch(ruMoral, 0);
  return { moral: m, stufe: '', drohnen: typeof ruDrohnenstufe === 'function' ? uikampagne_versuch(ruDrohnenstufe, 0) : 0, greiftAn: true, schritte: [], letzte: { runde: 0, d: 0, gruende: [] } };
}
function uikampagne_moralBalken(m) {
  return m < 20 ? 'ks-balken-gut' : 'ks-balken-ru';
}
function uikampagne_feldHtml() {
  const i = uikampagne_gegnerInfo();
  const m = Math.round(uikampagne_zahl(i.moral, 0));
  return '<button type="button" class="ks-kennzahl ks-kmp-feld" data-akt="uikampagne-gegner" ' +
    'aria-label="Russland: Kriegsmoral ' + m + ' von 100' + (i.stufe ? ', ' + uiEsc(i.stufe) : '') + '. Antippen für Einzelheiten." title="Russlands Kriegsmoral – antippen für Einzelheiten">' +
    '<span class="ks-kennzahl-symbol ks-farbe-ru">' + uikampagne_sym('moral', 30) + '</span>' +
    '<span class="ks-kennzahl-zahl">' + uiZahl(m) + '</span>' +
    '<span class="ks-kennzahl-wort">Russland' + (i.stufe ? ' · ' + uiEsc(i.stufe) : '') + '</span>' +
    '<span class="ks-balken ' + uikampagne_moralBalken(m) + '" style="--ks-wert:' + Math.max(0, Math.min(100, m)) + '"></span></button>';
}
function uikampagne_zeichneFeld() {
  const platz = uiEl('ks-leiste-zusatz');
  if (!platz) return;
  let el = uiEl('ks-kmp-leiste');
  if (!uikampagne_gegnerDa()) { if (el) uiSetze(el, ''); if (el) el.hidden = true; return; }
  if (!el || el.parentNode !== platz) {
    el = document.createElement('div');
    el.id = 'ks-kmp-leiste';
    el.className = 'ks-kmp-leiste';
    platz.appendChild(el);
  }
  el.hidden = false;
  uiSetze(el, uikampagne_feldHtml());
}
function uikampagne_dialogGegner() {
  if (!uikampagne_gegnerDa()) {
    return {
      titel: 'Russland', kennung: 'fehlt',
      html: '<p class="ks-text">Angaben zu Russlands Kriegsmoral gibt es in dieser Fassung des Spiels nicht.</p>',
      fuss: '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uikampagne-zu">Zurück</button>'
    };
  }
  const i = uikampagne_gegnerInfo();
  const m = Math.round(uikampagne_zahl(i.moral, 0));
  let html = '<div class="ks-kmp-gegner-kopf">' +
    '<div class="ks-kmp-gross"><span class="ks-zahl-gross ks-farbe-ru">' + uiZahl(m) + '</span><span class="ks-leise">von 100</span></div>' +
    '<div class="ks-kmp-gegner-stufe"><p class="ks-untertitel">Kriegsmoral' + (i.stufe ? ': ' + uiEsc(i.stufe) : '') + '</p>' +
    '<span class="ks-balken ks-balken-hoch ' + uikampagne_moralBalken(m) + '" style="--ks-wert:' + Math.max(0, Math.min(100, m)) + '"></span>' +
    (i.greiftAn ? '' : '<p class="ks-chip ks-chip-gut ks-kmp-chip">Russland kann nicht mehr angreifen.</p>') + '</div></div>';
  const satz = typeof gegnerStatus === 'function' ? uikampagne_versuch(gegnerStatus, '') : '';
  if (satz) html += '<p class="ks-text ks-kmp-satz">' + uiEsc(satz) + '</p>';
  html += '<p class="ks-leise">Sie sinkt durch verlorene Gefechte, befreite Regionen, Fernschläge, Sanktionen und einen langen Krieg. Eroberungen heben sie. ' +
    'Niedrige Kriegsmoral kostet Russland Einkommen und macht seine Angriffe vorsichtiger.</p>';
  const l = i.letzte || {};
  const d = Math.round(uikampagne_zahl(l.d, 0));
  if (d !== 0 && Array.isArray(l.gruende)) {
    html += '<section class="ks-kachel ks-kmp-abschnitt"><h3 class="ks-kachel-titel">Zuletzt (' + uiEsc(uikampagne_datum(uikampagne_zahl(l.runde, state.runde))) + '): ' +
      '<span class="' + (d < 0 ? 'ks-plus' : 'ks-minus') + '">' + uiVz(d) + '</span></h3>' +
      (l.gruende.length ? '<p class="ks-text">' + uiEsc(l.gruende.join(' · ')) + '</p>' : '') + '</section>';
  }
  // Drohnen
  const dr = Math.round(uikampagne_zahl(i.drohnen, 0));
  html += '<section class="ks-kachel ks-kmp-abschnitt"><h3 class="ks-kachel-titel">Russische Drohnenstufe: ' + uiEsc(dr) + '</h3>' +
    '<p class="ks-text">' + (dr > 0 ? 'Je höher die Stufe, desto verwundbarer sind deine angreifenden Panzer.' : 'Noch keine nennenswerte Drohnenwaffe: Panzer greifen ungestört an.') + '</p></section>';
  // Eskalationsschritte (eingetreten)
  const ids = Array.isArray(state.ru.eskalation) ? state.ru.eskalation : [];
  const aktiv = Array.isArray(i.schritte) ? i.schritte.map(function (x) { return x.id; }) : [];
  html += '<section class="ks-kmp-abschnitt"><h3 class="ks-untertitel">Russlands Eskalation bisher</h3>';
  if (!ids.length || typeof GEGNER_ZEITLINIE === 'undefined' || !Array.isArray(GEGNER_ZEITLINIE)) {
    html += '<p class="ks-leise">Noch keine Eskalationsschritte.</p>';
  } else {
    html += '<ol class="ks-kmp-eskalation">';
    for (const s of GEGNER_ZEITLINIE) {
      if (!s || ids.indexOf(s.id) < 0) continue;
      const teile = String(s.ab || '').split('-');
      const vorbei = aktiv.indexOf(s.id) < 0 && typeof ge_info === 'function';
      html += '<li class="ks-kmp-schritt' + (vorbei ? ' ks-kmp-schritt-vorbei' : '') + '">' +
        '<span class="ks-chip ' + (vorbei ? 'ks-chip-leer' : 'ks-chip-ru') + '">' + uiEsc(uikampagne_monatName(teile[0], parseInt(teile[1], 10))) + '</span>' +
        '<span class="ks-kmp-schritt-text"><strong>' + uiEsc(s.name) + '</strong>' + (vorbei ? ' <span class="ks-leise">(wirkt nicht mehr)</span>' : '') +
        '<span class="ks-leise">' + uiEsc(s.text || '') + '</span></span></li>';
    }
    html += '</ol>';
  }
  html += '</section>';
  return {
    titel: 'Russland', klasse: 'ks-kmp-dialog', kennung: 'gegner', html: html,
    fuss: (UI.dialoge.chronik ? '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uikampagne-chronik" data-von="gegner">Verlauf und Realität</button>' : '') +
      '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uikampagne-zu">Zurück</button>'
  };
}

// ---------- Teil 3: Chronik „Dein Verlauf – Realität“ ----------
function uikampagne_realitaet(runde) {
  let t = '';
  if (typeof ch_fuerRunde === 'function') t = uikampagne_versuch(function () { return ch_fuerRunde(runde); }, '');
  else if (typeof chronikText === 'function') { const m = uikampagne_monatVon(runde); t = uikampagne_versuch(function () { return chronikText(m.jahr, m.monat); }, ''); }
  return String(t || '').replace(/^In der Realität:\s*/, '');
}
function uikampagne_dialogChronik() {
  const verlauf = (state && Array.isArray(state.verlauf)) ? state.verlauf : [];
  const gesamt = uikampagne_uaRegionenGesamt();
  const bisRunde = state ? Math.max(uikampagne_zahl(state.runde, 1), verlauf.length ? uikampagne_zahl(verlauf[verlauf.length - 1].runde, 1) : 1) : 1;
  const nachRunde = {};
  for (const v of verlauf) { if (v && typeof v.runde === 'number') nachRunde[v.runde] = v; }
  const chronikDa = typeof ch_fuerRunde === 'function' || typeof chronikText === 'function';
  const sz = uikampagne_szenario();
  let html = '<p class="ks-text">' + (sz ? uiEsc(sz.name) + ': ' : '') + 'Je Monat: wie viele der ' + gesamt + ' ukrainischen Regionen du am Monatsende gehalten hast' + (chronikDa ? ' – und was in Wirklichkeit geschah.' : '.') + '</p>';
  if (!chronikDa) html += '<p class="ks-meldung ks-meldung-neutral">Die Chronik der realen Ereignisse ist in dieser Fassung nicht enthalten. Du siehst nur deinen eigenen Verlauf.</p>';
  html += '<div class="ks-kmp-chr-kopf" aria-hidden="true"><span>Monat</span><span>Dein Verlauf</span><span>' + (chronikDa ? 'In der Realität' : '') + '</span></div><ol class="ks-kmp-chronik">';
  for (let r = 1; r <= bisRunde; r++) {
    const v = nachRunde[r];
    const real = chronikDa ? uikampagne_realitaet(r) : '';
    const jetzt = state && r === state.runde && !v;
    let du;
    if (v && typeof v.regionenUa === 'number') {
      du = '<span class="ks-kmp-chr-zahl">' + uiEsc(v.regionenUa) + '</span><span class="ks-leise"> von ' + gesamt + ' Regionen</span>' +
        '<span class="ks-balken ks-balken-ua" style="--ks-wert:' + Math.round(100 * v.regionenUa / Math.max(1, gesamt)) + '"></span>';
    } else {
      du = '<span class="ks-leise">' + (jetzt ? 'läuft gerade' : 'keine Angabe') + '</span>';
    }
    html += '<li class="ks-kmp-chr-zeile' + (jetzt ? ' ks-kmp-chr-jetzt' : '') + '">' +
      '<span class="ks-kmp-chr-monat">' + uiEsc(uikampagne_datum(r)) + '<span class="ks-leise">Runde ' + r + '</span></span>' +
      '<span class="ks-kmp-chr-du"><span class="ks-sr">Dein Verlauf: </span>' + du + '</span>' +
      '<span class="ks-kmp-chr-real">' + (chronikDa ? '<span class="ks-sr">Realität: </span>' + (real ? uiEsc(real) : '<span class="ks-leise">Für diesen Monat ist nichts verzeichnet.</span>') : '') + '</span></li>';
  }
  html += '</ol>';
  if (chronikDa) html += '<p class="ks-leise ks-kmp-chr-fuss">Stark vereinfachtes Spiel: Der Vergleich zeigt Abweichungen vom echten Verlauf, keine genaue Abbildung.</p>';
  const von = state && state.dialog ? state.dialog.von : '';
  return {
    titel: 'Dein Verlauf – Realität', klasse: 'ks-dialog-breit ks-kmp-dialog', kennung: 'chronik',
    html: html,
    fuss: '<button type="button" class="ks-knopf ks-knopf-haupt" data-akt="uikampagne-chronik-zu">' + ((von === 'statistik' || von === 'gegner' || von === 'menue') ? 'Zurück' : 'Schließen') + '</button>'
  };
}
function uikampagne_chronikOeffnen(von) {
  if (!state) return;
  oeffneDialog('chronik', { von: (von === 'statistik' || von === 'gegner' || von === 'ende') ? von : '' });
}

// ---------- Endbildschirm ----------
function uikampagne_zeichneEnde() {
  const ende = uiEl('ks-ende');
  if (!ende) return;
  let el = uiEl('ks-kmp-ende');
  if (!el) { el = document.createElement('div'); el.id = 'ks-kmp-ende'; el.className = 'ks-kmp-ende'; ende.appendChild(el); }
  if (!state || state.bildschirm !== 'ende') { uiSetze(el, ''); return; }
  const chronikKnopf = (UI.dialoge.chronik && Array.isArray(state.verlauf) && state.verlauf.length)
    ? '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uikampagne-chronik" data-von="ende">' + uikampagne_sym('statistik', 24) + 'Dein Verlauf – Realität</button>' : '';
  let html = '';
  if (uikampagne_moeglich()) {
    // als Leiste am unteren Rand: ohne Rollen sichtbar, fremde Inhalte darüber bleiben unberührt
    html += '<section class="ks-panel ks-kmp-weiter" aria-label="Kampagne"><div class="ks-kmp-weiter-text"><h2 class="ks-untertitel">Die Geschichte geht weiter</h2>' +
      '<p class="ks-text">Entscheide für 2015 bis 2021, wie sich deine Ukraine auf den großen Angriff vorbereitet. Dein Ergebnis von 2014 zählt mit.</p></div>' +
      '<div class="ks-kmp-weiter-knoepfe">' + chronikKnopf +
      '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross ks-knopf-zweizeilig" data-akt="uikampagne-oeffnen">Weiter ins Jahr 2022' +
      '<span class="ks-knopf-neben">Kampagne fortsetzen: Zwischenjahre 2015–2021</span></button></div></section>';
  } else if (chronikKnopf) {
    html += '<div class="ks-kmp-ende-reihe">' + chronikKnopf + '</div>';
  }
  el.classList.toggle('ks-kmp-ende-fest', uikampagne_moeglich());
  uiSetze(el, html);
}

// ---------- Knopf im Fuß der Statistik (nach dem Zeichnen der Dialoge ergänzt, fremde Inhalte bleiben) ----------
function uikampagne_statistikKnopf() {
  if (!UI.dialoge.chronik) return;
  const fuss = document.querySelector('#ks-dialoge .ks-dialog[data-art="statistik"] .ks-dialog-fuss');
  if (!fuss || fuss.querySelector('.ks-kmp-statknopf')) return;
  const k = document.createElement('button');
  k.type = 'button';
  k.className = 'ks-knopf ks-knopf-ruhig ks-kmp-statknopf';
  k.setAttribute('data-akt', 'uikampagne-chronik');
  k.setAttribute('data-von', 'statistik');
  k.textContent = 'Verlauf und Realität';
  fuss.insertBefore(k, fuss.firstChild);
}
function uikampagne_nachRender() {
  const s = uikampagne_sicht();
  if (s.geplant) return;
  s.geplant = true;
  Promise.resolve().then(function () {
    s.geplant = false;
    if (!state) return;
    uikampagne_zeichneFeld();
    uikampagne_statistikKnopf();
  });
}

// ---------- Anmeldung ----------
uiModul({
  id: 'kampagne',
  init: function () { uikampagne_sicht(); },
  zeichne: function () {
    if (!state) return;
    uikampagne_zeichneEnde();
    uikampagne_zeichneFeld();
    uikampagne_nachRender();   // Leiste und Dialoge werden nach diesem Modul gezeichnet
  }
});
uiDialog('kampagne', uikampagne_dialogKampagne);
uiDialog('gegner', uikampagne_dialogGegner);
uiDialog('chronik', uikampagne_dialogChronik);

uiAktion('uikampagne-oeffnen', function () { uiTon('klick'); uikampagne_oeffnen(); });
uiAktion('uikampagne-zu', function () { schliesseDialog(); });
uiAktion('uikampagne-schritt', function (d) {
  const s = uikampagne_sicht();
  const n = uikampagne_entscheidungen().length;
  const z = parseInt(d.schritt, 10);
  if (!isFinite(z)) return;
  s.schritt = Math.max(0, Math.min(n + 1, z));
  s.fehler = '';
  uiTon('klick');
});
uiAktion('uikampagne-waehle', function (d) {
  const s = uikampagne_sicht();
  const liste = uikampagne_entscheidungen();
  const i = s.schritt - 1, k = parseInt(d.nr, 10);
  if (i < 0 || i >= liste.length || !(k === 0 || k === 1) || !liste[i].optionen[k]) return;
  while (s.wahl.length < liste.length) s.wahl.push(null);
  s.wahl[i] = k;
  uiTon('klick');
  // weiter zur nächsten offenen Entscheidung, sonst zur Übersicht
  let naechste = liste.length + 1;
  for (let j = i + 1; j < liste.length; j++) { if (s.wahl[j] !== 0 && s.wahl[j] !== 1) { naechste = j + 1; break; } }
  s.schritt = naechste;
});
uiAktion('uikampagne-lang', function (d) { uikampagne_sicht().lang = d.lang === '1'; uiTon('klick'); });
uiAktion('uikampagne-starten', function () { uikampagne_starten(); });
uiAktion('uikampagne-gegner', function () { if (uikampagne_gegnerDa()) { uiTon('klick'); oeffneDialog('gegner'); } });
uiAktion('uikampagne-chronik', function (d) { uiTon('klick'); uikampagne_chronikOeffnen(d.von); });
uiAktion('uikampagne-chronik-zu', function () {
  const von = state && state.dialog ? state.dialog.von : '';
  if ((von === 'statistik' && UI.dialoge.statistik) || (von === 'gegner' && UI.dialoge.gegner) || (von === 'menue' && UI.dialoge.menue)) oeffneDialog(von);
  else schliesseDialog();
});

// Enter: Endbildschirm mit möglicher Kampagne → Dialog; im Dialog Kampagne → nächster sinnvoller Schritt
uiTaste('Enter', function (ev, dialog) {
  if (!state) return false;
  if (!dialog) {
    if (state.bildschirm === 'ende' && uikampagne_moeglich()) { uikampagne_oeffnen(); return true; }
    return false;
  }
  if (dialog === 'kampagne') {
    const s = uikampagne_sicht();
    const n = uikampagne_entscheidungen().length;
    if (!n) { schliesseDialog(); return true; }
    if (s.schritt === 0) { s.schritt = 1; return true; }
    if (s.schritt <= n) {
      if (s.wahl[s.schritt - 1] === 0 || s.wahl[s.schritt - 1] === 1) { s.schritt += 1; return true; }
      return false;   // wie beim Ereignis: Enter wählt nichts
    }
    uikampagne_starten();
    return true;
  }
  if (dialog === 'gegner') { schliesseDialog(); return true; }
  if (dialog === 'chronik') { UI.aktionen['uikampagne-chronik-zu']({}); return true; }
  return false;
}, { auchImDialog: true });
