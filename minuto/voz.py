"""VOZ DO MINUTO: fala as frases com o Piper (voz Faber) e diz em que instante cada "marca" é falada.

A voz não informa o tempo de cada palavra, então o tempo é estimado pela quantidade de sons (fonemas):
se a marca começa depois de 40% dos fonemas da frase, ela é falada a 40% do tempo de fala dessa frase
(sem os silêncios do começo e do fim). Assim o quadrinho aparece junto com a palavra.

Entrada (stdin, JSON): {"voz": "...onnx", "velocidade": 1.5, "pasta": "...", "falas": [{"id": "f1", "texto": "...", "marcas": ["prefixo 1", ...]}]}
  (texto e prefixos já preparados para a voz; o prefixo é o texto da fala até o ponto da marca)
Saída (stdout, JSON): [{"id": "f1", "taxa": 22050, "dur": 3.2, "marcas": [1.1, ...]}] e o áudio em pasta/<id>.raw (16 bits mono)
"""
import json
import sys
from array import array

try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:  # versões antigas
    from piper import PiperVoice, SynthesisConfig

PEDIDO = json.load(sys.stdin)
VOZ = PiperVoice.load(PEDIDO["voz"])
CFG = SynthesisConfig(length_scale=1 / PEDIDO["velocidade"])
PAUSA = 0.06  # silêncio entre frases da mesma fala
LIMIAR = 400  # abaixo disso é silêncio


def sons(fonemas):
    # conta só os sons de verdade (sem acento tônico, espaço e pontuação)
    return sum(1 for f in fonemas if f.strip() and f not in "ˈˌ.,;:!?¡¿—-…'\"()")


def fonemas_de(texto):
    return [f for frase in VOZ.phonemize(texto) for f in frase]


saida = []
for f in PEDIDO["falas"]:
    blocos = []  # (inicio_amostra, amostras, n_sons, primeiro_som, ultimo_som)
    pcm = array("h")
    taxa = 22050
    for ch in VOZ.synthesize(f["texto"], CFG):
        taxa = ch.sample_rate
        a = array("h")
        a.frombytes(ch.audio_int16_bytes)
        ini = len(pcm)
        prim = next((i for i, x in enumerate(a) if abs(x) > LIMIAR), 0)
        ult = next((len(a) - i for i, x in enumerate(reversed(a)) if abs(x) > LIMIAR), len(a))
        blocos.append((ini, prim, ult, sons(ch.phonemes)))
        pcm.extend(a)
        pcm.extend([0] * int(PAUSA * taxa))
    total_sons = sum(b[3] for b in blocos) or 1
    tempos = []
    for prefixo in f.get("marcas", []):
        n = sons(fonemas_de(prefixo)) if prefixo.strip() else 0
        t = 0.0
        acum = 0
        for ini, prim, ult, ns in blocos:
            if n <= acum + ns or (ini, prim, ult, ns) == blocos[-1]:
                frac = min(1.0, max(0.0, (n - acum) / ns)) if ns else 0.0
                t = (ini + prim + (ult - prim) * frac) / taxa
                break
            acum += ns
        tempos.append(round(t, 3))
    with open(f"{PEDIDO['pasta']}/{f['id']}.raw", "wb") as arq:
        arq.write(pcm.tobytes())
    saida.append({"id": f["id"], "taxa": taxa, "dur": len(pcm) / taxa, "marcas": tempos})

print(json.dumps(saida))
