// controls.js — boutons de la barre d'outils
// Lecture/stop, BPM, signature, ajout/suppression de mesures, effacer.

playBtn.onclick = () => { try { playing ? stop() : start(); } catch (e) { showError("Lecture : " + errText(e)); } };
const bpmEl = document.getElementById("bpm"), bpmvEl = document.getElementById("bpmv");
const syncBpm = v => {
  bpm = v;
  bpmvEl.textContent = v;
  if (typeof updateComplexity === "function") updateComplexity();
};
bpmEl.oninput = e => syncBpm(+e.target.value);
syncBpm(+bpmEl.value);
document.getElementById("beats").onchange = e => {
  if (playing) stop();
  beats = +e.target.value;
  measures.forEach(m => m.grid = m.grid.map(row => Array.from({ length: steps() }, (_, s) => row[s] || 0)));
  layout();
};
document.getElementById("addM").onclick = () => { measures.push(newMeasure()); layout(); };
document.getElementById("dupM").onclick = () => { const l = measures[measures.length - 1]; measures.push({ grid: l.grid.map(r => r.slice()), repStart: false, repEnd: 0 }); layout(); };
document.getElementById("delM").onclick = () => { if (measures.length > 1) { measures.pop(); layout(); } };
document.getElementById("clear").onclick = () => { measures.forEach(m => m.grid.forEach(r => r.fill(0))); draw(); };
window.addEventListener("resize", layout);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);

// Plus petite unité de temps : les notes sont replacées sur la nouvelle grille (arrondi au pas le plus proche)
document.getElementById("unit").onchange = e => {
  if (playing) stop();
  const f = +e.target.value / spb;
  spb = +e.target.value; setCellWidth();
  measures.forEach(m => m.grid = m.grid.map(row => {
    const n = Array(steps()).fill(0);
    row.forEach((on, s) => { if (on) n[Math.min(steps() - 1, Math.round(s * f))] = on; });
    return n;
  }));
  layout();
};


// Nuance des notes posées (touches 1, 2, 3 en raccourci)
const nuanceEl = document.getElementById("nuance");
nuanceEl.onchange = () => { nuance = +nuanceEl.value; };
document.addEventListener("keydown", e => {
  if (["1", "2", "3"].includes(e.key) && !/INPUT|SELECT/.test(document.activeElement.tagName)) { nuance = +e.key; nuanceEl.value = e.key; }
});

// Volume général (setVolume est défini dans audio.js) ; #volv affiche la valeur
const volEl = document.getElementById("vol"), volvEl = document.getElementById("volv");
const syncVolume = v => { setVolume(v); volvEl.textContent = v + "%"; };
volEl.oninput = e => syncVolume(+e.target.value);
syncVolume(+volEl.value); 

// Export / import MIDI (midi.js)
const midiStatus = document.getElementById("midiStatus"), midiFile = document.getElementById("midiFile");
document.getElementById("exportMidi").onclick = () => { midiStatus.textContent = exportMidi(); };
document.getElementById("importMidi").onclick = () => midiFile.click();
midiFile.onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    midiStatus.style.color = "var(--muted)";
    midiStatus.textContent = importMidi(new Uint8Array(await f.arrayBuffer()));
  } catch (err) {
    midiStatus.style.color = "#dc2626";
    midiStatus.textContent = "Import impossible : " + err.message;
  }
  e.target.value = "";
};

// Zoom : largeur des pas (et donc taille des notes)
const zoomEl = document.getElementById("zoom"), zoomvEl = document.getElementById("zoomv");
const syncZoom = (v, redraw = true) => {
  zoom = v / 100;
  zoomvEl.textContent = v + "%";
  setCellWidth();
  if (redraw) layout();
};
zoomEl.oninput = () => syncZoom(+zoomEl.value, true);
syncZoom(+zoomEl.value, false);

document.getElementById("beats").value = String(beats);
document.getElementById("unit").value = String(spb);
nuance = +nuanceEl.value;