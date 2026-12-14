// ===== TON: kurze, selbst erzeugte Klänge über die Web Audio API (Agent ton, Präfix ton_) =====
// Aufruf: ton('klick'). Spielt nur bei eingeschaltetem Ton und erst nach einer Nutzeraktion.
// Keine Dateien, Zufall nur aus festem Zahlengenerator, jeder Fehler wird still geschluckt.

// Tonhöhen in Hertz (gleichstufig, a' = 440)
const ton_hz = {
  G2: 98.0, A2: 110.0, C3: 130.81, D3: 146.83, G3: 196.0, A3: 220.0, B3: 233.08,
  C4: 261.63, D4: 293.66, ES4: 311.13, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, H5: 987.77, C6: 1046.5, E6: 1318.51
};

// Jeder Klang ist eine Liste von Stimmen: [art, frequenz, beginn, dauer, lautstaerke, zielfrequenz]
// Arten: 'sinus' und 'dreieck' (weich, klingt aus) · 'glocke' (mit Obertönen) · 'blech' (gehaltener Signalton)
//        'pauke' (tiefer, weicher Schlag) · 'hauch' (leises gefiltertes Rauschen)
const ton_klaenge = {
  // Bedienung
  klick:    [['sinus', 760, 0, 0.07, 0.28, 520], ['dreieck', 1520, 0, 0.03, 0.06, 0]],
  auswahl:  [['dreieck', ton_hz.D5, 0, 0.14, 0.26, 0], ['dreieck', ton_hz.A5, 0.08, 0.2, 0.24, 0],
             ['sinus', ton_hz.A4, 0.08, 0.2, 0.1, 0]],
  kaufen:   [['glocke', ton_hz.H5, 0, 0.16, 0.2, 0], ['glocke', ton_hz.E6, 0.09, 0.34, 0.22, 0]],
  fehler:   [['dreieck', ton_hz.B3, 0, 0.12, 0.34, 0], ['dreieck', ton_hz.A3, 0.13, 0.2, 0.34, 0],
             ['sinus', ton_hz.A2, 0.13, 0.2, 0.16, 0]],
  // Befehle
  bewegen:  [['hauch', 500, 0, 0.3, 0.3, 1500], ['dreieck', ton_hz.G3, 0, 0.12, 0.24, 0],
             ['dreieck', ton_hz.C4, 0.14, 0.18, 0.24, 0]],
  angriff:  [['pauke', ton_hz.D3, 0, 0.26, 0.4, 0], ['pauke', ton_hz.D3, 0.17, 0.38, 0.36, 0],
             ['blech', ton_hz.D4, 0, 0.13, 0.13, 0], ['blech', ton_hz.D4, 0.17, 0.36, 0.15, 0]],
  // Gefechtsausgang
  sieg:       [['glocke', ton_hz.C5, 0, 0.3, 0.2, 0], ['glocke', ton_hz.E5, 0.1, 0.3, 0.2, 0],
               ['glocke', ton_hz.G5, 0.2, 0.36, 0.22, 0], ['sinus', ton_hz.C4, 0.2, 0.36, 0.12, 0]],
  niederlage: [['dreieck', ton_hz.G4, 0, 0.24, 0.26, 0], ['dreieck', ton_hz.ES4, 0.15, 0.24, 0.26, 0],
               ['dreieck', ton_hz.C4, 0.3, 0.26, 0.28, 0], ['sinus', ton_hz.C3, 0.3, 0.26, 0.2, 0]],
  patt:       [['dreieck', ton_hz.D4, 0, 0.2, 0.22, 0], ['dreieck', ton_hz.A4, 0, 0.2, 0.16, 0],
               ['dreieck', ton_hz.D4, 0.21, 0.3, 0.22, 0], ['dreieck', ton_hz.G4, 0.21, 0.3, 0.16, 0]],
  // Rundenablauf
  ereignis:   [['glocke', ton_hz.A4, 0, 0.54, 0.2, 0], ['glocke', ton_hz.E5, 0.11, 0.44, 0.18, 0],
               ['glocke', ton_hz.H5, 0.22, 0.33, 0.14, 0]],
  rundenende: [['dreieck', ton_hz.G4, 0, 0.22, 0.24, 0], ['dreieck', ton_hz.D4, 0.17, 0.22, 0.24, 0],
               ['dreieck', ton_hz.G3, 0.34, 0.22, 0.28, 0], ['sinus', ton_hz.G2, 0.34, 0.22, 0.2, 0]],
  bericht:    [['sinus', ton_hz.C6, 0, 0.045, 0.16, 0], ['sinus', ton_hz.C6, 0.08, 0.045, 0.16, 0],
               ['sinus', ton_hz.C6, 0.16, 0.045, 0.16, 0], ['glocke', ton_hz.C5, 0.26, 0.3, 0.2, 0],
               ['sinus', ton_hz.G3, 0.26, 0.3, 0.1, 0]],
  // Spielende (Fanfaren, höchstens 1,5 s)
  spielsieg:  [['blech', ton_hz.G4, 0, 0.16, 0.16, 0], ['blech', ton_hz.C5, 0.18, 0.16, 0.16, 0],
               ['blech', ton_hz.E5, 0.36, 0.16, 0.16, 0], ['blech', ton_hz.G5, 0.54, 0.28, 0.17, 0],
               ['blech', ton_hz.C5, 0.86, 0.6, 0.1, 0], ['blech', ton_hz.E5, 0.86, 0.6, 0.1, 0],
               ['blech', ton_hz.G5, 0.86, 0.6, 0.1, 0], ['glocke', ton_hz.C6, 0.86, 0.6, 0.12, 0],
               ['pauke', ton_hz.C3, 0.86, 0.5, 0.3, 0]],
  spielniederlage: [['dreieck', ton_hz.A4, 0, 0.34, 0.24, 0], ['dreieck', ton_hz.F4, 0.3, 0.34, 0.24, 0],
               ['dreieck', ton_hz.D4, 0.6, 0.34, 0.24, 0], ['sinus', ton_hz.D3, 0.9, 0.56, 0.2, 0],
               ['dreieck', ton_hz.A3, 0.9, 0.56, 0.16, 0], ['dreieck', ton_hz.D4, 0.9, 0.56, 0.14, 0],
               ['dreieck', ton_hz.F4, 0.9, 0.56, 0.12, 0], ['pauke', ton_hz.D3, 0.9, 0.5, 0.2, 0]]
};

