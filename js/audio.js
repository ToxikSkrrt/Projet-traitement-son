// audio.js — sons
// Synthèse de la batterie (VOICES) et clic du décompte, avec la Web Audio API.

let ctx, noiseBuf, masterGain, volume = 0.5;
function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = ctx.createGain();
  masterGain.gain.value = volume;
  masterGain.connect(ctx.destination);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function setVolume(v) {
  volume = v;
  if (masterGain) masterGain.gain.setValueAtTime(volume, ctx.currentTime);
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
  kick: t => osc(t, 150, 45, 0.35, 1),
  snare: t => { noise(t, 0.18, 1500, 0.7); osc(t, 220, 140, 0.12, 0.5, "triangle"); },
  tom: t => osc(t, 200, 90, 0.3, 0.8),
  chat: t => noise(t, 0.05, 7000, 0.4), ohat: t => noise(t, 0.3, 6000, 0.4), crash: t => noise(t, 1.2, 4000, 0.5),
};
const click = (t, accent) => osc(t, accent ? 1600 : 1000, accent ? 1500 : 950, 0.05, 0.5, "square");

