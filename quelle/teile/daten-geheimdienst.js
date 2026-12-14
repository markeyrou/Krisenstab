// ===== DATEN: GEHEIMDIENST UND FERNSCHLÄGE (Agent geheimdienst) =====
// Reine Spielmechanik auf Kartenebene. Ziele sind Kategorien in einer Region, nie reale Anlagen.
// symbol = Name aus SYMBOLE (symbole.js).
// Quellen der historischen Eckdaten: pruefung/geheimdienst/QUELLEN.md

// Zahlen des Moduls
const gd_REGELN = {
  PUNKTE_JE_RUNDE: 2,        // Grundwert Geheimdienstpunkte je Runde
  PUNKTE_BONUS_MAX: 2,       // höchstens so viel zusätzlich je Runde (PUNKTE_TECHS, Wirkung geheimPunkte anderer Module)
  PUNKTE_MAX: 8,             // ansparbar bis
  PUNKTE_START: 2,           // Startguthaben
  OPS_JE_RUNDE: 2,           // höchstens 2 Operationen je Runde
  CHANCE_MIN: 5, CHANCE_MAX: 95,
  EINKOMMEN_FAKTOR_MIN: 0.75, // Untergrenze aller Einkommensfaktoren zusammen (kein Effekt-Stapel entscheidet das Spiel)
  GEFECHT_FAKTOR_MIN: 0.75,   // Untergrenze aller Gefechtsfaktoren aus Effekten zusammen
  VERLAUF_MAX: 60,
  PUNKTE_TECHS: ['aufklaerungsdrohnen']   // diese Technologien geben +1 Geheimdienstpunkt je Runde
};
// Freischaltung: braucht = Technologie-id; zusätzlich gilt jede fertige Technologie bzw. jedes gelieferte System,
// dessen wirkung.schaltetFrei einen Schlüssel aus freiDurch oder 'op:<id>' enthält (Schlüssel aus forschung/westhilfe).

// Arten zeitlich begrenzter Effekte in state.effekte (jedes Modul darf eintragen; geheimdienst.js zählt herunter und wendet an):
//  'geld' | 'rekruten'  seite, wert = Faktor auf das Einkommen dieser Seite
//  'angriffAus'         seite = betroffene Seite, ziel = Region, wert = Faktor auf Angriffe AUS dieser Region
//  'verteidigungIn'     seite = betroffene Seite, ziel = Region, wert = Faktor auf die Verteidigung IN dieser Region
//  'angriff' | 'verteidigung'  seite, ziel null, wert = Faktor landesweit
//  'raketen'            seite 'ru', wert = Summand auf die Zahl der Luftangriffe je Runde
//  'abfang'             seite 'ua', wert = Summand in Prozentpunkten auf die Abfangchance
//  'kiSchwelle'         seite 'ru', wert = Summand auf die Angriffsschwelle der KI (größer = vorsichtiger)
//  'geheimChance'       seite 'ua', wert = Summand in Prozentpunkten auf die Erfolgschance eigener Operationen
// rest = verbleibende Rundenenden. Ein Effekt mit rest 2 wirkt im laufenden und im nächsten Gegnerzug.

// Bedingungen für Nebenwirkungen: nurRussischerBoden = nur wenn die Zielregion zu Russland gehört (Land 'ru');
// bis = 'JJJJ-MM': gilt nur bis einschließlich dieses Monats (danach entfällt die Nebenwirkung).
// Hintergrund: Bis Mai 2024 drängten Partner auf Zurückhaltung bei Schlägen auf russischem Gebiet; Ende Mai 2024 erste Freigaben.

