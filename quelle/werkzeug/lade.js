// Lädt alle vorhandenen Daten- und Logikdateien in einen Kontext (für Tests in Node).
// const K = require('/home/claude/europa/werkzeug/lade.js').lade(['/pfad/zu/stub.js']);  K.state, K.neuesSpiel(...), K.REGELN ...
const fs = require('fs'), vm = require('vm'), path = require('path');
const T = require('path').join(__dirname, '..', 'teile') + '/';
const REIHE = ['daten-regeln.js', 'daten-regionen.js', 'daten-szenarien.js', 'daten-ereignisse.js', 'daten-texte.js', 'daten-forschung.js', 'daten-geheimdienst.js', 'daten-westhilfe.js', 'daten-gegner.js', 'daten-chronik.js', 'daten-kampagne.js', 'ausbau.js',
  'kern.js', 'gefecht.js', 'befehle.js', 'wirtschaft.js', 'diplomatie.js', 'ki.js', 'ereignisse.js', 'wertung.js', 'speicher.js', 'berater.js', 'tutorial.js', 'forschung.js', 'geheimdienst.js', 'westhilfe.js', 'gegner.js', 'kampagne.js', 'pruefstand.js'];
function vorhandene() {
  const sz = fs.readdirSync(T).filter(f => /^szenario-.*\.js$/.test(f)).sort();
  const aus = [];
  for (const f of REIHE) { if (fs.existsSync(T + f)) aus.push(f); if (f === 'daten-szenarien.js') aus.push(...sz); }
  return aus;
}
function lade(zusatz, ohne) {
  const dateien = vorhandene().filter(f => !(ohne || []).includes(f)).map(f => T + f).concat(zusatz || []);
  let quelle = "'use strict';\n" + dateien.map(f => '// ---- ' + f + '\n' + fs.readFileSync(f, 'utf8')).join('\n;\n');
  // alle Top-Level-Namen einsammeln und als Zugriffsobjekt herausgeben
  const namen = new Set();
  for (const m of quelle.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) namen.add(m[1] || m[2]);
  const zugriff = [...namen].map(n => `get ${n}() { return ${n}; }` + (n === 'state' ? `, set state(v) { state = v; }` : '')).join(',\n');
  quelle += `\n;({ ${zugriff} })`;
  const ctx = vm.createContext({ console, Date, JSON, Math, setTimeout, clearTimeout });
  return vm.runInContext(quelle, ctx, { filename: 'krisenstab-europa-logik.js' });
}
module.exports = { lade, vorhandene, REIHE };
if (require.main === module) console.log('Vorhanden: ' + vorhandene().join(', ') + '\nFehlt noch: ' + REIHE.filter(f => !vorhandene().includes(f)).join(', '));
