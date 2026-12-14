// ===== UI-FORSCHUNG (Agent ui-forschung, Präfix uiforschung_, CSS ks-forsch-) =====
// Dialog 'forschung' (Taste F): drei Zweige als Spalten (Handy: Reiter), Technikbaum mit Verbindungslinien.
// Dazu ein kleiner Hinweis über der Befehlszeile, solange nichts erforscht wird. Liest state nur.

// Ist die Forschungs-Logik geladen?
function uiforschung_da() {
  return typeof forschungStatus === 'function' && typeof forschungStarte === 'function' &&
    typeof TECHS !== 'undefined' && Array.isArray(TECHS);
}

function uiforschung_sicht() {
  if (!UI.sicht.forschung || typeof UI.sicht.forschung !== 'object') UI.sicht.forschung = { zweig: null, meldung: null, dialogRef: null };
  return UI.sicht.forschung;
}

function uiforschung_zweige() {
  if (typeof fo_ZWEIGE !== 'undefined' && Array.isArray(fo_ZWEIGE) && fo_ZWEIGE.length) return fo_ZWEIGE;
  // Ersatz: Zweige aus den Techniken ableiten
  const ids = [];
  TECHS.forEach(function (t) { if (ids.indexOf(t.zweig) < 0) ids.push(t.zweig); });
  return ids.map(function (id) { return { id: id, name: id.charAt(0).toUpperCase() + id.slice(1), text: '' }; });
}

function uiforschung_tech(id) {
  if (!uiforschung_da()) return null;
  for (let i = 0; i < TECHS.length; i++) if (TECHS[i].id === id) return TECHS[i];
  return null;
}

function uiforschung_zahl(w, ersatz) { return (typeof w === 'number' && isFinite(w)) ? w : ersatz; }

function uiforschung_punkte() {
  if (typeof forschungPunkteJeRunde !== 'function') return 0;
  try { return Math.max(0, Math.round(uiforschung_zahl(forschungPunkteJeRunde(), 0))); } catch (e) { return 0; }
}

function uiforschung_status(id) {
  try { return forschungStatus(id) || { zustand: 'gesperrt', grund: '' }; } catch (e) { return { zustand: 'gesperrt', grund: '' }; }
}

function uiforschung_fo() {
  const f = state && state.forschung;
  return (f && typeof f === 'object') ? f : { punkte: 0, fertig: [], aktiv: null, fortschritt: 0 };
}

// Faktor 1.08 → „+8 %“
function uiforschung_prozent(f) {
  const p = Math.round((f - 1) * 100);
  return uiVz(p) + ' %';
}

// Operationen des Geheimdienstes, die diese Technik freischaltet
function uiforschung_operationen(t) {
  if (typeof OPERATIONEN === 'undefined' || !Array.isArray(OPERATIONEN)) return [];
  const name = String(t.name || '').toLowerCase();
  return OPERATIONEN.filter(function (op) {
    if (!op) return false;
    if (op.braucht === t.id) return true;
    return typeof op.brauchtText === 'string' && name !== '' && op.brauchtText.toLowerCase().indexOf(name) >= 0;
  }).map(function (op) { return op.name; });
}

