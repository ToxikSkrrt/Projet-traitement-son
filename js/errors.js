// errors.js — affiche les erreurs JavaScript directement dans la page (utile sans console).
// À charger en premier : il capte aussi les erreurs des scripts suivants (fichier manquant, ancienne version d'un fichier…).
// Message + les deux premières lignes de la pile (fonction, fichier:ligne) : utilisable pour les erreurs attrapées avec try/catch
const errText = e => (e && e.message || e) + " — " + String(e && e.stack || "").split("\n").slice(1, 3).map(s => s.trim().replace(/^at /, "")).join(" ← ");
function showError(msg) {
  let box = document.getElementById("errBanner");
  if (!box) {
    box = document.createElement("div"); box.id = "errBanner";
    box.style.cssText = "margin:10px 0;padding:8px 12px;border:1px solid #c0392b;border-radius:8px;color:#c0392b;font-size:13px;white-space:pre-wrap";
    const anchor = document.querySelector(".wrap"); if (anchor) anchor.before(box); else document.body.prepend(box);
  }
  if (!box.textContent.includes(msg)) box.textContent += (box.textContent ? "\n" : "Erreur : ") + msg;
}
// Sous file://, le navigateur masque le détail des erreurs (« Script error ») : main.js attrape donc aussi les erreurs d'affichage lui-même.
window.addEventListener("error", e => /^ResizeObserver loop/.test(e.message) || showError(`${e.message} (${(e.filename || "").split("/").pop()}:${e.lineno})`));
window.addEventListener("unhandledrejection", e => showError(String(e.reason && e.reason.message || e.reason)));