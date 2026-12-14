// ===== UI-KERN (Master): Modulregister, render(), Aktionen, Tasten, Dialograhmen, Hilfen =====
// Jedes Oberflächen-Modul meldet sich an:  uiModul({ id:'leiste', init(){…einmalig…}, zeichne(){…liest state…} });
// Klicks laufen zentral:  HTML bekommt data-akt="name" (+ beliebige data-…),  uiAktion('name', function (d, el, ev) { …Logik aufrufen… });
// Nach jeder Aktion wird automatisch render() aufgerufen.
const UI = {
  module: [], aktionen: {}, tasten: [], dialoge: {}, schliesser: {}, bereit: false,
  sicht: {},            // flüchtiger Anzeigezustand der Module (Zoom, laufende Animation …) – kein Spielzustand
  dialogKennung: ''
};
function uiModul(m) { UI.module.push(m); }
function uiAktion(name, fn) { UI.aktionen[name] = fn; }
// uiTaste('Enter', fn, optionen): optionen.auchImDialog (Standard false) – ohne Dialog gilt die Taste nur, wenn keiner offen ist
function uiTaste(taste, fn, optionen) { UI.tasten.push({ taste: taste, fn: fn, auchImDialog: !!(optionen && optionen.auchImDialog) }); }
// Dialog anmelden: zeichner() liefert { titel, html, fuss, klasse, schliessbar } – wird gezeigt, wenn uiDialogArt() === art
function uiDialog(art, zeichner) { UI.dialoge[art] = zeichner; }
// Optional: eigener Abschluss, wenn der Dialog über das Kreuz oder den Hintergrund geschlossen wird (sonst nur schliesseDialog)
function uiDialogSchliesser(art, fn) { UI.schliesser[art] = fn; }
function ui_schliesseDialog() {
  const art = uiDialogArt();
  const fn = (typeof art === 'string' && Object.prototype.hasOwnProperty.call(UI.schliesser, art)) ? UI.schliesser[art] : null;
  if (typeof fn === 'function') fn(); else schliesseDialog();
}

