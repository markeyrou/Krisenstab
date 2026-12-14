// ===== GEGNER-DATEN (Agent gegner): reale russische Eskalationsschritte und Regeln der russischen Kriegsmoral =====
// Belege: pruefung/gegner/QUELLEN.md. Wirkungen bewusst maßvoll; der Schwierigkeitsgrad skaliert sie (GEGNER_REGELN.wirkungFaktor).
// Optionales Feld 'bis': 'JJJJ-MM' – danach wirkt der Schritt nicht mehr (und tritt in späteren Szenarien gar nicht ein).
// wirkung-Felder (alle optional, dauerhaft ab dem Monat 'ab', außer *Einmal):
//   rekruten       – zusätzliche russische Rekruten je Runde
//   geldProzent    – russisches Geldeinkommen +x %
//   raketen        – zusätzliche russische Luftangriffe (Raketen/Drohnen) je Runde
//   drohnen        – Drohnenstufe Russlands +x (schwächt angreifende ukrainische Panzer, siehe forschung.js)
//   angriff        – russischer Angriffswert im Gefecht +x (0,05 = +5 %)
//   kiSchwelle     – Angriffsschwelle der KI +x (negativ = angriffslustiger)
//   uaGeldProzent  – ukrainisches Geldeinkommen +x % (negativ: Angriffe auf die Energieversorgung)
//   rekrutenEinmal – einmalig Rekruten für Russland
//   moralEinmal    – einmalige Änderung der russischen Kriegsmoral (wird nicht skaliert)
const GEGNER_ZEITLINIE = [
  { id: 'intervention2014', ab: '2014-08', bis: '2015-02', name: 'Reguläre Truppen greifen ein',
    text: 'Im August 2014 greifen reguläre russische Einheiten offen in die Kämpfe im Donbass ein (Ilowajsk).',
    wirkung: { angriff: 0.10, kiSchwelle: -0.10, rekrutenEinmal: 10 } },
  { id: 'teilmobilmachung', ab: '2022-09', name: 'Teilmobilmachung',
    text: 'Russland ruft im September 2022 etwa 300 000 Reservisten ein. Mehr Rekruten, aber Unruhe im eigenen Land.',
    wirkung: { rekrutenEinmal: 30, rekruten: 3, moralEinmal: -8 } },
  { id: 'shahed', ab: '2022-09', name: 'Iranische Kamikazedrohnen',
    text: 'Ab September 2022 setzt Russland Kamikazedrohnen iranischer Bauart (Shahed) ein. Mehr Angriffe aus der Luft.',
    wirkung: { raketen: 1 } },
  { id: 'energie2022', ab: '2022-10', name: 'Angriffe auf die Energieversorgung',
    text: 'Ab Oktober 2022 greift Russland gezielt Kraftwerke und Stromnetz an. Die ukrainische Wirtschaft leidet.',
    wirkung: { uaGeldProzent: -6 } },
  { id: 'gleitbomben', ab: '2023-03', name: 'Gleitbomben',
    text: 'Ab Frühjahr 2023 setzt Russland immer häufiger Gleitbomben gegen Stellungen nahe der Front ein.',
    wirkung: { angriff: 0.06 } },
  { id: 'lancet', ab: '2023-06', name: 'Kamikazedrohnen an der Front',
    text: 'Russland setzt im Sommer 2023 verstärkt Lancet-Kamikazedrohnen gegen Fahrzeuge ein. Angreifende Panzer werden verwundbarer.',
    wirkung: { drohnen: 1 } },
  { id: 'eigeneDrohnen', ab: '2023-07', name: 'Eigene Drohnenfabrik',
    text: 'Im Sommer 2023 nimmt eine Fabrik in Tatarstan die Fertigung von Langstreckendrohnen nach iranischem Vorbild auf.',
    wirkung: { raketen: 1 } },
  { id: 'munitionNordkorea', ab: '2023-08', name: 'Munition aus Nordkorea',
    text: 'Ab etwa August 2023 liefert Nordkorea Artilleriemunition in großer Menge an Russland.',
    wirkung: { angriff: 0.04, geldProzent: 4 } },
  { id: 'kriegshaushalt', ab: '2023-11', name: 'Kriegshaushalt',
    text: 'Ende 2023 beschließt Russland einen Rekordhaushalt mit stark erhöhten Militärausgaben für 2024.',
    wirkung: { geldProzent: 10 } },
  { id: 'energie2024', ab: '2024-03', name: 'Neue Welle gegen Kraftwerke',
    text: 'Im März 2024 beginnt eine neue, schwere Angriffswelle auf ukrainische Kraftwerke.',
    wirkung: { uaGeldProzent: -4 } },
  { id: 'glasfaser', ab: '2024-08', name: 'Störfeste Glasfaserdrohnen',
    text: 'Ab August 2024 setzt Russland Drohnen mit Glasfaserkabel ein, die sich kaum stören lassen, und bündelt seine besten Drohnenteams in einer Spezialeinheit.',
    wirkung: { drohnen: 1 } },
  { id: 'truppenNordkorea', ab: '2024-11', name: 'Soldaten aus Nordkorea',
    text: 'Ab Herbst 2024 kämpfen nordkoreanische Soldaten auf russischer Seite im Gebiet Kursk.',
    wirkung: { rekruten: 2 } },
  { id: 'drohnenmassen', ab: '2025-07', name: 'Drohnenangriffe in Massen',
    text: 'Im Sommer 2025 schickt Russland in einzelnen Nächten mehrere hundert Drohnen gleichzeitig.',
    wirkung: { raketen: 1 } }
];

