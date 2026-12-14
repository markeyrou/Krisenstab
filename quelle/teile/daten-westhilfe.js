// ===== DATEN: WESTHILFE (reale Waffensysteme westlicher Partner) – Agent westhilfe =====
// fruehestens = Monat der ersten tatsächlichen Lieferung an die Ukraine (Belege: pruefung/westhilfe/QUELLEN.md).
// abUnterstuetzung = nötige Unterstützung des Westens · kosten = Unterstützung, die die Anfrage verbraucht
// lieferzeit = Runden bis zur Ankunft (1–2). Wirkungen sind Spielwerte, abstrakt und bewusst begrenzt.
// wirkung (alle Felder optional):
//   abfang: +Prozentpunkte Abfangchance gegen Raketen und Drohnen (landesweit)
//   uaAngriff: { faktor, braucht:'pz'|'art'|null }  ukrainische Angriffe stärker (braucht = Typ im Angriffsverband)
//   ruAngriff: { faktor, nurPanzer:bool }           russische Angriffe schwächer (nurPanzer: wirkt anteilig nach Panzerstärke)
//   ruGeld: Faktor auf Russlands Geldeinkommen
//   einheit: { typ, staerke, name }                 neue Einheit im Westen des Landes
//   schaltetFrei: ['op:…']                          Freischaltungen für Geheimdienst-Operationen
const WH_REGELN = {
  ABFANG_MAX: 75,            // Obergrenze der Abfangchance in Prozent, die dieses Modul zulässt
  LIEFER_REGION: 'lwiw',     // Ankunftsort, solange ukrainisch kontrolliert
  // Ausweichreihenfolge von West nach Ost, falls GEO fehlt
  WESTEN: ['transkarpatien', 'lwiw', 'wolhynien', 'iwano_frankiwsk', 'ternopil', 'tscherniwzi', 'riwne', 'chmelnyzkyj', 'schytomyr', 'winnyzja', 'odessa', 'kyjiw', 'tscherkassy', 'kirowohrad', 'mykolajiw', 'tschernihiw', 'poltawa', 'cherson', 'dnipro', 'sumy', 'saporischschja', 'charkiw', 'donezk', 'luhansk', 'krim']
};

const WH_ARTEN = {
  panzerabwehr: { name: 'Panzerabwehr', text: 'Schwächt russische Panzerangriffe.' },
  flugabwehr:   { name: 'Flugabwehr',   text: 'Fängt Raketen und Drohnen ab.' },
  artillerie:   { name: 'Artillerie',   text: 'Stärkt Angriffe mit Artillerie.' },
  fernwaffe:    { name: 'Fernwaffen',   text: 'Trifft das Hinterland, schaltet Operationen frei.' },
  panzer:       { name: 'Panzer',       text: 'Neue Panzereinheit oder stärkere Panzerangriffe.' },
  flugzeug:     { name: 'Kampfflugzeug', text: 'Hilft bei Abwehr und Angriff.' }
};


// Herkunft im Dativ für Sätze mit „aus“ („aus den USA“); nicht aufgeführte Länder bleiben unverändert
const GEBER_AUS = { 'USA': 'den USA', 'Niederlande': 'den Niederlanden', 'weitere': 'weiteren Ländern' };
function geberAus(g) { return Object.prototype.hasOwnProperty.call(GEBER_AUS, g) ? GEBER_AUS[g] : String(g); }