// ---------- Hilfen ----------
function uiEsc(t) { return String(t === null || t === undefined ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function uiEl(id) { return document.getElementById(id); }
function uiZahl(n) { n = Math.round(Number(n) || 0); return n < 0 ? '−' + Math.abs(n) : String(n); }
function uiVz(n) { n = Math.round(Number(n) || 0); return n > 0 ? '+' + n : (n < 0 ? '−' + Math.abs(n) : '±0'); }
// Setzt innerHTML nur bei Änderung (schont Fokus und Animationen)
function uiSetze(el, html) { if (typeof el === 'string') el = uiEl(el); if (el && el.__uiHtml !== html) { el.innerHTML = html; el.__uiHtml = html; } return el; }
function uiZeige(el, sichtbar) { if (typeof el === 'string') el = uiEl(el); if (el) el.hidden = !sichtbar; }
function uiRegionName(id) { return (typeof REGIONEN !== 'undefined' && Object.prototype.hasOwnProperty.call(REGIONEN, id)) ? REGIONEN[id].name : String(id || ''); }
function uiTon(name) { try { if (typeof ton === 'function') ton(name); } catch (e) { /* Ton ist nie kritisch */ } }

// Welcher Dialog ist gerade dran? Reihenfolge: ausdrücklicher Dialog, dann Ereignis, dann Lagebericht
function uiDialogArt() {
  if (!state) return null;
  if (state.dialog && state.dialog.art) return state.dialog.art;
  if (state.bildschirm === 'spiel' && state.phase === 'ereignis' && state.ereignis) return 'ereignis';
  if (state.bildschirm === 'spiel' && state.phase === 'bericht' && state.bericht && !UI.sicht.gegnerzugLaeuft) return 'bericht';
  return null;
}

function ui_zeichneDialog() {
  const schicht = uiEl('ks-dialoge');
  if (!schicht) return;
  const art = uiDialogArt();
  const zeichner = (typeof art === 'string' && Object.prototype.hasOwnProperty.call(UI.dialoge, art) && typeof UI.dialoge[art] === 'function') ? UI.dialoge[art] : null;
  if (!zeichner) { uiSetze(schicht, ''); schicht.hidden = true; UI.dialogKennung = ''; document.body.classList.remove('ks-dialog-offen'); return; }
  const d = zeichner() || {};
  const html = '<div class="ks-dialog-schicht" data-akt="' + (d.schliessbar === false ? '' : 'dialog-hintergrund') + '">' +
    '<div class="ks-dialog ' + uiEsc(d.klasse || '') + '" role="dialog" aria-modal="true" aria-labelledby="ks-dialog-titel" tabindex="-1" data-art="' + uiEsc(art) + '">' +
    '<header class="ks-dialog-kopf"><h2 id="ks-dialog-titel">' + uiEsc(d.titel || '') + '</h2>' +
    (d.schliessbar === false ? '' : '<button type="button" class="ks-knopf ks-knopf-ruhig ks-dialog-zu" data-akt="dialog-zu" aria-label="Schließen">' + (typeof symbol === 'function' ? symbol('schliessen', 22) : '×') + '</button>') +
    '</header><div class="ks-dialog-inhalt">' + (d.html || '') + '</div>' +
    (d.fuss ? '<footer class="ks-dialog-fuss">' + d.fuss + '</footer>' : '') + '</div></div>';
  schicht.hidden = false;
  const kennungNeu = art + '#' + (state.runde || 0) + '#' + (d.kennung || '');
  const vorhanden = schicht.querySelector('.ks-dialog');
  if (vorhanden && kennungNeu === UI.dialogKennung && vorhanden.getAttribute('data-art') === art) {
    // Gleicher Dialog: nur Titel, Inhalt und Fuß tauschen (kein Neuaufbau, keine neu startende Einblendung, Scrollstand bleibt)
    const t = vorhanden.querySelector('#ks-dialog-titel'); if (t && t.textContent !== (d.titel || '')) t.textContent = d.titel || '';
    uiSetze(vorhanden.querySelector('.ks-dialog-inhalt'), d.html || '');
    let fuss = vorhanden.querySelector('.ks-dialog-fuss');
    if (d.fuss) { if (!fuss) { fuss = document.createElement('footer'); fuss.className = 'ks-dialog-fuss'; vorhanden.appendChild(fuss); } uiSetze(fuss, d.fuss); }
    else if (fuss) fuss.parentNode.removeChild(fuss);
    schicht.__uiHtml = null;
  } else {
    schicht.__uiHtml = null;
    uiSetze(schicht, html);
  }
  document.body.classList.add('ks-dialog-offen');
  const kennung = kennungNeu;
  if (kennung !== UI.dialogKennung) {
    UI.dialogKennung = kennung;
    const fenster = schicht.querySelector('.ks-dialog');
    const inhalt = schicht.querySelector('.ks-dialog-inhalt');
    if (inhalt) inhalt.scrollTop = 0;
    // Fokus auf das Fenster selbst: Ein weiteres Enter löst nichts ungesehen aus
    if (fenster) fenster.focus({ preventScroll: true });
  }
}

// ---------- Zeichnen ----------
function render() {
  if (!UI.bereit || !state) return;
  document.documentElement.setAttribute('data-schrift', (state.einstellungen && state.einstellungen.schrift) || 'mittel');
  document.body.setAttribute('data-bildschirm', state.bildschirm);
  uiZeige('ks-start', state.bildschirm === 'start');
  uiZeige('ks-spiel', state.bildschirm === 'spiel');
  uiZeige('ks-ende', state.bildschirm === 'ende');
  for (let i = 0; i < UI.module.length; i++) {
    const m = UI.module[i];
    if (typeof m.zeichne === 'function') m.zeichne();
  }
  ui_zeichneDialog();
}

// ---------- Eingaben ----------
function ui_beiKlick(ev) {
  let el = ev.target;
  while (el && el !== document.body && !(el.dataset && el.dataset.akt !== undefined)) el = el.parentNode;
  if (!el || el === document.body || !el.dataset) return;
  const name = el.dataset.akt;
  if (!name) return;
  if (el.getAttribute('aria-disabled') === 'true' || el.disabled) return;
  if (name === 'dialog-hintergrund') { if (ev.target !== el) return; ui_schliesseDialog(); render(); return; }
  if (name === 'dialog-zu') { ui_schliesseDialog(); render(); return; }
  const fn = UI.aktionen[name];
  if (!fn) return;
  fn(el.dataset, el, ev);
  render();
}
function ui_beiTaste(ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const z = ev.target, tag = z && z.tagName ? z.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || (z && z.isContentEditable)) return;
  const dialog = uiDialogArt();
  // Enter/Leertaste auf Knöpfen behalten ihr normales Verhalten
  if ((ev.key === 'Enter' || ev.key === ' ') && (tag === 'button' || tag === 'a' || (z && z.closest && z.closest('[role="button"]')))) return;
  if (ev.repeat) return;
  for (let i = 0; i < UI.tasten.length; i++) {
    const t = UI.tasten[i];
    if (t.taste.toLowerCase() !== ev.key.toLowerCase()) continue;
    if (dialog && !t.auchImDialog) continue;
    const erledigt = t.fn(ev, dialog);
    if (erledigt !== false) { ev.preventDefault(); render(); return; }
  }
  if (ev.key === 'Escape' && dialog && state.dialog) { ev.preventDefault(); schliesseDialog(); render(); }
}

function initOberflaeche() {
  document.addEventListener('click', ui_beiKlick);
  document.addEventListener('keydown', ui_beiTaste);
  for (let i = 0; i < UI.module.length; i++) {
    if (typeof UI.module[i].init === 'function') UI.module[i].init();
  }
  UI.bereit = true;
  render();
}
