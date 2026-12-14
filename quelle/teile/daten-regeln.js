// ===== DATEN: REGELN (alle Zahlen des Spiels an einer Stelle) =====
const REGELN = {
  VERSION: 2,
  STAPEL_MAX: 4,                 // Einheiten je Seite und Region
  STAERKE_MAX: 10, STAERKE_NEU: 6, ERFAHRUNG_MAX: 3, ERFAHRUNG_BONUS: 0.1,
  GARNISON: 12,                  // Verteidigungswert einer Region ohne Einheiten (Heimatschutz; Balance: war 4, leere Regionen fielen kampflos)
  FLANKE: 1.25, ZUFALL_MIN: 0.85, ZUFALL_MAX: 1.15,
  BEFESTIGUNG_MAX: 3, BEFESTIGUNG_BONUS: 0.2,
  MORAL_HOCH: 70, MORAL_HOCH_FAKTOR: 1.1, MORAL_TIEF: 30, MORAL_TIEF_FAKTOR: 0.9,
  // Gefechtsstufen: ab Verhältnis V
  STUFEN: [
    { id: 'durchbruch', ab: 2.0, name: 'Durchbruch', verlustVerteidiger: 4, verlustAngreifer: 1, erobert: true },
    { id: 'sieg',       ab: 1.3, name: 'Sieg',       verlustVerteidiger: 3, verlustAngreifer: 2, erobert: true },
    { id: 'patt',       ab: 0.8, name: 'Patt',       verlustVerteidiger: 2, verlustAngreifer: 2, erobert: false },
    { id: 'abgewehrt',  ab: 0,   name: 'Abgewehrt',  verlustVerteidiger: 1, verlustAngreifer: 3, erobert: false }
  ],
  // Wirtschaft
  GELD_JE_INDUSTRIE: 0.7, REKRUTEN_JE_BEVOELKERUNG: 0.2, HILFSGELD_TEILER: 5,
  AUFFUELLEN_GELD: 4, AUFFUELLEN_REKRUTEN: 1,
  BEFESTIGEN_GELD: 12,
  FLUGABWEHR_GELD: 20, FLUGABWEHR_MAX: 2, FLUGABWEHR_CHANCE: 40,
  FABRIK_GELD: 30, FABRIK_DAUER: 2, FABRIK_MAX: 2,
  MOBILISIERUNG_REKRUTEN: 15, MOBILISIERUNG_MORAL: -5, MOBILISIERUNG_ABSTAND: 4,
  // Unterstützung des Westens (Rundenende)
  UNTERSTUETZUNG_FRUEH_BIS: 6, UNTERSTUETZUNG_FRUEH: 2, UNTERSTUETZUNG_MUEDE_AB: 12, UNTERSTUETZUNG_MUEDE: -1,
  UNTERSTUETZUNG_BEFREIT: 4, UNTERSTUETZUNG_KYJIW_FAELLT: -10, UNTERSTUETZUNG_FREMDGEBIET: -2,
  // Moral
  MORAL_VERLOREN: -4, MORAL_BEFREIT: 5, MORAL_ABGEWEHRT: 1, MORAL_ABGEWEHRT_MAX: 3, MORAL_TREFFER: -1, MORAL_TREFFER_MAX: -2,   // Raketentreffer kosten je Runde höchstens so viel Moral
  MORAL_ERHOLUNG: 1, MORAL_ERHOLUNG_BIS: 60,   // Runde ohne verlorene Region: Moral steigt um diesen Wert, solange sie unter der Grenze liegt
  MORAL_KYJIW_FAELLT: -25, MORAL_KYJIW_BESETZT: -8, KYJIW_NIEDERLAGE_NACH: 3,
  // Raketen
  RAKETEN_MIN: 1, RAKETEN_MAX: 2, SCHADEN_DAUER: 3,
  // Ereignisse
  EREIGNIS_CHANCE: 50, EREIGNIS_ABSTAND: 5, EREIGNIS_MAX: 2,
  HAUPTSTADT: 'kyjiw', WAFFEN_REGION: 'lwiw',
  PUNKTE_JE_REGION: 10, PUNKTE_JE_GEFECHT: 2
};

