// rhythm.js — bandeau rythmique
// Dessine au-dessus de chaque mesure le rythme réel (notes, ligatures, silences, comptage 1 e & a).

// Bandeau rythmique : le rythme réel de la mesure (toutes pistes confondues), par temps.
// Chaque attaque dure jusqu'à la suivante : double-croche, croche, croche pointée ou noire ; silences devant.
function rhythm(x0, acc, ink, muted, m) {
  const yHead = TOP_H + 26, yTop = TOP_H + 7, names = ["", "e", "&", "a"];
  const hit = s => m.grid.some(row => row[s]);
  g.textAlign = "center";
  function rest(x, d) { // d = durée en doubles-croches (1 à 4)
    const y = TOP_H + 17;
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1.6; g.beginPath();
    if (d === 4) { g.moveTo(x - 2, y - 9); g.lineTo(x + 3, y - 3); g.lineTo(x - 2, y + 2); g.lineTo(x + 3, y + 8); }
    else { g.moveTo(x + 3, y - 8); g.lineTo(x - 2, y + 9); g.arc(x - 3, y - 5, 2, 0, 7); if (d === 1) g.arc(x - 4.5, y + 1, 2, 0, 7); }
    g.stroke();
    g.beginPath(); g.arc(x - 3, y - 5, 2, 0, 7); g.fill();
    if (d === 1) { g.beginPath(); g.arc(x - 4.5, y + 1, 2, 0, 7); g.fill(); }
    if (d === 3) { g.beginPath(); g.arc(x + 7, y - 4, 1.6, 0, 7); g.fill(); }
  }
  for (let b = 0; b < beats; b++) {
    const on = [0, 1, 2, 3].filter(i => hit(b * 4 + i)), X = i => x0 + (b * 4 + i) * CELL_W + CELL_W / 2;
    for (let i = 0; i < 4; i++) { // comptage : les positions jouées ressortent
      const played = on.includes(i);
      g.fillStyle = played ? (i ? ink : acc) : muted; g.globalAlpha = played ? 1 : .4;
      g.font = (i ? "" : "bold ") + "10px system-ui, sans-serif";
      g.fillText(i ? names[i] : String(b + 1), X(i), HEAD_H - 6);
    }
    g.globalAlpha = 1;
    if (!on.length) { rest(X(0) + 1.5 * CELL_W, 4); continue; }
    if (on[0] > 0) rest(X(0) + (on[0] - 1) * CELL_W / 2, on[0]);
    const notes = on.map((p, j) => { const d = (on[j + 1] ?? 4) - p; return { cx: X(p), sx: X(p) + 3.5, d, lv: d === 4 ? 0 : d === 1 ? 2 : 1 }; });
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1.2;
    notes.forEach(n => {
      g.beginPath(); g.ellipse(n.cx, yHead, 4, 3, -0.35, 0, 7); g.fill();
      g.beginPath(); g.moveTo(n.sx, yHead); g.lineTo(n.sx, yTop); g.stroke();
      if (n.d === 3) { g.beginPath(); g.arc(n.cx + 8, yHead - 1, 1.5, 0, 7); g.fill(); }
    });
    const bm = notes.filter(n => n.lv > 0);
    if (bm.length >= 2) { // ligature : barre principale, barre secondaire entre doubles-croches voisines, sinon demi-barre
      g.fillRect(bm[0].sx, yTop, bm[bm.length - 1].sx - bm[0].sx + 1, 2.5);
      bm.forEach((n, k) => {
        if (n.lv < 2) return;
        const nx = bm[k + 1], pv = bm[k - 1];
        if (nx && nx.lv === 2) g.fillRect(n.sx, yTop + 5, nx.sx - n.sx, 2.5);
        else if (!(pv && pv.lv === 2)) g.fillRect(pv ? n.sx - 8 : n.sx, yTop + 5, 8, 2.5);
      });
    } else if (bm.length === 1) { // note seule : crochets
      for (let l = 0; l < bm[0].lv; l++) { g.beginPath(); g.moveTo(bm[0].sx, yTop + l * 5); g.quadraticCurveTo(bm[0].sx + 2, yTop + l * 5 + 5, bm[0].sx + 7, yTop + l * 5 + 9); g.stroke(); }
    }
  }
  g.font = "12px system-ui, sans-serif";
}
