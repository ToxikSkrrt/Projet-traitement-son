// audio.js — sons
// Synthèse de la batterie (VOICES) et clic du décompte, avec la Web Audio API.

const pctToGain = pct => pct <= 0 ? 0 : Math.pow(10, ((pct - 100) * 0.24) / 20);
let ctx, noiseBuf, masterGain, limiter, volume = pctToGain(50);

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
}
function setVolume(pct) {
  volume = pctToGain(pct);
  if (masterGain) masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
}
function noise(t, dur, freq, vol) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(masterGain); src.start(t); src.stop(t + dur);
}
function osc(t, f0, f1, dur, vol, type = "sine") {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(masterGain); o.start(t); o.stop(t + dur);
}
const VOICES = {
  kick: t => osc(t, 150, 45, 0.35, 0.9),
  snare: t => { noise(t, 0.18, 1500, 0.45); osc(t, 220, 140, 0.12, 0.35, "triangle"); },
  tom: t => osc(t, 200, 90, 0.3, 0.65),
  chat: t => noise(t, 0.05, 7000, 0.25),
  ohat: t => noise(t, 0.3, 6000, 0.25),
  crash: t => noise(t, 1.2, 4000, 0.35),
};
const click = (t, accent) => osc(t, accent ? 1600 : 1000, accent ? 1500 : 950, 0.05, 0.3, "square");