// Einheitentypen
const TYPEN = {
  inf: { id: 'inf', name: 'Infanterie',  kurz: 'INF', angriff: 2, verteidigung: 3, reichweite: 1, geld: 20, rekruten: 3, bauzeit: 1, text: 'Hält Stellungen. Günstig und zäh in der Verteidigung.' },
  pz:  { id: 'pz',  name: 'Panzer',      kurz: 'PZ',  angriff: 4, verteidigung: 2, reichweite: 2, geld: 40, rekruten: 2, bauzeit: 2, text: 'Stark im Angriff, zieht 2 Regionen weit.' },
  art: { id: 'art', name: 'Artillerie',  kurz: 'ART', angriff: 3, verteidigung: 1, reichweite: 1, geld: 30, rekruten: 2, bauzeit: 1, text: 'Verstärkt jeden Angriff, braucht Schutz.' }
};

const GELAENDE = {
  ebene:   { name: 'Offenes Land', faktor: 1.0 },
  wald:    { name: 'Wald und Sumpf', faktor: 1.25 },
  stadt:   { name: 'Großstadt', faktor: 1.4 },
  engpass: { name: 'Landenge', faktor: 1.5 }
};

// Schwierigkeit: Startgeld-Faktor Spieler, Einkommen Russland je Runde, Angriffsschwelle der KI
// Balance (Integrator, 13.12.): russisches Einkommen gesenkt (war 38/6 · 48/8 · 60/10), sonst wuchs Russland ungebremst;
// Rekruten der Ukraine verdoppelt (REKRUTEN_JE_BEVOELKERUNG war 0,1). Zahlen: pruefung/integrator-kern/BERICHT.md
// Nachbesserung (fix-kern, 13.12.): Die KI nutzt jetzt den Zangenangriff und hält Eroberungen. Dafür neu eingestellt:
// kiZange = Mindest-Verhältnis für einen russischen Zangenangriff (0 = nie), kiZangeMax = höchstens so viele Einheiten in einer Zange,
// kiSchwach = Mindest-Verhältnis für Angriffe auf kaum verteidigte Regionen abseits der Szenarioziele (0 = nie).
// Vorher normal 30/5/1,25 · schwer 44/6/1,1. Messung: pruefung/fix-kern/AENDERUNGEN.md
const SCHWIERIGKEITEN = {
  leicht: { name: 'Leicht', text: 'Russland greift vorsichtig an, du startest mit deutlich mehr Geld.', uaGeldFaktor: 1.6, ruGeld: 21, ruRekruten: 4, kiSchwelle: 1.5, kiZange: 2.5, kiZangeMax: 4, kiSchwach: 0 },
  normal: { name: 'Normal', text: 'Ausgewogen. Guter Einstieg.',                               uaGeldFaktor: 1.0, ruGeld: 26, ruRekruten: 5, kiSchwelle: 1.45, kiZange: 2.0, kiZangeMax: 4, kiSchwach: 2.0 },
  schwer: { name: 'Schwer', text: 'Russland greift bei jeder Gelegenheit an.',                 uaGeldFaktor: 0.8, ruGeld: 40, ruRekruten: 6, kiSchwelle: 1.25, kiZange: 1.6, kiZangeMax: 5, kiSchwach: 2.0 }
};

// Diplomatie: 1 Aktion je Runde
const DIPLO_AKTIONEN = [
  { id: 'rede',       name: 'Rede an die Partner',    ab: 0,  unterstuetzung: 6,  text: 'Unterstützung +6. Nur solange Kyjiw gehalten wird.' },
  { id: 'geld',       name: 'Finanzhilfe erbitten',   ab: 25, unterstuetzung: -5, geld: 30, text: '+30 Geld sofort. Unterstützung −5.' },
  { id: 'waffen',     name: 'Waffen erbitten',        ab: 35, unterstuetzung: -8, staerke: 5, text: 'Nächste Runde eine Panzer- oder Artillerie-Einheit im Westen. Unterstützung −8.' },
  { id: 'sanktionen', name: 'Sanktionen fordern',     ab: 50, unterstuetzung: -6, ruFaktor: 0.8, runden: 4, text: 'Russlands Einkommen −20 % für 4 Runden. Unterstützung −6.' }
];
