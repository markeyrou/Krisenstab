// ===== UI: BAUEN, STAB, EREIGNIS (Agent ui-bauen, Präfix uibauen_, CSS ks-bauen-…) =====
// Dialoge 'kaufen' (Bauen), 'stab' (Sammelmenü Partner/Forschung/Geheimdienst) und 'ereignis'.
// Tasten B, S, D, F, G. Liest state nur; Änderungen ausschließlich über Logikfunktionen.

function uibauen_sicht() {
  if (!UI.sicht.uibauen || typeof UI.sicht.uibauen !== 'object') UI.sicht.uibauen = { meldung: null, ereignisKennung: '' };
  return UI.sicht.uibauen;
}
function uibauen_hat(obj, k) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k); }
function uibauen_imSpiel() { return !!(state && state.bildschirm === 'spiel' && state.ua && state.regionen); }
function uibauen_spielerZug() { return uibauen_imSpiel() && state.phase === 'spieler' && !state.ergebnis; }
function uibauen_eigen(id) {
  return typeof id === 'string' && uibauen_hat(state.regionen, id) && uibauen_hat(REGIONEN, id) && state.regionen[id].kontrolle === 'ua';
}
function uibauen_sym(name, g) { return typeof symbol === 'function' ? symbol(name, g || 24) : ''; }

// Preistext aus einem Kostenobjekt {geld, rekruten}
function uibauen_preis(k) {
  const t = [];
  if (k && k.geld > 0) t.push(uiZahl(k.geld) + ' Geld');
  if (k && k.rekruten > 0) t.push(uiZahl(k.rekruten) + (k.rekruten === 1 ? ' Rekrut' : ' Rekruten'));
  return t.length ? t.join(' · ') : 'kostenlos';
}
function uibauen_runden(n) { return n <= 1 ? 'Bereit nächste Runde.' : 'Kommt in ' + n + ' Runden.'; }
function uibauen_status(art, daten) {
  if (typeof befehlStatus !== 'function') return { erlaubt: false, grund: 'Gerade nicht möglich.', kosten: { geld: 0, rekruten: 0 } };
  const s = befehlStatus(art, daten) || {};
  return { erlaubt: s.erlaubt === true, grund: String(s.grund || ''), kosten: s.kosten || { geld: 0, rekruten: 0 }, punkte: s.punkte };
}

// Meldung im Dialog: nur das Ergebnis der eigenen letzten Aktion, solange es noch in state.meldung steht
function uibauen_meldungHtml(art) {
  const s = uibauen_sicht();
  const m = state.meldung;
  if (!s.meldung || s.meldung.art !== art || !m || m.text !== s.meldung.text) return '';
  const typ = m.art === 'gut' || m.art === 'schlecht' ? m.art : 'neutral';
  return '<div class="ks-meldung ks-meldung-' + typ + ' ks-bauen-meldung" role="status">' +
    uibauen_sym(typ === 'schlecht' ? 'warnung' : 'haken', 22) + '<span>' + uiEsc(m.text) + '</span></div>';
}
function uibauen_merkeErgebnis(art, erg) {
  const s = uibauen_sicht();
  s.meldung = (erg && typeof erg.text === 'string') ? { art: art, text: erg.text } : null;
  uiTon(erg && erg.ok ? 'kaufen' : 'fehler');
}
// Scrollstand des Dialogs über das Neuzeichnen retten
function uibauen_haltePosition(el) {
  const inhalt = el && el.closest ? el.closest('.ks-dialog-inhalt') : null;
  if (!inhalt) return;
  const oben = inhalt.scrollTop;
  queueMicrotask(function () {
    const neu = document.querySelector('#ks-dialoge .ks-dialog-inhalt');
    if (neu) neu.scrollTop = oben;
  });
}