let ton_ctx = null;          // AudioContext, entsteht erst beim ersten Klang nach einer Nutzeraktion
let ton_ausgang = null;      // Sammelregler vor dem Lautsprecher
let ton_gesperrt = false;    // true, wenn der Browser keinen Ton kann
let ton_geste = false;       // Nutzer hat schon geklickt, getippt oder eine Taste gedrückt
let ton_rauschCtx = null;    // Rauschpuffer gehört zu genau einem Kontext
let ton_rauschPuffer = null;
let ton_zuletzt = {};        // name -> Zeitpunkt des letzten Abspielens (ms)
let ton_laufend = [];        // Endzeitpunkte laufender Klänge (ms)

// Erste Nutzeraktion merken (nur im Browser; Fangphase, damit der Klick selbst schon klingt)
try {
  if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
    const ton_arten = ['pointerdown', 'mousedown', 'touchend', 'keydown', 'click'];
    const ton_merke = function () {
      ton_geste = true;
      try { for (const a of ton_arten) window.removeEventListener(a, ton_merke, true); } catch (e) { /* still */ }
    };
    for (const a of ton_arten) window.addEventListener(a, ton_merke, true);
  }
} catch (e) { /* still */ }

// Gab es schon eine Nutzeraktion?
function ton_gesteErfolgt() {
  if (ton_geste) return true;
  try {
    return typeof navigator !== 'undefined' && !!navigator && !!navigator.userActivation && navigator.userActivation.hasBeenActive === true;
  } catch (e) { return false; }
}

// Gesamtdauer eines Klangs in Sekunden (0 bei unbekanntem Namen)
function ton_dauer(name) {
  if (!Object.prototype.hasOwnProperty.call(ton_klaenge, name)) return 0;
  let ende = 0;
  for (const s of ton_klaenge[name]) ende = Math.max(ende, s[2] + s[3]);
  return ende;
}

