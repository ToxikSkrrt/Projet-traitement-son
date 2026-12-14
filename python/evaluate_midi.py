#!/usr/bin/env python3
"""Évalue des fichiers MIDI de batterie avec les descripteurs de difficulty.py.

Usage :
    python evaluate_midi.py morceau.mid autre.mid dossier/        # fichiers et/ou dossiers
    python evaluate_midi.py dossier/ --grid 4 --csv resultats.csv

--grid : pas par temps pour découper le morceau (4 = double croche, 8 = triple, 16 = quadruple).
         Le pas de temps vaut alors 60 / (BPM x grid) seconde, donc l'analyse suit le tempo du fichier.
"""
import argparse, csv, sys
from pathlib import Path
import pretty_midi
from difficulty import (midi_to_vect, conv_data_str, lempelZivComplexity, split_measures,
                        global_note_density_x_bpm, global_nb_module)


def tempo_of(path: str) -> float:
    pm = pretty_midi.PrettyMIDI(path)
    _, tempi = pm.get_tempo_changes()
    return float(tempi[0]) if len(tempi) else 120.0


def steps_per_measure(path: str, grid: int) -> int:
    """Pas par mesure d'après la première signature rythmique du fichier (4/4 par défaut)."""
    ts = pretty_midi.PrettyMIDI(path).time_signature_changes
    beats = ts[0].numerator * 4 / ts[0].denominator if ts else 4
    return max(1, round(beats * grid))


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
    a = ap.parse_args()

    rows = []
    for f in collect(a.paths):
        try:
            rows.append(evaluate(str(f), a.grid))
        except Exception as e:
            print(f"! {f} : {e}", file=sys.stderr)
    if not rows:
        sys.exit("Aucun fichier évalué.")

    cols = list(rows[0])
    w = {c: max(len(c), *(len(str(r[c])) for r in rows)) for c in cols}
    print("  ".join(c.ljust(w[c]) for c in cols))
    for r in rows:
        print("  ".join(str(r[c]).ljust(w[c]) for c in cols))
    if a.csv:
        with open(a.csv, "w", newline="", encoding="utf-8") as fh:
            wr = csv.DictWriter(fh, fieldnames=cols); wr.writeheader(); wr.writerows(rows)
        print(f"\nCSV écrit : {a.csv}")


if __name__ == "__main__":
    main()