// ---------- Bauen ----------
function uibauen_kachel(o) {
  const gesperrt = !o.status.erlaubt;
  return '<button type="button" class="ks-wahl ks-bauen-kachel" data-akt="uibauen-kauf" data-art="' + uiEsc(o.art) + '"' +
    (o.typ ? ' data-typ="' + uiEsc(o.typ) + '"' : '') + (gesperrt ? ' aria-disabled="true"' : '') + '>' +
    '<span class="ks-bauen-kachel-kopf">' + uibauen_sym(o.symbol, 26) + '<span class="ks-wahl-titel">' + uiEsc(o.titel) + '</span></span>' +
    '<span class="ks-wahl-text ks-bauen-satz">' + uiEsc(o.text) + '</span>' +
    (gesperrt
      ? '<span class="ks-bauen-grund">' + uiEsc(o.status.grund) + '</span>'
      : '<span class="ks-bauen-preis">' + uibauen_preis(o.status.kosten).split(' · ').map(function (t) { return '<span class="ks-bauen-nowrap">' + uiEsc(t) + '</span>'; }).join(' · ') + '</span>') +
    '</button>';
}

function uibauen_regionWahlHtml(hinweis) {
  const eigene = REGION_IDS.filter(uibauen_eigen);
  const front = eigene.filter(function (id) { return typeof istFront === 'function' && istFront(id); });
  const liste = front.length ? front : eigene;
  let h = '<p class="ks-bauen-hinweis">' + uiEsc(hinweis) + '</p>';
  h += '<h3 class="ks-bauen-abschnitt">' + (front.length ? 'Deine Regionen an der Front' : 'Deine Regionen') + '</h3><div class="ks-bauen-regionen">';
  for (const id of liste) {
    const n = typeof einheitenIn === 'function' ? einheitenIn(id, 'ua').length : 0;
    h += '<button type="button" class="ks-wahl ks-bauen-region" data-akt="uibauen-region" data-region="' + uiEsc(id) + '">' +
      '<span class="ks-wahl-titel">' + uiEsc(REGIONEN[id].name) + '</span>' +
      '<span class="ks-wahl-text">' + (n === 1 ? '1 Einheit' : n + ' Einheiten') + '</span></button>';
  }
  return h + '</div>';
}

function uibauen_kaufenRegion() {
  const d = state.dialog || {};
  if (uibauen_eigen(d.region)) return d.region;
  return null;
}

