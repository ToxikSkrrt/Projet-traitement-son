// main.js — démarrage
// Dernier script chargé. Vérifie d'abord que chaque fichier est à la bonne version, puis fait le premier affichage.
// Les erreurs s'affichent dans la page (voir errors.js).

// Ce que chaque fichier doit définir : s'il en manque, ce fichier est une ancienne version.
const REQUIRED = {
  "model.js":     ["LANES", "measures", "steps", "expand", "newMeasure", "spb", "nuance"],
  "audio.js":     ["initAudio", "setVolume", "playVoice", "loadKit", "VELOCITY"],
  "scheduler.js": ["start", "stop", "schedule"],
  "rhythm.js":    ["rhythm"],
  "render.js":    ["layout", "draw", "setCellWidth", "headR"],
  "input.js":     ["hit", "paint"],
  "midi.js":      ["buildMidi", "importMidi"],
  "complexity.js":["updateComplexity", "renderComplexity"],
};
const outdated = Object.entries(REQUIRED).map(([file, names]) => [file, names.filter(n => new Function(`return typeof ${n}`)() === "undefined")]).filter(([, miss]) => miss.length);
outdated.forEach(([file, miss]) => showError(`${file} est une ancienne version ou absent (il manque : ${miss.join(", ")}) — remplace-le par celui du dossier drum-machine`));

try { layout(); } catch (e) { showError("Affichage impossible : " + errText(e)); }