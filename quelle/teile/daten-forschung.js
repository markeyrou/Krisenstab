// ===== DATEN: FORSCHUNG (Agent forschung) =====
// Zahlen der Forschung an einer Stelle. „fruehestens“ = Monat, ab dem die Technik in der Realität
// in großem Umfang eingesetzt wurde (Belege: pruefung/forschung/QUELLEN.md); vorher ist sie gesperrt.
const fo_REGELN = {
  GRUNDPUNKTE: 2,              // Forschungspunkte je Runde
  FABRIKEN_JE_PUNKT: 2,        // +1 Punkt je 2 gebaute Fabriken in eigenen Regionen
  UNTERSTUETZUNG_AB: 60,       // ab dieser Unterstützung des Westens …
  UNTERSTUETZUNG_BONUS: 1,     // … +1 Punkt
  DROHNEN_MALUS: 0.06,         // je Drohnenstufe des Verteidigers: Angriff von Panzern −6 %
  EW_TEILER: 0.5,              // elektronische Kampfführung des Angreifers halbiert den Malus
  MALUS_MAX: 0.6,              // Panzer verlieren höchstens 60 % ihres Angriffs
  RU_EW_IMMER: true,           // Russland setzte von Beginn an umfangreich Störsender ein
  ABFANG_MAX: 95               // Abfangchance wird durch Forschung nie über 95 % gehoben
};