function uibauen_zeichneKaufen() {
  const region = uibauen_kaufenRegion();
  const gewollt = state.dialog && typeof state.dialog.region === 'string' && state.dialog.region !== '';
  const kasse = '<div class="ks-bauen-kasse"><p class="ks-bauen-kasse-zeile">Du hast ' +
    '<span class="ks-chip ks-bauen-zahl">' + uibauen_sym('geld', 20) + '<b>' + uiZahl(state.ua.geld) + '</b> Geld</span> und ' +
    '<span class="ks-chip ks-bauen-zahl">' + uibauen_sym('rekruten', 20) + '<b>' + uiZahl(state.ua.rekruten) + '</b> Rekruten</span>.</p>' +
    uibauen_meldungHtml('kaufen') + '</div>';
  const fertig = '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="dialog-zu">Fertig <span class="ks-bauen-taste">Esc</span></button>';

  if (region === null) {
    const hinweis = gewollt ? uiRegionName(state.dialog.region) + ' gehört dir nicht mehr. Wähle eine andere Region.' : 'Tippe zuerst eine eigene Region an. Dann baust du dort.';
    return { titel: 'Bauen', klasse: 'ks-dialog-breit ks-bauen-dialog', kennung: 'wahl', html: kasse + uibauen_regionWahlHtml(hinweis), fuss: fertig };
  }

  const r = state.regionen[region];
  let h = kasse;

  // Neue Einheit aufstellen
  h += '<h3 class="ks-bauen-abschnitt">Neue Einheit aufstellen</h3><div class="ks-bauen-raster">';
  for (const typ of Object.keys(TYPEN)) {
    const t = TYPEN[typ];
    h += uibauen_kachel({ art: 'aufstellen', typ: typ, symbol: uibauen_hat(SYMBOLE, typ) ? typ : 'aufstellen', titel: t.name,
      text: t.text + ' ' + uibauen_runden(t.bauzeit), status: uibauen_status('aufstellen', { typ: typ, region: region }) });
  }
  h += '</div>';

  // Bestellte Einheiten und Fabriken dieser Region
  const bestellt = (Array.isArray(state.bau) ? state.bau : []).filter(function (b) { return b && b.seite === 'ua' && b.region === region; });
  if (bestellt.length) {
    h += '<p class="ks-bauen-bestellt">Bestellt: ' + bestellt.map(function (b) {
      const rest = Math.max(1, (b.fertigRunde || 0) - state.runde);
      return uiEsc(b.art === 'fabrik' ? 'Fabrik' : (b.name || 'Einheit')) + ' (' + (rest <= 1 ? 'nächste Runde' : 'in ' + rest + ' Runden') + ')';
    }).join(' · ') + '</p>';
  }

  // Region ausbauen
  const befMax = REGELN.BEFESTIGUNG_MAX, faMax = REGELN.FLUGABWEHR_MAX;
  const befText = (r.befestigung >= befMax ? 'Stufe ' + r.befestigung + ' von ' + befMax + '.' : 'Stufe ' + r.befestigung + ' → ' + (r.befestigung + 1) + '.') +
    ' Verteidigung +' + Math.round(REGELN.BEFESTIGUNG_BONUS * 100) + ' % je Stufe.';
  const faText = (r.flugabwehr >= faMax ? 'Stufe ' + r.flugabwehr + ' von ' + faMax + '.' : 'Stufe ' + r.flugabwehr + ' → ' + (r.flugabwehr + 1) + '.') +
    ' Fängt ' + REGELN.FLUGABWEHR_CHANCE + ' % der Raketen je Stufe ab.';
  const fabText = 'Industrie +1 nach ' + REGELN.FABRIK_DAUER + ' Runden. Mehr Geld jede Runde. Hier: ' + (r.fabriken || 0) + ' von ' + REGELN.FABRIK_MAX + '.';
  h += '<h3 class="ks-bauen-abschnitt">Region ausbauen</h3><div class="ks-bauen-raster">' +
    uibauen_kachel({ art: 'befestigen', symbol: 'befestigung', titel: 'Befestigen', text: befText, status: uibauen_status('befestigen', { region: region }) }) +
    uibauen_kachel({ art: 'flugabwehr', symbol: 'flugabwehr', titel: 'Flugabwehr', text: faText, status: uibauen_status('flugabwehr', { region: region }) }) +
    uibauen_kachel({ art: 'fabrik', symbol: 'fabrik', titel: 'Fabrik', text: fabText, status: uibauen_status('fabrik', { region: region }) }) +
    '</div>';

  // Einheiten auffüllen
  const einheiten = typeof einheitenIn === 'function' ? einheitenIn(region, 'ua') : [];
  h += '<h3 class="ks-bauen-abschnitt">Einheiten auffüllen</h3>';
  if (!einheiten.length) {
    h += '<p class="ks-bauen-leer">Hier stehen keine eigenen Einheiten.</p>';
  } else {
    h += '<div class="ks-stapel ks-bauen-zeilen">';
    for (const e of einheiten) {
      const s = uibauen_status('auffuellen', { einheit: e.id });
      const ziel = s.erlaubt && typeof s.punkte === 'number' ? e.staerke + s.punkte : e.staerke;
      h += '<div class="ks-kachel ks-kachel-2 ks-bauen-zeile">' +
        '<span class="ks-bauen-zeile-symbol">' + uibauen_sym(uibauen_hat(SYMBOLE, e.typ) ? e.typ : 'inf', 26) + '</span>' +
        '<span class="ks-fuellt ks-bauen-zeile-text"><span class="ks-bauen-zeile-titel"><b>' + uiEsc(e.name) + '</b> · Stärke ' +
        '<span class="ks-bauen-staerke">' + uiZahl(e.staerke) + (ziel !== e.staerke ? ' → ' + uiZahl(ziel) : '') + '</span></span>' +
        '<span class="' + (s.erlaubt ? 'ks-bauen-preis-klein' : 'ks-bauen-grund') + '">' + uiEsc(s.erlaubt ? uibauen_preis(s.kosten) : s.grund) + '</span></span>' +
        '<button type="button" class="ks-knopf" data-akt="uibauen-auffuellen" data-einheit="' + uiEsc(e.id) + '"' + (s.erlaubt ? '' : ' aria-disabled="true"') + '>' +
        uibauen_sym('auffuellen', 22) + 'Auffüllen</button></div>';
    }
    h += '</div>';
  }

  // Mehr Rekruten
  const mob = uibauen_status('mobilisieren', null);
  const m = REGELN.MOBILISIERUNG_MORAL;
  h += '<h3 class="ks-bauen-abschnitt">Mehr Rekruten</h3><div class="ks-kachel ks-kachel-2 ks-bauen-zeile">' +
    '<span class="ks-bauen-zeile-symbol">' + uibauen_sym('mobilisieren', 26) + '</span>' +
    '<span class="ks-fuellt ks-bauen-zeile-text"><span class="ks-bauen-zeile-titel"><b>Mobilisierung</b> · +' + REGELN.MOBILISIERUNG_REKRUTEN +
    ' Rekruten, Moral ' + uiVz(m) + '. Höchstens alle ' + REGELN.MOBILISIERUNG_ABSTAND + ' Runden.</span>' +
    (mob.erlaubt ? '' : '<span class="ks-bauen-grund">' + uiEsc(mob.grund) + '</span>') + '</span>' +
    '<button type="button" class="ks-knopf" data-akt="uibauen-mobilisieren"' + (mob.erlaubt ? '' : ' aria-disabled="true"') + '>Mobilisieren</button></div>';

  const fuss = '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uibauen-andere">Andere Region</button>' + fertig;
  return { titel: 'Bauen ' + regionOrt(region, 'in'), klasse: 'ks-dialog-breit ks-bauen-dialog', kennung: region, html: h, fuss: fuss };
}

