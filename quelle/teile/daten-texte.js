// ===== DATEN: TEXTE (Anleitung, Tutorial, Partner, Schlusstexte, Hinweis, Ladetipps) =====
// Zahlen kommen aus REGELN/TYPEN/DIPLO_AKTIONEN. Der zweite Wert ist nur Ersatz,
// falls diese Datei einmal vor den Regeln geladen wird (das Prüfskript vergleicht beide).
function txt_zahl(lesen, ersatz) {
  try {
    const w = lesen();
    return (typeof w === 'number' && isFinite(w)) ? w : ersatz;
  } catch (e) { return ersatz; }
}
function txt_diplo(id, feld, ersatz) {
  return txt_zahl(() => DIPLO_AKTIONEN.find(a => a.id === id)[feld], ersatz);
}
const txt_Z = {
  uaRegionen: txt_zahl(() => REGION_IDS.filter(id => REGIONEN[id].land === 'ua').length, 25),
  stapel: txt_zahl(() => REGELN.STAPEL_MAX, 4),
  pzWeite: txt_zahl(() => TYPEN.pz.reichweite, 2),
  flankeProzent: txt_zahl(() => Math.round((REGELN.FLANKE - 1) * 100), 25),
  infGeld: txt_zahl(() => TYPEN.inf.geld, 20), infRekruten: txt_zahl(() => TYPEN.inf.rekruten, 3),
  pzGeld: txt_zahl(() => TYPEN.pz.geld, 40), pzRekruten: txt_zahl(() => TYPEN.pz.rekruten, 2),
  artGeld: txt_zahl(() => TYPEN.art.geld, 30), artRekruten: txt_zahl(() => TYPEN.art.rekruten, 2),
  befestigen: txt_zahl(() => REGELN.BEFESTIGEN_GELD, 15),
  flugabwehr: txt_zahl(() => REGELN.FLUGABWEHR_GELD, 20),
  flugabwehrChance: txt_zahl(() => REGELN.FLUGABWEHR_CHANCE, 40),
  fabrik: txt_zahl(() => REGELN.FABRIK_GELD, 30),
  fabrikDauer: txt_zahl(() => REGELN.FABRIK_DAUER, 2),
  auffuellenGeld: txt_zahl(() => REGELN.AUFFUELLEN_GELD, 4),
  auffuellenRekruten: txt_zahl(() => REGELN.AUFFUELLEN_REKRUTEN, 1),
  mobRekruten: txt_zahl(() => REGELN.MOBILISIERUNG_REKRUTEN, 15),
  mobMoral: txt_zahl(() => Math.abs(REGELN.MOBILISIERUNG_MORAL), 5),
  mobAbstand: txt_zahl(() => REGELN.MOBILISIERUNG_ABSTAND, 4),
  hilfsgeldTeiler: txt_zahl(() => REGELN.HILFSGELD_TEILER, 5),
  rede: txt_diplo('rede', 'unterstuetzung', 6),
  geldAb: txt_diplo('geld', 'ab', 25),
  waffenAb: txt_diplo('waffen', 'ab', 35),
  sanktionenAb: txt_diplo('sanktionen', 'ab', 50),
  kyjiwRunden: txt_zahl(() => REGELN.KYJIW_NIEDERLAGE_NACH, 3),
  kyjiwMoral: txt_zahl(() => Math.abs(REGELN.MORAL_KYJIW_FAELLT), 25),
  fremdgebiet: txt_zahl(() => Math.abs(REGELN.UNTERSTUETZUNG_FREMDGEBIET), 2)
};