// Russische Kriegsmoral (0–100) – alle Zahlen hier, gegner.js liest nur
const GEGNER_REGELN = {
  moralStart: 80,
  moralMin: 0,
  moralMax: 100,
  // Änderungen am Rundenende (Werte vor Skalierung)
  jeEroberung: 2,              // Russland erobert eine ukrainische Region
  jeBefreiung: -4,             // die Ukraine befreit eine Region
  jeFremdEroberung: -5,        // die Ukraine erobert eine Region auf russischem/belarussischem Gebiet
  jeAbgewehrt: -1,             // ein russischer Angriff scheitert
  abgewehrtMax: -3,            // höchstens so viel je Runde durch gescheiterte Angriffe
  jeUaFehlschlag: 1,           // ein ukrainischer Angriff scheitert
  uaFehlschlagMax: 2,
  kriegsdauerAbRunde: 7,       // ab dieser Runde zermürbt der lange Krieg
  kriegsdauerJeRunde: -1,
  sanktionenJeRunde: -1,       // solange Sanktionen wirken
  fernschlagJeEffekt: -1,      // je aktiver Wirkung gegen Russland in state.effekte (Fernschlag, Sabotage …)
  fernschlagMax: -1,
  erholungUnter: 55,           // ohne Gebietsverlust in dieser Runde erholt sich die Moral bis zu diesem Wert …
  erholungJeRunde: 1,          // … um so viel je Runde
  // Skalierung nach Schwierigkeit: wirkungFaktor für die Zeitlinie (gut für Russland), verlustFaktor für Moralverluste
  wirkungFaktor: { leicht: 0.7, normal: 1.0, schwer: 1.3 },
  verlustFaktor: { leicht: 1.25, normal: 1.0, schwer: 0.8 },
  // Folgen der Moral, von oben nach unten geprüft (erste Stufe mit moral >= ab)
  stufen: [
    { ab: 60, name: 'stabil',      einkommen: 1.00, kiSchwelle: 0.00 },
    { ab: 40, name: 'angespannt',  einkommen: 0.92, kiSchwelle: 0.08 },
    { ab: 20, name: 'brüchig',     einkommen: 0.84, kiSchwelle: 0.18 },
    { ab: 1,  name: 'am Ende',     einkommen: 0.75, kiSchwelle: 0.30 },
    { ab: 0,  name: 'zusammengebrochen', einkommen: 0.70, kiSchwelle: 99 }   // greift nicht mehr an
  ]
};