// ---------- Stab ----------
function uibauen_stabKarten() {
  const karten = [];
  const zug = uibauen_spielerZug();
  if (typeof diploAktion === 'function') {
    const frei = zug && state.ua.diploFrei === true;
    karten.push({ id: 'partner', taste: 'D', symbol: 'diplomatie', titel: 'Partner', offen: frei,
      status: (frei ? '1 Bitte frei' : 'Für diese Runde erledigt') + ' · Unterstützung ' + uiZahl(state.ua.unterstuetzung) });
  }
  if (typeof forschungStatus === 'function' && UI.dialoge.forschung) {
    const f = state.forschung && typeof state.forschung === 'object' ? state.forschung : null;
    let text = 'Nichts in Arbeit';
    if (f && typeof f.aktiv === 'string' && f.aktiv) {
      const st = forschungStatus(f.aktiv) || {};
      const t = (typeof TECHS !== 'undefined' && Array.isArray(TECHS)) ? TECHS.find(function (x) { return x && x.id === f.aktiv; }) : null;
      const n = typeof st.runden === 'number' ? st.runden : 0;
      text = (t ? t.name : 'Forschung') + ': noch ' + (n === 1 ? '1 Runde' : n + ' Runden');
    } else if (typeof forschungPunkteJeRunde === 'function') {
      text += ' · +' + uiZahl(forschungPunkteJeRunde()) + ' Punkte je Runde';
    }
    karten.push({ id: 'forschung', taste: 'F', symbol: 'einstellungen', titel: 'Forschung', offen: zug && !(f && f.aktiv), status: text });
  }
  if (typeof operationStatus === 'function' && UI.dialoge.geheimdienst && typeof OPERATIONEN !== 'undefined' && Array.isArray(OPERATIONEN)) {
    const punkte = state.geheim && typeof state.geheim.punkte === 'number' ? state.geheim.punkte : 0;
    let moeglich = 0;
    for (const op of OPERATIONEN) { if (op && (function (st) { return !!st && (st.erlaubt === true || st.bereit === true); })(operationStatus(op.id))) moeglich += 1; }
    karten.push({ id: 'geheimdienst', taste: 'G', symbol: 'zentrieren', titel: 'Geheimdienst', offen: zug && moeglich > 0,
      status: uiZahl(punkte) + ' Punkte · ' + (moeglich === 1 ? '1 Operation möglich' : moeglich + ' Operationen möglich') });
  }
  return karten;
}
// Für die Befehlszeile: ist im Stab gerade etwas offen? (heller Punkt am Knopf „Stab“)
function uibauen_stabOffen() {
  if (!uibauen_spielerZug()) return false;
  return uibauen_stabKarten().some(function (k) { return k.offen; });
}

