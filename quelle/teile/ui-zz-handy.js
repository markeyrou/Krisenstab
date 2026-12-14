// ===== UI-HANDY (Agent ui-handy): Bottom-Sheet am Handy (Griff, Wischen), Maße für Meldung und Kopf =====
// Liest state nur. Flüchtiger Anzeigezustand in UI.sicht.handy.
UI.sicht.handy = { zu: false, region: null, modus: null, startX: 0, startY: 0, aktiv: false };

// Gilt das Handy-Layout gerade? (gleiche Grenzen wie in ui-zz-handy.css)
function uihandy_istHandy() {
  try { return window.matchMedia('(max-width: 640px)').matches; } catch (e) { return false; }
}
function uihandy_istQuer() {
  try { return window.matchMedia('(max-height: 500px) and (orientation: landscape)').matches; } catch (e) { return false; }
}

// Höhe von Kopf und unterem Block als CSS-Variablen (für Meldung, Tutorial-Abstände)
function uihandy_masse() {
  const spiel = uiEl('ks-spiel'), leiste = uiEl('ks-leiste'), unten = uiEl('ks-unten');
  if (!spiel || spiel.hidden) return;
  const hl = leiste ? Math.round(leiste.getBoundingClientRect().height) : 0;
  const hu = unten ? Math.round(unten.getBoundingClientRect().height) : 0;
  const alt = UI.sicht.handy.masse || '';
  const neu = hl + '|' + hu;
  if (neu === alt) return;
  UI.sicht.handy.masse = neu;
  document.documentElement.style.setProperty('--ks-handy-leiste', hl + 'px');
  document.documentElement.style.setProperty('--ks-handy-unten', hu + 'px');
}

function uihandy_wischStart(ev) {
  const s = UI.sicht.handy;
  if (!uihandy_istHandy() || !ev.touches || ev.touches.length !== 1) { s.aktiv = false; return; }
  // Waagerecht scrollbare Markenreihen nicht stören: nur Griff, Kopfzeilen und Leerflächen zählen
  const t = ev.target;
  const aufKnopf = !!(t && t.closest && !t.closest('.ks-handy-griff') && t.closest('button, input, textarea, select, [data-akt]'));
  s.aktiv = aufKnopf ? 'knopf' : true;
  s.startX = ev.touches[0].clientX;
  s.startY = ev.touches[0].clientY;
}
function uihandy_wischEnde(ev) {
  const s = UI.sicht.handy;
  if (!s.aktiv || !ev.changedTouches || !ev.changedTouches.length) { s.aktiv = false; return; }
  const dx = ev.changedTouches[0].clientX - s.startX, dy = ev.changedTouches[0].clientY - s.startY;
  const war = s.aktiv; s.aktiv = false;
  // Senkrechte Wischbewegung von mindestens 40 px, deutlich mehr senkrecht als waagerecht
  if (Math.abs(dy) < 40 || Math.abs(dy) < 2 * Math.abs(dx)) return;
  if (war === 'knopf' && dy < 0) return;
  const zu = dy > 0;
  if (zu === s.zu) return;
  if (zu && !uihandy_kannZu()) return;
  s.zu = zu;
  render();
}

// Zuklappen nur, wenn eine Auswahl-Zeile da ist und kein Modus läuft (Befehlszeile bleibt immer sichtbar)
function uihandy_kannZu() {
  return !!(state && state.bildschirm === 'spiel' && state.auswahl && state.auswahl.region && !state.auswahl.modus);
}

uiModul({
  id: 'handy',
  init: function () {
    const unten = uiEl('ks-unten');
    if (!unten || unten.querySelector('.ks-handy-griff')) return;
    const griff = document.createElement('button');
    griff.type = 'button';
    griff.className = 'ks-handy-griff';
    griff.setAttribute('data-akt', 'handy-griff');
    griff.setAttribute('aria-label', 'Auswahl auf- oder zuklappen');
    griff.setAttribute('aria-expanded', 'true');
    unten.insertBefore(griff, unten.firstChild);
    unten.addEventListener('touchstart', uihandy_wischStart, { passive: true });
    unten.addEventListener('touchend', uihandy_wischEnde, { passive: true });
    window.addEventListener('resize', function () { UI.sicht.handy.masse = ''; uihandy_masse(); });
    window.addEventListener('orientationchange', function () { UI.sicht.handy.masse = ''; render(); });
  },
  zeichne: function () {
    const s = UI.sicht.handy;
    const unten = uiEl('ks-unten');
    if (!state || !unten) return;
    const region = state.auswahl ? state.auswahl.region : null;
    const modus = state.auswahl ? state.auswahl.modus : null;
    // Neue Auswahl oder neuer Modus klappt das Sheet wieder auf
    if (region !== s.region || modus !== s.modus) { s.region = region; s.modus = modus; s.zu = false; }
    if (s.zu && !uihandy_kannZu()) s.zu = false;
    unten.classList.toggle('ks-handy-zu', s.zu);
    unten.classList.toggle('ks-handy-mit-auswahl', !!region);
    const griff = unten.querySelector('.ks-handy-griff');
    if (griff) {
      griff.setAttribute('aria-expanded', s.zu ? 'false' : 'true');
      griff.setAttribute('aria-disabled', uihandy_kannZu() || s.zu ? 'false' : 'true');
      griff.hidden = !region;
    }
    document.body.classList.toggle('ks-handy-gegnerzug', !!UI.sicht.gegnerzugLaeuft);
    // Maße erst nach dem Zeichnen der anderen Module messen
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(uihandy_masse); else uihandy_masse();
  }
});

uiAktion('handy-griff', function () {
  const s = UI.sicht.handy;
  if (s.zu) s.zu = false;
  else if (uihandy_kannZu()) s.zu = true;
});