// Wirkung einer Technik als kurze Stichpunkte (Zahlen nur aus den Daten)
function uiforschung_wirkung(t) {
  const w = (t && t.wirkung && typeof t.wirkung === 'object') ? t.wirkung : {};
  const aus = [];
  if (t.zweig === 'drohnen') aus.push({ text: 'Drohnenstufe +1', gut: true });
  if (typeof w.angriff === 'number') aus.push({ text: 'Angriff ' + uiforschung_prozent(w.angriff), gut: w.angriff >= 1 });
  if (typeof w.verteidigung === 'number') aus.push({ text: 'Verteidigung ' + uiforschung_prozent(w.verteidigung), gut: w.verteidigung >= 1 });
  if (typeof w.artillerie === 'number') aus.push({ text: 'Artillerie ' + uiforschung_prozent(w.artillerie), gut: w.artillerie >= 1 });
  if (typeof w.abfang === 'number') aus.push({ text: 'Abfangchance ' + uiVz(w.abfang) + ' Prozentpunkte', gut: w.abfang >= 0 });
  if (typeof w.geld === 'number') aus.push({ text: 'Geld ' + uiforschung_prozent(w.geld), gut: w.geld >= 1 });
  if (typeof w.ruGeld === 'number') aus.push({ text: 'Russlands Einkommen ' + uiforschung_prozent(w.ruGeld), gut: w.ruGeld <= 1 });
  if (typeof w.ruAngriff === 'number') aus.push({ text: 'Russische Angriffe ' + uiforschung_prozent(w.ruAngriff), gut: w.ruAngriff <= 1 });
  if (typeof w.auffuellen === 'number') aus.push({ text: 'Auffüllen ' + uiforschung_prozent(w.auffuellen) + ' Geld', gut: w.auffuellen <= 1 });
  if (typeof w.punkte === 'number') aus.push({ text: 'Forschung ' + uiVz(w.punkte) + ' je Runde', gut: w.punkte >= 0 });
  if (w.ew === true) aus.push({ text: 'Eigene Panzer: Drohnen wirken halb', gut: true });
  if (typeof w.schaltetFrei === 'string' && w.schaltetFrei) {
    const ops = uiforschung_operationen(t);
    aus.push({ text: ops.length ? 'Neu im Geheimdienst: ' + ops.join(', ') : 'Neue Operation im Geheimdienst', gut: true, neu: true });
  }
  return aus;
}

// Baum eines Zweigs: Kinder hängen unter ihrer ersten Voraussetzung im selben Zweig
function uiforschung_baum(zweigId) {
  const techs = TECHS.filter(function (t) { return t && t.zweig === zweigId; });
  const ids = techs.map(function (t) { return t.id; });
  const kinder = {}, wurzeln = [];
  techs.forEach(function (t) {
    const v = (Array.isArray(t.voraus) ? t.voraus : []).filter(function (x) { return ids.indexOf(x) >= 0 && x !== t.id; });
    if (v.length) { (kinder[v[0]] = kinder[v[0]] || []).push(t); } else wurzeln.push(t);
  });
  return { wurzeln: wurzeln, kinder: kinder };
}

// Kurzer Grund: „braucht FPV-Drohnen“ bzw. „frühestens Juni 2023“ – sonst der Text der Logik
function uiforschung_grundKurz(t, st) {
  const fehlt = (Array.isArray(t.voraus) ? t.voraus : []).filter(function (v) { return !(typeof hatTech === 'function' && hatTech(v)); });
  if (fehlt.length) {
    return 'Braucht ' + fehlt.map(function (v) { const x = uiforschung_tech(v); return '„' + (x ? x.name : v) + '“'; }).join(' und ');
  }
  return String(st.grund || 'Noch gesperrt.').replace(/\.$/, '');
}

