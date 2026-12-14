// ===== DATEN: KAMPAGNE 2014 → 2022 (Agent kampagne) =====
// Zahlen für die Fortsetzung nach „Donbass 2014“ und die Entscheidungen der Zwischenjahre 2015–2021.
// Wirkung (je Option, alles einmalig beim Start 2022, außer einkommenProzent):
//   geld, rekruten, moral, unterstuetzung, geheimPunkte, forschungPunkte, ruGeld  – Zahlen (+/−)
//   befestigung:{regionId:d}, flugabwehr:{regionId:d}, fabriken:{regionId:d}
//   erfahrung:{regionId|'alle':d}, staerke:{regionId|'alle':d}   – für ukrainische Einheiten
//   einheiten:[{typ, name, staerke, erfahrung, region}]            – neue ukrainische Einheiten
//   einkommenProzent: n                                             – Geld-Einkommen der Ukraine +n % für die ganze Partie
// Historischer Hintergrund und Quellen: pruefung/kampagne/QUELLEN.md

const KAMPAGNE = {
  bis: '2026-12',                 // letzter Monat der langen Fassung „Invasion 2022 – bis heute“
  lang: { id: 'invasion2022voll', basis: 'invasion2022', name: 'Invasion 2022 – bis heute',
    kurz: 'Der lange Krieg: von Februar 2022 bis heute.',
    zusatz: ' Lange Fassung: Die Partie läuft Monat für Monat bis in die Gegenwart.' },
  start2014: 'donbass2014',
  ruecklageAnteil: 0.5,           // Anteil des übrigen Geldes von 2014, der als Startgeld 2022 mitkommt …
  ruecklageMax: 40,               // … höchstens so viel
  gefechteFuerErfahrung: 3,       // ab so vielen gewonnenen Gefechten 2014: Donbass-Verbände Erfahrung +1
  ostRegion: 'donezk',            // hier stehen 2022 die Verbände, die 2014 gekämpft haben
  waffenruheSchwelle: 0.6,        // Waffenruhe (verlauf): Angriffsschwelle der KI um so viel höher
  sperrFaktor: 0.25,              // Rückfall, falls ein Angriff ins Sperrgebiet doch zugelassen wird
  // Folgen des Ergebnisses 2014 (Schlüssel = Stufe aus den Siegstufen von donbass2014)
  ergebnis: {
    grosserSieg:   { text: 'Donbass 2014 befreit', wirkung: { moral: 6, unterstuetzung: 4, befestigung: { donezk: 1 }, erfahrung: { donezk: 1 } } },
    standgehalten: { text: 'Donezk 2014 zurückgewonnen', wirkung: { moral: 3, befestigung: { donezk: 1 } } },
    schwer:        { text: 'Lehren aus 2014: Der Donbass blieb umkämpft', wirkung: { rekruten: 10, befestigung: { charkiw: 1 } } },
    verloren:      { text: 'Lehren aus der Niederlage 2014', wirkung: { rekruten: 10 } },
    moral:         { text: 'Lehren aus der Niederlage 2014', wirkung: { rekruten: 10 } },
    hauptstadt:    { text: 'Lehren aus der Niederlage 2014', wirkung: { rekruten: 10 } }
  }
};

