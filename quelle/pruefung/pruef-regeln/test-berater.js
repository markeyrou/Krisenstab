'use strict';
const K = require(require('path').join(__dirname, '../../werkzeug/lade.js')).lade();
K.neuesSpiel('invasion2022', 'normal', 'b'); const s = K.state;
s.einheiten = []; for (const id of K.REGION_IDS) { s.regionen[id].kontrolle = K.REGIONEN[id].land === 'ua' ? 'ua' : 'ru'; s.regionen[id].befestigung = 0; }
s.ua.moral = 50;
s.einheiten.push({ id: 'v', seite: 'ua', typ: 'art', name: 'v', staerke: 3, erfahrung: 0, region: 'luhansk', fertig: false, gekaempft: false });
s.einheiten.push({ id: 'a', seite: 'ru', typ: 'inf', name: 'a', staerke: 6, erfahrung: 0, region: 'woronesch', fertig: false, gekaempft: false });
const p = K.gefechtPrognose(['a'], 'luhansk');
console.log('Gefecht: D=' + p.D + ' V=' + p.V + ' Stufe=' + p.stufe + ' | Berater: Verteidigung=' + K.ber_verteidigung('luhansk').toFixed(1) + ' bedrohung=' + K.bedrohung('luhansk'));
console.log('Prognose-Teile: ' + JSON.stringify(p.teile));
