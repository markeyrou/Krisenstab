// ===== SZENARIO: Gegenoffensive (Spieler greift an; Ausgangslage frei nach Spätsommer 2022, stark vereinfacht) =====
// Start: 20 von 25 ukrainischen Regionen ukrainisch kontrolliert. Runde 1 = August 2022, 16 Runden.
// Stufen-ids wie im Szenario 2022 (Schlüssel für ENDTEXTE), Titel passend zur Offensive.
SZENARIEN.push({
  id: 'gegenoffensive', name: 'Gegenoffensive', kurz: 'Du greifst an. Befreie besetzte Regionen.',
  beschreibung: 'Spätsommer 2022: Die Front steht, die Ukraine hat neue Kräfte gesammelt. Jetzt bist du am Zug: Befreie in 16 Runden so viele besetzte Regionen wie möglich. Stark vereinfacht: Krim, Luhansk, Donezk, Saporischschja und Cherson gelten hier als ganz besetzt. In Wirklichkeit verlief die Front mitten durch mehrere dieser Gebiete, und auch Teile von Charkiw und Mykolajiw waren besetzt.',
  startText: 'Ende August 2022. Die Front bewegt sich seit Wochen kaum. Deine Verbände sind aufgefüllt und ausgebildet, die Partner liefern. Dein Krisenstab plant den ersten Vorstoß.',
  rundenMax: 16, startJahr: 2022, startMonat: 8,
  start: { ua: { geld: 80, rekruten: 25, moral: 75, unterstuetzung: 55 }, ru: { geld: 30, rekruten: 6 } },
  kontrolleRu: ['krim', 'luhansk', 'donezk', 'saporischschja', 'cherson', 'brjansk', 'kursk', 'belgorod', 'woronesch', 'rostow', 'krasnodar', 'brest', 'homel'],
  // russische Frontregionen ausgebaut, dazu die ukrainischen Ausgangsräume der Offensive
  befestigung: { donezk: 3, cherson: 2, saporischschja: 2, luhansk: 2, krim: 2, charkiw: 2, dnipro: 3, mykolajiw: 1, kyjiw: 1, sumy: 1 },
  // Sonderzahlen (fix-kern, gemessen in pruefung/fix-kern/AENDERUNGEN.md): Russland erhält hier mehr Nachschub und greift
  // schon bei kleinerer Überlegenheit an (auch mit größeren Zangen) – sonst blieb der Gegner in diesem Szenario untätig.
  regelAb: { ruGeldFaktor: 1.5, ruRekrutenFaktor: 1.5, kiSchwelleFaktor: 0.85, kiZangeFaktor: 0.65, kiZangeMax: 8,
    stufe: { schwer: { ruGeldFaktor: 1.25, ruRekrutenFaktor: 1.25, kiSchwelleFaktor: 0.95, kiZangeFaktor: 0.85, kiZangeMax: 6 } } },   // Master: auf Schwer bringt die Stufe selbst schon Druck (gemessen 17 von 40 Partien gehalten)
  einheiten: [
    // Ukraine – Südgruppe (Richtung Cherson)
    { seite: 'ua', typ: 'inf', name: '28. Brigade', staerke: 8, erfahrung: 2, region: 'mykolajiw' },
    { seite: 'ua', typ: 'pz', name: '17. Panzerbrigade', staerke: 7, erfahrung: 1, region: 'mykolajiw' },
    { seite: 'ua', typ: 'art', name: '40. Artilleriebrigade', staerke: 7, erfahrung: 1, region: 'mykolajiw' },
    { seite: 'ua', typ: 'inf', name: '59. Brigade', staerke: 6, erfahrung: 1, region: 'mykolajiw' },
    // Ukraine – Mitte (Richtung Saporischschja, Cherson, Donezk)
    { seite: 'ua', typ: 'pz', name: '1. Panzerbrigade', staerke: 8, erfahrung: 2, region: 'dnipro' },
    { seite: 'ua', typ: 'inf', name: '65. Brigade', staerke: 7, erfahrung: 2, region: 'dnipro' },
    { seite: 'ua', typ: 'art', name: '44. Artilleriebrigade', staerke: 6, erfahrung: 1, region: 'dnipro' },
    { seite: 'ua', typ: 'inf', name: '108. Brigade', staerke: 6, erfahrung: 1, region: 'dnipro' },
    // Ukraine – Ostgruppe (Richtung Luhansk, Donezk)
    { seite: 'ua', typ: 'pz', name: '3. Panzerbrigade', staerke: 8, erfahrung: 2, region: 'charkiw' },
    { seite: 'ua', typ: 'inf', name: '92. Brigade', staerke: 7, erfahrung: 2, region: 'charkiw' },
    { seite: 'ua', typ: 'art', name: '26. Artilleriebrigade', staerke: 6, erfahrung: 1, region: 'charkiw' },
    { seite: 'ua', typ: 'inf', name: '14. Brigade', staerke: 6, erfahrung: 1, region: 'charkiw' },
    // Ukraine – bewegliche Reserve
    { seite: 'ua', typ: 'pz', name: '4. Panzerbrigade', staerke: 6, erfahrung: 1, region: 'poltawa' },
    { seite: 'ua', typ: 'art', name: '45. Artilleriebrigade', staerke: 5, erfahrung: 1, region: 'poltawa' },
    // Ukraine – Sicherung im Norden und im Hinterland
    { seite: 'ua', typ: 'inf', name: '72. Brigade', staerke: 7, erfahrung: 1, region: 'kyjiw' },
    { seite: 'ua', typ: 'inf', name: '112. Brigade', staerke: 5, erfahrung: 0, region: 'kyjiw' },
    { seite: 'ua', typ: 'inf', name: '119. Brigade', staerke: 6, erfahrung: 1, region: 'tschernihiw' },
    { seite: 'ua', typ: 'inf', name: '58. Brigade', staerke: 6, erfahrung: 1, region: 'sumy' },
    { seite: 'ua', typ: 'inf', name: '30. Brigade', staerke: 5, erfahrung: 0, region: 'schytomyr' },
    { seite: 'ua', typ: 'inf', name: '104. Brigade', staerke: 5, erfahrung: 0, region: 'riwne' },
    { seite: 'ua', typ: 'inf', name: '122. Brigade', staerke: 6, erfahrung: 0, region: 'odessa' },
    { seite: 'ua', typ: 'inf', name: '103. Brigade', staerke: 5, erfahrung: 0, region: 'lwiw' },
    { seite: 'ua', typ: 'inf', name: '116. Brigade', staerke: 5, erfahrung: 0, region: 'kirowohrad' },
    // Russland – Cherson
    { seite: 'ru', typ: 'inf', name: '49. Armeegruppe', staerke: 9, erfahrung: 1, region: 'cherson' },
    { seite: 'ru', typ: 'inf', name: '22. Korps', staerke: 8, erfahrung: 0, region: 'cherson' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Cherson', staerke: 7, erfahrung: 0, region: 'cherson' },
    // Russland – Saporischschja
    { seite: 'ru', typ: 'inf', name: '58. Armeegruppe', staerke: 9, erfahrung: 1, region: 'saporischschja' },
    { seite: 'ru', typ: 'inf', name: '35. Armeegruppe', staerke: 8, erfahrung: 0, region: 'saporischschja' },
    { seite: 'ru', typ: 'pz', name: '5. Panzergruppe', staerke: 7, erfahrung: 0, region: 'saporischschja' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Süd', staerke: 7, erfahrung: 0, region: 'saporischschja' },
    // Russland – Donezk
    { seite: 'ru', typ: 'inf', name: '1. Korps', staerke: 10, erfahrung: 1, region: 'donezk' },
    { seite: 'ru', typ: 'inf', name: '8. Armeegruppe', staerke: 9, erfahrung: 1, region: 'donezk' },
    { seite: 'ru', typ: 'inf', name: '150. Division', staerke: 8, erfahrung: 0, region: 'donezk' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Donbass', staerke: 8, erfahrung: 0, region: 'donezk' },
    // Russland – Luhansk
    { seite: 'ru', typ: 'inf', name: '2. Korps', staerke: 8, erfahrung: 1, region: 'luhansk' },
    { seite: 'ru', typ: 'inf', name: '20. Armeegruppe', staerke: 8, erfahrung: 0, region: 'luhansk' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Ost', staerke: 7, erfahrung: 0, region: 'luhansk' },
    // Russland – Krim
    { seite: 'ru', typ: 'inf', name: 'Küstengruppe Krim', staerke: 9, erfahrung: 0, region: 'krim' },
    { seite: 'ru', typ: 'inf', name: 'Sicherungsgruppe Krim', staerke: 8, erfahrung: 0, region: 'krim' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Krim', staerke: 7, erfahrung: 0, region: 'krim' },
    // Russland – Reserve und Grenzsicherung
    { seite: 'ru', typ: 'pz', name: '4. Panzergruppe', staerke: 8, erfahrung: 0, region: 'rostow' },
    { seite: 'ru', typ: 'inf', name: 'Reservegruppe Don', staerke: 8, erfahrung: 0, region: 'rostow' },
    { seite: 'ru', typ: 'inf', name: 'Grenzgruppe Belgorod', staerke: 7, erfahrung: 0, region: 'belgorod' },
    { seite: 'ru', typ: 'inf', name: 'Grenzgruppe Brjansk', staerke: 6, erfahrung: 0, region: 'brjansk' },
    { seite: 'ru', typ: 'inf', name: 'Sicherungsgruppe Nord', staerke: 6, erfahrung: 0, region: 'homel' },
    // Nachbesserung (fix-kern): bewegliche Reserven, damit Russland auf die Offensive mit Gegenstößen antwortet
    { seite: 'ru', typ: 'pz', name: 'Panzerreserve Don', staerke: 8, erfahrung: 0, region: 'rostow' },
    { seite: 'ru', typ: 'pz', name: 'Panzerreserve Belgorod', staerke: 7, erfahrung: 0, region: 'belgorod' },
    { seite: 'ru', typ: 'art', name: 'Artilleriereserve Krim', staerke: 6, erfahrung: 0, region: 'krim' }
  ],
  // Ziele der KI: besetzte Regionen zurückholen, wenn sie verloren gehen; dazu Gegenstöße auf die Ausgangsräume
  ziele: [ { region: 'krim', gewicht: 10 }, { region: 'donezk', gewicht: 9 }, { region: 'saporischschja', gewicht: 8 }, { region: 'cherson', gewicht: 8 }, { region: 'luhansk', gewicht: 7 }, { region: 'charkiw', gewicht: 6 }, { region: 'dnipro', gewicht: 5 }, { region: 'mykolajiw', gewicht: 4 } ],
  siegstufen: [
    { ab: 25, stufe: 'befreiung', titel: 'Vollständige Befreiung', art: 'sieg' },
    { ab: 23, stufe: 'grosserSieg', titel: 'Großer Sieg', art: 'sieg' },
    { ab: 21, stufe: 'standgehalten', titel: 'Teilerfolg', art: 'sieg' },
    { ab: 20, stufe: 'schwer', titel: 'Offensive festgefahren', art: 'niederlage' },
    { ab: 0, stufe: 'verloren', titel: 'Zurückgeworfen', art: 'niederlage' }
  ],
  noten: { S: 375, A: 345, B: 320, C: 300 }   // Integrator: gesenkt, 440 war selbst mit 25 Regionen nicht erreichbar
});