function uiforschung_karte(t, tiefe, verbaut, baum) {
  if (verbaut[t.id]) return '';
  verbaut[t.id] = true;
  const st = uiforschung_status(t.id);
  const f = uiforschung_fo();
  const z = st.zustand;
  const wirk = uiforschung_wirkung(t).map(function (x) {
    return '<li class="ks-forsch-wirkung' + (x.neu ? ' ks-forsch-neu' : '') + (x.gut ? '' : ' ks-forsch-wirkung-minus') + '">' + uiEsc(x.text) + '</li>';
  }).join('');
  let zustandHtml = '';
  if (z === 'fertig') {
    zustandHtml = '<p class="ks-forsch-zustand ks-plus">' + (typeof symbol === 'function' ? symbol('haken', 20) : '✓') + ' Erforscht</p>';
  } else if (z === 'aktiv') {
    const anteil = Math.max(0, Math.min(100, Math.round(100 * uiforschung_zahl(f.fortschritt, 0) / Math.max(1, uiforschung_zahl(t.kosten, 1)))));
    const r = uiforschung_zahl(st.runden, 0);
    zustandHtml = '<div class="ks-forsch-lauf"><span class="ks-balken ks-balken-hoch" style="--ks-wert:' + anteil + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + anteil + '" aria-label="Fortschritt"></span>' +
      '<p class="ks-forsch-zustand ks-gold">Läuft · ' + uiEsc(uiforschung_zahl(f.fortschritt, 0)) + ' von ' + uiEsc(t.kosten) + ' Punkten · noch ' + r + (r === 1 ? ' Runde' : ' Runden') + '</p></div>';
  } else if (z === 'frei') {
    const r = uiforschung_zahl(st.runden, 0);
    const neben = uiEsc(t.kosten) + ' Punkte · ' + (r >= 99 ? 'keine Punkte je Runde' : 'etwa ' + r + (r === 1 ? ' Runde' : ' Runden'));
    zustandHtml = '<button type="button" class="ks-knopf ks-knopf-zweizeilig ks-knopf-block ks-forsch-start" data-akt="forschung-starte" data-id="' + uiEsc(t.id) + '">' +
      '<span>' + (f.aktiv ? 'Stattdessen erforschen' : 'Erforschen') + '</span><span class="ks-knopf-neben">' + neben + '</span></button>';
  } else {
    zustandHtml = '<p class="ks-forsch-zustand ks-forsch-grund">' + (typeof symbol === 'function' ? symbol('warnung', 18) : '') + '<span>' + uiEsc(uiforschung_grundKurz(t, st)) + '</span></p>';
  }
  const kinder = (baum && baum.kinder[t.id]) || [];
  let kinderHtml = '';
  if (kinder.length && tiefe < 6) {
    kinderHtml = '<ul class="ks-forsch-kinder">' + kinder.map(function (k) {
      const kz = uiforschung_status(k.id).zustand;
      return '<li class="ks-forsch-ast ks-forsch-ast-' + uiEsc(kz) + '">' + uiforschung_karte(k, tiefe + 1, verbaut, baum) + '</li>';
    }).join('') + '</ul>';
  }
  return '<article class="ks-forsch-karte ks-forsch-k-' + uiEsc(z) + '" aria-label="' + uiEsc(t.name + ': ' + ({ fertig: 'erforscht', aktiv: 'wird erforscht', frei: 'kann erforscht werden', gesperrt: 'gesperrt' }[z] || '')) + '">' +
    '<div class="ks-forsch-kopf"><h4 class="ks-forsch-name">' + uiEsc(t.name) + '</h4>' +
    (z === 'fertig' ? '' : '<span class="ks-chip ks-chip-leer ks-forsch-kosten">' + uiEsc(t.kosten) + ' P.</span>') + '</div>' +
    (z === 'fertig' ? '' : '<p class="ks-forsch-text">' + uiEsc(t.text || '') + '</p>') +
    (wirk ? '<ul class="ks-forsch-wirkungen">' + wirk + '</ul>' : '') +
    zustandHtml + '</article>' + kinderHtml;
}

