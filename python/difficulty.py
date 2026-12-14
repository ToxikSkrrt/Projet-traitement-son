import numpy as np

def conv_data_str(data) -> str:
    s = 0
    sumArray = []
    for i in range len(data[0]):
        for j in range(len(data)):
            s += data[j][i]
        sumArray.append(s)
        s = 0
    sa = ''.join(str(x) for x in sumArray)
    result =''.join(sa)
    
    return result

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

def note_density_x_bpm(bpm:int,data):
    moyennes = []
    for i in range len(data):
        moyennes.append(np.mean.data[i])
    density_tot = np.mean.moyennes
    return bpm/100*density_tot

def nb_module(data):
    nb_modul = 0
    for i in range len(data):
        if np.nonzero(data[i]):
            nb_modul +=1
    return nb_modul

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
            f"{test if len(test) != 0 else "<empty>"} -> complexity = {len(subs)}\n"
            f"substrings are: {subs if len(subs) != 0 else None}"
        )