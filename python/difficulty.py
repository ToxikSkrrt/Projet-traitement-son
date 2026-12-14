import numpy as np
import pretty_midi


def midi_to_vect(fs: float, song: str):  # fs : nombre de pas de temps par seconde
    """Matrice binaire (time_steps, 128) : 1 là où une frappe COMMENCE (une ligne = un pas de temps)."""
    pm = pretty_midi.PrettyMIDI(song)
    # batterie = pistes "drum" ; si le fichier n'en contient pas, on prend toutes les notes
    insts = [i for i in pm.instruments if i.is_drum] or pm.instruments
    n_steps = int(np.ceil(pm.get_end_time() * fs)) + 1
    binary_roll = np.zeros((n_steps, 128), dtype=np.uint8)
    for inst in insts:
        for note in inst.notes:
            binary_roll[int(round(note.start * fs)), note.pitch] = 1
    return binary_roll


def conv_data_str(data) -> str:
    """Une lettre par pas de temps : le nombre de notes jouées en même temps (plafonné à 9)."""
    sumArray = []
    for i in range(len(data)):               # i : pas de temps
        sumArray.append(min(int(np.sum(data[i])), 9))
    return ''.join(str(x) for x in sumArray)


def lempelZivComplexity(seq: str) -> list:
    """
    Computes the Lempel-Ziv complexity of a given string sequence.
    Returns the list of distinct substrings used in the parsing process.
    """
    phrases = []  # Initialise an empty list to store unique substrings
    n = len(seq)  # Length of the input sequence

    # Edge case: if the sequence is empty, return the empty list
    if n == 0:
        return phrases

    i = 0  # Start index for scanning the sequences
    while i < n:
        k = 1
        # Check whether `seq[i:i+k]` occurs anywhere in the previous prefix `seq[:i+k-1]`.
        # If it does, increase k. Stop when it's new (not found in the previous prefix)
        while i + k <= n and seq[i:i+k] in seq[:i+k-1]:
            k += 1
        # If we haven't reached the end of the sequence, take `seq[i:i+k]`, else take the remaining tail
        if i + k <= n:
            phrase = seq[i:i+k]
        else:
            phrase = seq[i:n]

        phrases.append(phrase)
        i += len(phrase)

    return phrases  # Return the list of distinct substrings


def note_density_x_bpm(bpm: int, data):
    moyennes = []
    for i in range(len(data)):
        moyennes.append(np.mean(data[i]))
    density_tot = np.mean(moyennes)
    return bpm*density_tot


# ---------- Versions globales : calcul mesure par mesure, puis maximum sur le morceau ----------

def split_measures(data, steps_per_measure: int) -> list:
    """Découpe la matrice (time_steps, 128) en mesures de steps_per_measure pas.
    La dernière mesure est complétée par des pas vides si elle est incomplète."""
    n = len(data)
    n_meas = max(1, -(-n // steps_per_measure))          # arrondi au supérieur
    pad = n_meas * steps_per_measure - n
    if pad:
        data = np.vstack([data, np.zeros((pad, data.shape[1]), dtype=data.dtype)])
    return [data[k * steps_per_measure:(k + 1) * steps_per_measure] for k in range(n_meas)]


def global_note_density_x_bpm(bpm: int, measures: list):
    """Plus forte valeur de note_density_x_bpm sur l'ensemble des mesures."""
    return max(note_density_x_bpm(bpm, m) for m in measures)


def global_nb_module(measures: list):
    """Plus forte valeur de nb_module (nombre d'instruments joués dans une mesure) sur l'ensemble des mesures."""
    return max(nb_module(m) for m in measures)


def nb_module(data):
    """Nombre de modules (instruments) joués dans une mesure : une note MIDI de batterie différente = un module
    (grosse caisse 36, caisse claire 38, charley fermé 42, charley ouvert 46, crash 49...). data : (pas de temps, 128)."""
    return int(np.count_nonzero(np.any(data, axis=0)))


if __name__ == "__main__":
    # Test sequences
    tests = [
        "2010301120103011",
        "2010202020203021",
        "20103011201030112010202020203021",
        "2010301120103011201020202020302120103011201030112010202020203021"
    ]

    # Compute and display Lempel-Ziv complexity for each test sequence
    for test in tests:
        subs = lempelZivComplexity(test)
        print(
            f"{test if len(test) != 0 else '<empty>'} -> complexity = {len(subs)}\n"
            f"substrings are: {subs if len(subs) != 0 else None}"
        )