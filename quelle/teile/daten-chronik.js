// ===== DATEN: CHRONIK (Agent chronik, Präfix ch_) =====
// Je Monat ein nüchterner Satz zum wichtigsten realen Geschehen (Front/Diplomatie), höchstens 160 Zeichen.
// Abdeckung: 2014-02 bis 2015-02 und 2022-02 bis 2026-12 (Stand: 13.12.2026). Belege: pruefung/chronik/QUELLEN.md
// Keine Opferzahlen, keine Personennamen. Fehlt ein Monat, liefert chronikText ''.
const CHRONIK = {
  // --- 2014/15: Krim und Donbass ---
  '2014-02': 'In der Realität: Nach den Maidan-Protesten wechselt in Kyjiw die Regierung; Ende Februar besetzen Bewaffnete ohne Abzeichen Schlüsselstellen der Krim.',
  '2014-03': 'In der Realität: Russland annektiert die Krim nach einem international nicht anerkannten „Referendum“; die UN-Vollversammlung erklärt es für ungültig.',
  '2014-04': 'In der Realität: Bewaffnete besetzen Verwaltungsgebäude in Donezk, Luhansk und Slowjansk; die Ukraine beginnt einen „Anti-Terror-Einsatz“ im Osten.',
  '2014-05': 'In der Realität: Separatisten halten nicht anerkannte „Referenden“ ab; die Ukraine wählt einen Präsidenten; Kämpfe um den Flughafen Donezk beginnen.',
  '2014-06': 'In der Realität: Die Ukraine unterzeichnet den Rest des EU-Assoziierungsabkommens; eine kurze Waffenruhe im Donbass hält nicht.',
  '2014-07': 'In der Realität: Ukrainische Truppen gewinnen Slowjansk und Kramatorsk zurück; Flug MH17 wird über dem Donbass abgeschossen, der Westen verschärft Sanktionen.',
  '2014-08': 'In der Realität: Reguläre russische Truppen greifen offen ein; ukrainische Verbände werden bei Ilowajsk eingeschlossen, die Offensive bricht ab.',
  '2014-09': 'In der Realität: Das Minsker Protokoll vereinbart eine Waffenruhe; sie bleibt brüchig, der Kampf um den Flughafen Donezk geht weiter.',
  '2014-10': 'In der Realität: Die Ukraine wählt ein neues Parlament; an der Kontaktlinie im Donbass wird trotz Waffenruhe weiter gekämpft.',
  '2014-11': 'In der Realität: Die Separatisten halten nicht anerkannte „Wahlen“ ab; um den Flughafen Donezk wird weiter gekämpft.',
  '2014-12': 'In der Realität: Das ukrainische Parlament gibt den blockfreien Status auf; in Russland stürzt der Rubel unter dem Druck von Sanktionen und Ölpreis.',
  '2015-01': 'In der Realität: Ukrainische Truppen verlieren den Flughafen Donezk; neue Offensiven der Separatisten richten sich gegen Mariupol und Debalzewe.',
  '2015-02': 'In der Realität: Das Abkommen „Minsk II“ wird geschlossen; kurz danach müssen ukrainische Truppen den Knotenpunkt Debalzewe räumen.',
  // --- 2022 ---
  '2022-02': 'In der Realität: Am 24. Februar beginnt Russland die groß angelegte Invasion aus Norden, Osten und Süden; der Westen verhängt harte Sanktionen.',
  '2022-03': 'In der Realität: Der Vorstoß auf Kyjiw bleibt stecken; Cherson fällt, Mariupol wird eingeschlossen; Gespräche in Istanbul bleiben ohne Ergebnis.',
  '2022-04': 'In der Realität: Russland zieht sich aus dem Norden um Kyjiw, Tschernihiw und Sumy zurück; der Kreuzer „Moskwa“ sinkt im Schwarzen Meer.',
  '2022-05': 'In der Realität: Die letzten Verteidiger von Mariupol im Stahlwerk Asowstal geben auf; Finnland und Schweden beantragen den NATO-Beitritt.',
  '2022-06': 'In der Realität: Die Ukraine wird EU-Beitrittskandidat; Sjewjerodonezk fällt nach langen Kämpfen, die Schlangeninsel wird zurückgewonnen.',
  '2022-07': 'In der Realität: Lyssytschansk fällt; ein Getreideabkommen öffnet Häfen am Schwarzen Meer; HIMARS-Raketenwerfer treffen russischen Nachschub.',
  '2022-08': 'In der Realität: Explosionen treffen Flugplätze auf der Krim; die Lage um das AKW Saporischschja führt zu einer Mission der Atomenergiebehörde.',
  '2022-09': 'In der Realität: Ukrainische Offensive befreit große Teile des Gebiets Charkiw; Russland ruft eine Teilmobilmachung aus und annektiert vier Gebiete.',
  '2022-10': 'In der Realität: Eine Explosion beschädigt die Krim-Brücke; Russland beginnt eine Raketen- und Drohnenkampagne gegen die ukrainische Energieversorgung.',
  '2022-11': 'In der Realität: Russland räumt das rechte Dnipro-Ufer; die Stadt Cherson wird befreit.',
  '2022-12': 'In der Realität: Schwere Kämpfe um Bachmut; Angriffe auf das Stromnetz gehen weiter; die USA sagen ein Patriot-Flugabwehrsystem zu.',
  // --- 2023 ---
  '2023-01': 'In der Realität: Soledar fällt nach heftigen Kämpfen; westliche Staaten sagen erstmals Kampfpanzer wie Leopard 2 und Abrams zu.',
  '2023-02': 'In der Realität: Ein Jahr Krieg; Russland greift bei Bachmut und Wuhledar an, kommt aber nur langsam voran.',
  '2023-03': 'In der Realität: Der Internationale Strafgerichtshof erlässt Haftbefehle wegen Verschleppung ukrainischer Kinder; um Bachmut wird weiter gekämpft.',
  '2023-04': 'In der Realität: Finnland tritt der NATO bei; die Ukraine bereitet mit westlichen Panzern eine Gegenoffensive vor.',
  '2023-05': 'In der Realität: Russland meldet die Einnahme von Bachmut; die Ukraine setzt erstmals britische Marschflugkörper Storm Shadow ein.',
  '2023-06': 'In der Realität: Der Kachowka-Staudamm wird zerstört; die ukrainische Gegenoffensive im Süden beginnt; in Russland meutert kurz eine Söldnergruppe.',
  '2023-07': 'In der Realität: Russland kündigt das Getreideabkommen; die ukrainische Gegenoffensive kommt an dichten Minenfeldern nur langsam voran.',
  '2023-08': 'In der Realität: Ukrainische Truppen befreien das Dorf Robotyne im Süden; ein Durchbruch durch die russischen Linien gelingt nicht.',
  '2023-09': 'In der Realität: Raketen- und Seedrohnenangriffe treffen die Schwarzmeerflotte in Sewastopol; die Flotte verlegt Schiffe nach Osten.',
  '2023-10': 'In der Realität: Russland beginnt eine Großoffensive auf Awdijiwka; die Ukraine setzt erstmals ATACMS-Raketen ein.',
  '2023-11': 'In der Realität: Ukrainische Truppen halten einen Brückenkopf bei Krynky am linken Dnipro-Ufer; die Front erstarrt weitgehend.',
  '2023-12': 'In der Realität: Die EU beschließt, Beitrittsverhandlungen mit der Ukraine aufzunehmen; weitere US-Hilfe bleibt im Kongress blockiert.',
  // --- 2024 ---
  '2024-01': 'In der Realität: Ukrainische Langstreckendrohnen treffen vermehrt Ölanlagen in Russland; die Munition der ukrainischen Artillerie wird knapp.',
  '2024-02': 'In der Realität: Ukrainische Truppen ziehen sich aus Awdijiwka zurück; die EU beschließt ein Hilfspaket über 50 Milliarden Euro.',
  '2024-03': 'In der Realität: Russische Großangriffe treffen das ukrainische Energiesystem; ukrainische Drohnen treffen mehrere russische Raffinerien.',
  '2024-04': 'In der Realität: Der US-Kongress gibt nach monatelanger Blockade ein großes Hilfspaket frei; die Ukraine verschärft ihr Mobilisierungsgesetz.',
  '2024-05': 'In der Realität: Russland eröffnet eine neue Offensive im Norden des Gebiets Charkiw, Kämpfe um Wowtschansk; der Vorstoß wird gebremst.',
  '2024-06': 'In der Realität: Die EU eröffnet Beitrittsverhandlungen mit der Ukraine; die G7 vereinbaren einen Kredit aus Erträgen russischen Vermögens.',
  '2024-07': 'In der Realität: Der NATO-Gipfel in Washington sagt weitere Flugabwehr zu; Russland drängt im Donbass langsam Richtung Pokrowsk vor.',
  '2024-08': 'In der Realität: Ukrainische Truppen stoßen überraschend in das russische Gebiet Kursk vor; die ersten F-16-Kampfflugzeuge sind im Einsatz.',
  '2024-09': 'In der Realität: Russland rückt im Donbass weiter auf Pokrowsk vor und beginnt Gegenangriffe im Gebiet Kursk.',
  '2024-10': 'In der Realität: Ukrainische Truppen räumen Wuhledar; Berichte über nordkoreanische Soldaten in Russland verdichten sich.',
  '2024-11': 'In der Realität: Die Ukraine darf ATACMS auch auf russisches Gebiet einsetzen; Russland feuert eine neue Mittelstreckenrakete auf Dnipro.',
  '2024-12': 'In der Realität: Russische Truppen rücken im Süden des Gebiets Donezk auf Kurachowe vor; Angriffe auf das Energienetz halten an.',
  // --- 2025 ---
  '2025-01': 'In der Realität: Der russische Gastransit durch die Ukraine endet; Russland nimmt Kurachowe ein und drückt weiter auf Pokrowsk.',
  '2025-02': 'In der Realität: Die USA und Russland sprechen in Riad erstmals direkt über ein Kriegsende; die Ukraine ist nicht beteiligt.',
  '2025-03': 'In der Realität: Die USA setzen Hilfe kurz aus; die Ukraine stimmt einer 30-tägigen Waffenruhe zu, Russland nicht; Rückzug aus großen Teilen von Kursk.',
  '2025-04': 'In der Realität: Russland meldet die Rückeroberung des Gebiets Kursk; die USA und die Ukraine unterzeichnen ein Rohstoffabkommen.',
  '2025-05': 'In der Realität: In Istanbul verhandeln Russland und die Ukraine erstmals seit 2022 direkt; Ergebnis ist ein großer Gefangenenaustausch.',
  '2025-06': 'In der Realität: Ukrainische Drohnen treffen Langstreckenbomber auf Flugplätzen tief in Russland; Russland meldet, das Gebiet Dnipropetrowsk erreicht zu haben.',
  '2025-07': 'In der Realität: Russland setzt Rekordzahlen an Drohnen gegen ukrainische Städte ein; europäische Staaten kaufen US-Waffen für die Ukraine.',
  '2025-08': 'In der Realität: Ein Gipfel der USA und Russlands in Alaska bringt keine Waffenruhe; Russland setzt seine Sommeroffensive im Donbass fort.',
  '2025-09': 'In der Realität: Russische Drohnen dringen in den polnischen Luftraum ein und werden abgeschossen; die NATO verstärkt ihre Ostflanke.',
  '2025-10': 'In der Realität: Die USA verhängen Sanktionen gegen die großen russischen Ölkonzerne; Russland bedrängt Pokrowsk und Myrnohrad.',
  '2025-11': 'In der Realität: Ein US-Friedensplan wird bekannt und in Genf mit der Ukraine überarbeitet; die Kämpfe um Pokrowsk gehen weiter.',
  '2025-12': 'In der Realität: Russland meldet die Einnahme von Siwersk und Huljajpole; die EU beschließt einen Kredit über 90 Milliarden Euro für 2026–27.',
  // --- 2026 ---
  '2026-01': 'In der Realität: Bei strengem Frost treffen Großangriffe das Energienetz; in Abu Dhabi verhandeln die USA, die Ukraine und Russland erstmals zu dritt.',
  '2026-02': 'In der Realität: Weitere von den USA vermittelte Gespräche in Abu Dhabi und Genf bringen keinen Durchbruch; um Gebietsfragen wird gerungen.',
  '2026-03': 'In der Realität: Die Gespräche stocken; Russland beginnt eine Frühjahrsoffensive im Donbass und im Süden, die kaum Gelände gewinnt.',
  '2026-04': 'In der Realität: Die russische Frühjahrsoffensive gegen Kostjantyniwka und Richtung Saporischschja kommt kaum voran.',
  '2026-05': 'In der Realität: Eine von den USA vermittelte 72-stündige Waffenruhe um den 9. Mai wird nur teilweise eingehalten; danach wird weiter gekämpft.',
  '2026-06': 'In der Realität: Russische Truppen dringen in Kostjantyniwka ein; ukrainische Drohnen treffen erneut Raffinerien bis in den Raum Moskau.',
  '2026-07': 'In der Realität: Russische Trupps sickern in große Teile von Kostjantyniwka ein; der russische Vormarsch insgesamt verlangsamt sich.',
  '2026-08': 'In der Realität: Russland greift Kyjiw mit einer der schwersten Raketenwellen des Krieges an und rückt Richtung Slowjansk und Kramatorsk vor.',
  '2026-09': 'In der Realität: US-Gesandte verhandeln in Moskau und Kyjiw, Kyjiw bleibt drei Tage von Angriffen verschont; Gegenangriffe im Gebiet Dnipropetrowsk.',
  '2026-10': 'In der Realität: Ukrainische Drohnenwellen legen mehrfach die Moskauer Flughäfen lahm und treffen Raffinerien; Russland greift das Stromnetz an.',
  '2026-11': 'In der Realität: Ukrainische Gegenangriffe gewinnen im Norden des Gebiets Charkiw Gelände zurück; Gespräche über Gebietsfragen bleiben ohne Ergebnis.',
  '2026-12': 'In der Realität: Bis Mitte Dezember sind die Fronten weitgehend festgefahren; Russland drängt auf Orichiw, Gespräche bringen keinen Durchbruch.'
};

