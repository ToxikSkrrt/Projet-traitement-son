// complexity.js — calcul et affichage des descripteurs de difficulté
// Port fidèle de python/difficulty.py et python/evaluate_midi.py.

// Aligné sur evaluate_midi.py : --lz 100pas (défaut) et --weights 1,1,1
const COMPLEXITY_CONFIG = {
  lzMode: "100pas", // "100pas" (lz_par_100_pas) ou "global" (lz_complexite)
  weights: { lz: 1, densityBpm: 1, modules: 1 },
  bounds: {
    lz100: [0.5, 5.0],       // calibré sur le corpus Python (0.52 à 4.86)
    lzGlobal: [20, 140],     // calibré sur le corpus Python (24 à 135)
    densityBpm: [0.45, 0.9], // calibré sur le corpus Python (0.457 à 0.8594)
    modules: [1, 6],         // 6 pistes dans l'éditeur web
  },
};

// Équivalent de conv_data_str(data) : nombre de frappes simultanées par pas (plafonné à 9)
function convDataStr(measureList) {
  const nSteps = steps();
  let seq = "";
  for (const m of measureList) {
    for (let s = 0; s < nSteps; s++) {
      let count = 0;
      for (let r = 0; r < LANES.length; r++) {
        if (m.grid[r][s]) count++;
      }
      seq += String(Math.min(count, 9));
    }
  }
  return seq;
}

// Équivalent de lempelZivComplexity(seq) : découpage en sous-chaînes distinctes
function lempelZivComplexity(seq) {
  const phrases = [];
  const n = seq.length;
  if (n === 0) return phrases;

  let i = 0;
  while (i < n) {
    let k = 1;
    while (i + k <= n && seq.slice(0, i + k - 1).includes(seq.slice(i, i + k))) {
      k++;
    }
    const phrase = i + k <= n ? seq.slice(i, i + k) : seq.slice(i, n);
    phrases.push(phrase);
    i += phrase.length;
  }
  return phrases;
}

// Équivalent de note_density_x_bpm(bpm, m) sur une matrice (pas, 128)
function measureDensityXBpm(currentBpm, m) {
  const nSteps = steps();
  const totalMidiCells = nSteps * 128; // aligné sur midi_to_vect (n_steps, 128) de difficulty.py
  if (!totalMidiCells) return 0;

  let hits = 0;
  for (let r = 0; r < LANES.length; r++) {
    for (let s = 0; s < nSteps; s++) {
      if (m.grid[r][s]) hits++;
    }
  }
  return currentBpm * (hits / totalMidiCells);
}

// Équivalent de nb_module(m) : nombre d'instruments distincts joués dans la mesure
function measureNbModule(m) {
  let active = 0;
  for (let r = 0; r < LANES.length; r++) {
    if (m.grid[r].some(v => v > 0)) active++;
  }
  return active;
}

// Normalisation min-max sur [0, 1] et moyenne pondérée sur 100 (équivalent de rank_files)
function computeTotalScore(values) {
  const { lzMode, weights, bounds } = COMPLEXITY_CONFIG;
  const activeBounds = {
    lz: lzMode === "global" ? bounds.lzGlobal : bounds.lz100,
    densityBpm: bounds.densityBpm,
    modules: bounds.modules,
  };

  let weightedSum = 0;
  let weightTotal = 0;

  for (const key of Object.keys(weights)) {
    const w = weights[key];
    const val = values[key];
    if (!w || val === null || val === undefined) continue;
    const [min, max] = activeBounds[key];
    const norm = max > min ? Math.min(1, Math.max(0, (val - min) / (max - min))) : 0;
    weightedSum += w * norm;
    weightTotal += w;
  }

  return weightTotal > 0 ? Math.round((weightedSum / weightTotal) * 100) : null;
}

let lastComplexitySig = "";

function updateComplexity() {
  const orderList = expand();
  const unrolled = orderList.map(i => measures[i]).filter(Boolean);

  const sig = `${bpm}|${beats}|${spb}|${orderList.join(",")}|` +
    measures.map(m => m.grid.map(r => r.join("")).join(";")).join("/");
  if (sig === lastComplexitySig) return;
  lastComplexitySig = sig;

  const seq = convDataStr(unrolled);
  const hasAnyNote = /[1-9]/.test(seq);

  if (!hasAnyNote || !unrolled.length) {
    renderComplexity({
      desc1: "0.0 (0)",
      desc2: "0.000",
      desc3: `0 / ${LANES.length}`,
      total: "0 / 100",
    });
    return;
  }

  const phrases = lempelZivComplexity(seq);
  const lzGlobal = phrases.length;
  const lzPer100 = (100 * lzGlobal) / Math.max(seq.length, 1);
  const maxDensityBpm = Math.max(...unrolled.map(m => measureDensityXBpm(bpm, m)));
  const maxModules = Math.max(...unrolled.map(m => measureNbModule(m)));

  const total = computeTotalScore({
    lz: COMPLEXITY_CONFIG.lzMode === "global" ? lzGlobal : lzPer100,
    densityBpm: maxDensityBpm,
    modules: maxModules,
  });

  renderComplexity({
    desc1: `${lzPer100.toFixed(1)} (${lzGlobal})`,
    desc2: maxDensityBpm.toFixed(3),
    desc3: `${maxModules} / ${LANES.length}`,
    total: total !== null ? `${total} / 100` : "—",
  });
}

function renderComplexity(scores = {}) {
  const fields = {
    desc1Val: scores.desc1,
    desc2Val: scores.desc2,
    desc3Val: scores.desc3,
    descTotalVal: scores.total,
  };
  for (const [id, value] of Object.entries(fields)) {
    const el = document.getElementById(id);
    if (el) el.textContent = value ?? "—";
  }
}