#!/usr/bin/env python3
"""Évalue des fichiers MIDI de batterie avec les descripteurs de difficulty.py.

Usage :
    python evaluate_midi.py morceau.mid autre.mid dossier/        # fichiers et/ou dossiers
    python evaluate_midi.py dossier/ --grid 4 --csv resultats.csv
    python evaluate_midi.py dossier/ --hist-dir histos/ --bins 8 --rank-csv classement.csv
    python evaluate_midi.py dossier/ --weights 2,1,1      # pondération du classement (voir RANK_KEYS)

--grid : pas par temps pour découper le morceau (4 = double croche, 8 = triple, 16 = quadruple).
         Le pas de temps vaut alors 60 / (BPM x grid) seconde, donc l'analyse suit le tempo du fichier.
"""
import argparse, csv, sys
from pathlib import Path
import numpy as np
import pretty_midi
from difficulty import (midi_to_vect, conv_data_str, lempelZivComplexity, split_measures,
                        global_note_density_x_bpm, global_nb_module, nb_module, note_density_x_bpm)


def tempo_of(path: str) -> float:
    pm = pretty_midi.PrettyMIDI(path)
    _, tempi = pm.get_tempo_changes()
    return float(tempi[0]) if len(tempi) else 120.0


def steps_per_measure(path: str, grid: int) -> int:
    """Pas par mesure d'après la première signature rythmique du fichier (4/4 par défaut)."""
    ts = pretty_midi.PrettyMIDI(path).time_signature_changes
    beats = ts[0].numerator * 4 / ts[0].denominator if ts else 4
    return max(1, round(beats * grid))


def detail(path: str, grid: int):
    """Mesure par mesure : instruments joués (nb_module), nombre de frappes, densité x BPM, et les instruments joués."""
    bpm, spm = tempo_of(path), steps_per_measure(path, grid)
    ms = split_measures(midi_to_vect(bpm / 60 * grid, path), spm)
    print(f"\n{Path(path).name} : {bpm:.1f} BPM, {spm} pas par mesure (grille {grid})")
    print("mesure  nb_module  frappes  densite_x_bpm  notes_MIDI_jouees")
    for k, m in enumerate(ms, 1):
        pitches = ",".join(str(p) for p in np.flatnonzero(m.any(axis=0)))
        print(f"{k:<7} {nb_module(m):<10} {int(m.sum()):<8} {note_density_x_bpm(bpm, m):<14.4f} {pitches}")


def evaluate(path: str, grid: int) -> dict:
    bpm = tempo_of(path)
    fs = bpm / 60 * grid
    data = midi_to_vect(fs, path)
    seq = conv_data_str(data)
    phrases = lempelZivComplexity(seq)
    measures = split_measures(data, steps_per_measure(path, grid))
    return {
        "fichier": Path(path).name,
        "bpm": round(bpm, 1),
        "pas": len(seq),
        "lz_complexite": len(phrases),
        "lz_par_100_pas": round(100 * len(phrases) / max(len(seq), 1), 2),
        "mesures": len(measures),
        "max_densite_x_bpm": round(global_note_density_x_bpm(bpm, measures), 4),
        "max_nb_module": global_nb_module(measures),
    }


# Descripteurs : tous ont un histogramme ; ceux de RANK_KEYS entrent dans le classement
HIST_KEYS = ["lz_complexite", "lz_par_100_pas", "max_densite_x_bpm", "max_nb_module"]
RANK_KEYS = ["lz_par_100_pas", "max_densite_x_bpm", "max_nb_module"]   # lz_par_100_pas : la complexité brute dépend de la durée


def rank_files(rows, weights):
    """Score 0-100 : chaque descripteur est ramené à 0-1 (min-max sur l'ensemble des fichiers), puis moyenne pondérée.
    Le classement est relatif au corpus évalué : il change si on ajoute ou retire des fichiers."""
    norm = {}
    for k in RANK_KEYS:
        vals = np.array([r[k] for r in rows], dtype=float)
        span = vals.max() - vals.min()
        norm[k] = (vals - vals.min()) / span if span > 0 else np.zeros(len(vals))
    w = np.array(weights, dtype=float)
    scores = sum(wi * norm[k] for wi, k in zip(w, RANK_KEYS)) / w.sum() * 100
    out = [dict(r, score=round(float(s), 1)) for r, s in zip(rows, scores)]
    out.sort(key=lambda r: -r["score"])
    for i, r in enumerate(out, 1):
        r["rang"] = i
    return out