// Kennlinie des Schutzbegrenzers: bis 0,6 unverändert, darüber weich gegen 1 (kein hartes Übersteuern)
function ton_kennlinie() {
  const n = 2049, kurve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * 4 - 2, a = Math.abs(s);      // Eingang −2 … +2
    const w = a <= 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38);
    kurve[i] = s < 0 ? -w : w;
  }
  return kurve;
}

// Sammelregler mit Schutzbegrenzer für einen Kontext anlegen. Einzelne Klänge bleiben unverändert,
// nur die Summe mehrerer Klänge wird gezähmt. (Bewusst kein Kompressor: der dämpft im Browser den ersten Klang.)
function ton_ausgangFuer(ctx) {
  const regler = ctx.createGain();
  if (typeof ctx.createWaveShaper === 'function') {
    const former = ctx.createWaveShaper();
    former.curve = ton_kennlinie();
    regler.gain.value = 0.5;            // Kennlinie deckt Summen bis 2 ab
    regler.connect(former);
    former.connect(ctx.destination);
  } else {
    regler.gain.value = 0.8;
    regler.connect(ctx.destination);
  }
  return regler;
}

// Kontext holen oder beim ersten Mal anlegen
function ton_kontext() {
  if (ton_ctx) return ton_ctx;
  if (ton_gesperrt) return null;
  const Klasse = window.AudioContext || window.webkitAudioContext;
  if (typeof Klasse !== 'function') { ton_gesperrt = true; return null; }
  try {
    ton_ctx = new Klasse();
    ton_ausgang = ton_ausgangFuer(ton_ctx);
  } catch (e) {
    ton_ctx = null; ton_ausgang = null; ton_gesperrt = true;
  }
  return ton_ctx;
}

// Knoten nach dem Ausklingen wieder lösen
function ton_raeume(quelle, knoten) {
  quelle.onended = function () {
    try { quelle.disconnect(); for (const k of knoten) k.disconnect(); } catch (e) { /* still */ }
  };
}

// Ausklingende Hüllkurve: kurzer Anstieg, dann weich auf null
function ton_huelle(param, t, d, v, anstieg) {
  const a = Math.min(anstieg, d * 0.3);
  param.setValueAtTime(0.0001, t);
  param.linearRampToValueAtTime(v, t + a);
  param.exponentialRampToValueAtTime(0.0001, t + d);
}

// Ein einzelner Oszillator mit ausklingender Hüllkurve
function ton_osz(ctx, ziel, form, f, t, d, v, f2, anstieg) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = form;
  o.frequency.setValueAtTime(f, t);
  if (f2 > 0) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  ton_huelle(g.gain, t, d, v, anstieg);
  o.connect(g); g.connect(ziel);
  o.start(t); o.stop(t + d + 0.01);
  ton_raeume(o, [g]);
}

// Gehaltener, warmer Signalton: zwei leicht verstimmte Sägezähne hinter einem Tiefpass
function ton_blech(ctx, ziel, f, t, d, v) {
  const filter = ctx.createBiquadFilter(), g = ctx.createGain();
  const an = Math.min(0.025, d * 0.25), ab = Math.min(0.09, d * 0.4);
  filter.type = 'lowpass';
  filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(f * 1.5, t);
  filter.frequency.linearRampToValueAtTime(f * 4, t + an * 2);
  filter.frequency.linearRampToValueAtTime(f * 2.2, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + an);
  g.gain.setValueAtTime(v, t + d - ab);
  g.gain.linearRampToValueAtTime(0.0001, t + d);
  filter.connect(g); g.connect(ziel);
  for (const faktor of [1, 1.004]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * faktor, t);
    o.connect(filter);
    o.start(t); o.stop(t + d + 0.01);
    ton_raeume(o, faktor === 1 ? [filter, g] : []);
  }
}

// Leises Rauschen aus einem festen Zahlengenerator, je Kontext einmal erzeugt
function ton_rauschen(ctx) {
  if (ton_rauschCtx === ctx && ton_rauschPuffer) return ton_rauschPuffer;
  const laenge = Math.floor(ctx.sampleRate * 0.5);
  const puffer = ctx.createBuffer(1, laenge, ctx.sampleRate);
  const daten = puffer.getChannelData(0);
  let z = 20220224;
  for (let i = 0; i < laenge; i++) {
    z = (Math.imul(z, 1664525) + 1013904223) | 0;
    daten[i] = (z >>> 8) / 8388608 - 1;
  }
  ton_rauschCtx = ctx; ton_rauschPuffer = puffer;
  return puffer;
}

