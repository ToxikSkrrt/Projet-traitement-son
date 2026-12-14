


function lempelziv(s) { // Utilisé pour estimer la répétitivité dans le morceaux
  let phrases = [], i = 0;
  const n = s.length;
  if (n === 0) {
    return phrases;
  }
  while (i < n) {
    let k = 1;
    while (i + k <= n && s.substring(0, i + k - 1).includes(s.substring(i, i + k))) {
      k++;
    }
    const phrase = i + k <= n ? s.substring(i, i + k) : s.substring(i, n);
    phrases.push(phrase);
    i += phrase.length;
  }
  return phrases;
}


function renderComplexity(scores = {}) {
  const fields = {
    desc1Val: scores.lz,
    desc2Val: scores.densityBpm,
    desc3Val: scores.modules,
    desc4Val: scores.desc4,
    descTotalVal: scores.total,
  };
  for (const [id, value] of Object.entries(fields)) {
    const el = document.getElementById(id);
    if (el) el.textContent = value ?? "—";
  }
}