def write_histograms(rows, folder, bins):
    """Un CSV par descripteur : intervalle, effectif et liste des fichiers de l'intervalle."""
    Path(folder).mkdir(parents=True, exist_ok=True)
    for k in HIST_KEYS:
        vals = np.array([r[k] for r in rows], dtype=float)
        counts, edges = np.histogram(vals, bins=bins)
        with open(Path(folder) / f"hist_{k}.csv", "w", newline="", encoding="utf-8") as fh:
            wr = csv.writer(fh); wr.writerow(["bin_min", "bin_max", "effectif", "fichiers"])
            for i, c in enumerate(counts):
                last = i == len(counts) - 1                      # dernier intervalle : borne haute incluse
                inside = [r["fichier"] for r, v in zip(rows, vals) if edges[i] <= v and (v <= edges[i + 1] if last else v < edges[i + 1])]
                wr.writerow([round(edges[i], 4), round(edges[i + 1], 4), int(c), ";".join(inside)])


def collect(paths):
    for p in map(Path, paths):
        if p.is_dir():
            yield from sorted(f for f in p.rglob("*") if f.suffix.lower() in (".mid", ".midi"))
        else:
            yield p


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paths", nargs="+", help="fichiers .mid / .midi ou dossiers")
    ap.add_argument("--grid", type=int, default=4, help="pas par temps (défaut 4)")
    ap.add_argument("--csv", help="écrit aussi les résultats dans ce fichier CSV")
    ap.add_argument("--hist-dir", help="dossier où écrire un histogramme CSV par descripteur")
    ap.add_argument("--bins", type=int, default=10, help="nombre d'intervalles des histogrammes (défaut 10)")
    ap.add_argument("--detail", action="store_true", help="affiche, pour chaque fichier, les valeurs mesure par mesure")
    ap.add_argument("--rank-csv", help="écrit le classement dans ce fichier CSV")
    ap.add_argument("--weights", default="2,1,1", help=f"poids du classement pour {','.join(RANK_KEYS)} (défaut 2,1,1)")
    a = ap.parse_args()

    rows = []
    for f in collect(a.paths):
        try:
            rows.append(evaluate(str(f), a.grid))
        except Exception as e:
            print(f"! {f} : {e}", file=sys.stderr)
    if not rows:
        sys.exit("Aucun fichier évalué.")

    def table(rs, cols):
        w = {c: max(len(c), *(len(str(r[c])) for r in rs)) for c in cols}
        print("  ".join(c.ljust(w[c]) for c in cols))
        for r in rs:
            print("  ".join(str(r[c]).ljust(w[c]) for c in cols))

    def save(path, rs, cols):
        with open(path, "w", newline="", encoding="utf-8") as fh:
            wr = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore"); wr.writeheader(); wr.writerows(rs)
        print(f"CSV écrit : {path}")

    cols = list(rows[0])
    table(rows, cols)
    if a.detail:
        for f in collect(a.paths):
            try: detail(str(f), a.grid)
            except Exception: pass
    if a.csv:
        print(); save(a.csv, rows, cols)

    try:
        weights = [float(x) for x in a.weights.split(",")]
        assert len(weights) == len(RANK_KEYS) and sum(weights) > 0
    except Exception:
        sys.exit(f"--weights : {len(RANK_KEYS)} nombres attendus, par exemple 1,1,1")
    ranked = rank_files(rows, weights)
    rcols = ["rang", "fichier", "score"] + RANK_KEYS
    print(f"\nClassement (du plus difficile au plus facile ; poids {','.join(map(str, weights))}) :")
    table(ranked, rcols)
    if len(rows) < 5:
        print("(moins de 5 fichiers : le classement est peu significatif)")
    if a.rank_csv:
        save(a.rank_csv, ranked, rcols)
    if a.hist_dir:
        write_histograms(rows, a.hist_dir, a.bins)
        print(f"Histogrammes écrits dans {a.hist_dir}/ : " + ", ".join(f"hist_{k}.csv" for k in HIST_KEYS))


if __name__ == "__main__":
    main()