// Schlüssel 'JJJJ-MM' aus Jahr und Monat (1–12); ungültig → ''
function ch_schluessel(jahr, monat) {
  const ok = function (x) { return typeof x === 'number' || (typeof x === 'string' && /^[0-9]{1,4}$/.test(x)); };
  if (!ok(jahr) || !ok(monat)) return '';
  const j = Number(jahr), m = Number(monat);
  if (!Number.isInteger(j) || !Number.isInteger(m) || m < 1 || m > 12 || j < 1000 || j > 9999) return '';
  return j + '-' + (m < 10 ? '0' : '') + m;
}

// Realer Satz zum Monat oder '' (Monat 1–12)
function chronikText(jahr, monat) {
  const k = ch_schluessel(jahr, monat);
  if (k === '' || !Object.prototype.hasOwnProperty.call(CHRONIK, k)) return '';
  return CHRONIK[k];
}

// Chroniksatz zu einer Runde des laufenden Szenarios (Runde 1 = Startmonat); ohne Spiel ''
function ch_fuerRunde(runde) {
  if (typeof szenario !== 'function' || typeof state === 'undefined' || state === null) return '';
  const sz = szenario();
  if (!sz) return '';
  const r = Number(runde === undefined || runde === null ? state.runde : runde);
  if (!Number.isInteger(r) || r < 1) return '';
  const index = (Number(sz.startMonat) || 1) - 1 + (r - 1);
  return chronikText((Number(sz.startJahr) || 2022) + Math.floor(index / 12), (index % 12) + 1);
}
