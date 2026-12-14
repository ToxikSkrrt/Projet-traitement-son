// input.js — souris / tactile
// Clic et glisser pour placer des notes, boutons de reprise dans l'en-tête des mesures.

let paintValue = null;
function hit(e) {
  const r = canvas.getBoundingClientRect(), vx = e.clientX - r.left, y = e.clientY - r.top;
  if (vx < LABEL_W || y < 0) return null;                         // clic sur la colonne des noms : rien
  const x = vx - LABEL_W + wrap.scrollLeft;                       // position dans la partition entière
  const k = Math.floor(x / mW());
  if (k >= measures.length) return null;
  const xin = x - k * mW();
  if (y < TOP_H) return { head: true, k, left: xin < mW() / 2 };
  if (y < HEAD_H) return null;
  const l = Math.floor((y - HEAD_H) / ROW_H), s = Math.floor(xin / CELL_W);
  return l < LANES.length && s < steps() ? { k, l, s } : null;
}
function paint(e) {
  const c = hit(e); if (!c || c.head) return;
  const cell = measures[c.k].grid[c.l];
  if (paintValue === null) paintValue = cell[c.s] === nuance ? 0 : nuance; // même nuance : on efface ; sinon on pose ou on change la nuance
  if (cell[c.s] !== paintValue) {
    cell[c.s] = paintValue;
    if (paintValue && !playing) { initAudio(); ctx.resume(); playVoice(LANES[c.l].kind, ctx.currentTime, paintValue); }
    draw();
  }
}
canvas.addEventListener("pointerdown", e => {
  const c = hit(e); if (!c) return;
  if (c.head) {
    const m = measures[c.k];
    if (c.left) m.repStart = !m.repStart;
    else m.repEnd = m.repEnd === 0 ? 2 : m.repEnd >= 4 ? 0 : m.repEnd + 1;
    draw(); return;
  }
  canvas.setPointerCapture(e.pointerId); paintValue = null; paint(e);
});
canvas.addEventListener("pointermove", e => { if (e.buttons && paintValue !== null) paint(e); });
canvas.addEventListener("pointerup", () => paintValue = null);
wrap.addEventListener("scroll", draw);