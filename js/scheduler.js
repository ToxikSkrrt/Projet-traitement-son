// scheduler.js — lecture
// Planifie les notes à l'avance (look-ahead) : décompte, puis lecture des mesures dans l'ordre des reprises. Expose start() et stop().

let nextTime = 0, order = [0], pos = 0, step = 0, countIdx = 0, countTotal = 0, timer = null, stopTimer = null, playing = false, cur = null;
const queue = [];
function schedule() {
  while (nextTime < ctx.currentTime + 0.1) {
    if (countIdx < countTotal) {
      click(nextTime, countIdx === 0);
      queue.push({ count: countIdx + 1, time: nextTime });
      nextTime += 60 / bpm; countIdx++; continue;
    }
    const mi = order[pos], m = measures[mi];
    if (!m) { stop(); return; }
    LANES.forEach((l, i) => { const v = m.grid[i][step]; if (v) playVoice(l.kind, nextTime, v); });
    queue.push({ m: mi, step, time: nextTime });
    nextTime += 60 / bpm / spb;
    if (++step >= steps()) {
      step = 0;
      if (++pos >= order.length) {
        clearInterval(timer);
        stopTimer = setTimeout(stop, Math.max(0, (nextTime - ctx.currentTime) * 1000));
        return;
      }
    }
  }
}
function start() {
  initAudio(); ctx.resume();
  clearTimeout(stopTimer);
  normalizeRepeats(); draw();
  order = expand(); pos = 0; step = 0; cur = null; queue.length = 0;
  countTotal = countEl.checked ? beats : 0; countIdx = 0;
  nextTime = ctx.currentTime + 0.1;
  timer = setInterval(() => { try { schedule(); } catch (e) { showError("Lecture : " + errText(e)); stop(); } }, 25); playing = true; playBtn.textContent = "■ Stop";
}
function stop() {
  clearInterval(timer); clearTimeout(stopTimer); playing = false; cur = null; queue.length = 0;
  playBtn.textContent = "▶ Lecture"; statusEl.textContent = "Prêt"; draw();
}