function uibauen_partnerErsatzHtml() {
  const u = Math.max(0, Math.min(100, Math.round(state.ua.unterstuetzung || 0)));
  const frei = state.ua.diploFrei === true;
  let h = '<div class="ks-bauen-kasse"><p class="ks-bauen-kasse-zeile">Eine Bitte je Runde. Unterstützung des Westens: <b class="ks-bauen-gross">' + u + '</b> von 100.</p>' +
    '<span class="ks-balken ks-balken-hoch ks-balken-ua" style="--ks-wert:' + u + '"></span>' +
    '<p class="ks-bauen-hinweis">' + (frei ? '1 Bitte je Runde – du hast sie noch frei.' : 'Für diese Runde verbraucht. Nächste Runde geht es wieder.') + '</p>' +
    uibauen_meldungHtml('partner') + '</div><div class="ks-bauen-raster">';
  for (const a of DIPLO_AKTIONEN) {
    const s = typeof diploStatus === 'function' ? diploStatus(a.id) : { erlaubt: false, grund: '' };
    const gesperrt = s.erlaubt !== true;
    h += '<button type="button" class="ks-wahl ks-bauen-kachel" data-akt="uibauen-diplo" data-id="' + uiEsc(a.id) + '"' + (gesperrt ? ' aria-disabled="true"' : '') + '>' +
      '<span class="ks-bauen-kachel-kopf">' + uibauen_sym('diplomatie', 26) + '<span class="ks-wahl-titel">' + uiEsc(a.name) + '</span></span>' +
      '<span class="ks-wahl-text ks-bauen-satz">' + uiEsc(a.text) + '</span>' +
      (gesperrt ? '<span class="ks-bauen-grund">' + uiEsc(s.grund) + '</span>' : '<span class="ks-bauen-preis">Wählen</span>') + '</button>';
  }
  return h + '</div>';
}

function uibauen_zeichneStab() {
  const teil = state.dialog && state.dialog.teil === 'partner' ? 'partner' : '';
  const schliessen = '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="dialog-zu">Schließen <span class="ks-bauen-taste">Esc</span></button>';
  if (teil === 'partner') {
    return { titel: 'Partner', klasse: 'ks-dialog-breit ks-bauen-dialog', kennung: 'partner', html: uibauen_partnerErsatzHtml(),
      fuss: '<button type="button" class="ks-knopf ks-knopf-ruhig" data-akt="uibauen-stab">Zurück zum Stab</button>' + schliessen };
  }
  const karten = uibauen_stabKarten();
  let h = '<p class="ks-bauen-hinweis">Dein Stab kümmert sich um alles abseits der Front. Tippe eine Karte an.</p><div class="ks-bauen-stab">';
  for (const k of karten) {
    h += '<button type="button" class="ks-wahl ks-bauen-stabkarte" id="ks-bauen-stab-' + k.id + '" data-tutorial="' + k.id + '" data-akt="uibauen-stabwahl" data-id="' + k.id + '">' +
      '<span class="ks-bauen-kachel-kopf">' + uibauen_sym(k.symbol, 30) + '<span class="ks-wahl-titel">' + uiEsc(k.titel) + '</span>' +
      (k.offen ? '<span class="ks-chip ks-chip-gold ks-bauen-offen">offen</span>' : '') +
      '<span class="ks-bauen-taste">' + k.taste + '</span></span>' +
      '<span class="ks-bauen-stabstatus">' + uiEsc(k.status) + '</span></button>';
  }
  if (!karten.length) h += '<p class="ks-bauen-leer">Im Moment gibt es hier nichts zu tun.</p>';
  h += '</div>';
  return { titel: 'Stab', klasse: 'ks-dialog-breit ks-bauen-dialog', kennung: 'stab', html: h, fuss: schliessen };
}

// Öffnet Partner, Forschung oder Geheimdienst; Partner ohne eigenen Dialog als Ersatzansicht im Stab
function uibauen_oeffneStabTeil(id) {
  if (id === 'partner') {
    if (UI.dialoge.partner) oeffneDialog('partner');
    else if (typeof diploAktion === 'function') oeffneDialog('stab', { teil: 'partner' });
    else return false;
    return true;
  }
  if ((id === 'forschung' || id === 'geheimdienst') && UI.dialoge[id]) { oeffneDialog(id); return true; }
  return false;
}

