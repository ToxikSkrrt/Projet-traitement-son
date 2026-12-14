#!/usr/bin/env python3
"""Trace un histogramme par descripteur : un morceau par barre (abscisse), valeur du descripteur en ordonnée.

Entrée : le CSV de résultats (evaluate_midi.py --csv) ou de classement (--rank-csv) : une ligne par morceau,
avec une colonne « fichier » et une colonne par descripteur.

Usage :
    python plot_histograms.py resultats.csv                    # une image par descripteur, à côté du CSV
    python plot_histograms.py resultats.csv --out images/ --combined --sort desc
    python plot_histograms.py classement.csv --only max_nb_module,lz_par_100_pas
"""
import argparse, csv, sys
from pathlib import Path
import matplotlib
matplotlib.use("Agg")                      # pas de fenêtre : on écrit seulement des fichiers
import matplotlib.pyplot as plt

TITLES = {
    "lz_complexite": "Complexité Lempel-Ziv (brute)",
    "lz_par_100_pas": "Complexité Lempel-Ziv pour 100 pas",
    "max_densite_x_bpm": "Densité de notes × BPM (maximum par mesure)",
    "max_nb_module": "Nombre d'instruments par mesure (maximum)",
    "score": "Score de difficulté (0-100)",
}
COLOR = "#2a6f97"


def read_rows(path):
    with open(path, encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh))
    if not rows or "fichier" not in rows[0]:
        sys.exit(f"{path} : colonne « fichier » absente (utilise le CSV de --csv ou --rank-csv).")
    return rows


def numeric_columns(rows, only):
    cols = [c for c in TITLES if c in rows[0]]
    if only:
        cols = [c for c in only if c in rows[0]]
        missing = [c for c in only if c not in rows[0]]
        if missing:
            print("! colonnes absentes du CSV :", ", ".join(missing), file=sys.stderr)
    return cols


def draw(ax, names, values, title):
    x = range(len(values))
    ax.bar(x, values, color=COLOR, width=0.75)
    top = max(values) if max(values) > 0 else 1
    for i, v in enumerate(values):
        ax.text(i, v, f"{v:g}", ha="center", va="bottom", fontsize=8)
    ax.set_title(title, fontsize=11)
    ax.set_ylabel("valeur du descripteur")
    ax.set_xticks(list(x)); ax.set_xticklabels(names, rotation=45, ha="right", fontsize=8)
    ax.set_ylim(0, top * 1.15)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("csv", help="CSV de résultats ou de classement (une ligne par morceau)")
    ap.add_argument("--out", help="dossier de sortie des images (défaut : à côté du CSV)")
    ap.add_argument("--only", help="descripteurs à tracer, séparés par des virgules (défaut : tous ceux du CSV)")
    ap.add_argument("--sort", choices=["none", "asc", "desc"], default="none",
                    help="ordre des morceaux : celui du CSV (défaut), ou trié par valeur croissante / décroissante")
    ap.add_argument("--combined", action="store_true", help="écrit aussi une image regroupant tous les descripteurs")
    ap.add_argument("--dpi", type=int, default=150)
    a = ap.parse_args()

    rows = read_rows(a.csv)
    cols = numeric_columns(rows, a.only.split(",") if a.only else None)
    if not cols:
        sys.exit("Aucun descripteur reconnu dans le CSV.")
    out = Path(a.out) if a.out else Path(a.csv).parent
    out.mkdir(parents=True, exist_ok=True)
    short = lambda n: Path(n).stem          # « morceau.mid » -> « morceau »
    width = max(7, 0.55 * len(rows) + 3)

    def series(col):
        pairs = [(short(r["fichier"]), float(r[col])) for r in rows]
        if a.sort != "none":
            pairs.sort(key=lambda p: p[1], reverse=(a.sort == "desc"))
        return [p[0] for p in pairs], [p[1] for p in pairs]

    for col in cols:
        names, values = series(col)
        fig, ax = plt.subplots(figsize=(width, 4.5), constrained_layout=True)
        draw(ax, names, values, TITLES[col])
        fig.savefig(out / f"hist_{col}.png", dpi=a.dpi); plt.close(fig)
        print("écrit :", out / f"hist_{col}.png")

    if a.combined:
        n = len(cols); nc = 2 if n > 1 else 1; nr = -(-n // nc)
        fig, axes = plt.subplots(nr, nc, figsize=(width * nc, 4.8 * nr), constrained_layout=True, squeeze=False)
        for ax, col in zip(axes.flat, cols):
            draw(ax, *series(col), TITLES[col])
        for ax in list(axes.flat)[n:]:
            ax.axis("off")
        fig.savefig(out / "histogrammes.png", dpi=a.dpi); plt.close(fig)
        print("écrit :", out / "histogrammes.png")


if __name__ == "__main__":
    main()