// Weicher Hauch: Rauschen durch einen wandernden Bandpass
function ton_hauch(ctx, ziel, f, t, d, v, f2) {
  const q = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
  q.buffer = ton_rauschen(ctx);
  q.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(f, t);
  filter.frequency.exponentialRampToValueAtTime(f2 > 0 ? f2 : f, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + d * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  q.connect(filter); filter.connect(g); g.connect(ziel);
  q.start(t); q.stop(t + d + 0.01);
  ton_raeume(q, [filter, g]);
}

// Eine Stimme aus der Klangtabelle einplanen
function ton_stimme(ctx, ziel, t0, s) {
  const art = s[0], f = s[1], t = t0 + s[2], d = s[3], v = s[4], f2 = s[5] || 0;
  if (art === 'glocke') {
    ton_osz(ctx, ziel, 'sine', f, t, d, v, 0, 0.004);
    ton_osz(ctx, ziel, 'sine', f * 2, t, d * 0.6, v * 0.3, 0, 0.004);
    ton_osz(ctx, ziel, 'sine', f * 3.01, t, d * 0.35, v * 0.12, 0, 0.004);
  } else if (art === 'blech') {
    ton_blech(ctx, ziel, f, t, d, v);
  } else if (art === 'pauke') {
    ton_osz(ctx, ziel, 'sine', f * 1.5, t, d, v, f, 0.005);
    ton_osz(ctx, ziel, 'triangle', f, t, d * 0.7, v * 0.3, 0, 0.005);
  } else if (art === 'hauch') {
    ton_hauch(ctx, ziel, f, t, d, v, f2);
  } else {
    ton_osz(ctx, ziel, art === 'dreieck' ? 'triangle' : 'sine', f, t, d, v, f2, 0.008);
  }
}

// Einen Klang ab Zeitpunkt t0 in einen Kontext einplanen (auch für OfflineAudioContext); liefert die Dauer
function ton_spiele(ctx, ziel, name, t0) {
  if (!Object.prototype.hasOwnProperty.call(ton_klaenge, name)) return 0;
  for (const s of ton_klaenge[name]) ton_stimme(ctx, ziel, t0, s);
  return ton_dauer(name);
}

// Schutz vor Klanggewitter: derselbe Klang nicht doppelt, höchstens 3 Klänge gleichzeitig (Fanfaren immer)
function ton_frei(name, jetzt) {
  if (Object.prototype.hasOwnProperty.call(ton_zuletzt, name) && jetzt - ton_zuletzt[name] < 60) return false;
  ton_laufend = ton_laufend.filter(function (ende) { return ende > jetzt; });
  return ton_laufend.length < 3 || name === 'spielsieg' || name === 'spielniederlage';
}

// Öffentlich: spielt den Klang mit diesem Namen, wenn der Ton eingeschaltet ist
function ton(name) {
  try {
    if (typeof window === 'undefined' || !window) return;
    if (typeof state === 'undefined' || !state || !state.einstellungen || !state.einstellungen.ton) return;
    if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(ton_klaenge, name)) return;
    if (!ton_gesteErfolgt()) return;
    const ctx = ton_kontext();
    if (!ctx || !ton_ausgang) return;
    const jetzt = Date.now();
    if (!ton_frei(name, jetzt)) return;
    const los = function () {
      ton_zuletzt[name] = jetzt;
      ton_laufend.push(jetzt + Math.round(ton_dauer(name) * 1000));
      ton_spiele(ctx, ton_ausgang, name, ctx.currentTime + 0.012);
    };
    if (ctx.state === 'running') { los(); return; }
    // Kontext ruht noch (Browserschutz): aufwecken und nur spielen, wenn das sofort gelingt
    if (typeof ctx.resume !== 'function') return;
    const zusage = ctx.resume();
    if (zusage && typeof zusage.then === 'function') {
      zusage.then(function () {
        try { if (ctx.state === 'running' && Date.now() - jetzt < 250) los(); } catch (e) { /* still */ }
      }, function () { /* still */ });
    }
  } catch (e) { /* still */ }
}
