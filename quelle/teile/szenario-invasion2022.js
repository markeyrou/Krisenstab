// ===== SZENARIO: Invasion 2022 (endgültige Fassung, Agent szenario-2022) =====
// Stark vereinfachte Ausgangslage Ende Februar 2022 auf Regionsebene. Quellen und Vereinfachungen: pruefung/szenario-2022/NOTIZ.md
SZENARIEN.push({
  id: 'invasion2022', name: 'Invasion 2022', kurz: 'Verteidige die Ukraine. Halte Kyjiw.',
  beschreibung: 'Ende Februar 2022: Russische Verbände greifen aus dem Norden, dem Osten und dem Süden an. Halte Kyjiw, stoppe den Vormarsch und befreie besetzte Regionen. Stark vereinfacht: Gespielt wird auf ganzen Regionen. Krim und Luhansk gelten zu Beginn als russisch kontrolliert, Donezk als ukrainisch gehalten. In Wirklichkeit hielten von Russland gestützte Kräfte vor der Invasion nur etwa ein Drittel des Gebiets Luhansk, im Gebiet Donezk ebenfalls ein Drittel. Truppen und Zahlen sind Spielwerte.',
  startText: 'Ende Februar 2022, früher Morgen: Russische Verbände überschreiten die Grenze im Norden, Osten und Süden. Dein Krisenstab tritt zusammen. Der stärkste Druck liegt auf Kyjiw, Charkiw und Cherson. Entscheide, wohin deine Brigaden gehen.',
  rundenMax: 24, startJahr: 2022, startMonat: 2,
  start: { ua: { geld: 80, geldJeStufe: { leicht: 500 }, rekruten: 15, moral: 75, unterstuetzung: 30 }, ru: { geld: 40, rekruten: 10 } },
  // Russisch kontrolliert: Krim, Luhansk, die sechs russischen Grenzregionen und das Aufmarschgebiet in Belarus
  kontrolleRu: ['krim', 'luhansk', 'brjansk', 'kursk', 'belgorod', 'woronesch', 'rostow', 'krasnodar', 'brest', 'homel'],
  // Ausgebaute Stellungen: alte Frontlinie im Donbass (beide Seiten), Hauptstadt, Charkiw
  befestigung: { donezk: 2, kyjiw: 1, charkiw: 1, luhansk: 1 },
  einheiten: [
    // --- Ukraine: 18 Einheiten ---
    // Hauptstadt
    { seite: 'ua', typ: 'inf', name: '72. Brigade', staerke: 7, erfahrung: 1, region: 'kyjiw' },
    { seite: 'ua', typ: 'inf', name: '112. Brigade', staerke: 6, erfahrung: 0, region: 'kyjiw' },
    { seite: 'ua', typ: 'art', name: '43. Artilleriebrigade', staerke: 5, erfahrung: 0, region: 'kyjiw' },
    // Norden und Nordosten: dünn besetzt
    { seite: 'ua', typ: 'pz', name: '1. Panzerbrigade', staerke: 6, erfahrung: 0, region: 'tschernihiw' },
    { seite: 'ua', typ: 'inf', name: '95. Brigade', staerke: 5, erfahrung: 1, region: 'schytomyr' },
    { seite: 'ua', typ: 'inf', name: '14. Brigade', staerke: 5, erfahrung: 0, region: 'riwne' },
    { seite: 'ua', typ: 'inf', name: '58. Brigade', staerke: 5, erfahrung: 0, region: 'sumy' },
    // Charkiw
    { seite: 'ua', typ: 'inf', name: '92. Brigade', staerke: 8, erfahrung: 1, region: 'charkiw' },
    { seite: 'ua', typ: 'pz', name: '3. Panzerbrigade', staerke: 6, erfahrung: 0, region: 'charkiw' },
    // Donbass: erfahrene Verbände in ausgebauten Stellungen
    { seite: 'ua', typ: 'inf', name: '54. Brigade', staerke: 8, erfahrung: 2, region: 'donezk' },
    { seite: 'ua', typ: 'inf', name: '56. Brigade', staerke: 7, erfahrung: 2, region: 'donezk' },
    { seite: 'ua', typ: 'art', name: '55. Artilleriebrigade', staerke: 6, erfahrung: 1, region: 'donezk' },
    // Süden
    { seite: 'ua', typ: 'inf', name: '110. Brigade', staerke: 5, erfahrung: 0, region: 'saporischschja' },
    { seite: 'ua', typ: 'inf', name: '59. Brigade', staerke: 5, erfahrung: 0, region: 'cherson' },
    { seite: 'ua', typ: 'inf', name: '79. Brigade', staerke: 6, erfahrung: 1, region: 'mykolajiw' },
    { seite: 'ua', typ: 'inf', name: '28. Brigade', staerke: 6, erfahrung: 0, region: 'odessa' },
    // Reserve in der Mitte
    { seite: 'ua', typ: 'inf', name: '93. Brigade', staerke: 6, erfahrung: 1, region: 'dnipro' },
    { seite: 'ua', typ: 'pz', name: '17. Panzerbrigade', staerke: 6, erfahrung: 0, region: 'dnipro' },
    // --- Russland: 24 Einheiten ---
    // Nord: aus Belarus auf Kyjiw
    { seite: 'ru', typ: 'inf', name: '35. Armeegruppe', staerke: 8, erfahrung: 0, region: 'homel' },
    { seite: 'ru', typ: 'inf', name: '36. Armeegruppe', staerke: 7, erfahrung: 0, region: 'homel' },
    { seite: 'ru', typ: 'pz', name: 'Panzergruppe Nord', staerke: 8, erfahrung: 0, region: 'homel' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Nord', staerke: 6, erfahrung: 0, region: 'homel' },
    // Sicherung im Westen von Belarus: schwach, greift zu Beginn nicht an
    { seite: 'ru', typ: 'inf', name: 'Sicherungsgruppe West', staerke: 3, erfahrung: 0, region: 'brest' },
    // Nordost: aus Brjansk auf Tschernihiw, aus Kursk auf Sumy
    { seite: 'ru', typ: 'inf', name: '41. Armeegruppe', staerke: 7, erfahrung: 0, region: 'brjansk' },
    { seite: 'ru', typ: 'pz', name: '90. Panzergruppe', staerke: 6, erfahrung: 0, region: 'brjansk' },
    { seite: 'ru', typ: 'pz', name: '1. Panzergruppe', staerke: 7, erfahrung: 0, region: 'kursk' },
    { seite: 'ru', typ: 'inf', name: 'Armeegruppe Kursk', staerke: 6, erfahrung: 0, region: 'kursk' },
    // Ost: aus Belgorod auf Charkiw
    { seite: 'ru', typ: 'inf', name: '6. Armeegruppe', staerke: 8, erfahrung: 0, region: 'belgorod' },
    { seite: 'ru', typ: 'inf', name: '20. Armeegruppe', staerke: 7, erfahrung: 0, region: 'belgorod' },
    { seite: 'ru', typ: 'pz', name: 'Panzergruppe Ost', staerke: 8, erfahrung: 0, region: 'belgorod' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Ost', staerke: 7, erfahrung: 0, region: 'belgorod' },
    { seite: 'ru', typ: 'inf', name: 'Reservegruppe Don', staerke: 6, erfahrung: 0, region: 'woronesch' },
    // Donbass: Luhansk und Rostow
    { seite: 'ru', typ: 'inf', name: '2. Korps', staerke: 7, erfahrung: 1, region: 'luhansk' },
    { seite: 'ru', typ: 'inf', name: 'Armeegruppe Luhansk', staerke: 6, erfahrung: 0, region: 'luhansk' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Donbass', staerke: 6, erfahrung: 0, region: 'luhansk' },
    { seite: 'ru', typ: 'inf', name: '8. Armeegruppe', staerke: 8, erfahrung: 0, region: 'rostow' },
    { seite: 'ru', typ: 'inf', name: '1. Korps', staerke: 7, erfahrung: 1, region: 'rostow' },
    { seite: 'ru', typ: 'pz', name: 'Panzergruppe Asow', staerke: 6, erfahrung: 0, region: 'rostow' },
    // Süd: von der Krim auf Cherson, Melitopol und die Küste
    { seite: 'ru', typ: 'inf', name: '58. Armeegruppe', staerke: 8, erfahrung: 0, region: 'krim' },
    { seite: 'ru', typ: 'pz', name: 'Panzergruppe Süd', staerke: 7, erfahrung: 0, region: 'krim' },
    { seite: 'ru', typ: 'art', name: 'Artilleriegruppe Süd', staerke: 5, erfahrung: 0, region: 'krim' },
    { seite: 'ru', typ: 'inf', name: '49. Armeegruppe', staerke: 7, erfahrung: 0, region: 'krasnodar' }
  ],
  // Ziele der KI: Hauptstadt zuerst, dann Charkiw, Donbass und der Süden; Tschernihiw und Sumy als Weg nach Kyjiw
  ziele: [
    { region: 'kyjiw', gewicht: 10 }, { region: 'charkiw', gewicht: 7 }, { region: 'donezk', gewicht: 7 },
    { region: 'cherson', gewicht: 6 }, { region: 'saporischschja', gewicht: 6 }, { region: 'tschernihiw', gewicht: 5 },
    { region: 'mykolajiw', gewicht: 5 }, { region: 'sumy', gewicht: 4 }, { region: 'odessa', gewicht: 4 }, { region: 'dnipro', gewicht: 4 }
  ],
  siegstufen: [
    { ab: 25, stufe: 'befreiung', titel: 'Vollständige Befreiung', art: 'sieg' },
    { ab: 23, stufe: 'grosserSieg', titel: 'Großer Sieg', art: 'sieg' },
    { ab: 20, stufe: 'standgehalten', titel: 'Standgehalten', art: 'sieg' },
    { ab: 16, stufe: 'schwer', titel: 'Schwerer Stand', art: 'sieg' },
    { ab: 0, stufe: 'verloren', titel: 'Zu viel verloren', art: 'niederlage' }
  ],
  noten: { S: 420, A: 370, B: 320, C: 270 }   // Integrator: um 30 angehoben, gewonnene Gefechte bringen im Schnitt etwa 70 Punkte
});