// Anleitung: 10 kurze Abschnitte, jeder Absatz ist ein Satz
const ANLEITUNG = [
  { titel: 'Ziel', absaetze: [
    'Du führst die Verteidigung der Ukraine gegen den russischen Angriff.',
    `Halte Kyjiw und so viele der ${txt_Z.uaRegionen} ukrainischen Regionen wie möglich.`,
    'Eine Runde ist ein Monat.'
  ] },
  { titel: 'Karte und Truppen', absaetze: [
    'Tippe eine Region an, dann siehst du deine Einheiten dort.',
    'Jede Einheit darf pro Runde einmal ziehen oder einmal angreifen.',
    `Infanterie hält Stellungen, Panzer greifen an und ziehen ${txt_Z.pzWeite} Regionen weit, Artillerie verstärkt Angriffe.`,
    `In einer Region stehen höchstens ${txt_Z.stapel} eigene Einheiten.`
  ] },
  { titel: 'Angreifen', absaetze: [
    'Wähle Einheiten aus und tippe eine gegnerische Nachbarregion an.',
    'Die Einschätzung in der Vorschau sagt dir vorher, wie gut deine Chancen stehen.',
    'Städte, Wälder und Befestigungen machen den Verteidiger stärker.',
    `Zangenangriff: Nimmst du in der Vorschau Verstärkung aus einer zweiten Nachbarregion dazu, ist der Angriff ${txt_Z.flankeProzent} % stärker.`
  ] },
  { titel: 'Geld und Rekruten', absaetze: [
    'Jede Runde bekommst du Geld aus der Industrie und Rekruten aus der Bevölkerung deiner Regionen.',
    `Infanterie kostet ${txt_Z.infGeld} Geld und ${txt_Z.infRekruten} Rekruten, Panzer ${txt_Z.pzGeld} und ${txt_Z.pzRekruten}, Artillerie ${txt_Z.artGeld} und ${txt_Z.artRekruten}.`,
    `Befestigen kostet ${txt_Z.befestigen} Geld, Flugabwehr ${txt_Z.flugabwehr}, eine Fabrik ${txt_Z.fabrik}.`,
    `Auffüllen kostet je Stärkepunkt ${txt_Z.auffuellenGeld} Geld und ${txt_Z.auffuellenRekruten} Rekrut.`
  ] },
  { titel: 'Hilfe aus dem Westen', absaetze: [
    'Einmal pro Runde kannst du die Partner um Hilfe bitten.',
    `Eine Rede bringt ${txt_Z.rede} Unterstützung, jede andere Bitte kostet welche.`,
    `Ab ${txt_Z.geldAb} Unterstützung gibt es Finanzhilfe, ab ${txt_Z.sanktionenAb} Sanktionen gegen Russland.`,
    'Waffensysteme wie HIMARS oder Leopard 2 fragst du einzeln an – frühestens ab dem Monat, in dem sie wirklich geliefert wurden.',
    `Je ${txt_Z.hilfsgeldTeiler} Unterstützung bekommst du außerdem jede Runde 1 Geld.`
  ] },
  { titel: 'Stab und Partner', absaetze: [
    'Unter „Stab“ findest du Partner, Forschung und Geheimdienst.',
    'Bei den Partnern hast du jede Runde 1 Bitte frei: eine Rede, Finanzhilfe, Sanktionen oder ein Waffensystem.'
  ] },
  { titel: 'Forschung', absaetze: [
    'Forschung bringt jede Runde Punkte. Wähle eine Technik, sie wird nach einigen Runden fertig.',
    'Drohnen machen angreifende Panzer schwächer – deine und die russischen.'
  ] },
  { titel: 'Geheimdienst', absaetze: [
    'Der Geheimdienst sammelt jede Runde Punkte für Operationen wie Aufklärung oder Fernschläge.',
    'Eine Operation kann gelingen oder scheitern, die Punkte sind danach verbraucht.'
  ] },
  { titel: 'Russlands Kriegsmoral', absaetze: [
    'Russlands Kriegsmoral steht oben rechts in der Kopfleiste.',
    'Sinkt sie, greift Russland seltener an. Sanktionen, Fernschläge und befreite Regionen drücken sie.'
  ] },
  { titel: 'Ende und Wertung', absaetze: [
    'Nach der letzten Runde zählt, wie viele ukrainische Regionen du hältst.',
    `Du verlierst sofort, wenn die Moral auf 0 fällt oder Kyjiw ${txt_Z.kyjiwRunden} Runden in Folge besetzt bleibt.`,
    `Du gewinnst sofort, wenn du alle ${txt_Z.uaRegionen} ukrainischen Regionen hältst.`,
    'Punkte gibt es für Regionen, Moral, Unterstützung und gewonnene Gefechte.'
  ] }
];

