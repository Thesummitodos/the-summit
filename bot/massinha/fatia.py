"""fatia.py pasta k n: quadros da máquina k (de 0 a n-1), um pedaço seguido do filme. Imprime 'cena q,q,q' por linha."""
import json, sys
d = json.load(open(sys.argv[1] + "/sincronia.json"))["dur"]; k, n = int(sys.argv[2]), int(sys.argv[3])
Q = [(c, i) for c, p in d.items() for i in range(p) if i % 3 != 2]; a, b = len(Q) * k // n, len(Q) * (k + 1) // n; s = {}
for c, i in Q[a:b]: s.setdefault(c, []).append(str(i))
for c, q in s.items(): print(c, ",".join(q))
