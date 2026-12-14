'use strict';
const K = require(require('path').join(__dirname, '../../werkzeug/lade.js')).lade();
// Ereignistakt in 24 Runden
let summe = 0, laeufe = 0;
for (let seed = 1; seed <= 40; seed++) {
  K.neuesSpiel('invasion2022', 'normal', 'ev' + seed); const s = K.state; let n = 0;
  for (let r = 2; r <= 24; r++) { s.runde = r; if (K.ereignis_ziehe()) n++; s.phase = 'spieler'; }
  summe += n; laeufe++;
}
console.log('Ereignisse je 23 Rundenbeginne (Schnitt über 40 Seeds): ' + (summe / laeufe).toFixed(1));
// Zange + Flanke stapeln nicht
K.neuesSpiel('invasion2022', 'normal', 'z'); let s = K.state;
s.einheiten = []; for (const id of K.REGION_IDS) { s.regionen[id].kontrolle = K.REGIONEN[id].land === 'ua' ? 'ua' : 'ru'; s.regionen[id].befestigung = 0; s.regionen[id].angegriffenVon = []; }
s.regionen.belgorod.kontrolle = 'ua';
const mk = (seite, typ, region, st) => { const id = 'x' + Math.random().toString(36).slice(2); s.einheiten.push({ id, seite, typ, name: id, staerke: st, erfahrung: 0, region, fertig: false, gekaempft: false }); return id; };
for (let i = 0; i < 4; i++) mk('ru', 'inf', 'kursk', 10);
const a = mk('ua', 'inf', 'sumy', 3); K.loeseGefecht([a], 'kursk');
const b = mk('ua', 'inf', 'sumy', 6), c = mk('ua', 'inf', 'belgorod', 6);
const p = K.gefechtPrognose([b, c], 'kursk');
console.log('Zange nach Flanke: A=' + p.A + ' (erwartet 30 = 24×1,25 einmal) teile=' + JSON.stringify(p.teile.filter(t => /Zange|Flanke/.test(t))));
// KI nutzt Zange?
const kiQuelle = require('fs').readFileSync(require('path').join(__dirname, '../../teile/ki.js'), 'utf8');
console.log('KI erwähnt Zange: ' + /zange/i.test(kiQuelle));
// ru-Drohnenstufe und Eskalation in der langen Kampagne mit Automatik-Spieler
K.neuesSpiel('invasion2022voll', 'leicht', 'dr'); s = K.state;
const stufen = [], monate = [];
for (let i = 0; i < 59; i++) {
  if (s.phase === 'ereignis') K.waehleEreignisOption(0);
  K.autoSpielerZug();
  stufen.push(K.ruDrohnenstufe());
  K.beendeRunde(); if (s.ergebnis) { console.log('Ende in Runde ' + s.runde + ': ' + s.ergebnis.stufe); break; } K.schliesseBericht();
}
console.log('ru-Drohnenstufe je Runde: ' + stufen.join(''));
console.log('Eskalation: ' + s.ru.eskalation.join(','));