// Sieben Entscheidungen der Jahre 2015–2021, je 2 Optionen mit Gewinn und Preis
const ZWISCHENJAHRE = [
  {
    id: 'armee', jahr: 2015, titel: 'Armeereform',
    text: 'Die Armee hat 2014 schwere Mängel gezeigt. Soll sie nach westlichem Vorbild umgebaut werden, mit Unteroffizieren und gemeinsamen Übungen, oder schnell größer werden?',
    optionen: [
      { label: 'Ausbildung nach westlichem Vorbild', text: 'Alle Verbände Erfahrung +1.', wirkung: { erfahrung: { alle: 1 } } },
      { label: 'Mehr Verbände aufstellen', text: 'Zwei neue Infanterie-Verbände (Stärke 5) in Charkiw und Saporischschja.',
        wirkung: { einheiten: [
          { typ: 'inf', name: 'Reservebrigade Ost', staerke: 5, erfahrung: 0, region: 'charkiw' },
          { typ: 'inf', name: 'Reservebrigade Süd', staerke: 5, erfahrung: 0, region: 'saporischschja' } ] } }
    ]
  },
  {
    id: 'osten', jahr: 2016, titel: 'Stellungen im Osten',
    text: 'Entlang der Kontaktlinie im Donbass stehen sich die Seiten gegenüber. Wohin fließt das Geld für Stellungen?',
    optionen: [
      { label: 'Donbass-Linie ausbauen', text: 'Befestigung Donezk +1 und Charkiw +1.', wirkung: { befestigung: { donezk: 1, charkiw: 1 } } },
      { label: 'Norden und Süden sichern', text: 'Befestigung Tschernihiw +1, Cherson +1 und Kyjiw +1.', wirkung: { befestigung: { tschernihiw: 1, cherson: 1, kyjiw: 1 } } }
    ]
  },
  {
    id: 'ruestung', jahr: 2017, titel: 'Rüstungsindustrie',
    text: 'Die eigenen Rüstungsbetriebe stammen aus Sowjetzeiten. Sollen sie neue Waffen entwickeln oder vor allem mehr fertigen?',
    optionen: [
      { label: 'Eigene Waffen entwickeln', text: 'Forschung +12 Punkte, eine Artillerie-Einheit (Stärke 5) in Dnipro.',
        wirkung: { forschungPunkte: 12, einheiten: [ { typ: 'art', name: 'Raketenartilleriebrigade', staerke: 5, erfahrung: 0, region: 'dnipro' } ] } },
      { label: 'Werke modernisieren', text: 'Je eine Fabrik in Charkiw und Dnipro.', wirkung: { fabriken: { charkiw: 1, dnipro: 1 } } }
    ]
  },
  {
    id: 'geheimdienst', jahr: 2018, titel: 'Geheimdienst',
    text: 'Fremde Netzwerke im eigenen Land und fehlender Überblick an der Grenze: Was hat Vorrang?',
    optionen: [
      { label: 'Aufklärung ausbauen', text: 'Geheimdienst +8 Punkte zum Start.', wirkung: { geheimPunkte: 8 } },
      { label: 'Spionageabwehr stärken', text: 'Russlands Startgeld −20, Moral +2.', wirkung: { ruGeld: -20, moral: 2 } }
    ]
  },
  {
    id: 'westen', jahr: 2019, titel: 'Westbindung',
    text: 'Der Kurs auf EU und NATO wird in der Verfassung verankert. Wie eng wird die Zusammenarbeit?',
    optionen: [
      { label: 'Ausbildungsmissionen und Übungen', text: 'Unterstützung des Westens +8.', wirkung: { unterstuetzung: 8 } },
      { label: 'Haushalt zuerst', text: '+40 Geld zum Start, Unterstützung −2.', wirkung: { geld: 40, unterstuetzung: -2 } }
    ]
  },
  {
    id: 'reserve', jahr: 2021, titel: 'Reserve und Territorialverteidigung',
    text: 'Ein neues Gesetz soll Reservisten in jeder Region organisieren. Oder bleibt das Geld bei der Berufsarmee?',
    optionen: [
      { label: 'Territorialverteidigung aufbauen', text: '+15 Rekruten, ein Infanterie-Verband (Stärke 5) in Kyjiw.',
        wirkung: { rekruten: 15, einheiten: [ { typ: 'inf', name: 'Territorialverteidigung Kyjiw', staerke: 5, erfahrung: 0, region: 'kyjiw' } ] } },
      { label: 'Berufsarmee stärken', text: 'Alle Verbände Stärke +1.', wirkung: { staerke: { alle: 1 } } }
    ]
  },
  {
    id: 'energie', jahr: 2021, titel: 'Energieversorgung',
    text: 'Das Stromnetz hängt noch am russischen Verbund. Anschluss an das europäische Netz vorbereiten oder Kraftwerke schützen?',
    optionen: [
      { label: 'Anschluss an Europa vorbereiten', text: 'Geld-Einkommen +5 % für die ganze Partie, Unterstützung +3.', wirkung: { einkommenProzent: 5, unterstuetzung: 3 } },
      { label: 'Kraftwerke schützen', text: 'Flugabwehr in Kyjiw und Dnipro +1.', wirkung: { flugabwehr: { kyjiw: 1, dnipro: 1 } } }
    ]
  }
];
