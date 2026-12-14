// symbole.js – Symbolsatz (Agent symbole, Präfix sym_)
// Jeder Eintrag ist der Inhalt eines 24×24-SVG. Farbe nur über currentColor (Ausnahme: die zwei Flaggen).
// Grundstil setzt symbol(): Linien 2 breit, runde Enden, keine Füllung. Gefüllte Teile tragen sym_VOLL.

const sym_VOLL = ' fill="currentColor" stroke="none"';

const SYMBOLE = {
  // --- Einheiten (taktische Zeichen) ---
  inf: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M3 5.5l18 13M21 5.5l-18 13"/>',
  pz: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><rect x="6.5" y="9" width="11" height="6" rx="3"/>',
  art: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><circle cx="12" cy="12" r="3"' + sym_VOLL + '/>',

  // --- Kennzahlen ---
  geld: '<circle cx="9.5" cy="9.5" r="6.5"/><path d="M9.5 6.7v5.6"/><path d="M17.4 9.6a6.5 6.5 0 1 1-7.8 7.8"/>',
  rekruten: '<circle cx="9" cy="7.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/>' +
    '<path d="M16 4.3a3.5 3.5 0 0 1 0 6.4"/><path d="M18.2 14a6.5 6.5 0 0 1 3.3 6"/>',
  moral: '<path d="M12 20.5C7 16.6 3 13.4 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2c0 4.2-4 7.4-9 11.3z"/>',
  unterstuetzung: '<path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10.2C7.4 20.1 4 16.5 4 11.5V5.5z"/>' +
    '<path d="M12 7.2l1.3 3.2 3.4.2-2.6 2.2.8 3.3-2.9-1.8-2.9 1.8.8-3.3-2.6-2.2 3.4-.2z"' + sym_VOLL + '/>',

  // --- Bauten und Karte ---
  befestigung: '<path d="M3.5 20.5v-16h3.5v3h3v-3h4v3h3v-3h3.5v16z"/><path d="M9.5 20.5v-4.5a2.5 2.5 0 0 1 5 0v4.5"/>',
  flugabwehr: '<path d="M5.5 4.5a7.1 7.1 0 0 0 10 10z"/><path d="M8.5 16.5v5M4.5 21.5h8"/>' +
    '<circle cx="14.6" cy="5.4" r="1.7"' + sym_VOLL + '/><path d="M17 2a5.5 5.5 0 0 1 5 5"/>',
  fabrik: '<path d="M2.5 20.5V11l5.5 3.5V11l5.5 3.5V3.5h4.5l2 17z"/><path d="M6.5 17.5h2M12 17.5h2"/>',
  rakete: '<g transform="rotate(45 12 12)"><path d="M12 1.5c2.2 2.3 3.2 5 3.2 8.2v7.3H8.8V9.7c0-3.2 1-5.9 3.2-8.2z"/>' +
    '<path d="M8.8 12.5L5.5 16v3.5l3.3-2.5M15.2 12.5l3.3 3.5v3.5L15.2 17"/><path d="M12 19.5v3"/></g>',
  stadt: '<path d="M2 20.5h20"/><path d="M4 20.5V10h5.5v10.5"/><path d="M9.5 20.5V3.5h6.5v17"/><path d="M16 20.5V12h4v8.5"/>' +
    '<path d="M12.8 7.5v.01M12.8 11.5v.01M12.8 15.5v.01"/>',
  hauptstadt: '<circle cx="12" cy="12" r="9.5"/>' +
    '<path d="M12 6.1L13.53 10.2L17.9 10.38L14.47 13.1L15.64 17.32L12 14.9L8.36 17.32L9.53 13.1L6.1 10.38L10.47 10.2z" fill="currentColor" stroke-width="1"/>',

  // --- Befehle ---
  bewegen: '<path d="M3 12h17"/><path d="M13.5 5.5L20 12l-6.5 6.5"/>',
  angreifen: '<path d="M3.5 3l13.5 13.5"/><path d="M14.2 19.2l5-5"/><path d="M18 17.5l3 3" stroke-width="2.6"/>' +
    '<path d="M20.5 3L7 16.5"/><path d="M9.8 19.2l-5-5"/><path d="M6 17.5l-3 3" stroke-width="2.6"/>',
  auffuellen: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v9M7.5 12h9"/>',
  aufstellen: '<rect x="2.5" y="9.5" width="13.5" height="11" rx="1.5"/><path d="M19 2.5v7M15.5 6h7"/>',
  mobilisieren: '<circle cx="8.5" cy="7.5" r="3.5"/><path d="M2 20a6.5 6.5 0 0 1 13 0"/>' +
    '<path d="M16 9.5l3-3 3 3"/><path d="M16 15l3-3 3 3"/>',
  diplomatie: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5c-5 4.8-5 14.2 0 19c5-4.8 5-14.2 0-19z"/>',
  runde: '<path d="M5.5 3h13M5.5 21h13"/>' +
    '<path d="M7 3v3.5c0 2.6 5 3.6 5 5.5s-5 2.9-5 5.5V21"/><path d="M17 3v3.5c0 2.6-5 3.6-5 5.5s5 2.9 5 5.5V21"/>',

  // --- Bedienung ---
  menue: '<path d="M3.5 6h17M3.5 12h17M3.5 18h17"/>',
  speichern: '<path d="M3.5 3.5h12.5l4.5 4.5v12.5h-17z"/><path d="M7.5 3.5v5h7.5v-5"/><path d="M7 20.5v-7h10v7"/>',
  laden: '<path d="M2.5 19.5v-14h6.5l2.5 3h10v11z"/><path d="M12 17v-5.5"/><path d="M9.5 13.5L12 11l2.5 2.5"/>',
  einstellungen: '<path d="M10.21 4.82L10.61 2.1L13.39 2.1L13.79 4.82L15.81 5.66L18.02 4.01L19.99 5.98L18.34 8.19L19.18 10.21L21.9 10.61L21.9 13.39L19.18 13.79L18.34 15.81L19.99 18.02L18.02 19.99L15.81 18.34L13.79 19.18L13.39 21.9L10.61 21.9L10.21 19.18L8.19 18.34L5.98 19.99L4.01 18.02L5.66 15.81L4.82 13.79L2.1 13.39L2.1 10.61L4.82 10.21L5.66 8.19L4.01 5.98L5.98 4.01L8.19 5.66z" stroke-width="1.6"/>' +
    '<circle cx="12" cy="12" r="3.2"/>',
  statistik: '<path d="M2.5 20.5h19"/><path d="M6 17v-4.5M12 17V5M18 17V9" stroke-width="3.5" stroke-linecap="butt"/>',
  hilfe: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9.3a3 3 0 1 1 4.6 2.5c-1 .7-1.6 1.3-1.6 2.4"/><path d="M12 17.5v.01" stroke-width="2.6"/>',
  ton_an: '<path d="M3 9.5v5h3.5l5.5 4.5V5L6.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 5.8a8.7 8.7 0 0 1 0 12.4"/>',
  ton_aus: '<path d="M3 9.5v5h3.5l5.5 4.5V5L6.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  schliessen: '<path d="M5 5l14 14M19 5L5 19"/>',
  warnung: '<path d="M12 3L22 20.5H2z"/><path d="M12 9.5v5"/><path d="M12 17.5v.01" stroke-width="2.6"/>',
  haken: '<path d="M4 12.5l5.5 5.5L20 6.5" stroke-width="2.6"/>',
  stern: '<path d="M12 2.6L14.41 9.28L21.51 9.51L15.9 13.87L17.88 20.69L12 16.7L6.12 20.69L8.1 13.87L2.49 9.51L9.59 9.28z" fill="currentColor" stroke-width="1.4"/>',
  plus: '<path d="M12 4.5v15M4.5 12h15" stroke-width="2.6"/>',
  minus: '<path d="M4.5 12h15" stroke-width="2.6"/>',
  zoom_plus: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="M16 16l5.5 5.5"/><path d="M10.5 7.5v6M7.5 10.5h6"/>',
  zoom_minus: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="M16 16l5.5 5.5"/><path d="M7.5 10.5h6"/>',
  zentrieren: '<circle cx="12" cy="12" r="6.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/><circle cx="12" cy="12" r="2"' + sym_VOLL + '/>',

  // --- Flaggen (feste Farben, dünner Rand in Textfarbe) ---
  flagge_ua: '<path d="M3.5 5h17A1.5 1.5 0 0 1 22 6.5V12H2V6.5A1.5 1.5 0 0 1 3.5 5z" fill="#0057B7" stroke="none"/>' +
    '<path d="M2 12h20v5.5a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 17.5z" fill="#FFD700" stroke="none"/>' +
    '<rect x="2" y="5" width="20" height="14" rx="1.5" stroke-width="1" stroke-opacity=".45"/>',
  flagge_ru: '<path d="M3.5 5h17A1.5 1.5 0 0 1 22 6.5v3.2H2V6.5A1.5 1.5 0 0 1 3.5 5z" fill="#FFFFFF" stroke="none"/>' +
    '<path d="M2 9.7h20v4.6H2z" fill="#0039A6" stroke="none"/>' +
    '<path d="M2 14.3h20v3.2a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 17.5z" fill="#D52B1E" stroke="none"/>' +
    '<rect x="2" y="5" width="20" height="14" rx="1.5" stroke-width="1" stroke-opacity=".45"/>'
};

// Nur Buchstaben, Ziffern, Leerzeichen, - und _ in Klassennamen zulassen.
function sym_klasse(klasse) {
  if (typeof klasse !== 'string') return '';
  return klasse.replace(/[^A-Za-z0-9_\- ]/g, '').trim();
}

// Größe in px; ungültige Angaben fallen auf 24 zurück.
function sym_groesse(groesse) {
  const g = Number(groesse);
  if (!Number.isFinite(g) || g <= 0) return 24;
  return Math.min(512, Math.round(g * 100) / 100);
}

function sym_bekannt(name) {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(SYMBOLE, name);
}

// Liefert ein fertiges <svg> als Text. Unbekannter Name → leeres Symbol gleicher Größe.
function symbol(name, groesse, klasse) {
  const g = sym_groesse(groesse);
  const ok = sym_bekannt(name);
  const kl = sym_klasse(klasse);
  return '<svg class="sym_symbol ' + (ok ? 'sym_' + name : 'sym_leer') + (kl ? ' ' + kl : '') + '"' +
    ' width="' + g + '" height="' + g + '" viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
    ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' +
    ' style="flex:none;vertical-align:middle">' + (ok ? SYMBOLE[name] : '') + '</svg>';
}
