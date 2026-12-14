// ===== DATEN: EREIGNISSE (16 Entscheidungen mit je 2 Optionen) =====
// Format: { id, titel, text, bedingung: null | function(s) -> bool (liest nur), optionen: [ { label, effekte: [...] } x 2 ] }
// Effekte: siehe BAUPLAN Abschnitt G (ereignisse.js). Jede Option hat einen Gewinn und einen Preis.

// Hilfen für Bedingungen (lesen nur, werfen nie)
function ert_haelt(s, regionId) {
  return !!(s && s.regionen && Object.prototype.hasOwnProperty.call(s.regionen, regionId) &&
    s.regionen[regionId] && s.regionen[regionId].kontrolle === 'ua');
}
function ert_wert(s, feld) {
  return (s && s.ua && typeof s.ua[feld] === 'number') ? s.ua[feld] : 0;
}
function ert_runde(s) {
  return (s && typeof s.runde === 'number') ? s.runde : 1;
}
// Kalendermonat (1–12) der laufenden Runde; Runde 1 liegt im Startmonat des Szenarios
function ert_monat(s) {
  let start = 2;
  if (s && typeof SZENARIEN !== 'undefined' && Array.isArray(SZENARIEN)) {
    for (const sz of SZENARIEN) {
      if (sz && sz.id === s.szenarioId && typeof sz.startMonat === 'number') start = sz.startMonat;
    }
  }
  return (((start - 1 + ert_runde(s) - 1) % 12) + 12) % 12 + 1;
}
function ert_monatIn(s, monate) {
  return monate.indexOf(ert_monat(s)) !== -1;
}

