// ===== SZENARIO: Donbass 2014 (Agent kampagne) =====
// April 2014 bis Februar 2015, 11 Runden. Stark vereinfacht auf Regionsebene; Quellen: pruefung/kampagne/QUELLEN.md
// Zusatzfelder: sperrgebiet (für die Ukraine nicht angreifbar), regelAb (abweichende Zahlen, ausgewertet in kampagne.js),
// verlauf (feste Wendepunkte nach Monat, ausgewertet in kampagne.js).
SZENARIEN.push({
  id: 'donbass2014', name: 'Donbass 2014', kurz: 'Halte den Osten. Befestige und haushalte klug.',
  beschreibung: 'April 2014: Die Krim ist von Russland besetzt, in Donezk und Luhansk übernehmen bewaffnete Gruppen mit verdeckter russischer Unterstützung die Kontrolle. Deine Armee ist klein und schlecht ausgerüstet, die Partner zögern noch. Sammle Kräfte, hol Donezk zurück und halte es, wenn Russland offen eingreift. Gekämpft wird nur im Donbass: Krim, Belarus und das russische Kernland sind Sperrgebiet. Stark vereinfacht: In Wirklichkeit verlief die Front mitten durch beide Gebiete. Truppen und Zahlen sind Spielwerte.',
  startText: 'April 2014. In Donezk und Luhansk haben bewaffnete Gruppen Städte und Verwaltungsgebäude besetzt. Deine Verbände sind schwach und das Geld ist knapp. Sammle Kräfte an der Grenze des Donbass, setze jedes Geld mit Bedacht ein und baue Stellungen aus.',
  rundenMax: 11, startJahr: 2014, startMonat: 4,
  start: { ua: { geld: 45, rekruten: 10, moral: 60, unterstuetzung: 12 }, ru: { geld: 20, rekruten: 4 } },
  // Krim besetzt, Donezk und Luhansk von bewaffneten Gruppen gehalten; russische Grenzregionen; Belarus nur als Sperrgebiet
  kontrolleRu: ['krim', 'donezk', 'luhansk', 'brjansk', 'kursk', 'belgorod', 'woronesch', 'rostow', 'krasnodar', 'brest', 'homel'],
  // Für die Ukraine nicht angreifbar: 2014 wurde nur im Donbass gekämpft
  sperrgebiet: ['krim', 'brjansk', 'kursk', 'belgorod', 'woronesch', 'rostow', 'krasnodar', 'brest', 'homel'],
  befestigung: { donezk: 1, luhansk: 2 },
  regelAb: {
    raketen: 0,                  // 2014 keine Raketenkampagne
    ruGeldFaktor: 0.8,           // verdeckte Unterstützung statt offenem Krieg
    ruRekrutenFaktor: 0.8,
    befestigenGeld: 10,          // Stellungsbau billiger: das Szenario lehrt Befestigen
    kampfgebiet: ['donezk', 'luhansk'],
    angriffAusserhalb: 0.5,      // russische Angriffe außerhalb des Kampfgebiets nur halb so stark
    kiSchwelleFaktor: 0.75,      // fix-kern: Russland greift im Donbass schon bei kleinerer Überlegenheit an …
    kiZangeFaktor: 0.55,         // … und nutzt Zangenangriffe aus Luhansk und Rostow früher …
    kiZangeMax: 8                // … mit bis zu 8 Einheiten (sonst blieb der Gegner hier untätig)
  },
  einheiten: [
    // --- Ukraine: 11 schwache Verbände rund um den Donbass ---
    { seite: 'ua', typ: 'inf', name: '95. Brigade', staerke: 5, erfahrung: 0, region: 'charkiw' },
    { seite: 'ua', typ: 'art', name: 'Artillerieverband Ost', staerke: 4, erfahrung: 0, region: 'charkiw' },
    { seite: 'ua', typ: 'inf', name: 'Nationalgarde Charkiw', staerke: 3, erfahrung: 0, region: 'charkiw' },
    { seite: 'ua', typ: 'inf', name: '93. Brigade', staerke: 5, erfahrung: 0, region: 'dnipro' },
    { seite: 'ua', typ: 'pz', name: '17. Panzerbrigade', staerke: 4, erfahrung: 0, region: 'dnipro' },
    { seite: 'ua', typ: 'inf', name: '25. Brigade', staerke: 4, erfahrung: 0, region: 'dnipro' },
    { seite: 'ua', typ: 'inf', name: 'Territorialbataillon Saporischschja', staerke: 4, erfahrung: 0, region: 'saporischschja' },
    { seite: 'ua', typ: 'inf', name: 'Grenzschutz Süd', staerke: 3, erfahrung: 0, region: 'cherson' },
    { seite: 'ua', typ: 'inf', name: 'Territorialbataillon Poltawa', staerke: 4, erfahrung: 0, region: 'poltawa' },
    { seite: 'ua', typ: 'inf', name: 'Nationalgarde Kyjiw', staerke: 4, erfahrung: 0, region: 'kyjiw' },
    { seite: 'ua', typ: 'inf', name: '28. Brigade', staerke: 4, erfahrung: 0, region: 'odessa' },
    // --- Russische Seite: verdeckt unterstützte Kräfte im Donbass, Sicherung an der Grenze ---
    { seite: 'ru', typ: 'inf', name: 'Bewaffnete Gruppen Donezk', staerke: 5, erfahrung: 0, region: 'donezk' },
    { seite: 'ru', typ: 'inf', name: 'Freischärler aus Russland', staerke: 3, erfahrung: 0, region: 'donezk' },
    { seite: 'ru', typ: 'art', name: 'Verdeckte Artillerie Donezk', staerke: 4, erfahrung: 0, region: 'donezk' },
    { seite: 'ru', typ: 'inf', name: 'Bewaffnete Gruppen Luhansk', staerke: 6, erfahrung: 0, region: 'luhansk' },
    { seite: 'ru', typ: 'inf', name: 'Kosakenverbände', staerke: 4, erfahrung: 0, region: 'luhansk' },
    { seite: 'ru', typ: 'art', name: 'Verdeckte Artillerie', staerke: 4, erfahrung: 0, region: 'rostow' },
    { seite: 'ru', typ: 'inf', name: 'Grenzgruppe Rostow', staerke: 4, erfahrung: 0, region: 'rostow' },
    { seite: 'ru', typ: 'inf', name: 'Garnison Krim', staerke: 5, erfahrung: 0, region: 'krim' },
    { seite: 'ru', typ: 'inf', name: 'Grenzgruppe Belgorod', staerke: 3, erfahrung: 0, region: 'belgorod' }
  ],
  ziele: [ { region: 'donezk', gewicht: 10 }, { region: 'luhansk', gewicht: 8 } ],
  // Wendepunkte: greifen am Rundenbeginn des genannten Monats (kampagne.js)
  verlauf: [
    { monat: '2014-05', text: 'Mai 2014: Freiwillige melden sich in großer Zahl. In Dnipro steht ein neuer Verband bereit.',
      wirkung: { einheiten: [ { seite: 'ua', typ: 'inf', name: 'Freiwilligenverband', staerke: 4, erfahrung: 0, region: 'dnipro' } ] } },
    { monat: '2014-07', text: 'Juli 2014: Die ukrainische Sommeroffensive läuft. EU und USA verschärfen die Sanktionen gegen Russland deutlich.',
      wirkung: { sanktionen: 4, ua: { unterstuetzung: 6 } } },
    { monat: '2014-08', text: 'August 2014: Russische Kampfgruppen überschreiten die Grenze. Bei Ilowajsk geraten ukrainische Truppen in einen Kessel: Verbände in Donezk −2 Stärke, Stellungen −1.',
      wirkung: { einheiten: [
        { seite: 'ru', typ: 'pz', name: 'Reguläre Kampfgruppe Süd', staerke: 10, erfahrung: 1, region: 'rostow', ersatz: ['donezk', 'luhansk'] },
        { seite: 'ru', typ: 'art', name: 'Reguläre Artilleriegruppe', staerke: 9, erfahrung: 1, region: 'rostow', ersatz: ['donezk', 'luhansk'] },
        { seite: 'ru', typ: 'pz', name: 'Reguläre Panzergruppe', staerke: 8, erfahrung: 1, region: 'rostow', ersatz: ['luhansk', 'donezk'] },
        { seite: 'ru', typ: 'inf', name: 'Reguläre Kampfgruppe Nord', staerke: 9, erfahrung: 1, region: 'luhansk', ersatz: ['rostow', 'donezk'] } ],
        verlust: { region: 'donezk', staerke: 2, befestigung: 1 } } },
    { monat: '2014-09', text: 'September 2014: Das Minsker Protokoll vereinbart eine Waffenruhe. Sie bleibt brüchig, die Angriffe werden für einen Monat seltener.',
      wirkung: { waffenruhe: 1, ua: { moral: 3 } } },
    { monat: '2015-01', text: 'Januar 2015: Die Kämpfe flammen wieder auf. Russland verstärkt die Kräfte im Donbass, Ziel ist der Bahnknoten Debalzewe.',
      wirkung: { einheiten: [
        { seite: 'ru', typ: 'inf', name: 'Verstärkung Debalzewe', staerke: 6, erfahrung: 1, region: 'luhansk', ersatz: ['rostow'] },
        { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Debalzewe', staerke: 5, erfahrung: 1, region: 'rostow' } ] } },
    { monat: '2015-02', text: 'Februar 2015: In Minsk wird ein zweites Abkommen geschlossen. Die Front erstarrt für Jahre.',
      wirkung: { ua: { unterstuetzung: 4 } } }
  ],
  // Stufen nach gehaltenen ukrainischen Regionen (Start: 22 von 25, die Krim bleibt außer Reichweite)
  siegstufen: [
    { ab: 24, stufe: 'grosserSieg', titel: 'Donbass befreit', art: 'sieg' },
    { ab: 23, stufe: 'standgehalten', titel: 'Donezk zurückgewonnen', art: 'sieg' },
    { ab: 22, stufe: 'schwer', titel: 'Der Donbass bleibt umkämpft', art: 'niederlage' },
    { ab: 0, stufe: 'verloren', titel: 'Zu viel verloren', art: 'niederlage' }
  ],
  noten: { S: 350, A: 330, B: 310, C: 285 }
});
