"""Trilha de filme mudo e efeitos, tudo sintetizado aqui (sem música de terceiros)."""
import numpy as np, wave, sys, os
SR = 44100; R = np.random.default_rng(5)
import json
D = os.path.dirname(os.path.abspath(__file__)); S = json.load(open(D + '/sincronia.json')); DUR = S['dur']; FIM = 14
ini, t = {}, 0
for k, n in DUR.items(): ini[k] = t / 12; t += n
TOT = (t + FIM) / 12; N = int(TOT * SR) + 1
mus, efe = np.zeros((N, 2)), np.zeros((N, 2))
def T(c, pose): return ini[c] + pose / 12
def poe(b, x, em, v=1, pan=0):
    i = int(em * SR); x = x[:max(0, N - i)]; b[i:i + len(x), 0] += x * v * np.sqrt((1 - pan) / 2); b[i:i + len(x), 1] += x * v * np.sqrt((1 + pan) / 2)
def tm(d): return np.arange(int(d * SR)) / SR
def env(x, a=.005, r=.05):
    n = len(x); e = np.ones(n); A, Q = min(n, int(a * SR)), min(n, int(r * SR)); e[:A] = np.linspace(0, 1, A); e[-Q:] *= np.linspace(1, 0, Q); return x * e
def ruido(d, lo, hi):
    n = int(d * SR); f = np.fft.rfft(R.standard_normal(n)); q = np.fft.rfftfreq(n, 1 / SR); f *= np.exp(-(lo / np.maximum(q, 1)) ** 4) * np.exp(-(q / hi) ** 4); x = np.fft.irfft(f, n); return x / np.abs(x).max()
def corda(m, d=1.2, br=.5):     # ukulele (Karplus-Strong)
    f = 440 * 2 ** ((m - 69) / 12); p = int(SR / f); b = R.uniform(-1, 1, p)
    for _ in range(3): b = br * b + (1 - br) * np.roll(b, 1)
    n = int(d * SR); o = np.empty(n)
    for i in range(0, n, p):
        k = min(p, n - i); o[i:i + k] = b[:k]; b = .996 * .5 * (b + np.roll(b, 1))
    return env(o, .001, .1)
def piano(m, d=.5):             # piano de armário, levemente desafinado
    f = 440 * 2 ** ((m - 69) / 12); x = tm(d + .35); y = sum(np.sin(2 * np.pi * f * h * dt * x) * a * np.exp(-x * (2.6 + h * 1.3)) for h, a in ((1, 1), (2, .5), (3, .25), (4, .16), (6, .06)) for dt in (.9985, 1.0015)); return env(y * .4, .003, .08)