// Tutorial: 8 Schritte für die erste Runde
const TUTORIAL = [
  { id: 'willkommen', titel: 'Willkommen im Krisenstab', warteAuf: 'weiter',
    text: 'Russland greift an, du führst die Verteidigung der Ukraine. Ich zeige dir kurz, wie das geht.' },
  { id: 'region', titel: 'Region antippen', warteAuf: 'regionGewaehlt',
    text: 'Tippe auf der Karte eine deiner Regionen an. Du siehst dann, welche Einheiten dort stehen.' },
  { id: 'bewegen', titel: 'Einheit bewegen', warteAuf: 'bewegt',
    text: 'Tippe auf „Bewegen“ und dann auf eine leuchtende Nachbarregion. Jede Einheit handelt nur einmal pro Runde.' },
  { id: 'angriff', titel: 'Angreifen', warteAuf: 'weiter',
    text: 'Zum Angreifen tippst du eine gegnerische Nachbarregion an. Lies vorher die Einschätzung: Bei „riskant“ wartest du besser. Mit Verstärkung aus einer zweiten Nachbarregion wird daraus ein Zangenangriff.' },
  { id: 'kaufen', titel: 'Stellung befestigen', warteAuf: 'gekauft',
    text: `Befestige jetzt eine Region an der Front. Das kostet ${txt_Z.befestigen} Geld und stärkt die Verteidigung.` },
  { id: 'diplomatie', titel: 'Stab', warteAuf: 'diplomatie',
    text: `Tippe auf „Stab“, dann auf „Partner“, und halte eine Rede an die Partner. Das bringt ${txt_Z.rede} Unterstützung.` },
  { id: 'rundeBeenden', titel: 'Runde beenden', warteAuf: 'rundeBeendet',
    text: 'Bist du fertig? Tippe auf „Runde beenden“, dann zieht Russland.' },
  { id: 'bericht', titel: 'Lagebericht', warteAuf: 'weiter',
    text: 'Der Lagebericht zeigt, was in diesem Monat passiert ist. Ab jetzt führst du allein.' }
];

// Partner: reale Unterstützer. name = Kurzname; mitArtikel = Satzanfang („Die USA liefern …“),
// plural = Verb in der Mehrzahl, aus = Herkunft („Hilfe aus den USA“).
const PARTNER = [
  { id: 'usa', name: 'USA', mitArtikel: 'Die USA', plural: true, aus: 'aus den USA' },
  { id: 'deutschland', name: 'Deutschland', mitArtikel: 'Deutschland', plural: false, aus: 'aus Deutschland' },
  { id: 'grossbritannien', name: 'Großbritannien', mitArtikel: 'Großbritannien', plural: false, aus: 'aus Großbritannien' },
  { id: 'polen', name: 'Polen', mitArtikel: 'Polen', plural: false, aus: 'aus Polen' },
  { id: 'frankreich', name: 'Frankreich', mitArtikel: 'Frankreich', plural: false, aus: 'aus Frankreich' },
  { id: 'kanada', name: 'Kanada', mitArtikel: 'Kanada', plural: false, aus: 'aus Kanada' },
  { id: 'niederlande', name: 'Niederlande', mitArtikel: 'Die Niederlande', plural: true, aus: 'aus den Niederlanden' },
  { id: 'eu', name: 'EU', mitArtikel: 'Die EU', plural: false, aus: 'aus der EU' }
];