const EREIGNISSE = [
  {
    id: 'winter',
    titel: 'Wintereinbruch',
    text: 'Der Frost kommt früh, und Strom und Wärme werden in vielen Städten knapp. Brennstoff und Material reichen nicht für Wohnviertel und Front zugleich.',
    bedingung: function (s) { return ert_monatIn(s, [10, 11, 12, 1, 2]); },   // Oktober bis Februar
    optionen: [
      { label: 'Wärmestuben einrichten', effekte: [ { typ: 'ua', feld: 'geld', d: -20 }, { typ: 'ua', feld: 'moral', d: 4 } ] },
      { label: 'Vorräte zur Front', effekte: [ { typ: 'region', region: 'front', feld: 'befestigung', d: 1 }, { typ: 'ua', feld: 'moral', d: -4 } ] }
    ]
  },
  {
    id: 'hilfspaket',
    titel: 'Hilfspaket in der Schwebe',
    text: 'Ein großes Hilfspaket der Partner hängt seit Wochen in den Verhandlungen fest. Schneller ginge es, wenn du strenge Auflagen für die Verwendung annimmst.',
    bedingung: null,
    optionen: [
      { label: 'Auflagen annehmen', effekte: [ { typ: 'ua', feld: 'geld', d: 20 }, { typ: 'ua', feld: 'moral', d: -3 } ] },
      { label: 'Auf Zusage warten', effekte: [ { typ: 'ua', feld: 'unterstuetzung', d: 5 }, { typ: 'ua', feld: 'geld', d: -10 } ] }
    ]
  },
  {
    id: 'freiwillige',
    titel: 'Freiwillige melden sich',
    text: 'Vor den Meldestellen stehen viele Freiwillige an. Ausrüstung und Ausbilder reichen aber nicht für alle zugleich.',
    bedingung: function (s) { return ert_wert(s, 'moral') >= 40; },
    optionen: [
      { label: 'Alle sofort aufnehmen', effekte: [ { typ: 'ua', feld: 'rekruten', d: 7 }, { typ: 'ua', feld: 'moral', d: -3 } ] },
      { label: 'Gründlich ausbilden', effekte: [ { typ: 'ua', feld: 'rekruten', d: 4 }, { typ: 'ua', feld: 'moral', d: 3 }, { typ: 'ua', feld: 'geld', d: -15 } ] }
    ]
  },
  {
    id: 'getreide',
    titel: 'Getreideexporte über Odessa',
    text: 'In den Häfen von Odessa lagert Getreide, auf das viele Länder warten. Verkaufen bringt Geld und bindet Wachen an den Häfen, Verschenken bringt Ansehen bei den Partnern.',
    bedingung: function (s) { return ert_haelt(s, 'odessa'); },
    optionen: [
      { label: 'Mit Schutz verkaufen', effekte: [ { typ: 'ua', feld: 'geld', d: 20 }, { typ: 'ua', feld: 'rekruten', d: -4 } ] },
      { label: 'An Notleidende spenden', effekte: [ { typ: 'ua', feld: 'unterstuetzung', d: 6 }, { typ: 'ua', feld: 'geld', d: -10 } ] }
    ]
  },
  {
    id: 'spendenwelle',
    titel: 'Spendenwelle',
    text: 'In ganz Europa sammeln Menschen Geld und Hilfsgüter für die Ukraine. Du legst fest, wofür die Spenden vor allem verwendet werden.',
    bedingung: null,
    optionen: [
      { label: 'Ausrüstung kaufen', effekte: [ { typ: 'ua', feld: 'geld', d: 20 }, { typ: 'ua', feld: 'unterstuetzung', d: -3 } ] },
      { label: 'Zivile Hilfe verteilen', effekte: [ { typ: 'ua', feld: 'moral', d: 5 }, { typ: 'ua', feld: 'rekruten', d: -3 } ] }
    ]
  },
  {
    id: 'geberkonferenz',
    titel: 'Geberkonferenz',
    text: 'Die Partner laden zu einer Konferenz über weitere Hilfe ein. Du kannst um schnelles Geld bitten oder um feste Zusagen für die kommenden Jahre werben.',
    bedingung: function (s) { return ert_wert(s, 'unterstuetzung') >= 20; },
    optionen: [
      { label: 'Soforthilfe erbitten', effekte: [ { typ: 'ua', feld: 'geld', d: 25 }, { typ: 'ua', feld: 'unterstuetzung', d: -5 } ] },
      { label: 'Langfristige Zusagen sichern', effekte: [ { typ: 'ua', feld: 'unterstuetzung', d: 7 }, { typ: 'ua', feld: 'moral', d: -3 } ] }
    ]
  },
  {
    id: 'stromnetz',
    titel: 'Stromnetz beschädigt',
    text: 'Nach Angriffen auf Umspannwerke fällt in mehreren Regionen der Strom aus. Ersatzteile sind teuer und im eigenen Land kaum noch zu bekommen.',
    bedingung: null,
    optionen: [
      { label: 'Sofort reparieren', effekte: [ { typ: 'ua', feld: 'geld', d: -20 }, { typ: 'ua', feld: 'moral', d: 4 } ] },
      { label: 'Um Technik bitten', effekte: [ { typ: 'ua', feld: 'unterstuetzung', d: -5 }, { typ: 'ua', feld: 'moral', d: 3 } ] }
    ]
  },
  {
    id: 'fluechtlingshilfe',
    titel: 'Flüchtlingshilfe an der Westgrenze',
    text: 'An den Grenzübergängen im Westen warten viele Menschen auf Unterkunft und Weiterreise. Ihre Versorgung braucht Geld oder zusätzliche Helfer.',
    bedingung: function (s) { return ert_haelt(s, 'lwiw'); },
    optionen: [
      { label: 'Aufnahmezentren ausbauen', effekte: [ { typ: 'ua', feld: 'geld', d: -15 }, { typ: 'ua', feld: 'unterstuetzung', d: 6 } ] },
      { label: 'Helfer abstellen', effekte: [ { typ: 'ua', feld: 'rekruten', d: -4 }, { typ: 'ua', feld: 'moral', d: 4 } ] }
    ]
  },
  {
    id: 'bahnstrecken',
    titel: 'Reparatur von Bahnstrecken',
    text: 'Wichtige Bahnstrecken sind beschädigt, Nachschub und Güter kommen nur langsam voran. Die Bautrupps können zuerst die Strecken zur Front oder die Strecken für den Handel instand setzen.',
    bedingung: null,
    optionen: [
      { label: 'Nachschubstrecken zuerst', effekte: [ { typ: 'region', region: 'front', feld: 'befestigung', d: 1 }, { typ: 'ua', feld: 'geld', d: -10 } ] },
      { label: 'Handelsstrecken zuerst', effekte: [ { typ: 'ua', feld: 'geld', d: 15 }, { typ: 'ua', feld: 'moral', d: -3 } ] }
    ]
  },
  {
    id: 'ausbildung',
    titel: 'Ausbildung im Ausland',
    text: 'Partnerländer bieten an, ukrainische Soldaten an modernem Gerät auszubilden. Wer zur Ausbildung fährt, fehlt für einige Zeit im eigenen Land.',
    bedingung: function (s) { return ert_wert(s, 'unterstuetzung') >= 25; },
    optionen: [
      { label: 'Ganzen Verband schicken', effekte: [ { typ: 'einheit', einheitTyp: 'art', staerke: 5, region: 'west' }, { typ: 'ua', feld: 'rekruten', d: -5 }, { typ: 'ua', feld: 'unterstuetzung', d: -3 } ] },
      { label: 'Nur Ausbilder schicken', effekte: [ { typ: 'ua', feld: 'unterstuetzung', d: 4 }, { typ: 'ua', feld: 'rekruten', d: -3 } ] }
    ]
  },
  {
    id: 'drohnen',
    titel: 'Drohnenwerkstätten',
    text: 'Kleine Werkstätten im ganzen Land bauen Aufklärungsdrohnen für die Armee. Mit mehr Geld oder mehr Fachleuten könnten sie deutlich mehr liefern.',
    bedingung: null,
    optionen: [
      { label: 'Werkstätten bezahlen', effekte: [ { typ: 'ua', feld: 'geld', d: -15 }, { typ: 'ru', feld: 'geld', d: -20 }, { typ: 'ua', feld: 'moral', d: 3 } ] },
      { label: 'Fachleute freistellen', effekte: [ { typ: 'ua', feld: 'rekruten', d: -3 }, { typ: 'region', region: 'front', feld: 'befestigung', d: 1 } ] }
    ]
  },
  {
    id: 'korruption',
    titel: 'Korruptionsskandal bei der Beschaffung',
    text: 'Prüfer entdecken überhöhte Preise bei Einkäufen für die Armee. Partner und Bevölkerung erwarten eine Antwort.',
    bedingung: null,
    optionen: [
      { label: 'Öffentlich aufklären', effekte: [ { typ: 'ua', feld: 'unterstuetzung', d: 5 }, { typ: 'ua', feld: 'moral', d: -4 } ] },
      { label: 'Still zurückfordern', effekte: [ { typ: 'ua', feld: 'geld', d: 15 }, { typ: 'ua', feld: 'unterstuetzung', d: -5 } ] }
    ]
  },
  {
    id: 'rotation',
    titel: 'Erschöpfung an der Front',
    text: 'Viele Verbände stehen seit Monaten ohne Pause im Einsatz. Die Kommandeure bitten um Ablösung oder wenigstens um ein Zeichen der Anerkennung.',
    bedingung: function (s) { return ert_runde(s) >= 5; },
    optionen: [
      { label: 'Truppen ablösen', effekte: [ { typ: 'ua', feld: 'rekruten', d: -6 }, { typ: 'ua', feld: 'moral', d: 5 } ] },
      { label: 'Prämien zahlen', effekte: [ { typ: 'ua', feld: 'geld', d: -15 }, { typ: 'ua', feld: 'moral', d: 4 } ] }
    ]
  },
  {
    id: 'partner_zoegern',
    titel: 'Partner zögern',
    text: 'In mehreren Partnerländern wächst der Streit über die Kosten der Hilfe. Erste Zusagen werden verschoben.',
    bedingung: function (s) { return ert_runde(s) >= 6; },
    optionen: [
      { label: 'Delegation entsenden', effekte: [ { typ: 'ua', feld: 'geld', d: -15 }, { typ: 'ua', feld: 'unterstuetzung', d: 4 } ] },
      { label: 'Eigene Stärke betonen', effekte: [ { typ: 'ua', feld: 'moral', d: 3 }, { typ: 'ua', feld: 'unterstuetzung', d: -5 } ] }
    ]
  },
  {
    id: 'ernte',
    titel: 'Erntezeit',
    text: 'Die Felder sind reif, doch es fehlen Arbeitskräfte und Treibstoff. Eine gute Ernte füllt die Kasse und die Vorratslager.',
    bedingung: function (s) { return ert_monatIn(s, [7, 8, 9, 10]); },   // Juli bis Oktober
    optionen: [
      { label: 'Erntehelfer freistellen', effekte: [ { typ: 'ua', feld: 'geld', d: 25 }, { typ: 'ua', feld: 'rekruten', d: -5 } ] },
      { label: 'Treibstoff zuteilen', effekte: [ { typ: 'ua', feld: 'moral', d: 5 }, { typ: 'ua', feld: 'geld', d: -10 } ] }
    ]
  },
  {
    id: 'cyberangriff',
    titel: 'Cyberangriff auf Behörden',
    text: 'Unbekannte legen die Rechner mehrerer Behörden lahm. Die Fachleute können zuerst die Auszahlungen an die Bevölkerung oder das Meldewesen der Armee wiederherstellen.',
    bedingung: null,
    optionen: [
      { label: 'Auszahlungen zuerst', effekte: [ { typ: 'ua', feld: 'moral', d: 3 }, { typ: 'ua', feld: 'rekruten', d: -4 } ] },
      { label: 'Meldewesen zuerst', effekte: [ { typ: 'ua', feld: 'rekruten', d: 4 }, { typ: 'ua', feld: 'moral', d: -3 } ] }
    ]
  }
];
