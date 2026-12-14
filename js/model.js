// model.js — données
// Instruments, mesures (grille de notes + reprises) et déroulé des reprises (expand). Aucune dépendance à l'audio ni à l'affichage : c'est ce que liront les exports MIDI / MusicXML.

const LANES = [
  { name: "Crash", kind: "crash", limb: "arm" },
  { name: "Hi-hat ouvert", kind: "ohat", limb: "arm" },
  { name: "Hi-hat fermé", kind: "chat", limb: "both" },
  { name: "Tom", kind: "tom", limb: "arm" },
  { name: "Caisse claire", kind: "snare", limb: "arm" },
  { name: "Grosse caisse", kind: "kick", limb: "foot" },
];
let bpm = 110, beats = 4;
let nuance = 2; // nuance utilisée pour poser une note : 1 = fantôme, 2 = normale, 3 = accent (0 = pas de note)
let spb = 4; // pas par temps : 4 = double croche, 8 = triple croche, 16 = quadruple croche
const steps = () => beats * spb;
const newMeasure = () => ({ grid: LANES.map(() => Array(steps()).fill(0)), repStart: false, repEnd: 0 });
const measures = [newMeasure(), newMeasure()];
[0, 4, 8, 12].forEach(s => measures[0].grid[5][s] = 2);
[4, 12].forEach(s => measures[0].grid[4][s] = 2);
for (let s = 0; s < 16; s += 2) measures[0].grid[2][s] = 2;
[0, 6, 10].forEach(s => measures[1].grid[5][s] = 2);
[4, 12, 14, 15].forEach(s => measures[1].grid[4][s] = 2);
[8, 12].forEach(s => measures[1].grid[3][s] = 2);
for (let s = 0; s < 16; s += 2) measures[1].grid[2][s] = 2;
measures[0].grid[4][12] = 3; [7, 15].forEach(s => measures[0].grid[4][s] = 1); // accent et notes fantômes de démonstration
measures[0].repStart = true; measures[1].repEnd = 1;

// Nettoie les reprises avant la lecture : supprime les |: isolés et ferme les :| orphelins
function normalizeRepeats() {
  let openStart = -1, used = false;
  for (let i = 0; i < measures.length; i++) {
    if (measures[i].repStart) {
      if (openStart !== -1 && !used) measures[openStart].repStart = false;
      openStart = i;
      used = false;
    }
    if (measures[i].repEnd >= 1) {
      if (openStart === -1) {
        measures[i].repStart = true;
        openStart = i;
      }
      used = true;
    }
  }
  if (openStart !== -1 && !used) measures[openStart].repStart = false;
}

// Déroule les reprises : renvoie l'ordre de lecture des mesures
function expand() {
  const o = [], passes = {}; let start = 0, i = 0, guard = 0;
  while (i < measures.length && guard++ < 500) {
    if (measures[i].repStart) start = i;
    o.push(i);
    const e = measures[i].repEnd;
    if (e >= 1) { passes[i] = (passes[i] || 0) + 1; if (passes[i] <= e) { i = start; continue; } passes[i] = 0; }
    i++;
  }
  return o.length ? o : [0];
}

// Vérifie qu'on ne joue pas avec plus de 2 bras ni plus de 2 pieds en même temps
function isPlayable(m, s) {
  let arms = 0, feet = 0;
  LANES.forEach((l, i) => {
    if (!m.grid[i][s]) return;
    if (l.limb === "arm") arms++;
    else if (l.limb === "foot") feet++;
    else if (l.limb === "both") { arms++; feet++; }
  });
  if (arms > 2 && feet > 2) return "Injouable (> 2 bras et > 2 pieds)";
  if (arms > 2) return "Injouable (> 2 bras)";
  if (feet > 2) return "Injouable (> 2 pieds)";
  return null;
}