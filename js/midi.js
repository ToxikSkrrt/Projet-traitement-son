// midi.js — export et import MIDI (fichier .mid, sans bibliothèque)
// Export : une piste, canal 10 (batterie General MIDI), reprises déroulées, nuances = vélocités.
// Import : lit un fichier .mid, reconnaît les sons de batterie GM, devine la grille (double/triple/quadruple croche).

const MIDI_PPQ = 480;                                   // 480 ticks par noire : divisible par 4, 8 et 16 pas par temps
const GM_OUT = { kick: 36, snare: 38, tom: 47, chat: 42, ohat: 46, crash: 49 };
const GM_IN = { 35: "kick", 36: "kick", 37: "snare", 38: "snare", 39: "snare", 40: "snare",
  41: "tom", 43: "tom", 45: "tom", 47: "tom", 48: "tom", 50: "tom",
  42: "chat", 44: "chat", 46: "ohat",
  49: "crash", 51: "crash", 52: "crash", 53: "crash", 55: "crash", 57: "crash", 59: "crash" }; // cymbales ride → piste crash
const VEL_OUT = { 1: 38, 2: 85, 3: 127 };               // fantôme, normale, accent
const levelOfVelocity = v => v < 55 ? 1 : v >= 110 ? 3 : 2;

// ---------- Export ----------
function vlq(n) { const out = [n & 0x7f]; n >>>= 7; while (n > 0) { out.unshift((n & 0x7f) | 0x80); n >>>= 7; } return out; }
const be = (n, bytes) => Array.from({ length: bytes }, (_, i) => (n >>> (8 * (bytes - 1 - i))) & 0xff);

function buildMidi() {
  const stepTicks = MIDI_PPQ / spb, len = Math.min(MIDI_PPQ / 4, stepTicks); // durée courte, sans recouvrement
  const ev = []; let base = 0;
  for (const mi of expand()) {                           // ordre de lecture : reprises déroulées
    const m = measures[mi];
    LANES.forEach((l, li) => m.grid[li].forEach((lv, s) => {
      if (!lv) return;
      const t = base + Math.round(s * stepTicks), n = GM_OUT[l.kind];
      ev.push({ t, o: 1, b: [0x99, n, VEL_OUT[lv] || 85] });
      ev.push({ t: t + len, o: 0, b: [0x89, n, 0] });
    }));
    base += beats * MIDI_PPQ;
  }
  ev.sort((a, b) => a.t - b.t || a.o - b.o);             // à temps égal, les note-off passent avant les note-on
  const tr = [0, 0xff, 0x51, 3, ...be(Math.round(6e7 / bpm), 3),     // tempo
              0, 0xff, 0x58, 4, beats, 2, 24, 8];                    // signature beats/4
  let last = 0;
  for (const e of ev) { tr.push(...vlq(e.t - last), ...e.b); last = e.t; }
  tr.push(...vlq(Math.max(0, base - last)), 0xff, 0x2f, 0);           // fin de piste à la fin de la dernière mesure
  const head = [0x4d, 0x54, 0x68, 0x64, ...be(6, 4), ...be(0, 2), ...be(1, 2), ...be(MIDI_PPQ, 2)];
  return new Uint8Array([...head, 0x4d, 0x54, 0x72, 0x6b, ...be(tr.length, 4), ...tr]);
}
function exportMidi() {
  const bytes = buildMidi(), url = URL.createObjectURL(new Blob([bytes], { type: "audio/midi" }));
  const a = document.createElement("a"); a.href = url; a.download = "drum-machine.mid"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return `Exporté : ${expand().length} mesure(s), reprises déroulées, ${bpm} BPM.`;
}