def boop(f0, f1, d, a=1): x = tm(d); f = np.linspace(f0, f1, len(x)); return env(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * a / d), .004, .02)
def batida(f=70, d=.3): x = tm(d); return env(np.sin(2 * np.pi * f * (x + .02 * (1 - np.exp(-x * 40)) * 2)) * np.exp(-x * 14), .002, .05)
AC = {"C": (48, 64, 67, 72, 76), "F": (53, 65, 69, 72, 77), "G": (43, 62, 67, 71, 79), "Am": (45, 64, 69, 72, 76), "Dm": (50, 65, 69, 74, 77), "E": (52, 64, 68, 71, 76), "Fm": (53, 65, 68, 72, 77)}
def trecho(a, b, seq, bpm, mel=None, v=1, vivo=True):
    s = 60 / bpm; em, k = a, 0
    while em < b - .05:
        ac = AC[seq[(k // 4) % len(seq)]]; q = k % 4
        if q in (0, 2): poe(mus, piano(ac[0] - (0 if q == 0 else 5), s * .8), em, .42 * v, -.2)
        if vivo or q == 2:
            for j, m in enumerate(ac[1:]): poe(mus, corda(m, s * (.9 if q % 2 else .5)), em + (s / 2 if vivo and q % 2 == 0 else 0) + j * .012, .16 * v, .3)
        if mel:
            for w in (0, .5):
                n = mel[int((k + w) * 2) % len(mel)]
                if n and em + w * s < b: poe(mus, piano(n, s * .45), em + w * s, .40 * v, .05)
        em += s; k += 1
alegre = [76, 0, 79, 76, 72, 0, 74, 76, 77, 0, 81, 77, 74, 0, 76, 77, 79, 0, 83, 79, 74, 76, 77, 74, 76, 74, 72, 0, 67, 0, 72, 0]
triste = [72, 0, 0, 71, 69, 0, 0, 0, 77, 0, 0, 76, 74, 0, 0, 0, 76, 0, 74, 0, 71, 0, 68, 0, 69, 0, 0, 0, 0, 0, 0, 0]
ap = T("c04", 6)
trecho(0, ap, ["C", "F", "G", "C"], 132, alegre)
trecho(T("c05", 24), T("c08", 27), ["Am", "Dm", "E", "Am"], 92, triste, .85, False)
trecho(T("c08", 28), T("c11", 0), ["C", "F", "G", "C", "Am", "F", "G", "C"], 132, alegre)
trecho(T("c11", 6), T("c13", 0), ["Am", "Fm", "E", "Am"], 104, triste, .85)
trecho(T("c13", 0), T("c13", 58), ["C", "F", "G", "C"], 132, alegre)
for j, m in enumerate((48, 60, 64, 67, 72, 76, 84)): poe(mus, piano(m, 1.6), T("c13", 59) + j * .03, .40)
# a luz cai: a música perde rotação, como toca-discos desligado
a0, a1 = int((ap - .15) * SR), int((ap + 1.3) * SR); L = a1 - a0; pos = np.cumsum(np.linspace(1, 0, L)); src = mus[a0 - int(.0 * SR) - L:a0].copy()
for c in (0, 1): mus[a0:a1, c] = np.interp(pos, np.arange(L), src[:, c]) * np.linspace(.7, .1, L)
# efeitos presos às poses
E = lambda x, c, p, v=1, pan=0: poe(efe, x, T(c, p), v, pan) if p < DUR[c] else None   # efeito depois do corte não vaza para a cena seguinte
mar = lambda d: env(ruido(d, 200, 1400) * (.55 + .45 * np.sin(2 * np.pi * tm(d) / 3.2)), .3, .4)
E(mar(3.1), "c01", 0, .10)
vent = lambda d: ruido(d, 90, 700) * (.7 + .3 * np.sin(2 * np.pi * 14 * tm(d)))
E(env(vent(3.0), .1, .1), "c02", 0, .16, .4)
for p in (4, 6, 8, 10): E(env(ruido(.12, 500, 3500), .01, .06), "c03", p, .22); E(batida(180, .1), "c03", p, .22)
x = tm(1.8); E(env((ruido(1.8, 25, 500) * np.exp(-x * 2.6) + .8 * np.sin(2 * np.pi * 46 * x) * np.exp(-x * 4)), .002, .3), "c03", 12, .85)
E(env(ruido(1.7, 300, 5000) * (.5 + .5 * np.abs(ruido(1.7, 2, 14))), .1, .1), "c03", 14, .22); E(boop(500, 1500, .8), "c03", 12, .12, .3)
E(env(ruido(.25, 2000, 9000), .002, .1), "c04", 3, .20)
for q in range(20): E(batida(420 - q * 9, .06), "c04", 6 + (q + 1) / 1.1, .22, (-.4, .4)[q % 2])
E(boop(210, 45, 1.2, 1), "c04", 6, .30)
x = tm(1.7); sp = np.linspace(1, .05, len(x)) ** 1.4; E(env(ruido(1.7, 90, 700) * sp * (.6 + .4 * np.sin(2 * np.pi * np.cumsum(14 * sp) / SR)), .05, .1), "c05", 0, .20, .4)
E(batida(500, .05), "c05", 7, .3, -.4); E(boop(330, 520, .22), "c05", 12, .16)
for p in (4, 14, 23, 30): E(boop(900, 1700, .07), "c06", p, .16)
E(boop(260, 620, .16), "c06", 12, .22)
for p in (13, 22, 27, 32): E(batida(300, .07), "c07", p, .55, .2); E(env(ruido(.03, 1500, 6000), .001, .02), "c07", p, .22, .2)
E(boop(260, 620, .16), "c08", 3, .22); E(boop(620, 1250, .30), "c08", 28, .24)
for p in range(9, 48, 3): E(batida(95, .12), "c09", p, .28); E(boop(1150 + 90 * (p % 2), 1380, .07), "c09", p + 1.5, .035)
E(env(ruido(3.2, 60, 260), .2, .3), "c09", 9, .10); E(mar(4.2), "c09", 34, .14); E(mar(3.8), "c10", 0, .17)
for p in range(0, 45, 7): E(env(ruido(.26, 300, 1500), .1, .12), "c10", p, .12, .3)
for p, f in ((8, 2500), (10, 2900), (30, 2600), (32, 3000)): E(boop(f, f * .8, .09), "c10", p, .05, -.5)
E(boop(200, 480, .2), "c11", 3, .28)
for q in range(30): E(batida(360 - q * 5, .07), "c11", 7 + (q + 1) / 1.05, .26, (-.5, 0, .5)[q % 3])
for p in (10, 19, 27, 34, 40): E(boop(420, 210, .10), "c12", p, .20, .4)
E(boop(260, 620, .16), "c12", 20, .22)
for j in range(8): E(batida(150 + 14 * j, .11), "c13", 8 + j * 2.2, .5, -.6 + j * .15); E(env(ruido(.05, 200, 1800), .002, .03), "c13", 8 + j * 2.2, .2)
E(batida(120, .2), "c13", 33, .75, .4); E(boop(420, 840, .18), "c13", 34, .15); E(boop(260, 520, .2), "c13", 32, .12)
# abafa e dá um pouco de sala à música; os efeitos empurram a trilha para baixo
def sala(x):
    y = x.copy()
    for d, g in ((.023, .22), (.037, .16), (.061, .10)): k = int(d * SR); y[k:] += x[:-k, ::-1] * g
    return y
mus = sala(mus); mus /= np.abs(mus).max(); w = int(.08 * SR); e = np.sqrt(np.convolve((efe ** 2).sum(1), np.ones(w) / w, "same")); mus *= (1 - .55 * np.clip(e / .25, 0, 1))[:, None]
# a música e os efeitos baixam sempre que há fala (passo 10 do vídeo base)
f = wave.open(D + "/voz/voz.wav"); v = np.frombuffer(f.readframes(f.getnframes()), "<i2") / 32768; v = np.interp(np.arange(N) / SR, np.arange(len(v)) / 24000, v, right=0)
fala = np.zeros(N)
for a, b, *_ in S["leg"]: fala[int(max(0, a - .12) * SR):int((b + .10) * SR)] = 1
w = int(.18 * SR); fala = np.convolve(fala, np.ones(w) / w, "same"); mus *= (.95 - .69 * fala)[:, None]; efe *= (1 - .50 * fala)[:, None]
m = np.tanh((mus * .42 + efe * .60 + v[:, None] * 1.45)); m /= np.abs(m).max() / .89; m[-int(.5 * SR):] *= np.linspace(1, 0, int(.5 * SR))[:, None]
with wave.open(sys.argv[1], "wb") as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((m * 32767).astype("<i2").tobytes())
print("duração", TOT); [print(k, round(v, 2)) for k, v in ini.items()]