// ---------- Ereignis ----------
// Ist ein Effekt gut für die Ukraine? 1 gut, −1 schlecht, 0 offen
function uibauen_wertung(e) {
  if (!e || typeof e !== 'object') return 0;
  const d = typeof e.d === 'number' ? e.d : 0;
  if (e.typ === 'ua') return d > 0 ? 1 : (d < 0 ? -1 : 0);
  if (e.typ === 'ru') return d < 0 ? 1 : (d > 0 ? -1 : 0);
  if (e.typ === 'region') { const v = e.feld === 'schaden' ? -d : d; return v > 0 ? 1 : (v < 0 ? -1 : 0); }
  if (e.typ === 'einheit') return 1;
  return 0;
}

function uibauen_zeichneEreignis() {
  const er = state.ereignis;
  if (!er || !Array.isArray(er.optionen)) return { titel: 'Entscheidung', schliessbar: false, html: '' };
  let h = '<p class="ks-bauen-unterzeile">Entscheidung · ' + uiEsc(typeof datumText === 'function' ? datumText(state.runde) : '') + '</p>' +
    '<p class="ks-bauen-ereignistext">' + uiEsc(er.text) + '</p><div class="ks-bauen-optionen">';
  er.optionen.forEach(function (o, i) {
    const folgen = Array.isArray(o.folgen) ? o.folgen : [];
    const effekte = Array.isArray(o.effekte) ? o.effekte : [];
    h += '<button type="button" class="ks-wahl ks-bauen-option" data-akt="uibauen-ereignis" data-index="' + i + '">' +
      '<span class="ks-wahl-titel">' + uiEsc(o.label) + '</span><span class="ks-bauen-folgen">';
    folgen.forEach(function (f, j) {
      const w = folgen.length === effekte.length ? uibauen_wertung(effekte[j]) : 0;
      h += '<span class="ks-chip ' + (w > 0 ? 'ks-chip-gut' : (w < 0 ? 'ks-chip-schlecht' : 'ks-chip-leer')) + ' ks-bauen-folge">' +
        (w > 0 ? '<span class="ks-sr">gut: </span>' : (w < 0 ? '<span class="ks-sr">schlecht: </span>' : '')) + uiEsc(f) + '</span>';
    });
    h += '</span></button>';
  });
  h += '</div>';
  return { titel: er.titel, klasse: 'ks-dialog-breit ks-bauen-dialog ks-bauen-ereignis', kennung: String(er.id), schliessbar: false, html: h };
}

// Hülle: Zeichnet ein Dialog dieselbe Ansicht erneut (z. B. nach einem Kauf), spielt die Einblend-Animation nicht noch einmal
function uibauen_ruhig(art, zeichner) {
  return function () {
    const d = zeichner();
    const s = uibauen_sicht();
    const kennung = art + '#' + (state.runde || 0) + '#' + (d.kennung || '');
    if (s.gezeichnet === kennung) d.klasse = (d.klasse || '') + ' ks-bauen-ruhig';
    s.gezeichnet = kennung;
    return d;
  };
}

// ---------- Anmeldung ----------
// Taste B: mit eigener Region direkt bauen; sonst wie der Knopf „Bauen“ der Befehlszeile (Hinweis), ohne ihn die Regionswahl
function uibauen_oeffneKaufen() {
  const a = state.auswahl || {};
  uibauen_sicht().meldung = null;
  if (uibauen_eigen(a.region)) { oeffneDialog('kaufen', { region: a.region }); return true; }
  if (typeof uileiste_bauen === 'function') return uileiste_bauen();
  oeffneDialog('kaufen', {});
  return true;
}