const OPERATIONEN = [
  {
    id: 'aufklaerung', name: 'Aufklärung', symbol: 'zoom_plus', punkte: 1, ziel: 'front', braucht: null, chance: 90,
    text: 'Späht eine russisch gehaltene Region an der Front aus: Stärke der Truppen und wahrscheinliche Stoßrichtung werden 3 Runden lang sichtbar.',
    wirkung: { aufklaerung: 3 },
    nebenwirkung: {}
  },
  {
    id: 'partisanen', name: 'Widerstand im besetzten Gebiet', symbol: 'stern', punkte: 2, ziel: 'besetzt', braucht: null, chance: 65,
    text: 'Unterstützt den Widerstand in einer besetzten Region. Er stört Nachschub und meldet Truppenbewegungen.',
    wirkung: { effekte: [ { art: 'verteidigungIn', seite: 'ru', wert: 0.88, rest: 2 } ], aufklaerung: 2 },
    nebenwirkung: {}
  },
  {
    id: 'sabotage_bahn', name: 'Sabotage an der Bahn', symbol: 'bewegen', punkte: 2, ziel: 'ruRegion', braucht: null, chance: 60,
    text: 'Stört den Bahnnachschub in einer russisch kontrollierten Region. Angriffe von dort sind schwächer, Russland erhält weniger Rekruten an die Front.',
    wirkung: { effekte: [ { art: 'angriffAus', seite: 'ru', wert: 0.88, rest: 2 }, { art: 'rekruten', seite: 'ru', wert: 0.9, rest: 2 } ] },
    nebenwirkung: {}
  },
  {
    id: 'schlag_nachschub', name: 'Schlag auf Nachschublager', symbol: 'angreifen', punkte: 3, ziel: 'front', chance: 75,
    braucht: 'mittelstreckendrohnen', freiDurch: ['op:nachschub'],
    brauchtText: 'Mittelstreckendrohnen (Forschung) oder HIMARS (Partner)',
    text: 'Trifft Munitions- und Treibstofflager hinter der Front. Die Truppen dort greifen schwächer an und verteidigen schwächer.',
    wirkung: { effekte: [ { art: 'angriffAus', seite: 'ru', wert: 0.85, rest: 2 }, { art: 'verteidigungIn', seite: 'ru', wert: 0.9, rest: 2 } ] },
    nebenwirkung: {}
  },
  {
    id: 'fernschlag_raffinerie', name: 'Fernschlag: Raffinerie oder Treibstofflager', symbol: 'fabrik', punkte: 4, ziel: 'ruRegion', chance: 60,
    braucht: 'langstreckendrohnen', freiDurch: ['op:fernschlag', 'op:treibstoff'],
    brauchtText: 'Langstreckendrohnen oder Eigene Raketen (Forschung) oder Storm Shadow / SCALP (Partner)',
    text: 'Fernschlag auf eine Raffinerie oder ein Treibstofflager in einer russisch kontrollierten Region: Russlands Geldeinkommen sinkt für 3 Runden um 10 %.',
    wirkung: { effekte: [ { art: 'geld', seite: 'ru', wert: 0.9, rest: 3 } ], ruMoral: -2 },
    nebenwirkung: { nurRussischerBoden: true, bis: '2024-05', unterstuetzung: -3, text: 'Partner mahnen zur Zurückhaltung: Unterstützung −3.' }
  },
  {
    id: 'fernschlag_flugplatz', name: 'Fernschlag: Flugplatz', symbol: 'rakete', punkte: 4, ziel: 'ruRegion', chance: 55,
    braucht: 'langstreckendrohnen', freiDurch: ['op:fernschlag', 'op:flugplatz'],
    brauchtText: 'Langstreckendrohnen oder Eigene Raketen (Forschung) oder ATACMS (Partner)',
    text: 'Fernschlag auf einen Flugplatz: 2 Runden lang ein russischer Luftangriff weniger je Runde.',
    wirkung: { effekte: [ { art: 'raketen', seite: 'ru', wert: -1, rest: 2 } ], ruMoral: -2 },
    nebenwirkung: { nurRussischerBoden: true, bis: '2024-05', unterstuetzung: -3, text: 'Partner mahnen zur Zurückhaltung: Unterstützung −3.' }
  },
  {
    id: 'seedrohnen', name: 'Schlag auf Flottenstützpunkt', symbol: 'warnung', punkte: 3, ziel: 'ruRegion', nurIn: ['krim', 'krasnodar'], chance: 60,
    braucht: 'seedrohnen', freiDurch: ['op:seedrohnen', 'op:flottenstuetzpunkt'],
    brauchtText: 'Seedrohnen (Forschung) oder Storm Shadow / SCALP (Partner)',
    text: 'Seedrohnen oder Marschflugkörper treffen einen Flottenstützpunkt. Die Flotte zieht sich zurück: weniger Luftangriffe von See und sicherere Häfen für den Handel.',
    wirkung: { effekte: [ { art: 'raketen', seite: 'ru', wert: -1, rest: 2 }, { art: 'geld', seite: 'ua', wert: 1.1, rest: 3 } ], ruMoral: -3 },
    nebenwirkung: {}
  },
  {
    id: 'spionageabwehr', name: 'Spionageabwehr', symbol: 'befestigung', punkte: 2, ziel: 'keins', braucht: null, chance: 85,
    text: 'Enttarnt gegnerische Beobachter im Hinterland. 3 Runden lang: Abfangchance +10 Prozentpunkte und eigene Operationen +10 Prozentpunkte Erfolgschance.',
    wirkung: { effekte: [ { art: 'abfang', seite: 'ua', wert: 10, rest: 3 }, { art: 'geheimChance', seite: 'ua', wert: 10, rest: 3 } ] },
    nebenwirkung: {}
  },
  {
    id: 'information', name: 'Informationskampagne', symbol: 'diplomatie', punkte: 2, ziel: 'keins', braucht: null, chance: 80,
    text: 'Sachliche Lagebilder für Partner und Öffentlichkeit. Unterstützung des Westens +3, russische Kriegsmoral −3.',
    wirkung: { unterstuetzung: 3, ruMoral: -3 },
    nebenwirkung: {}
  }
];

// Kurze Beschreibung der Zielarten für die Anzeige
const gd_ZIELARTEN = {
  keins: 'Kein Ziel nötig',
  front: 'Russisch gehaltene Region an der Front',
  besetzt: 'Besetzte ukrainische Region',
  ruRegion: 'Russisch kontrollierte Region'
};
