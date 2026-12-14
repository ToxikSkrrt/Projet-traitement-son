// midi.js — export et import MIDI via @tonejs/midi
// Export : une piste, canal 10 (batterie General MIDI), reprises déroulées, nuances = vélocités.
// Import : lit un fichier .mid, reconnaît les sons de batterie GM, devine la grille (double/triple/quadruple croche) et les nuances.

const GM_OUT = { kick: 36, snare: 38, tom: 47, chat: 42, ohat: 46, crash: 49 };
const GM_IN = {
  35: "kick", 36: "kick",
  37: "snare", 38: "snare", 39: "snare", 40: "snare",
  41: "tom", 43: "tom", 45: "tom", 47: "tom", 48: "tom", 50: "tom",
  42: "chat", 44: "chat", 46: "ohat",
  49: "crash", 51: "crash", 52: "crash", 53: "crash", 55: "crash", 57: "crash", 59: "crash" // cymbales ride → piste crash
};
const VEL_OUT = { 1: 38, 2: 85, 3: 127 }; // fantôme, normale, accent
const levelOfVelocity = v => v < 55 ? 1 : v >= 110 ? 3 : 2;

function requireToneMidi() {
  if (typeof Midi === "undefined") {
    throw new Error("bibliothèque @tonejs/midi non chargée (vérifie la connexion réseau)");
  }
}

// ---------- Export ----------
function buildMidi() {
  requireToneMidi();
  const midi = new Midi();
  const ppq = midi.header.ppq; // 480 ticks par noire par défaut
  midi.header.setTempo(bpm);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [beats, 4] });

  const track = midi.addTrack();
  track.channel = 9; // canal 10 (indexé à 0) pour la batterie General MIDI

  const stepTicks = ppq / spb;
  const durationTicks = Math.max(1, Math.round(Math.min(ppq / 4, stepTicks)));
  let base = 0;

  if (typeof normalizeRepeats === "function") { normalizeRepeats(); draw(); }
  for (const mi of expand()) { // ordre de lecture : reprises déroulées
    const m = measures[mi];
    if (m) {
      LANES.forEach((l, li) => {
        const pitch = GM_OUT[l.kind];
        if (!pitch) return;
        m.grid[li].forEach((lv, s) => {
          if (!lv) return;
          track.addNote({
            midi: pitch,
            ticks: base + Math.round(s * stepTicks),
            durationTicks,
            velocity: (VEL_OUT[lv] || 85) / 127,
          });
        });
      });
    }
    base += beats * ppq;
  }

  return midi.toArray();
}

function exportMidi() {
  try {
    const bytes = buildMidi();
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/midi" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "drum-machine.mid";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return `Exporté : ${expand().length} mesure(s), reprises déroulées, ${bpm} BPM.`;
  } catch (err) {
    return "Export impossible : " + err.message;
  }
}

// ---------- Import ----------
function importMidi(bytes) {
  requireToneMidi();
  const midi = new Midi(bytes);
  const msgs = [];
  const div = midi.header.ppq || 480;

  const allNotes = midi.tracks.flatMap(tr =>
    tr.notes.map(n => ({
      t: n.ticks,
      ch: tr.channel,
      note: n.midi,
      vel: Math.round(n.velocity * 127),
    }))
  );

  let ns = allNotes.filter(n => n.ch === 9); // batterie = canal 10 ; sinon toutes les notes
  if (!ns.length) ns = allNotes;

  const mapped = ns.filter(n => GM_IN[n.note]);
  const ignored = ns.length - mapped.length;
  if (!mapped.length) throw new Error("aucune note de batterie reconnue");

  // Signature temporelle ramenée en temps (noires) entre 3 et 6
  const ts = midi.header.timeSignatures[0]?.timeSignature;
  let b = 4;
  if (ts && ts.length >= 2) {
    const q = (ts[0] * 4) / ts[1];
    b = Math.min(6, Math.max(3, Math.round(q)));
    if (b !== q) msgs.push(`signature ${ts[0]}/${ts[1]} ramenée à ${b}/4`);
  }

  // Plus petite grille (1/16, 1/32, 1/64) qui contient toutes les notes
  const tol = div * 0.02;
  let g = 16;
  for (const cand of [4, 8, 16]) {
    const st = div / cand;
    if (mapped.every(n => Math.abs(n.t - Math.round(n.t / st) * st) <= tol)) {
      g = cand;
      break;
    }
  }
  const st = div / g;
  const off = mapped.filter(n => Math.abs(n.t - Math.round(n.t / st) * st) > tol).length;
  if (off) msgs.push(`${off} note(s) arrondie(s) à la grille 1/64 (triolets non pris en charge)`);

  const per = b * g;
  const pos = mapped.map(n => Math.round(n.t / st));
  const rawCount = Math.floor(Math.max(...pos) / per) + 1;
  const count = Math.min(64, rawCount);
  if (rawCount > 64) msgs.push("limité à 64 mesures");

  if (playing) stop();
  beats = b;
  spb = g;
  setCellWidth();

  measures.length = 0;
  for (let i = 0; i < count; i++) measures.push(newMeasure());

  mapped.forEach((n, i) => {
    const mi = Math.floor(pos[i] / per);
    if (mi >= count) return;
    const lane = LANES.findIndex(l => l.kind === GM_IN[n.note]);
    const s = pos[i] % per;
    const lv = levelOfVelocity(n.vel);
    measures[mi].grid[lane][s] = Math.max(measures[mi].grid[lane][s], lv);
  });

  const tempoBpm = midi.header.tempos[0]?.bpm;
  if (tempoBpm) {
    bpm = Math.min(220, Math.max(40, Math.round(tempoBpm)));
    document.getElementById("bpm").value = bpm;
    document.getElementById("bpmv").textContent = bpm;
  }

  document.getElementById("beats").value = String(b);
  document.getElementById("unit").value = String(g);
  if (ignored) msgs.push(`${ignored} note(s) hors batterie ignorée(s)`);

  layout();
  return `Importé : ${count} mesure(s), ${b}/4, grille 1/${g * 4}, ${bpm} BPM` + (msgs.length ? " — " + msgs.join(", ") : "");
}