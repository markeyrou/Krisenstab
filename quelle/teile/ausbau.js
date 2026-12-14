// ===== AUSBAU-REGISTER (Master): Andockstellen für Forschung, Geheimdienst, Westhilfe, Gegner-Zeitlinie, Kampagne =====
// Ausbau-Module tragen Funktionen ein; der Spielkern ruft sie an festen Stellen auf. Reihenfolge = Ladereihenfolge.
const AUSBAU = {
  init: [],          // function ()                – am Ende von neuesSpiel(), vor dem ersten Rundenbeginn: eigene state-Felder anlegen
  rundenbeginn: [],  // function ()                – am Rundenbeginn des Spielers, nach wirtschaft_rundenbeginn('ua')
  rundenende: [],    // function ()                – in beendeRunde(), nach ki_zug(), vor diplomatie_rundenende()
  faktor: [],        // function (art, k) → null | { faktor, text }   art: 'angriff' | 'verteidigung' ; k = { seite, einheiten:[…], ziel }
  wert: []           // function (name, seite, wert) → Zahl | undefined   name z. B. 'geld', 'rekruten', 'abfang', 'kiSchwelle', 'kosten:auffuellen', 'raketen'
};
function ausbauRufe(name) {
  const liste = (typeof name === 'string' && Object.prototype.hasOwnProperty.call(AUSBAU, name) && Array.isArray(AUSBAU[name])) ? AUSBAU[name] : [];
  for (let i = 0; i < liste.length; i++) { if (typeof liste[i] === 'function') liste[i](); }
}
// Multipliziert alle gemeldeten Faktoren; texte = kurze Gründe für die Gefechtsvorschau
function ausbauFaktor(art, k) {
  let f = 1; const texte = [];
  for (let i = 0; i < AUSBAU.faktor.length; i++) {
    const r = AUSBAU.faktor[i](art, k);
    if (r && typeof r.faktor === 'number' && isFinite(r.faktor) && r.faktor > 0) { f *= r.faktor; if (r.text) texte.push(r.text); }
  }
  return { faktor: f, texte: texte };
}
// Reicht einen Wert durch alle Module; jedes darf ihn verändern
function ausbauWert(name, seite, wert) {
  let w = (typeof wert === 'number' && isFinite(wert)) ? wert : 0;
  for (let i = 0; i < AUSBAU.wert.length; i++) {
    const r = AUSBAU.wert[i](name, seite, w);
    if (typeof r === 'number' && isFinite(r)) w = r;
  }
  return w;
}
