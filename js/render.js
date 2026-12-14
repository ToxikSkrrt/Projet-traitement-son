// render.js — affichage de la partition
// Dimensions, mise en page du canvas et draw() : grille, notes, barres de mesure, reprises, tête de lecture.

const canvas = document.getElementById("roll"), g = canvas.getContext("2d"), wrap = document.getElementById("wrap");
const playBtn = document.getElementById("play"), statusEl = document.getElementById("status"), countEl = document.getElementById("count");
const LABEL_W = 116, TOP_H = 34, HEAD_H = 76;
let ROW_H = 40
let zoom = 1;   // zoom manuel (curseur Zoom)
let CELL_W = 26; // largeur d'un pas en px : constante, donc la taille des notes ne dépend pas de l'unité ; la mesure s'allonge quand l'unité baisse
const setCellWidth = () => { CELL_W = 26 * zoom; };
const headR = () => Math.min(8, CELL_W * .42); // rayon des têtes de note // TOP_H : reprises, puis bandeau rythmique jusqu'à HEAD_H
const mW = () => steps() * CELL_W, W_total = () => LABEL_W + measures.length * mW(), H_total = () => HEAD_H + LANES.length * ROW_H;
let dpr = 1;
const spacer = wrap.appendChild(document.createElement("div")); // donne sa largeur totale à la zone défilante
spacer.style.cssText = "height:1px;margin-top:-1px;pointer-events:none";
canvas.style.position = "sticky"; canvas.style.left = "0";        // le canevas reste collé à gauche, on dessine la partie visible
let lastVw = 0;
function layout() {
  dpr = window.devicePixelRatio || 1;
  ROW_H = Math.max(48, Math.min(72, Math.floor((window.innerHeight - 310) / LANES.length)));
  const vw = wrap.clientWidth || wrap.parentElement.clientWidth || 800, h = H_total(); lastVw = wrap.clientWidth;
  canvas.width = vw * dpr; canvas.height = h * dpr;
  canvas.style.width = vw + "px"; canvas.style.height = h + "px";
  spacer.style.width = Math.max(W_total(), vw) + "px"; draw();
}
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function dots(x, dir) { // deux points de reprise, au centre de la portée
  const cy = HEAD_H + LANES.length * ROW_H / 2;
  [-10, 10].forEach(dy => { g.beginPath(); g.arc(x + dir * 7, cy + dy, 2.5, 0, 7); g.fill(); });
}
function barline(x, kind) { // kind: "start" (|:) ou "end" (:|)
  const y0 = HEAD_H, y1 = H_total();
  g.fillRect(x - (kind === "start" ? 1 : 2), y0, 3, y1 - y0);          // trait épais
  g.fillRect(x + (kind === "start" ? 4 : -5), y0, 1, y1 - y0);        // trait fin
  dots(x + (kind === "start" ? 4 : -4), kind === "start" ? 1 : -1);
}
function draw() {
  const w = canvas.width / dpr, H = H_total(), M = mW();
  const view = wrap.scrollLeft;                                   // décalage de la partie visible
  g.setTransform(dpr, 0, 0, dpr, -view * dpr, 0); g.clearRect(view, 0, w, H);
  const line = css("--line"), beat = css("--beat"), ink = css("--ink"), note = css("--note"), muted = css("--muted"), acc = css("--accent"), panel = css("--panel");
  g.textBaseline = "middle";
  measures.forEach((m, k) => {
    const x0 = LABEL_W + k * M;
    for (let s = 0; s < steps(); s += 2 * spb) { g.fillStyle = beat; g.fillRect(x0 + s * CELL_W, HEAD_H, Math.min(spb, steps() - s) * CELL_W, LANES.length * ROW_H); }
    for (let s = 0; s < steps(); s++) {
      if (isPlayable(m, s)) {
        g.fillStyle = "rgba(220, 38, 38, 0.25)";
        g.fillRect(x0 + s * CELL_W, HEAD_H, CELL_W, LANES.length * ROW_H);
        g.fillStyle = "#dc2626";
        g.fillRect(x0 + s * CELL_W, HEAD_H, CELL_W, 3);
      }
    }
    g.strokeStyle = line; g.lineWidth = 1;
    g.globalAlpha = .25; g.beginPath(); // pas les plus fins
    for (let s = 0; s <= steps(); s++) { if (s % spb === 0 || s % (spb / 4) === 0) continue; const x = x0 + s * CELL_W + .5; g.moveTo(x, HEAD_H); g.lineTo(x, H); }
    g.stroke(); g.globalAlpha = .45; g.beginPath(); // doubles-croches
    for (let s = 0; s <= steps(); s++) { if (s % spb === 0 || s % (spb / 4) !== 0) continue; const x = x0 + s * CELL_W + .5; g.moveTo(x, HEAD_H); g.lineTo(x, H); }
    g.stroke(); g.globalAlpha = 1; g.beginPath(); // temps (noires)
    for (let s = 0; s <= steps(); s += spb) { const x = x0 + s * CELL_W + .5; g.moveTo(x, HEAD_H); g.lineTo(x, H); }
    g.stroke();
  });
  // lignes de portée (une par instrument)
  g.strokeStyle = muted; g.globalAlpha = .55; g.beginPath();
  for (let r = 0; r < LANES.length; r++) { const y = HEAD_H + r * ROW_H + ROW_H / 2 + .5; g.moveTo(LABEL_W, y); g.lineTo(W_total(), y); }
  g.stroke(); g.globalAlpha = 1;
  // notes
  measures.forEach((m, k) => m.grid.forEach((row, r) => row.forEach((on, s) => {
    if (!on) return;
    const cx = LABEL_W + k * M + s * CELL_W + CELL_W / 2, cy = HEAD_H + r * ROW_H + ROW_H / 2;
    const hr = headR() * (on === 1 ? .72 : 1);
    g.fillStyle = note; g.globalAlpha = on === 1 ? .8 : 1; g.beginPath(); g.ellipse(cx, cy, hr, hr * .75, -0.35, 0, 7); g.fill(); g.globalAlpha = 1;
    if (LANES[r].kind === "chat" || LANES[r].kind === "ohat" || LANES[r].kind === "crash") { // croix pour cymbales
      const q = hr / 2; g.strokeStyle = panel; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - q, cy - q); g.lineTo(cx + q, cy + q); g.moveTo(cx + q, cy - q); g.lineTo(cx - q, cy + q); g.stroke();
    }
    g.strokeStyle = note; g.lineWidth = 1.3;
    if (on === 1 && CELL_W >= 18) { // note fantôme : entre parenthèses
      g.beginPath(); g.moveTo(cx - hr - 2, cy - 6); g.quadraticCurveTo(cx - hr - 6, cy, cx - hr - 2, cy + 6);
      g.moveTo(cx + hr + 2, cy - 6); g.quadraticCurveTo(cx + hr + 6, cy, cx + hr + 2, cy + 6); g.stroke();
    }
    if (on === 3) { // accent : signe > au-dessus de la note
      const ay = cy - 15, aw = Math.min(5, CELL_W * .3);
      g.beginPath(); g.moveTo(cx - aw, ay - 3.5); g.lineTo(cx + aw, ay); g.lineTo(cx - aw, ay + 3.5); g.stroke();
    }
  })));
  // barres de mesure, reprises, en-têtes
  g.font = "12px system-ui, sans-serif"; g.fillStyle = ink;
  measures.forEach((m, k) => {
    const x0 = LABEL_W + k * M, x1 = x0 + M;
    if (x1 < view - 60 || x0 > view + w + 60) return;              // mesure hors écran : on ne la dessine pas
    g.fillStyle = ink;
    if (m.repStart) barline(x0, "start"); else g.fillRect(x0, HEAD_H, 1.5, H - HEAD_H);
    if (m.repEnd >= 1) barline(x1, "end"); else if (k === measures.length - 1) { g.fillRect(x1 - 4, HEAD_H, 1, H - HEAD_H); g.fillRect(x1 - 2, HEAD_H, 3, H - HEAD_H); } else g.fillRect(x1 - 1, HEAD_H, 1.5, H - HEAD_H);
    g.fillStyle = muted; g.textAlign = "center"; g.fillText(String(k + 1), x0 + M / 2, TOP_H / 2);
    chip(x0 + 6, "|:", m.repStart, acc, line, panel); // reprise de début
    const lbl = m.repEnd >= 1 ? ":| ×" + m.repEnd : ":|";
    const cw = Math.max(46, lbl.length * 7 + 12);
    chip(x1 - 6 - cw, lbl, m.repEnd >= 1, acc, line, panel, cw);
    rhythm(x0, acc, ink, muted, m);
  });
  // tête de lecture
  while (queue.length && queue[0].time <= ctx.currentTime) cur = queue.shift();
  if (playing && cur) {
    statusEl.style.color = "";
    if (cur.count) { statusEl.textContent = "Décompte " + cur.count; }
    else {
      statusEl.textContent = "Mesure " + (cur.m + 1);
      const px = LABEL_W + cur.m * M + cur.step * CELL_W;
      g.fillStyle = acc; g.globalAlpha = .18; g.fillRect(px, HEAD_H, CELL_W, H - HEAD_H); g.globalAlpha = 1;
      if (px < wrap.scrollLeft + LABEL_W || px > wrap.scrollLeft + wrap.clientWidth - 60) wrap.scrollLeft = Math.max(0, px - LABEL_W - 20);
    }
  } else if (!playing) {
    let err = null;
    for (const m of measures) {
      for (let s = 0; s < steps(); s++) { err = isPlayable(m, s); if (err) break; }
      if (err) break;
    }
    statusEl.textContent = err ? "⚠ " + err : "Prêt";
    statusEl.style.color = err ? "#dc2626" : "";
  }
  // colonne des noms (fixe à gauche)
  const sx = wrap.scrollLeft;
  g.fillStyle = panel; g.fillRect(sx, 0, LABEL_W, H);
  g.fillStyle = muted; g.textAlign = "left"; g.font = "13px system-ui, sans-serif";
  LANES.forEach((l, i) => g.fillText(l.name, sx + 12, HEAD_H + i * ROW_H + ROW_H / 2));
  g.fillText("Rythme", sx + 12, TOP_H + 21);
  g.strokeStyle = line; g.beginPath(); g.moveTo(sx + LABEL_W - .5, 0); g.lineTo(sx + LABEL_W - .5, H); g.stroke();
  if (typeof updateComplexity === "function") updateComplexity();
}
function chip(x, label, on, acc, line, panel, w = 30) {
  g.fillStyle = on ? acc : panel; g.strokeStyle = on ? acc : line; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x, 7, w, 20, 5); g.fill(); g.stroke();
  g.fillStyle = on ? "#fff" : css("--muted"); g.textAlign = "center"; g.font = "bold 12px system-ui, sans-serif"; g.fillText(label, x + w / 2, 17);
}
(function loop() { try { if (playing) draw(); } catch (e) { showError("Affichage : " + e.message); stop(); } requestAnimationFrame(loop); })();

// recalcule la mise en page si la largeur disponible change (chargement tardif du CSS, rotation, redimensionnement)
new ResizeObserver(() => requestAnimationFrame(() => { if (wrap.clientWidth !== lastVw) layout(); })).observe(wrap);