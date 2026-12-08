// controls.js — boutons de la barre d'outils
// Lecture/stop, BPM, signature, ajout/suppression de mesures, effacer.

playBtn.onclick = () => playing ? stop() : start();
document.getElementById("bpm").oninput = e => { bpm = +e.target.value; document.getElementById("bpmv").textContent = bpm; };
document.getElementById("vol").oninput = e => {
  const v = +e.target.value;
  document.getElementById("volv").textContent = v + "%";
  setVolume(v / 100);
};
document.getElementById("beats").onchange = e => {
  if (playing) stop();
  beats = +e.target.value;
  measures.forEach(m => m.grid = m.grid.map(row => Array.from({ length: steps() }, (_, s) => row[s] || false)));
  layout();
};
document.getElementById("addM").onclick = () => { measures.push(newMeasure()); layout(); };
document.getElementById("dupM").onclick = () => { const l = measures[measures.length - 1]; measures.push({ grid: l.grid.map(r => r.slice()), repStart: false, repEnd: 0 }); layout(); };
document.getElementById("delM").onclick = () => { if (measures.length > 1) { measures.pop(); layout(); } };
document.getElementById("clear").onclick = () => { measures.forEach(m => m.grid.forEach(r => r.fill(false))); draw(); };
window.addEventListener("resize", layout);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