uiModul({
  id: 'bauen',
  init: function () {
    uibauen_sicht();
    uiDialog('kaufen', uibauen_ruhig('kaufen', uibauen_zeichneKaufen));
    uiDialog('stab', uibauen_ruhig('stab', uibauen_zeichneStab));
    uiDialog('ereignis', uibauen_ruhig('ereignis', uibauen_zeichneEreignis));

    uiAktion('uibauen-kauf', function (d, el) {
      const region = uibauen_kaufenRegion();
      if (region === null) return;
      uibauen_haltePosition(el);
      let erg = null;
      if (d.art === 'aufstellen' && typeof befehlAufstellen === 'function') erg = befehlAufstellen(d.typ, region);
      else if (d.art === 'befestigen' && typeof befehlBefestigen === 'function') erg = befehlBefestigen(region);
      else if (d.art === 'flugabwehr' && typeof befehlFlugabwehr === 'function') erg = befehlFlugabwehr(region);
      else if (d.art === 'fabrik' && typeof befehlFabrik === 'function') erg = befehlFabrik(region);
      uibauen_merkeErgebnis('kaufen', erg);
    });
    uiAktion('uibauen-auffuellen', function (d, el) {
      if (typeof befehlAuffuellen !== 'function') return;
      uibauen_haltePosition(el);
      uibauen_merkeErgebnis('kaufen', befehlAuffuellen(d.einheit));
    });
    uiAktion('uibauen-mobilisieren', function (d, el) {
      if (typeof befehlMobilisieren !== 'function') return;
      uibauen_haltePosition(el);
      uibauen_merkeErgebnis('kaufen', befehlMobilisieren());
    });
    uiAktion('uibauen-region', function (d) {
      if (!uibauen_eigen(d.region)) return;
      if (typeof waehleRegion === 'function') waehleRegion(d.region);
      oeffneDialog('kaufen', { region: d.region });
      uibauen_sicht().meldung = null;
      uiTon('auswahl');
    });
    uiAktion('uibauen-andere', function () { oeffneDialog('kaufen', {}); uibauen_sicht().meldung = null; });
    uiAktion('uibauen-stab', function () { oeffneDialog('stab'); uibauen_sicht().meldung = null; });
    uiAktion('uibauen-stabwahl', function (d) { if (uibauen_oeffneStabTeil(d.id)) uiTon('klick'); });
    uiAktion('uibauen-diplo', function (d) {
      if (typeof diploAktion !== 'function') return;
      const erg = diploAktion(d.id);
      uibauen_merkeErgebnis('partner', erg);
      if (erg && erg.ok) schliesseDialog();
    });
    uiAktion('uibauen-ereignis', function (d) {
      if (typeof waehleEreignisOption !== 'function') return;
      const erg = waehleEreignisOption(parseInt(d.index, 10));
      uiTon(erg && erg.ok ? 'auswahl' : 'fehler');
    });

    // Tasten (nur ohne offenen Dialog, in der Spielerphase)
    function ohneDialog(fn) { return function (ev, dialog) { if (dialog || !uibauen_spielerZug()) return false; return fn(); }; }
    uiTaste('b', ohneDialog(uibauen_oeffneKaufen));
    uiTaste('s', ohneDialog(function () { oeffneDialog('stab'); uibauen_sicht().meldung = null; return true; }));
    uiTaste('d', ohneDialog(function () { return uibauen_oeffneStabTeil('partner'); }));
    uiTaste('f', ohneDialog(function () { return uibauen_oeffneStabTeil('forschung'); }));
    uiTaste('g', ohneDialog(function () { return uibauen_oeffneStabTeil('geheimdienst'); }));
    // Enter = Hauptknopf „Fertig“ bzw. „Schließen“ in den eigenen Dialogen (nie im Ereignis)
    uiTaste('Enter', function (ev, dialog) {
      if (dialog !== 'kaufen' && dialog !== 'stab') return false;
      schliesseDialog();
      return true;
    }, { auchImDialog: true });
  },
  zeichne: function () {
    if (!uibauen_imSpiel()) return;
    const s = uibauen_sicht();
    // Ton, sobald ein neues Ereignis erscheint
    const k = state.phase === 'ereignis' && state.ereignis ? state.runde + '#' + state.ereignis.id : '';
    if (k && k !== s.ereignisKennung) uiTon('ereignis');
    s.ereignisKennung = k;
    // Meldung des Dialogs vergessen, wenn er zu ist
    const art = state.dialog && state.dialog.art;
    const meine = typeof uiDialogArt === 'function' ? uiDialogArt() : art;
    if (meine !== 'kaufen' && meine !== 'stab' && meine !== 'ereignis') s.gezeichnet = '';
    if (s.meldung && !(art === 'kaufen' || (art === 'stab' && s.meldung.art === 'partner'))) s.meldung = null;
  }
});