// ---------- Import ----------
function parseMidi(d) {
  let p = 0;
  const u16 = () => (d[p++] << 8) | d[p++], u32 = () => ((d[p++] << 24) | (d[p++] << 16) | (d[p++] << 8) | d[p++]) >>> 0;
  const tag = () => String.fromCharCode(d[p++], d[p++], d[p++], d[p++]);
  const readVlq = () => { let v = 0, b; do { b = d[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80); return v; };
  if (tag() !== "MThd") throw new Error("ce n'est pas un fichier MIDI");
  const hl = u32(); u16(); const ntr = u16(), div = u16(); p = 8 + hl;
  if (div & 0x8000) throw new Error("division SMPTE non prise en charge");
  const notes = []; let tempo = null, ts = null;
  for (let k = 0; k < ntr && p < d.length; k++) {
    if (tag() !== "MTrk") break;
    const end = p + u32(); let t = 0, run = 0;
    while (p < end) {
      t += readVlq();
      const st = d[p];
      if (st === 0xff) { p++; const type = d[p++], l = readVlq();
        if (type === 0x51 && l === 3 && tempo === null) tempo = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2];
        if (type === 0x58 && l >= 2 && !ts) ts = { n: d[p], d: 2 ** d[p + 1] };
        p += l; run = 0; continue; }
      if (st === 0xf0 || st === 0xf7) { p++; p += readVlq(); run = 0; continue; }
      if (st & 0x80) { run = st; p++; } else if (!run) throw new Error("fichier MIDI corrompu");
      const type = run >> 4, a = d[p++], b = (type === 0xc || type === 0xd) ? null : d[p++];
      if (type === 0x9 && b > 0) notes.push({ t, ch: run & 15, note: a, vel: b });
    }
    p = end;
  }
  return { div, tempo, ts, notes };
}

// Applique un fichier MIDI au projet ; renvoie un message de bilan
function importMidi(bytes) {
  const { div, tempo, ts, notes } = parseMidi(bytes), msgs = [];
  let ns = notes.filter(n => n.ch === 9); if (!ns.length) ns = notes;   // batterie = canal 10 ; sinon toutes les notes
  const mapped = ns.filter(n => GM_IN[n.note]), ignored = ns.length - mapped.length;
  if (!mapped.length) throw new Error("aucune note de batterie reconnue");

  let b = 4;                                              // signature, ramenée en temps (noires) entre 3 et 6
  if (ts) { const q = ts.n * 4 / ts.d; b = Math.min(6, Math.max(3, Math.round(q))); if (b !== q) msgs.push(`signature ${ts.n}/${ts.d} ramenée à ${b}/4`); }

  const tol = div * 0.02; let g = 16;                     // plus petite grille qui contient toutes les notes
  for (const cand of [4, 8, 16]) {
    const st = div / cand;
    if (mapped.every(n => Math.abs(n.t - Math.round(n.t / st) * st) <= tol)) { g = cand; break; }
  }
  const st = div / g, off = mapped.filter(n => Math.abs(n.t - Math.round(n.t / st) * st) > tol).length;
  if (off) msgs.push(`${off} note(s) arrondie(s) à la grille 1/64 (triolets non pris en charge)`);

  const per = b * g, pos = mapped.map(n => Math.round(n.t / st));
  const count = Math.min(64, Math.floor(Math.max(...pos) / per) + 1);
  if (Math.floor(Math.max(...pos) / per) + 1 > 64) msgs.push("limité à 64 mesures");

  if (playing) stop();
  beats = b; spb = g; setCellWidth();
  measures.length = 0; for (let i = 0; i < count; i++) measures.push(newMeasure());
  mapped.forEach((n, i) => {
    const mi = Math.floor(pos[i] / per); if (mi >= count) return;
    const lane = LANES.findIndex(l => l.kind === GM_IN[n.note]), s = pos[i] % per, lv = levelOfVelocity(n.vel);
    measures[mi].grid[lane][s] = Math.max(measures[mi].grid[lane][s], lv);
  });
  if (tempo) { bpm = Math.min(220, Math.max(40, Math.round(6e7 / tempo))); document.getElementById("bpm").value = bpm; document.getElementById("bpmv").textContent = bpm; }
  document.getElementById("beats").value = String(b); document.getElementById("unit").value = String(g);
  if (ignored) msgs.push(`${ignored} note(s) hors batterie ignorée(s)`);
  layout();
  return `Importé : ${count} mesure(s), ${b}/4, grille 1/${g * 4}, ${bpm} BPM` + (msgs.length ? " — " + msgs.join(", ") : "");
}