function uiforschung_spalte(z, gewaehlt) {
  const baum = uiforschung_baum(z.id);
  const verbaut = {};
  const fertig = TECHS.filter(function (t) { return t.zweig === z.id && typeof hatTech === 'function' && hatTech(t.id); }).length;
  const alle = TECHS.filter(function (t) { return t.zweig === z.id; }).length;
  let html = '<section class="ks-forsch-spalte' + (z.id === gewaehlt ? ' ks-forsch-spalte-gewaehlt' : '') + '" data-zweig="' + uiEsc(z.id) + '" aria-labelledby="ks-forsch-z-' + uiEsc(z.id) + '">' +
    '<header class="ks-forsch-spaltenkopf"><h3 id="ks-forsch-z-' + uiEsc(z.id) + '" class="ks-kachel-titel">' + uiEsc(z.name) + '</h3>' +
    '<span class="ks-chip' + (fertig === alle && alle > 0 ? ' ks-chip-gut' : '') + '">' + fertig + ' von ' + alle + '</span></header>' +
    (z.text ? '<p class="ks-forsch-zweigtext">' + uiEsc(z.text) + '</p>' : '') +
    '<ul class="ks-forsch-baum">' + baum.wurzeln.map(function (t) {
      return '<li class="ks-forsch-wurzel">' + uiforschung_karte(t, 0, verbaut, baum) + '</li>';
    }).join('') + '</ul>';
  // Techniken, die im Baum nicht vorkamen (z. B. Kreisbezug in den Daten), trotzdem zeigen
  const rest = TECHS.filter(function (t) { return t.zweig === z.id && !verbaut[t.id]; });
  if (rest.length) html += '<ul class="ks-forsch-baum">' + rest.map(function (t) { return '<li class="ks-forsch-wurzel">' + uiforschung_karte(t, 0, verbaut, baum) + '</li>'; }).join('') + '</ul>';
  return html + '</section>';
}

// Welcher Reiter ist auf dem Handy offen? Standard: Zweig der laufenden Forschung, sonst der erste mit freier Technik
function uiforschung_gewaehlterZweig(zweige) {
  const s = uiforschung_sicht();
  if (s.zweig && zweige.some(function (z) { return z.id === s.zweig; })) return s.zweig;
  const f = uiforschung_fo();
  const aktiv = f.aktiv ? uiforschung_tech(f.aktiv) : null;
  if (aktiv) return aktiv.zweig;
  for (let i = 0; i < zweige.length; i++) {
    if (TECHS.some(function (t) { return t.zweig === zweige[i].id && uiforschung_status(t.id).zustand === 'frei'; })) return zweige[i].id;
  }
  return zweige.length ? zweige[0].id : null;
}

function uiforschung_kopf() {
  const f = uiforschung_fo();
  const p = uiforschung_punkte();
  const aktiv = f.aktiv ? uiforschung_tech(f.aktiv) : null;
  let html = '<div class="ks-forsch-oben">';
  html += '<div class="ks-forsch-punkte"><span class="ks-zahl-gross">' + uiVz(p) + '</span><span class="ks-forsch-punkte-wort">Punkte je Runde</span>' +
    (uiforschung_zahl(f.punkte, 0) > 0 ? '<span class="ks-chip">' + uiEsc(f.punkte) + ' Punkte angespart</span>' : '') + '</div>';
  if (aktiv) {
    const st = uiforschung_status(aktiv.id);
    const anteil = Math.max(0, Math.min(100, Math.round(100 * uiforschung_zahl(f.fortschritt, 0) / Math.max(1, uiforschung_zahl(aktiv.kosten, 1)))));
    const r = uiforschung_zahl(st.runden, 0);
    html += '<div class="ks-forsch-aktiv"><p class="ks-forsch-aktiv-titel"><span class="ks-leise">In Arbeit:</span> <strong>' + uiEsc(aktiv.name) + '</strong></p>' +
      '<span class="ks-balken ks-balken-hoch" style="--ks-wert:' + anteil + '"></span>' +
      '<p class="ks-klein">' + uiEsc(uiforschung_zahl(f.fortschritt, 0)) + ' von ' + uiEsc(aktiv.kosten) + ' Punkten · fertig in ' + r + (r === 1 ? ' Runde' : ' Runden') + '</p></div>';
  } else {
    html += '<div class="ks-forsch-aktiv ks-forsch-nichts"><p class="ks-forsch-aktiv-titel"><strong>Nichts in Arbeit.</strong></p>' +
      '<p class="ks-klein">Wähle unten eine Technik mit „Erforschen“. Ohne Auftrag werden die Punkte angespart.</p></div>';
  }
  html += '</div>';
  // Drohnen-Abwägung sichtbar machen (Panzer gegen Drohnen)
  if (typeof hatTech === 'function') {
    const eigene = TECHS.filter(function (t) { return t.zweig === 'drohnen' && hatTech(t.id); }).length;
    let ru = null;
    if (typeof ruDrohnenstufe === 'function') { try { ru = Math.max(0, Math.round(uiforschung_zahl(ruDrohnenstufe(), 0))); } catch (e) { ru = null; } }
    html += '<p class="ks-forsch-drohnen ks-klein">Drohnenstufe: <strong class="ks-farbe-ua">du ' + eigene + '</strong>' +
      (ru === null ? '' : ' · <strong class="ks-farbe-ru">Russland ' + ru + '</strong>') +
      ' – je höher die Stufe des Verteidigers, desto schwächer greifen Panzer an.</p>';
  }
  return html;
}

