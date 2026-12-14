// Prüfung der Regeln (BAUPLAN C, AUSBAU I3) gegen den Code – konstruierte Lagen in Node.
// Aufruf: node /home/claude/europa/pruefung/pruef-regeln/test-regeln.js
'use strict';
const { lade } = require(require('path').join(__dirname, '../../werkzeug/lade.js'));
const K = lade();
const R = K.REGELN, T = K.TYPEN;
let ok = 0, fehl = 0;
const befunde = [];
function pruefe(name, bed, info) {
  if (bed) ok++; else { fehl++; befunde.push(name + (info !== undefined ? ' :: ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); }
}
const nah = (a, b, eps) => Math.abs(a - b) <= (eps || 0.051);
let nr = 0;
function neu(sz, schw) {
  K.neuesSpiel(sz || 'invasion2022', schw || 'normal', 'pruefregeln');
  const s = K.state;
  s.phase = 'spieler'; s.ereignis = null; s.ergebnis = null;
  return s;
}
function leer(s) {
  s.einheiten = []; s.bau = [];
  for (const id of K.REGION_IDS) {
    const r = s.regionen[id];
    r.kontrolle = K.REGIONEN[id].land === 'ua' ? 'ua' : 'ru';
    r.befestigung = 0; r.flugabwehr = 0; r.fabriken = 0; r.schaden = 0; r.schadenRest = 0; r.angegriffenVon = [];
  }
  s.ua.moral = 50;
}
function eh(seite, typ, region, staerke, erf) {
  const id = 't' + (++nr);
  K.state.einheiten.push({ id, seite, typ, name: 'Test ' + id, staerke: staerke === undefined ? 6 : staerke, erfahrung: erf || 0, region, fertig: false, gekaempft: false });
  return id;
}
const ein = id => K.state.einheiten.find(e => e.id === id) || null;

// ===== C1 Gefecht: Formeln der Prognose =====
let s = neu(); leer(s);
let a1 = eh('ua', 'inf', 'sumy', 6, 0);
let p = K.gefechtPrognose([a1], 'kursk');
pruefe('C1 A Infanterie 6×2=12', nah(p.A, 12), p.A);
pruefe('C1 D Garnison REGELN.GARNISON (leer, ebene)', nah(p.D, R.GARNISON), p.D);
let a2 = eh('ua', 'pz', 'sumy', 6, 2);
p = K.gefechtPrognose([a2], 'kursk');
pruefe('C1 A Panzer 6×4×1,2=28,8', nah(p.A, 28.8), p.A);
let a3 = eh('ua', 'art', 'sumy', 5, 3);
p = K.gefechtPrognose([a3], 'kursk');
pruefe('C1 A Artillerie 5×3×1,3=19,5', nah(p.A, 19.5), p.A);
p = K.gefechtPrognose([a1, a2, a3], 'kursk');
pruefe('C1 A Summe 60,3', nah(p.A, 60.3), p.A);
// Verteidigung mit Einheiten, Gelände, Befestigung
eh('ru', 'inf', 'kursk', 6, 0);
p = K.gefechtPrognose([a1], 'kursk');
pruefe('C1 D Inf 6×3=18 (über Garnison)', nah(p.D, 18), p.D);
s.regionen.kursk.befestigung = 2;
p = K.gefechtPrognose([a1], 'kursk');
pruefe('C1 D Befestigung 2 → ×1,4 = 25,2', nah(p.D, 25.2), p.D);
s.regionen.kursk.befestigung = 0;
eh('ru', 'art', 'kursk', 2, 0); // 2×1 = 2 → Summe 20
p = K.gefechtPrognose([a1], 'kursk');
pruefe('C1 D Summe 20', nah(p.D, 20), p.D);
// Gelände
const gel = { brjansk: 1.25, rostow: 1.4 };
for (const g of Object.keys(gel)) {
  leer(s); const x = eh('ua', 'inf', g === 'brjansk' ? 'sumy' : 'donezk', 6);
  p = K.gefechtPrognose([x], g);
  pruefe('C1 Gelände ' + g + ' Garnison × ' + gel[g], nah(p.D, R.GARNISON * gel[g]), p.D);
}
leer(s); s.regionen.krim.kontrolle = 'ru'; let x = eh('ua', 'inf', 'cherson', 6);
p = K.gefechtPrognose([x], 'krim');
pruefe('C1 Gelände Krim engpass ×1,5', nah(p.D, R.GARNISON * 1.5), p.D);
// Moralfaktor nur für ua als Verteidiger
leer(s); eh('ua', 'inf', 'luhansk', 6); let r1 = eh('ru', 'inf', 'woronesch', 6);
for (const [m, f] of [[70, 1.1], [69, 1], [30, 1], [29, 0.9]]) {
  s.ua.moral = m; p = K.gefechtPrognose([r1], 'luhansk');
  pruefe('C1 Moralfaktor UA bei Moral ' + m + ' = ' + f, nah(p.D, 18 * f), p.D);
}
s.ua.moral = 90; leer(s); eh('ru', 'inf', 'kursk', 6); x = eh('ua', 'inf', 'sumy', 6);
p = K.gefechtPrognose([x], 'kursk');
pruefe('C1 kein Moralfaktor für ru-Verteidiger', nah(p.D, 18), p.D);

// Stufen
const st = v => { leer(s); return null; };
pruefe('C1 Stufe 2,0 Durchbruch', K.gef_stufeFuer(2.0).id === 'durchbruch');
pruefe('C1 Stufe 1,99 Sieg', K.gef_stufeFuer(1.99).id === 'sieg');
pruefe('C1 Stufe 1,3 Sieg', K.gef_stufeFuer(1.3).id === 'sieg');
pruefe('C1 Stufe 1,29 Patt', K.gef_stufeFuer(1.29).id === 'patt');
pruefe('C1 Stufe 0,8 Patt', K.gef_stufeFuer(0.8).id === 'patt');
pruefe('C1 Stufe 0,79 Abgewehrt', K.gef_stufeFuer(0.79).id === 'abgewehrt');

// Gefechte mit Zufall: Konsistenz, Verluste nach Tabelle, Zufallsspanne
const zaehl = { durchbruch: 0, sieg: 0, patt: 0, abgewehrt: 0 };
let zufallFehler = 0, verlustFehler = 0, vFehler = 0, fertigFehler = 0, erfFehler = 0;
for (let i = 0; i < 400; i++) {
  s = neu(); leer(s); s.rng = 1000 + i * 7919;
  const n = 1 + (i % 4), stv = 3 + (i % 8);
  const ids = []; for (let k = 0; k < n; k++) ids.push(eh('ua', ['inf', 'pz', 'art'][k % 3], 'sumy', 10, 0));
  const vids = []; for (let k = 0; k < 2; k++) vids.push(eh('ru', 'inf', 'kursk', stv, 0));
  const pr = K.gefechtPrognose(ids, 'kursk');
  const g = K.loeseGefecht(ids, 'kursk');
  zaehl[g.stufe]++;
  if (g.A < pr.A * R.ZUFALL_MIN - 0.1 || g.A > pr.A * R.ZUFALL_MAX + 0.1 || g.D < pr.D * R.ZUFALL_MIN - 0.1 || g.D > pr.D * R.ZUFALL_MAX + 0.1) zufallFehler++;
  if (Math.abs(g.V - Math.round(g.A / g.D * 100) / 100) > 0.011 || K.gef_stufeFuer(g.V).id !== g.stufe) vFehler++;
  const tab = R.STUFEN.find(t => t.id === g.stufe);
  if (g.verlusteAngreifer !== tab.verlustAngreifer || g.verlusteVerteidiger !== Math.min(tab.verlustVerteidiger, 2 * stv)) verlustFehler++;
  if (ids.some(id => ein(id) && !ein(id).fertig)) fertigFehler++;
  if (g.erobert && ids.some(id => ein(id) && ein(id).erfahrung !== 1)) erfFehler++;
  if (g.stufe === 'abgewehrt' && vids.some(id => ein(id) && ein(id).erfahrung !== 1)) erfFehler++;
}
pruefe('C1 alle 4 Stufen kommen vor', Object.values(zaehl).every(v => v > 0), zaehl);
pruefe('C1 Zufall je Seite 0,85–1,15', zufallFehler === 0, zufallFehler);
pruefe('C1 V = A/D und Stufe passt', vFehler === 0, vFehler);
pruefe('C1 Verluste nach Tabelle', verlustFehler === 0, verlustFehler);
pruefe('C1 Angreifer danach fertig', fertigFehler === 0, fertigFehler);
pruefe('C1 Erfahrung +1 (Sieger/Abwehr)', erfFehler === 0, erfFehler);

// Verluste reihum ab der stärksten
s = neu(); leer(s);
const v1 = eh('ru', 'inf', 'kursk', 9), v2 = eh('ru', 'inf', 'kursk', 5), v3 = eh('ru', 'inf', 'kursk', 7);
K.gef_verteileVerluste([ein(v1), ein(v2), ein(v3)], 4);
pruefe('C1 Verluste reihum ab stärkster (9,5,7 −4 → 7,4,6)', ein(v1).staerke === 7 && ein(v2).staerke === 4 && ein(v3).staerke === 6, [ein(v1).staerke, ein(v2).staerke, ein(v3).staerke]);

// Einkesselung und Rückzug
s = neu(); leer(s); s.regionen.cherson.kontrolle = 'ru';
const k1 = eh('ua', 'inf', 'krim', 6);
const angr = [eh('ru', 'pz', 'krasnodar', 10, 3), eh('ru', 'pz', 'krasnodar', 10, 3), eh('ru', 'pz', 'krasnodar', 10, 3), eh('ru', 'pz', 'krasnodar', 10, 3)];
let g = K.loeseGefecht(angr, 'krim');
pruefe('C1 Einkesselung: erobert, eingekesselt, aufgelöst', g.erobert && g.eingekesselt && ein(k1) === null && s.regionen.krim.kontrolle === 'ru', g);
pruefe('C1 Eroberung: Befestigung 0, alle 4 rücken ein', s.regionen.krim.befestigung === 0 && angr.every(id => ein(id).region === 'krim'));
s = neu(); leer(s); s.regionen.donezk.kontrolle = 'ru'; s.regionen.luhansk.kontrolle = 'ru';
const c1 = eh('ua', 'inf', 'charkiw', 8);
s.regionen.charkiw.befestigung = 2;
const ar = []; for (let k = 0; k < 4; k++) ar.push(eh('ru', 'pz', 'belgorod', 10, 3));
g = K.loeseGefecht(ar, 'charkiw');
pruefe('C1 Rückzug in Region mit den wenigsten Feind-Nachbarn (Poltawa)', g.erobert && g.rueckzugNach === 'poltawa' && ein(c1) && ein(c1).region === 'poltawa', g.rueckzugNach);
pruefe('C1 Befestigung nach Eroberung 0', s.regionen.charkiw.befestigung === 0);
s = neu(); leer(s); s.regionen.donezk.kontrolle = 'ru'; s.regionen.luhansk.kontrolle = 'ru';
eh('ua', 'inf', 'charkiw', 8); for (let k = 0; k < 4; k++) eh('ua', 'inf', 'poltawa', 5);
const ar2 = []; for (let k = 0; k < 4; k++) ar2.push(eh('ru', 'pz', 'belgorod', 10, 3));
g = K.loeseGefecht(ar2, 'charkiw');
pruefe('C1 Rückzug: volle Region (4) wird übersprungen → Dnipro', g.rueckzugNach === 'dnipro', g.rueckzugNach);
// Stapelgrenze beim Einrücken (Angriff aus zwei Regionen, 6 Einheiten)
s = neu(); leer(s);
const zwei = []; for (let k = 0; k < 3; k++) zwei.push(eh('ua', 'pz', 'sumy', 10, 3)); for (let k = 0; k < 3; k++) zwei.push(eh('ua', 'pz', 'charkiw', 10, 3));
g = K.loeseGefecht(zwei, 'belgorod');
const drin = zwei.filter(id => ein(id) && ein(id).region === 'belgorod').length;
pruefe('C1 Einrücken höchstens Stapelgrenze 4', g.erobert && drin === R.STAPEL_MAX, { erobert: g.erobert, drin });

// Flanke
s = neu(); leer(s);
for (let k = 0; k < 4; k++) eh('ru', 'inf', 'kursk', 10, 3);
const f1 = eh('ua', 'inf', 'sumy', 3), f2 = eh('ua', 'inf', 'belgorod', 3), f3 = eh('ua', 'inf', 'sumy', 3);
s.regionen.belgorod.kontrolle = 'ua';
g = K.loeseGefecht([f1], 'kursk');
pruefe('C1 erster Angriff ohne Flanke', g.flanke === false && !g.erobert);
let pf = K.gefechtPrognose([f3], 'kursk');
pruefe('C1 zweiter Angriff aus DERSELBEN Region: keine Flanke', !pf.teile.some(t => /Flanke/.test(t)), pf.teile);
pf = K.gefechtPrognose([f2], 'kursk');
pruefe('C1 Angriff aus anderer Region: Flanke ×1,25 in der Prognose', pf.teile.some(t => /Flanke/.test(t)) && nah(pf.A, 3 * 2 * R.FLANKE), pf);
g = K.loeseGefecht([f2], 'kursk');
pruefe('C1 Flanke wirkt im Gefecht', g.flanke === true);
// Rundenbeginn leert angegriffenVon
K.kern_rundenbeginn(false);
pruefe('C1 angegriffenVon am Rundenbeginn geleert', s.regionen.kursk.angegriffenVon.length === 0);
// Gleichzeitiger Angriff aus zwei Regionen (Zangenangriff, Integrator baut ein)
s = neu(); leer(s); s.regionen.belgorod.kontrolle = 'ua';
const z1 = eh('ua', 'inf', 'sumy', 6), z2 = eh('ua', 'inf', 'belgorod', 6);
pf = K.gefechtPrognose([z1, z2], 'kursk');
const zangeAktiv = pf.teile.some(t => /Flanke|Zange/i.test(t));
console.log('INFO Zangenangriff (gleichzeitig aus 2 Regionen) in Prognose: ' + zangeAktiv + ' A=' + pf.A + ' (ohne Bonus 24)');

// ===== C2 Bewegung =====
s = neu(); leer(s);
const pz = eh('ua', 'pz', 'lwiw', 6), inf = eh('ua', 'inf', 'lwiw', 6);
let zz = K.bewegungsZiele([pz]);
pruefe('C2 Panzer 2 Regionen weit (Chmelnyzkyj über Ternopil)', zz.includes('chmelnyzkyj') && zz.includes('ternopil'), zz);
pruefe('C2 Panzer nicht 3 weit (Winnyzja)', !zz.includes('winnyzja'));
zz = K.bewegungsZiele([inf]);
pruefe('C2 Infanterie nur 1 Region', zz.includes('ternopil') && !zz.includes('chmelnyzkyj'), zz);
s.regionen.riwne.kontrolle = 'ru';
zz = K.bewegungsZiele([pz]);
pruefe('C2 Panzer nicht durch Feindgebiet (Schytomyr nur über Riwne)', !zz.includes('riwne') && !zz.includes('schytomyr'), zz);
s.regionen.riwne.kontrolle = 'ua';
for (let k = 0; k < 4; k++) eh('ua', 'inf', 'ternopil', 5);
zz = K.bewegungsZiele([pz]);
pruefe('C2 Stapelgrenze: volle Region kein Ziel, aber Durchzug erlaubt', !zz.includes('ternopil') && zz.includes('chmelnyzkyj'), zz);
s = neu(); leer(s);
const b1 = eh('ua', 'inf', 'lwiw', 6), b2 = eh('ua', 'inf', 'lwiw', 6);
for (let k = 0; k < 3; k++) eh('ua', 'inf', 'ternopil', 5);
pruefe('C2 3 + 2 > 4: Ziel nicht erlaubt', !K.bewegungsZiele([b1, b2]).includes('ternopil') && K.bewegungsZiele([b1]).includes('ternopil'));
let rr = K.befehlBewegen([b1], 'ternopil');
pruefe('C2 Zug ausgeführt, Einheit fertig', rr.ok && ein(b1).region === 'ternopil' && ein(b1).fertig === true);
rr = K.befehlBewegen([b1], 'lwiw');
pruefe('C2 fertige Einheit zieht nicht nochmal', !rr.ok);
rr = K.befehlAngreifen([b2], 'kursk');
pruefe('C2 Angriff nur auf Nachbarn', !rr.ok, rr.text);
// Aufstellen: Stapel inkl. Bestellungen
s = neu(); leer(s); s.ua.geld = 999; s.ua.rekruten = 99;
for (let k = 0; k < 3; k++) eh('ua', 'inf', 'lwiw', 5);
rr = K.befehlAufstellen('inf', 'lwiw');
let st2 = K.befehlStatus('aufstellen', { typ: 'inf', region: 'lwiw' });
pruefe('C2 Aufstellen zählt Bestellungen in die Stapelgrenze', rr.ok && !st2.erlaubt, st2.grund);

// ===== Sperrgebiet (2014) =====
s = neu('donbass2014'); leer(s);
for (const id of K.SZENARIEN.find(z => z.id === 'donbass2014').kontrolleRu) s.regionen[id].kontrolle = 'ru';
const sp = eh('ua', 'inf', 'charkiw', 6), sp2 = eh('ua', 'pz', 'cherson', 6);
let az = K.angriffsZiele([sp]);
pruefe('Sperrgebiet: Belgorod nicht angreifbar, Donezk/Luhansk schon', !az.includes('belgorod') && az.includes('donezk') && az.includes('luhansk'), az);
pruefe('Sperrgebiet: Krim nicht angreifbar', !K.angriffsZiele([sp2]).includes('krim'));
st2 = K.befehlStatus('angreifen', { einheiten: [sp], ziel: 'belgorod' });
pruefe('Sperrgebiet: Grund beginnt mit „Sperrgebiet in diesem Szenario“', !st2.erlaubt && /^Sperrgebiet in diesem Szenario/.test(st2.grund), st2.grund);
pruefe('Sperrgebiet: keine Geheimdienst-Ziele dort', !K.operationZiele('sabotage_bahn').some(id => K.SZENARIEN.find(z => z.id === 'donbass2014').sperrgebiet.includes(id)));
pruefe('Sperrgebiet 2014: Befestigen kostet regelAb 10', K.kosten('befestigen', {}).geld === 10, K.kosten('befestigen', {}));
const bstatus = K.befehlStatus('befestigen', { region: 'charkiw' });
pruefe('Sperrgebiet 2014: befehlStatus zeigt 10', bstatus.kosten.geld === 10, bstatus.kosten);

// ===== C3 Wirtschaft =====
s = neu(); leer(s); s.ua.unterstuetzung = 33;
let ind = 0, bev = 0;
for (const id of K.REGION_IDS) if (s.regionen[id].kontrolle === 'ua') { ind += K.REGIONEN[id].industrie; bev += K.REGIONEN[id].bevoelkerung; }
let e1 = K.einkommen('ua');
pruefe('C3 Geld = round(ΣInd×' + R.GELD_JE_INDUSTRIE + ') + round(U/' + R.HILFSGELD_TEILER + ')', e1.geld === Math.round(ind * R.GELD_JE_INDUSTRIE) + Math.round(33 / R.HILFSGELD_TEILER), { ist: e1.geld, ind });
pruefe('C3 Rekruten = round(ΣBev×' + R.REKRUTEN_JE_BEVOELKERUNG + ')', e1.rekruten === Math.round(bev * R.REKRUTEN_JE_BEVOELKERUNG), { ist: e1.rekruten, bev });
s.regionen.lwiw.fabriken = 2; s.regionen.kyjiw.schaden = 3;
e1 = K.einkommen('ua');
pruefe('C3 effektive Industrie: +Fabriken −Schaden', e1.geld === Math.round((ind + 2 - 3) * R.GELD_JE_INDUSTRIE) + 7, e1.geld);
s.regionen.kyjiw.schaden = 99;
pruefe('C3 effektive Industrie mind. 0', K.effektiveIndustrie('kyjiw') === 0);
// Preise
const pr = { inf: [20, 3, 1], pz: [40, 2, 2], art: [30, 2, 1] };
for (const t of Object.keys(pr)) {
  const kk = K.kosten('aufstellen', { typ: t });
  pruefe('C3 Preis ' + t, kk.geld === T[t].geld && kk.rekruten === T[t].rekruten && T[t].geld === pr[t][0] && T[t].rekruten === pr[t][1] && T[t].bauzeit === pr[t][2], kk);
}
pruefe('C3 Befestigen = REGELN ' + R.BEFESTIGEN_GELD, K.kosten('befestigen', {}).geld === R.BEFESTIGEN_GELD);
pruefe('C3 Flugabwehr 20, Fabrik 30', K.kosten('flugabwehr', {}).geld === 20 && K.kosten('fabrik', {}).geld === 30);
// Lieferzeiten und Auffüllen
s = neu(); leer(s); s.ua.geld = 999; s.ua.rekruten = 99;
K.befehlAufstellen('inf', 'lwiw'); K.befehlAufstellen('pz', 'kyjiw'); K.befehlFabrik('odessa');
const r0 = s.runde;
s.runde = r0 + 1; K.wirtschaft_rundenbeginn('ua');
pruefe('C3 Infanterie nach 1 Runde da, Panzer noch nicht', K.einheitenIn('lwiw', 'ua').length === 1 && K.einheitenIn('kyjiw', 'ua').length === 0 && K.einheitenIn('lwiw', 'ua')[0].staerke === R.STAERKE_NEU);
s.runde = r0 + 2; K.wirtschaft_rundenbeginn('ua');
pruefe('C3 Panzer nach 2 Runden, Fabrik nach 2 Runden', K.einheitenIn('kyjiw', 'ua').length === 1 && s.regionen.odessa.fabriken === 1);
s.ua.geld = 999;
K.befehlFabrik('odessa');
st2 = K.befehlStatus('fabrik', { region: 'odessa' });
pruefe('C3 Fabrik max 2 je Region (1 fertig + 1 im Bau)', !st2.erlaubt, st2.grund);
const au = eh('ua', 'inf', 'lwiw', 4);
let geld0 = s.ua.geld, rek0 = s.ua.rekruten;
rr = K.befehlAuffuellen(au, 3);
pruefe('C3 Auffüllen 3 Punkte = 12 Geld, 3 Rekruten', rr.ok && geld0 - s.ua.geld === 12 && rek0 - s.ua.rekruten === 3 && ein(au).staerke === 7, rr.text);
ein(au).gekaempft = true;
pruefe('C3 Auffüllen nach Kampf gesperrt', !K.befehlStatus('auffuellen', { einheit: au }).erlaubt);
s.regionen.lwiw.befestigung = 3;
pruefe('C3 Befestigung max 3', !K.befehlStatus('befestigen', { region: 'lwiw' }).erlaubt);
s.regionen.lwiw.flugabwehr = 2;
pruefe('C3 Flugabwehr max 2', !K.befehlStatus('flugabwehr', { region: 'lwiw' }).erlaubt);
// Mobilisierung
s.ua.moral = 50; s.ua.letzteMobilisierung = -99; s.runde = 5;
rek0 = s.ua.rekruten;
rr = K.befehlMobilisieren();
pruefe('C3 Mobilisierung +15 Rekruten, Moral −5', rr.ok && s.ua.rekruten - rek0 === 15 && s.ua.moral === 45);
s.runde = 8; pruefe('C3 Mobilisierung erst nach 4 Runden (R8 nein)', !K.befehlStatus('mobilisieren').erlaubt);
s.runde = 9; pruefe('C3 Mobilisierung R9 ja', K.befehlStatus('mobilisieren').erlaubt);
// Startgeld je Schwierigkeit
for (const [schw, f] of [['leicht', 1.6], ['normal', 1], ['schwer', 0.8]]) {
  s = neu('invasion2022', schw);
  if (schw === 'leicht') pruefe('Startgeld leicht = 500 (fester Betrag in Invasion 2022)', s.ua.geld === 500, s.ua.geld);
  else pruefe('Startgeld ' + schw + ' = 80×' + f, s.ua.geld === Math.round(80 * f), s.ua.geld);
}

// ===== C4 Diplomatie =====
s = neu(); leer(s); s.ua.unterstuetzung = 20;
pruefe('C4 geld ab 25 gesperrt bei 20', !K.diploStatus('geld').erlaubt);
rr = K.diploAktion('rede');
pruefe('C4 Rede +6', rr.ok && s.ua.unterstuetzung === 26);
pruefe('C4 nur 1 Aktion je Runde', !K.diploStatus('rede').erlaubt);
s.ua.diploFrei = true; s.regionen.kyjiw.kontrolle = 'ru';
pruefe('C4 Rede nur mit Kyjiw', !K.diploStatus('rede').erlaubt);
s.regionen.kyjiw.kontrolle = 'ua';
geld0 = s.ua.geld; rr = K.diploAktion('geld');
pruefe('C4 Finanzhilfe +30 Geld, −5 U', rr.ok && s.ua.geld - geld0 === 30 && s.ua.unterstuetzung === 21);
s.ua.diploFrei = true; s.ua.unterstuetzung = 35;
rr = K.diploAktion('waffen');
const wb = s.bau[s.bau.length - 1];
pruefe('C4 Waffen ab 35: Einheit Stärke 5 (pz/art) in Lwiw nächste Runde, −8 U', rr.ok && wb.region === 'lwiw' && wb.staerke === 5 && ['pz', 'art'].includes(wb.typ) && wb.fertigRunde === s.runde + 1 && s.ua.unterstuetzung === 27, wb);
s.regionen.lwiw.kontrolle = 'ru';
s.runde += 1; K.wirtschaft_rundenbeginn('ua');
const wl = s.einheiten.find(e => e.name === wb.name);
pruefe('C4 Waffen: Lwiw verloren → westliche eigene Region', wl && ['transkarpatien', 'iwano_frankiwsk', 'ternopil', 'wolhynien', 'riwne'].includes(wl.region) && wl.staerke === 5, wl && wl.region);
s.regionen.lwiw.kontrolle = 'ua';
s.ua.diploFrei = true; s.ua.unterstuetzung = 50;
rr = K.diploAktion('sanktionen');
pruefe('C4 Sanktionen ab 50: 4 Runden, −6 U', rr.ok && s.ru.sanktionenRest === 4 && s.ua.unterstuetzung === 44);
const ru0 = K.SCHWIERIGKEITEN.normal.ruGeld;
pruefe('C4 Sanktionen: russisches Geld ×0,8', K.einkommen('ru').geld === Math.round(Math.round(ru0 * 0.8)), K.einkommen('ru'));
// Laufzeit Sanktionen über echte Runden
s = neu(); s.ua.unterstuetzung = 60; K.diploAktion('sanktionen');
let sankRunden = 0, ruMoralSank = 0;
for (let i = 0; i < 6; i++) {
  if (s.phase === 'ereignis') K.waehleEreignisOption(0);
  if (s.ru.sanktionenRest > 0) sankRunden++;
  K.beendeRunde();
  if (s.ru.moralLetzte && s.ru.moralLetzte.runde === s.runde && s.ru.moralLetzte.gruende.some(t => /Sanktionen/.test(t))) ruMoralSank++;
  if (s.ergebnis) break;
  K.schliesseBericht();
}
pruefe('C4 Sanktionen wirken auf 4 russische Einkommen', sankRunden === 4, sankRunden);
console.log('INFO Sanktionen: russische Moral −1 in ' + ruMoralSank + ' Runden (Einkommen in ' + sankRunden + ')');

// Unterstützung am Rundenende
s = neu(); leer(s);
const ue = (runde, merker, kyjiwFaellt) => {
  s.runde = runde; s.ua.unterstuetzung = 50;
  s.rundenMerker = Object.assign({ verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 }, merker);
  K.diplomatie_rundenende(); return s.ua.unterstuetzung - 50;
};
pruefe('C4 U Runde 1–6 +2', ue(6, {}) === 2 && ue(1, {}) === 2);
pruefe('C4 U Runde 7–11 ±0', ue(7, {}) === 0 && ue(11, {}) === 0);
pruefe('C4 U ab Runde 12 −1', ue(12, {}) === -1);
pruefe('C4 U je befreite Region +4', ue(8, { befreit: ['charkiw', 'sumy'] }) === 8);
pruefe('C4 U Kyjiw fällt −10', ue(8, { verloren: ['kyjiw'] }) === -10);
pruefe('C4 U je Region auf ru/by-Gebiet −2', ue(8, { fremdErobert: 2 }) === -4);
s.ua.unterstuetzung = 99; s.runde = 2; s.rundenMerker = { verloren: [], befreit: ['sumy'], abgewehrt: 0, treffer: 0, fremdErobert: 0 }; K.diplomatie_rundenende();
pruefe('C4 U Bereich bis 100', s.ua.unterstuetzung === 100);

// ===== C5 Moral =====
const mo = (start, merker, kyjiwRu, vorher) => {
  s.ua.moral = start; s.kyjiwVerlorenSeit = vorher || 0; s.regionen.kyjiw.kontrolle = kyjiwRu ? 'ru' : 'ua';
  s.rundenMerker = Object.assign({ verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 }, merker);
  K.wertung_rundenende(); return s.ua.moral - start;
};
s = neu(); leer(s);
pruefe('C5 je verlorene Region −4', mo(80, { verloren: ['sumy', 'charkiw'] }) === -8);
pruefe('C5 je befreite Region +5', mo(80, { befreit: ['sumy'] }) === 5);
pruefe('C5 abgewehrt +1, max +3', mo(80, { abgewehrt: 2 }) === 2 && mo(80, { abgewehrt: 5 }) === 3);
pruefe('C5 Raketentreffer −1', mo(80, { treffer: 2 }) === -2);
pruefe('C5 Erholung +1 unter ' + R.MORAL_ERHOLUNG_BIS + ' (Zusatzregel)', mo(50, {}) === 1 && mo(60, {}) === 0);
pruefe('C5 Kyjiw fällt −25 (+ Region −4)', mo(80, { verloren: ['kyjiw'] }, true, 0) === -29, s.ua.moral);
pruefe('C5 Kyjiw besetzt −8 je Runde', mo(80, {}, true, 1) === -8);
// Kyjiw-Regel
s = neu(); leer(s); s.regionen.kyjiw.kontrolle = 'ru'; s.ua.moral = 100; s.kyjiwVerlorenSeit = 0;
const kyEnde = [];
for (let i = 1; i <= 3; i++) {
  s.rundenMerker = { verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 };
  s.ua.moral = 100; K.wertung_rundenende(); K.pruefeEnde(); kyEnde.push(s.ergebnis ? s.ergebnis.stufe : null);
}
pruefe('C8 Kyjiw: Niederlage erst nach 3 Rundenenden', kyEnde[0] === null && kyEnde[1] === null && kyEnde[2] === 'hauptstadt', kyEnde);
s = neu(); leer(s); s.ua.moral = 0; K.pruefeEnde();
pruefe('C8 Moral 0 → Niederlage', s.ergebnis && s.ergebnis.stufe === 'moral' && s.ergebnis.note === 'D');
// Siegstufen invasion2022
const stufeBei = (n, runde) => {
  s = neu(); leer(s); s.ua.moral = 50;
  const ua = K.REGION_IDS.filter(id => K.REGIONEN[id].land === 'ua');
  ua.forEach((id, i) => { s.regionen[id].kontrolle = i < n ? 'ua' : 'ru'; });
  if (n < 25 && s.regionen.kyjiw.kontrolle === 'ru') { const frei = ua[n - 1]; s.regionen[frei].kontrolle = 'ru'; s.regionen.kyjiw.kontrolle = 'ua'; }
  s.runde = runde; K.pruefeEnde(); return s.ergebnis ? s.ergebnis.stufe + '/' + s.ergebnis.art : null;
};
pruefe('C8 alle 25 → sofort Sieg (Runde 3)', stufeBei(25, 3) === 'befreiung/sieg', stufeBei(25, 3));
pruefe('C8 24 in Runde 3 → noch kein Ende', stufeBei(24, 3) === null);
const erwartet = {}; { const ss = K.SZENARIEN.find(z => z.id === 'invasion2022').siegstufen.slice().sort((a, b) => b.ab - a.ab); for (const n of [24, 23, 22, 20, 19, 16, 15]) { const t = ss.find(x => n >= x.ab); erwartet[n] = t.stufe + '/' + t.art; } }
for (const n of Object.keys(erwartet)) pruefe('C8 Stufe bei ' + n + ' Regionen (Runde 24)', stufeBei(Number(n), 24) === erwartet[n], stufeBei(Number(n), 24));
s = neu(); s.ua.moral = 55; s.ua.unterstuetzung = 40; s.zaehler.gefechteGewonnen = 7;
const bp = K.berechnePunkte();
pruefe('C8 Punkte = Reg×10 + Moral + U + Gefechte×2', bp.punkte === K.anzahlUaRegionen() * 10 + 55 + 40 + 14, bp);

// ===== C6 Raketen =====
s = neu(); leer(s);
let abgef = 0, wuerfe = 0, trefferOk = true;
for (let i = 0; i < 300; i++) {
  for (const id of K.REGION_IDS) { s.regionen[id].flugabwehr = 2; s.regionen[id].schaden = 0; s.regionen[id].schadenRest = 0; }
  s.rundenMerker = { verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 }; s.bericht = null;
  const sch = K.ki_raketen();
  for (const x of sch) { wuerfe++; if (x.abgefangen) abgef++; else if (s.regionen[x.ziel].schaden !== 1 || s.regionen[x.ziel].schadenRest !== R.SCHADEN_DAUER) trefferOk = false; }
  if (sch.length < R.RAKETEN_MIN || sch.length > R.RAKETEN_MAX) trefferOk = false;
}
pruefe('C6 Abfangchance Stufe 2 = 80 % (±6)', Math.abs(abgef / wuerfe - 0.8) < 0.06, (abgef / wuerfe).toFixed(3));
pruefe('C6 1–2 Raketen, Treffer: Schaden +1 für 3 Runden', trefferOk);
// Schaden wirkt genau auf 3 Einkommen
s = neu(); leer(s); s.ua.unterstuetzung = 0; s.ua.geld = 0;
const basis = K.einkommen('ua').geld;
s.regionen.kyjiw.schaden = 5; s.regionen.kyjiw.schadenRest = R.SCHADEN_DAUER;
let gemindert = 0;
for (let i = 0; i < 5; i++) {
  s.runde += 1; s.ua.geld = 0; s.ua.unterstuetzung = 0;
  K.kern_rundenbeginn(true);
  const zeile = s.log.filter(l => /^Einkommen/.test(l.text)).pop();
  const g2 = Number((/([+−-]\d+) Geld/.exec(zeile.text) || [0, '0'])[1].replace('−', '-'));
  if (g2 < basis) gemindert++;
  s.phase = 'spieler';
}
pruefe('C6 Raketenschaden mindert genau ' + R.SCHADEN_DAUER + ' Einkommen', gemindert === R.SCHADEN_DAUER, gemindert);

// ===== C7 Ereignisse =====
s = neu(); let anz = 0; const log = {}; let abstandFehler = 0;
for (let r = 2; r <= 200; r++) {
  s.runde = r; const ev = K.ereignis_ziehe();
  if (ev) { anz++; if (log[ev.id] && r - log[ev.id].r < R.EREIGNIS_ABSTAND) abstandFehler++; log[ev.id] = { r, n: (log[ev.id] ? log[ev.id].n : 0) + 1 }; }
  s.phase = 'spieler';
}
pruefe('C7 höchstens 2-mal je Ereignis', Object.values(log).every(v => v.n <= R.EREIGNIS_MAX), log);
pruefe('C7 Abstand ≥ 5 Runden', abstandFehler === 0, abstandFehler);
console.log('INFO Ereignisse: ' + anz + ' in 199 Runden gezogen, ' + Object.keys(log).length + ' verschiedene, ' + K.EREIGNISSE.length + ' vorhanden');

// ===== I3 Panzer gegen Drohnen =====
const FR = K.fo_REGELN;
s = neu(); leer(s); s.forschung.fertig = ['aufklaerungsdrohnen', 'fpv'];
const rp = eh('ru', 'pz', 'kursk', 10, 0);
let pd = K.gefechtPrognose([rp], 'sumy');
let erw = 10 * 4 * (1 - 2 * FR.DROHNEN_MALUS * FR.EW_TEILER);
pruefe('I3 ru-Panzer gegen ua-Drohnenstufe 2 (ru-Störsender halbieren): ×' + (1 - 2 * FR.DROHNEN_MALUS * FR.EW_TEILER), nah(pd.A, erw), { A: pd.A, erw, teile: pd.teile });
const ri = eh('ru', 'inf', 'kursk', 10, 0);
pd = K.gefechtPrognose([rp, ri], 'sumy');
erw = (40 + 20) * (1 - (40 / 60) * 2 * FR.DROHNEN_MALUS * FR.EW_TEILER);
pruefe('I3 Malus nur anteilig auf Panzer', nah(pd.A, erw), { A: pd.A, erw });
pd = K.gefechtPrognose([ri], 'sumy');
pruefe('I3 Infanterie ohne Drohnenmalus', nah(pd.A, 20), pd.A);
s = neu(); leer(s); s.ru.eskalation = ['lancet', 'glasfaser'];
const up = eh('ua', 'pz', 'sumy', 10, 0);
pd = K.gefechtPrognose([up], 'kursk');
pruefe('I3 ua-Panzer gegen ru-Drohnenstufe 2 ohne EW: ×0,88', nah(pd.A, 40 * (1 - 2 * FR.DROHNEN_MALUS)), { A: pd.A, teile: pd.teile });
s.forschung.fertig = ['lagebild', 'eloka'];
pd = K.gefechtPrognose([up], 'kursk');
pruefe('I3 mit Elektronischer Kampfführung halbiert (×0,94) und Lagebild ×1,05', nah(pd.A, 40 * 1.05 * (1 - 2 * FR.DROHNEN_MALUS * FR.EW_TEILER), 0.11), { A: pd.A, teile: pd.teile });
// ru-Drohnenstufe folgt der Zeitlinie
s = neu('invasion2022voll');
const stufen = [];
for (let i = 0; i < 40 && !s.ergebnis; i++) {
  if (s.phase === 'ereignis') K.waehleEreignisOption(0);
  stufen.push(K.ruDrohnenstufe()); K.beendeRunde(); if (s.ergebnis) break; K.schliesseBericht();
}
console.log('INFO ru-Drohnenstufe je Runde (voll): ' + stufen.join(''));

// ===== I3 Effekt-Laufzeiten =====
function laufzeit(effekt, wann) {
  s = neu(); s.ua.moral = 100;
  K.gd_effektHinzu(Object.assign({ text: '' }, effekt));
  let n = 0;
  for (let i = 0; i < 6; i++) {
    if (s.phase === 'ereignis') K.waehleEreignisOption(0);
    const da = () => s.effekte.some(e => e.art === effekt.art && e.seite === effekt.seite && e.rest > 0);
    if (wann === 'ru' && da()) n++;       // ru-Einkommen/Raketen/KI fallen in beendeRunde vor dem Herunterzählen
    K.beendeRunde();
    if (s.ergebnis) break;
    if (wann === 'ua' && da()) n++;       // ua-Einkommen fällt in schliesseBericht
    K.schliesseBericht();
  }
  return n;
}
pruefe('I3 Effekt ru-Geld rest 3 wirkt auf 3 russische Einkommen', laufzeit({ art: 'geld', seite: 'ru', wert: 0.9, rest: 3 }, 'ru') === 3);
pruefe('I3 Effekt raketen −1 rest 2 wirkt in 2 Runden', laufzeit({ art: 'raketen', seite: 'ru', wert: -1, rest: 2 }, 'ru') === 2);
const uaGeldN = laufzeit({ art: 'geld', seite: 'ua', wert: 1.1, rest: 3 }, 'ua');
pruefe('I3 Effekt ua-Geld rest 3 („3 Runden“, Seedrohnen) wirkt auf 3 ukrainische Einkommen', uaGeldN === 3, 'nur ' + uaGeldN);
// Forschung: Punkte und Abschluss
s = neu(); const fp = K.forschungPunkteJeRunde();
pruefe('I3 Forschung Grundpunkte ' + FR.GRUNDPUNKTE, fp === FR.GRUNDPUNKTE + (s.ua.unterstuetzung >= FR.UNTERSTUETZUNG_AB ? 1 : 0), fp);
rr = K.forschungStarte('lagebild');
let fr = 0;
for (let i = 0; i < 6 && !K.hatTech('lagebild'); i++) { if (s.phase === 'ereignis') K.waehleEreignisOption(0); K.beendeRunde(); if (s.ergebnis) break; K.schliesseBericht(); fr++; }
pruefe('I3 Lagebild (5 Punkte, 2/Runde) nach 3 Rundenbeginnen fertig', K.hatTech('lagebild') && fr === 3, fr);
pruefe('I3 Forschung frühestens-Sperre (FPV 2023-03 in Feb 2022)', K.forschungStatus('fpv').zustand === 'gesperrt');
// Westhilfe: Lieferzeit
s = neu(); s.ua.unterstuetzung = 60;
rr = K.systemAnfragen('stinger');
pruefe('I3 Westhilfe verbraucht Diplomatie-Aktion', rr.ok && s.ua.diploFrei === false && !K.diploStatus('rede').erlaubt);
K.beendeRunde(); K.schliesseBericht();
pruefe('I3 Stinger (Lieferzeit 1) nächste Runde geliefert', K.systemeGeliefert().includes('stinger'));
pruefe('I3 Stinger erhöht Abfang (0 → ' + K.ausbauWert('abfang', 'ua', 0) + ')', K.ausbauWert('abfang', 'ua', 0) === 4);
// Gegner: Moral 0 → keine Angriffe
s = neu(); s.ru.moral = 0;
pruefe('I3 ru-Moral 0: KI-Schwelle unerreichbar', K.ki_schwelle() > 50, K.ki_schwelle());
// Geheimdienst: Punkte, Grenzen
s = neu();
pruefe('I3 Geheimdienst Start 2 Punkte, 2/Runde', s.geheim.punkte === 2 && K.geheimPunkteJeRunde() === 2);
// Kampagne 2014: Raketen 0
s = neu('donbass2014');
pruefe('I3 2014: keine Raketen (regelAb)', K.ausbauWert('raketen', 'ru', 2) === 0);

console.log('\nERGEBNIS: ' + ok + ' bestanden, ' + fehl + ' abweichend');
for (const b of befunde) console.log(' ✗ ' + b);
