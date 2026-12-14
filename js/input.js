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
function removeRepEnd(k) {
  if (measures[k].repEnd < 1) return;
  measures[k].repEnd = 0;

  // 1. Vérifie si un :| situé plus loin utilise encore le même |:
  for (let f = k + 1; f < measures.length; f++) {
    if (measures[f].repStart) break;
    if (measures[f].repEnd >= 1) return;
  }

  // 2. Remonte vers le |: le plus proche, sauf si un autre :| le ferme déjà avant
  for (let i = k; i >= 0; i--) {
    if (i < k && measures[i].repEnd >= 1) break;
    if (measures[i].repStart) { measures[i].repStart = false; break; }
  }
}

canvas.addEventListener("contextmenu", e => e.preventDefault());

canvas.addEventListener("pointerdown", e => {
  if (e.button !== 0 && e.button !== 2) return;
  const c = hit(e); if (!c) return;
  if (c.head) {
    const m = measures[c.k];
    if (e.button === 2) {
      if (c.left) m.repStart = false;
      else removeRepEnd(c.k);
    } else if (c.left) {
      m.repStart = !m.repStart;
    } else {
      const saisie = prompt(
        "Nombre de répétitions (0 pour retirer) :",
        m.repEnd >= 1 ? m.repEnd : 1
      );
      if (saisie === null) return;
      const n = parseInt(saisie, 10);
      if (!isNaN(n)) {
        if (n >= 1) {
          m.repEnd = n;
          let hasStart = false;
          for (let i = c.k; i >= 0; i--) {
            if (measures[i].repStart) { hasStart = true; break; }
            if (i < c.k && measures[i].repEnd >= 1) break;
          }
          if (!hasStart) m.repStart = true;
        } else {
          removeRepEnd(c.k);
        }
      }
    }
    draw(); return;
  }
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId); paintValue = null; paint(e);
});
canvas.addEventListener("pointermove", e => { if (e.buttons && paintValue !== null) paint(e); });
canvas.addEventListener("pointerup", () => paintValue = null);
wrap.addEventListener("scroll", draw);