function uiforschung_dialog() {
  const s = uiforschung_sicht();
  // Neuer Aufruf des Dialogs: alte Meldung vergessen
  if (s.dialogRef !== state.dialog) { s.dialogRef = state.dialog; s.meldung = null; s.zweig = null; }
  const fuss = '<button type="button" class="ks-knopf ks-knopf-haupt ks-knopf-gross" data-akt="forschung-zu">Fertig <span class="ks-forsch-taste">Enter</span></button>';
  if (!uiforschung_da()) {
    return { titel: 'Forschung', klasse: 'ks-forsch-dlg ks-forsch-dlg-leer', kennung: 'leer',
      html: '<div class="ks-forsch-leer"><p class="ks-text">Die Forschung ist in dieser Fassung des Spiels noch nicht eingebaut.</p>' +
        '<p class="ks-leise">Alles andere funktioniert wie gewohnt: Truppen führen, bauen und Partner um Hilfe bitten.</p></div>', fuss: fuss };
  }
  const zweige = uiforschung_zweige();
  const gewaehlt = uiforschung_gewaehlterZweig(zweige);
  let html = uiforschung_kopf();
  if (s.meldung) html += '<p class="ks-meldung ks-meldung-' + (s.meldung.ok ? 'gut' : 'schlecht') + ' ks-forsch-meldung" role="status">' + uiEsc(s.meldung.text) + '</p>';
  // Reiter (nur am Handy sichtbar)
  html += '<div class="ks-segment ks-forsch-reiter" role="group" aria-label="Zweig wählen">' + zweige.map(function (z) {
    return '<button type="button" data-akt="forschung-zweig" data-zweig="' + uiEsc(z.id) + '" aria-pressed="' + (z.id === gewaehlt ? 'true' : 'false') + '">' + uiEsc(z.name) + '</button>';
  }).join('') + '</div>';
  html += '<div class="ks-forsch-spalten">' + zweige.map(function (z) { return uiforschung_spalte(z, gewaehlt); }).join('') + '</div>';
  return { titel: 'Forschung', klasse: 'ks-dialog-breit ks-forsch-dlg', kennung: 'baum', html: html, fuss: fuss };
}

// ---------- kleiner Hinweis über der Befehlszeile: „Forschung: nichts in Arbeit“ ----------
function uiforschung_hinweisNoetig() {
  // Der Stab-Knopf der Befehlszeile sagt selbst „Forschung frei“: dann kein schwebender Hinweis über der Karte
  if (typeof uileiste_stabHinweis === 'function') return false;
  if (!state || state.bildschirm !== 'spiel' || state.phase !== 'spieler' || state.ergebnis) return false;
  if (state.dialog || UI.sicht.gegnerzugLaeuft || UI.sicht.zielwahl) return false;
  if (state.tutorial && state.tutorial.aktiv) return false;
  if (!uiforschung_da() || !state.forschung || state.forschung.aktiv) return false;
  return TECHS.some(function (t) { return uiforschung_status(t.id).zustand === 'frei'; });
}

