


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