// wirkung-Schlüssel (alle optional):
//   angriff / verteidigung : Faktor für ukrainische Angriffe bzw. Verteidigung
//   artillerie             : Faktor nur für den Artillerie-Anteil ukrainischer Angriffe
//   abfang                 : + Prozentpunkte Abfangchance gegen Raketen und Drohnen
//   geld                   : Faktor auf das ukrainische Geld-Einkommen
//   ruGeld                 : Faktor auf das russische Geld-Einkommen
//   ruAngriff              : Faktor auf russische Angriffe (gestörter Nachschub)
//   auffuellen             : Faktor auf die Geldkosten des Auffüllens
//   punkte                 : + Forschungspunkte je Runde
//   ew                     : eigene Panzer leiden nur halb unter feindlichen Drohnen
//   schaltetFrei           : Freischaltung für andere Module, z. B. 'op:fernschlag'
const TECHS = [
  // ---------- Zweig Drohnen (jede fertige Technik = +1 Drohnenstufe) ----------
  { id: 'aufklaerungsdrohnen', name: 'Aufklärungsdrohnen', zweig: 'drohnen', kosten: 4, voraus: [], fruehestens: '2014-05',
    text: 'Kleine Drohnen zeigen, wo der Gegner steht. Seit 2014 von Freiwilligen gebaut.',
    wirkung: { angriff: 1.05, verteidigung: 1.05 } },
  { id: 'fpv', name: 'FPV-Drohnen', zweig: 'drohnen', kosten: 7, voraus: ['aufklaerungsdrohnen'], fruehestens: '2023-03',
    text: 'Günstige, schnelle Drohnen an der Front. Ab 2023 in großer Zahl im Einsatz.',
    wirkung: { verteidigung: 1.08 } },
  { id: 'seedrohnen', name: 'Seedrohnen', zweig: 'drohnen', kosten: 7, voraus: ['aufklaerungsdrohnen'], fruehestens: '2022-10',
    text: 'Unbemannte Boote drängen die Schwarzmeerflotte zurück. Der Seehandel wird sicherer.',
    wirkung: { geld: 1.08, schaltetFrei: 'op:seedrohnen' } },
  { id: 'langstreckendrohnen', name: 'Langstreckendrohnen', zweig: 'drohnen', kosten: 9, voraus: ['aufklaerungsdrohnen'], fruehestens: '2023-05',
    text: 'Drohnen mit großer Reichweite treffen Ziele tief im Hinterland des Gegners.',
    wirkung: { ruGeld: 0.95, schaltetFrei: 'op:fernschlag' } },
  { id: 'mittelstreckendrohnen', name: 'Mittelstreckendrohnen', zweig: 'drohnen', kosten: 9, voraus: ['fpv'], fruehestens: '2026-03',
    text: 'Drohnen treffen den Nachschub einige Dutzend Kilometer hinter der Front.',
    wirkung: { ruAngriff: 0.93, schaltetFrei: 'op:nachschub' } },
  { id: 'glasfaserdrohnen', name: 'Glasfaserdrohnen', zweig: 'drohnen', kosten: 9, voraus: ['fpv'], fruehestens: '2025-01',
    text: 'Über ein dünnes Kabel gesteuert – Störsender wirken nicht mehr.',
    wirkung: { angriff: 1.08, verteidigung: 1.04 } },
  { id: 'abfangdrohnen', name: 'Abfangdrohnen', zweig: 'drohnen', kosten: 9, voraus: ['fpv'], fruehestens: '2025-06',
    text: 'Eigene Drohnen jagen anfliegende Angriffsdrohnen. Günstiger als Abwehrraketen.',
    wirkung: { abfang: 15 } },

  // ---------- Zweig Abwehr ----------
  { id: 'lagebild', name: 'Digitales Lagebild', zweig: 'abwehr', kosten: 5, voraus: [], fruehestens: '2022-02',
    text: 'Alle Meldungen laufen auf einer gemeinsamen Karte zusammen. Schnellere Entscheidungen.',
    wirkung: { angriff: 1.05, verteidigung: 1.05 } },
  { id: 'feuergruppen', name: 'Mobile Feuergruppen', zweig: 'abwehr', kosten: 5, voraus: [], fruehestens: '2022-10',
    text: 'Kleine Trupps auf Fahrzeugen schützen Städte vor anfliegenden Drohnen.',
    wirkung: { abfang: 10 } },
  { id: 'eloka', name: 'Elektronische Kampfführung', zweig: 'abwehr', kosten: 7, voraus: ['lagebild'], fruehestens: '2023-01',
    text: 'Störsender schützen die eigenen Panzer: feindliche Drohnen wirken nur noch halb.',
    wirkung: { ew: true } },
  { id: 'westintegration', name: 'Einbindung westlicher Systeme', zweig: 'abwehr', kosten: 8, voraus: ['feuergruppen'], fruehestens: '2022-10',
    text: 'Westliche Flugabwehr wird in die eigene Luftverteidigung eingebunden.',
    wirkung: { abfang: 10 } },

  // ---------- Zweig Industrie ----------
  { id: 'reparaturwerke', name: 'Reparaturwerke', zweig: 'industrie', kosten: 5, voraus: [], fruehestens: '2014-04',
    text: 'Beschädigtes Gerät wird schnell instand gesetzt. Auffüllen kostet weniger Geld.',
    wirkung: { auffuellen: 0.75 } },
  { id: 'drohnenserie', name: 'Drohnen in Serie', zweig: 'industrie', kosten: 6, voraus: [], fruehestens: '2022-07',
    text: 'Spenden und Werkstätten bauen Drohnen in großer Zahl. Forschung +1 je Runde.',
    wirkung: { punkte: 1 } },
  { id: 'munition', name: 'Munitionsfertigung', zweig: 'industrie', kosten: 7, voraus: ['reparaturwerke'], fruehestens: '2023-06',
    text: 'Eigene Granatenfertigung im Land. Artillerie greift stärker an.',
    wirkung: { artillerie: 1.15 } },
  { id: 'eigene_raketen', name: 'Eigene Raketen', zweig: 'industrie', kosten: 9, voraus: ['drohnenserie'], fruehestens: '2022-04',
    text: 'Im Land entwickelte Marschflugkörper. Stärkere Angriffe, neue Fernschläge.',
    wirkung: { angriff: 1.05, schaltetFrei: 'op:fernschlag' } }
];

const fo_ZWEIGE = [
  { id: 'drohnen', name: 'Drohnen', text: 'Jede Drohnen-Technik schwächt angreifende feindliche Panzer.' },
  { id: 'abwehr', name: 'Abwehr', text: 'Schutz vor Raketen und Drohnen, bessere Führung.' },
  { id: 'industrie', name: 'Industrie', text: 'Günstiger auffüllen, mehr Forschung, eigene Waffen.' }
];