function uiforschung_zeichneHinweis() {
  const spiel = uiEl('ks-spiel');
  if (!spiel) return;
  let el = uiEl('ks-forsch-hinweis');
  const noetig = uiforschung_hinweisNoetig();
  if (!noetig) { if (el) el.hidden = true; return; }
  if (!el) {
    el = document.createElement('button');
    el.type = 'button';
    el.id = 'ks-forsch-hinweis';
    el.className = 'ks-forsch-hinweis';
    el.setAttribute('data-akt', 'forschung-oeffnen');
    spiel.appendChild(el);
  }
  uiSetze(el, '<span class="ks-forsch-hinweis-punkt" aria-hidden="true"></span><span><strong>Forschung:</strong> nichts in Arbeit</span><span class="ks-forsch-taste">F</span>');
  el.setAttribute('aria-label', 'Forschung: nichts in Arbeit. Forschung öffnen');
  el.hidden = false;
  uiforschung_lege();
  // nach dem Zeichnen aller Module (der untere Block wird erst danach gefüllt) noch einmal ausrichten
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(uiforschung_lege);
}

// Hinweis über dem unteren Block halten (Höhe ändert sich mit Auswahl und Handy-Sheet)
function uiforschung_lege() {
  const el = uiEl('ks-forsch-hinweis'), unten = uiEl('ks-unten'), spiel = uiEl('ks-spiel');
  if (!el || el.hidden || !spiel) return;
  let abstand = 0;
  if (unten && !unten.hidden) {
    const r = unten.getBoundingClientRect(), rs = spiel.getBoundingClientRect();
    abstand = Math.max(0, rs.bottom - r.top);
  }
  const wert = 'calc(' + Math.round(abstand) + 'px + var(--ks-a3))';
  if (el.style.bottom !== wert) el.style.bottom = wert;
}

function uiforschung_oeffnen() {
  if (!state || state.bildschirm !== 'spiel') return false;
  if (state.phase !== 'spieler' || UI.sicht.gegnerzugLaeuft) return false;
  if (typeof oeffneDialog !== 'function') return false;
  oeffneDialog('forschung');
  uiTon('klick');
  return true;
}

uiModul({
  id: 'forschung',
  init: function () {
    uiDialog('forschung', uiforschung_dialog);
    const unten = uiEl('ks-unten');
    if (unten && typeof ResizeObserver === 'function') {
      try { new ResizeObserver(function () { uiforschung_lege(); }).observe(unten); } catch (e) { /* nur Ausrichtung */ }
    }
    uiAktion('forschung-oeffnen', function () { uiforschung_oeffnen(); });
    uiAktion('forschung-zu', function () { if (typeof schliesseDialog === 'function') schliesseDialog(); });
    uiAktion('forschung-zweig', function (d) { uiforschung_sicht().zweig = String(d.zweig || ''); });
    uiAktion('forschung-starte', function (d) {
      if (!uiforschung_da()) return;
      const id = String(d.id || '');
      if (!uiforschung_tech(id)) return;
      let erg;
      try { erg = forschungStarte(id); } catch (e) { erg = { ok: false, text: 'Das hat nicht geklappt.' }; }
      erg = erg || { ok: false, text: '' };
      uiforschung_sicht().meldung = { ok: !!erg.ok, text: String(erg.text || '') };
      uiTon(erg.ok ? 'kaufen' : 'fehler');
    });
    // Taste F: ohne Dialog oder aus dem Stab heraus
    uiTaste('f', function (ev, dialog) {
      if (dialog && dialog !== 'stab') return false;
      return uiforschung_oeffnen() ? true : false;
    }, { auchImDialog: true });
    // Enter schließt den Forschungsdialog (Hauptknopf „Fertig“)
    uiTaste('Enter', function (ev, dialog) {
      if (dialog !== 'forschung') return false;
      if (typeof schliesseDialog === 'function') schliesseDialog();
      return true;
    }, { auchImDialog: true });
  },
  zeichne: function () { uiforschung_zeichneHinweis(); }
});