const SYSTEME = [
  // --- Panzerabwehr ---
  { id: 'javelin', name: 'Javelin', art: 'panzerabwehr', geber: ['USA'], fruehestens: '2018-04', abUnterstuetzung: 20, kosten: 3, lieferzeit: 1,
    text: 'Tragbare Panzerabwehrwaffe aus den USA. Erste Lieferung im April 2018.',
    wirkung: { ruAngriff: { faktor: 0.90, nurPanzer: true } } },
  { id: 'nlaw', name: 'NLAW', art: 'panzerabwehr', geber: ['Großbritannien', 'Schweden'], fruehestens: '2022-01', abUnterstuetzung: 20, kosten: 3, lieferzeit: 1,
    text: 'Leichte Panzerabwehrwaffe, kurz vor der Invasion im Januar 2022 eingeflogen.',
    wirkung: { ruAngriff: { faktor: 0.92, nurPanzer: true } } },
  // --- Flugabwehr ---
  { id: 'stinger', name: 'Stinger', art: 'flugabwehr', geber: ['Litauen', 'Lettland', 'USA'], fruehestens: '2022-02', abUnterstuetzung: 20, kosten: 3, lieferzeit: 1,
    text: 'Tragbare Flugabwehr gegen Hubschrauber und tief fliegende Flugzeuge. Erste Lieferung aus Litauen im Februar 2022.',
    wirkung: { abfang: 4, ruAngriff: { faktor: 0.96, nurPanzer: false } } },
  { id: 'gepard', name: 'Flakpanzer Gepard', art: 'flugabwehr', geber: ['Deutschland'], fruehestens: '2022-07', abUnterstuetzung: 30, kosten: 4, lieferzeit: 1,
    text: 'Flugabwehrkanonenpanzer, bewährt gegen Drohnen. Die ersten drei kamen im Juli 2022.',
    wirkung: { abfang: 6 } },
  { id: 'iris_t', name: 'IRIS-T SLM', art: 'flugabwehr', geber: ['Deutschland'], fruehestens: '2022-10', abUnterstuetzung: 35, kosten: 5, lieferzeit: 2,
    text: 'Moderne Flugabwehr mittlerer Reichweite. Das erste System traf im Oktober 2022 ein.',
    wirkung: { abfang: 8 } },
  { id: 'nasams', name: 'NASAMS', art: 'flugabwehr', geber: ['USA', 'Norwegen'], fruehestens: '2022-11', abUnterstuetzung: 35, kosten: 5, lieferzeit: 2,
    text: 'Flugabwehr gegen Marschflugkörper und Drohnen, seit November 2022 im Land.',
    wirkung: { abfang: 8 } },
  { id: 'patriot', name: 'Patriot', art: 'flugabwehr', geber: ['USA', 'Deutschland', 'Niederlande'], fruehestens: '2023-04', abUnterstuetzung: 50, kosten: 7, lieferzeit: 2,
    text: 'Weitreichende Flugabwehr, auch gegen ballistische Raketen. Erste Systeme im April 2023.',
    wirkung: { abfang: 10 } },
  // --- Artillerie ---
  { id: 'm777', name: 'Haubitze M777', art: 'artillerie', geber: ['USA', 'Kanada', 'Australien'], fruehestens: '2022-05', abUnterstuetzung: 25, kosten: 4, lieferzeit: 1,
    text: 'Gezogene 155-mm-Haubitze. Lieferbeginn etwa Ende April 2022, im Einsatz ab Mai 2022.',
    wirkung: { uaAngriff: { faktor: 1.10, braucht: 'art' } } },
  // --- Fernwaffen ---
  { id: 'himars', name: 'HIMARS', art: 'fernwaffe', geber: ['USA'], fruehestens: '2022-06', abUnterstuetzung: 35, kosten: 6, lieferzeit: 1,
    text: 'Präzise Raketenwerfer gegen Depots und Nachschub im Hinterland. Seit Juni 2022 im Land.',
    wirkung: { uaAngriff: { faktor: 1.06, braucht: null }, ruAngriff: { faktor: 0.95, nurPanzer: false }, schaltetFrei: ['op:nachschub'] } },
  { id: 'storm_shadow', name: 'Storm Shadow / SCALP', art: 'fernwaffe', geber: ['Großbritannien', 'Frankreich'], fruehestens: '2023-05', abUnterstuetzung: 45, kosten: 6, lieferzeit: 1,
    text: 'Luftgestützte Marschflugkörper großer Reichweite. Erster Einsatz im Mai 2023.',
    wirkung: { ruGeld: 0.93, schaltetFrei: ['op:flottenstuetzpunkt', 'op:treibstoff'] } },
  { id: 'atacms', name: 'ATACMS', art: 'fernwaffe', geber: ['USA'], fruehestens: '2023-10', abUnterstuetzung: 50, kosten: 6, lieferzeit: 1,
    text: 'Ballistische Raketen für HIMARS mit großer Reichweite. Erster Einsatz im Oktober 2023.',
    wirkung: { ruAngriff: { faktor: 0.94, nurPanzer: false }, schaltetFrei: ['op:flugplatz'] } },
  // --- Panzer ---
  { id: 'leopard2', name: 'Leopard 2', art: 'panzer', geber: ['Deutschland', 'Polen', 'weitere'], fruehestens: '2023-02', abUnterstuetzung: 45, kosten: 6, lieferzeit: 2,
    text: 'Kampfpanzer aus mehreren europäischen Ländern. Die ersten kamen Ende Februar 2023 aus Polen.',
    wirkung: { einheit: { typ: 'pz', staerke: 7, name: 'Panzerbataillon Leopard 2' } } },
  { id: 'challenger2', name: 'Challenger 2', art: 'panzer', geber: ['Großbritannien'], fruehestens: '2023-03', abUnterstuetzung: 40, kosten: 5, lieferzeit: 2,
    text: 'Britischer Kampfpanzer, im März 2023 in der Ukraine eingetroffen.',
    wirkung: { einheit: { typ: 'pz', staerke: 6, name: 'Panzerkompanie Challenger 2' } } },
  { id: 'bradley_marder', name: 'Bradley und Marder', art: 'panzer', geber: ['USA', 'Deutschland'], fruehestens: '2023-03', abUnterstuetzung: 40, kosten: 5, lieferzeit: 1,
    text: 'Schützenpanzer, die Infanterie geschützt nach vorne bringen. Eingetroffen im März 2023.',
    wirkung: { uaAngriff: { faktor: 1.08, braucht: 'pz' } } },
  { id: 'abrams', name: 'Abrams', art: 'panzer', geber: ['USA'], fruehestens: '2023-09', abUnterstuetzung: 45, kosten: 6, lieferzeit: 2,
    text: 'US-Kampfpanzer, die ersten trafen im September 2023 ein.',
    wirkung: { einheit: { typ: 'pz', staerke: 7, name: 'Panzerbataillon Abrams' } } },
  // --- Flugzeug ---
  { id: 'f16', name: 'F-16', art: 'flugzeug', geber: ['Niederlande', 'Dänemark', 'Norwegen', 'Belgien'], fruehestens: '2024-07', abUnterstuetzung: 55, kosten: 7, lieferzeit: 2,
    text: 'Kampfflugzeug, vor allem gegen Marschflugkörper und Drohnen eingesetzt. Erste Maschinen Ende Juli 2024.',
    wirkung: { abfang: 6, uaAngriff: { faktor: 1.05, braucht: null } } }
];
