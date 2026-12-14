// audio.js — sons
// Synthèse de la batterie (SYNTH), clic du décompte, kit d'échantillons LM-2 (smplr) et nuances.
// Tout passe par masterGain puis le limiteur, y compris les échantillons.

const pctToGain = pct => pct <= 0 ? 0 : Math.pow(10, ((pct - 100) * 0.24) / 20);
let ctx, noiseBuf, masterGain, limiter, volume = pctToGain(50);
let hitGain = 1; // volume de la frappe en cours (synthé), réglé par playVoice selon la nuance

function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();

  limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.0;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.05;

  masterGain = ctx.createGain();
  masterGain.gain.value = volume;
  masterGain.connect(limiter).connect(ctx.destination);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  loadKit().catch(e => console.warn("LM-2 indisponible, synthé utilisé :", e.message)); // échantillons en tâche de fond
}
function setVolume(pct) {
  volume = pctToGain(pct);
  if (masterGain) masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
}
function noise(t, dur, freq, vol) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol * hitGain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(masterGain); src.start(t); src.stop(t + dur);
}
function osc(t, f0, f1, dur, vol, type = "sine") {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol * hitGain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(masterGain); o.start(t); o.stop(t + dur);
}
const SYNTH = {
  kick: t => osc(t, 150, 45, 0.35, 0.9),
  snare: t => { noise(t, 0.18, 1500, 0.45); osc(t, 220, 140, 0.12, 0.35, "triangle"); },
  tom: t => osc(t, 200, 90, 0.3, 0.65),
  chat: t => noise(t, 0.05, 7000, 0.25),
  ohat: t => noise(t, 0.3, 6000, 0.25),
  crash: t => noise(t, 1.2, 4000, 0.35),
};
const click = (t, accent) => osc(t, accent ? 1600 : 1000, accent ? 1500 : 950, 0.05, 0.3, "square");

// ---------- Sons : kit LM-2 (smplr), synthé en secours ----------
// smplr est chargé en module dans index.html (window.DrumMachine). Le kit se charge tout seul au premier son ;
// tant qu'il n'est pas prêt, ou s'il est indisponible (pas de réseau), le synthé ci-dessus joue à sa place.
let kit = null, kitReady = false;
const KIT_NOTE = { kick: "kick", snare: "snare-m", tom: "tom-m", chat: "hhclosed", ohat: "hhopen", crash: "crash" }; // échantillons du LM-2
async function loadKit() {
  if (!window.DrumMachine) throw new Error("smplr n'est pas chargé (réseau ?)");
  const k = window.DrumMachine(ctx, { instrument: "LM-2", destination: masterGain }); // sortie vers masterGain + limiteur
  await k.ready;                                       // attend le chargement des échantillons
  kit = k; kitReady = true;
}

// ---------- Nuances et point d'entrée unique ----------
// 1 = fantôme, 2 = normale, 3 = accent. gain : synthé (la normale garde ton réglage d'origine). midi : vélocité smplr, dont le volume suit (vel/127)² :
// fantôme ≈ −14 dB, normale = référence, accent ≈ +7 dB. Le limiteur empêche la saturation si le volume général est élevé.
const VELOCITY = { 1: { gain: .3, midi: 38 }, 2: { gain: 1, midi: 85 }, 3: { gain: 1.8, midi: 127 } };
function playVoice(kind, t, level = 2) {
  const v = VELOCITY[level] || VELOCITY[2], note = kitReady && KIT_NOTE[kind];
  if (note) {
    try { kit.start({ note, time: t, velocity: v.midi }); return; }
    catch (e) { console.warn("LM-2 : " + e.message + " → synthé utilisé"); kitReady = false; }
  }
  hitGain = v.gain; SYNTH[kind](t); hitGain = 1;
}
// Compatibilité : un ancien appel VOICES[kind](t) passe aussi par le kit choisi (nuance normale par défaut)
const VOICES = Object.fromEntries(Object.keys(SYNTH).map(k => [k, (t, level) => playVoice(k, t, level)]));