// Schlusstexte: Schlüssel = Stufe aus den Szenariodaten, dazu die beiden Sofort-Niederlagen
const ENDTEXTE = {
  befreiung: [
    'Alle Regionen der Ukraine stehen wieder unter ukrainischer Kontrolle. Dein Krisenstab hat sein Ziel erreicht.',
    'Die Karte zeigt wieder das ganze Land. Geduld, kluge Planung und verlässliche Partner haben das möglich gemacht.'
  ],
  grosserSieg: [
    'Fast das ganze Land ist gehalten oder befreit. Nur wenige Regionen bleiben besetzt.',
    'Du hast den Vormarsch gestoppt und viel Gebiet zurückgewonnen. Ein starkes Ergebnis, auch wenn noch nicht alles erreicht ist.'
  ],
  standgehalten: [
    'Die Front hat gehalten, der größte Teil des Landes bleibt frei. Einige Regionen sind weiter besetzt.',
    'Der Angriff ist aufgehalten. Die Lage ist stabil, aber nicht entschieden.'
  ],
  schwer: [
    'Die Ukraine besteht weiter, hat aber viel Gebiet verloren. Die Verteidigung hat gehalten, wo es am wichtigsten war.',
    'Ein knappes Ergebnis. Der Staat bleibt handlungsfähig, doch große Teile des Landes sind besetzt.'
  ],
  verloren: [
    'Zu viele Regionen sind verloren gegangen. Die Verteidigung konnte den Vormarsch nicht aufhalten.',
    'Am Ende reichte die Kraft nicht für eine stabile Front. Mit festeren Stellungen und früherer Hilfe der Partner kann es anders ausgehen.'
  ],
  moral: [
    'Die Moral ist auf 0 gefallen. Ohne Rückhalt im Land lässt sich die Verteidigung nicht fortsetzen.',
    'Zu viele Rückschläge in kurzer Zeit haben die Moral aufgezehrt. Achte beim nächsten Versuch früher auf diese Zahl.'
  ],
  hauptstadt: [
    `Kyjiw war ${txt_Z.kyjiwRunden} Runden in Folge besetzt. Damit ist die Verteidigung in dieser Partie gescheitert.`,
    'Die Hauptstadt konnte nicht rechtzeitig zurückgewonnen werden. Halte beim nächsten Versuch stärkere Kräfte rund um Kyjiw.'
  ]
};

// Schlusstexte je Szenario (Vorrang vor ENDTEXTE; fehlende Stufen nehmen ENDTEXTE)
const ENDTEXTE_SZENARIO = {
  gegenoffensive: {
    grosserSieg: ['Die Offensive hat fast alle besetzten Regionen befreit. Nur wenige bleiben in russischer Hand.'],
    standgehalten: ['Die Offensive hat Regionen befreit, doch ein großer Teil des besetzten Gebiets bleibt in russischer Hand.'],
    schwer: ['Die Offensive ist früh stecken geblieben. Kaum eine Region wurde befreit.'],
    verloren: ['Russische Gegenangriffe haben deine Truppen zurückgeworfen. Am Ende hältst du weniger als zu Beginn.']
  },
  donbass2014: {
    grosserSieg: ['Donezk und Luhansk stehen wieder unter ukrainischer Kontrolle. Die Krim bleibt besetzt.'],
    standgehalten: ['Donezk ist zurückgewonnen und gehalten. Um Luhansk wird weiter gekämpft.'],
    schwer: ['Die Front im Donbass erstarrt. Donezk und Luhansk bleiben außerhalb ukrainischer Kontrolle, der Rest des Landes ist sicher.'],
    verloren: ['Der Gegner hat über den Donbass hinaus Gebiet gewonnen. Deine Armee braucht Zeit, um sich neu aufzustellen.']
  }
};

// Pflichtsatz für den Startbildschirm (Leitlinie 5)
const HINWEIS_START = 'Stark vereinfachtes Strategiespiel, keine genaue Abbildung des realen Krieges.';

// Ladetipps: je ein Satz
const LADETIPPS = [
  'Infanterie in einer befestigten Stadt ist schwer zu vertreiben.',
  `Zangenangriff: Greifen Einheiten aus zwei Regionen zugleich an, ist der Angriff ${txt_Z.flankeProzent} % stärker.`,
  'Artillerie allein verteidigt schwach, stelle deshalb immer Infanterie dazu.',
  `Eroberst du eine Region in Russland oder Belarus, sinkt die Unterstützung des Westens um ${txt_Z.fremdgebiet}.`,
  `Jede Stufe Flugabwehr fängt ${txt_Z.flugabwehrChance} von 100 Raketen zusätzlich ab.`,
  `Eine Fabrik bringt erst nach ${txt_Z.fabrikDauer} Runden mehr Geld, baue sie also früh und weit hinter der Front.`,
  `Halte Kyjiw unbedingt, denn fällt die Hauptstadt, sinkt die Moral um ${txt_Z.kyjiwMoral}.`,
  'Eine Rede an die Partner wirkt nur, solange du Kyjiw hältst.',
  `Mobilisieren bringt ${txt_Z.mobRekruten} Rekruten, kostet aber ${txt_Z.mobMoral} Moral und geht nur alle ${txt_Z.mobAbstand} Runden.`,
  'Einheiten, die in dieser Runde gekämpft haben, kannst du erst in der nächsten auffüllen.'
];
