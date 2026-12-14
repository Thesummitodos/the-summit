"""VOZ NEURAL (15/12/2026, o Henrique achou a Faber robótica): as vozes do "Ler em voz alta" do Microsoft Edge
(pacote edge-tts, grátis, sem chave). Ela informa o instante de cada palavra, então o desenho entra junto com a fala.
Se o serviço falhar, o video.mjs volta para a Faber (Piper) sozinho.

Mesmo formato do minuto/voz.py:
Entrada (stdin, JSON): {"voz": "pt-BR-AntonioNeural", "ritmo": "+5%", "ffmpeg": "ffmpeg", "pasta": "...",
                        "falas": [{"id": "f1", "texto": "...", "marcas": ["prefixo 1", ...]}]}
Saída (stdout, JSON): [{"id": "f1", "taxa": 24000, "dur": 3.2, "marcas": [1.1, ...]}] e o áudio em pasta/<id>.raw
"""
import asyncio
import json
import re
import subprocess
import sys
from array import array

import edge_tts

PEDIDO = json.load(sys.stdin)
TAXA = 24000
LIMIAR = 300


def contar(texto):
    # palavras "faladas" (sem pontuação solta), do mesmo jeito que o edge-tts separa
    return len([w for w in re.findall(r"\S+", texto) if re.search(r"[\w\d]", w)])


async def uma(f, trava):
    async with trava:
        for tentativa in range(4):
            try:
                com = edge_tts.Communicate(f["texto"], PEDIDO["voz"], rate=PEDIDO.get("ritmo", "+0%"), boundary="WordBoundary")
                mp3, palavras = bytearray(), []
                async for ch in com.stream():
                    if ch["type"] == "audio":
                        mp3.extend(ch["data"])
                    elif ch["type"] == "WordBoundary":
                        palavras.append(ch["offset"] / 1e7)
                if not mp3:
                    raise RuntimeError("sem áudio")
                break
            except Exception as e:  # noqa: BLE001
                if tentativa == 3:
                    raise RuntimeError(f"edge-tts falhou na fala {f['id']}: {e}")
                await asyncio.sleep(2 + 3 * tentativa)
    pcm = subprocess.run([PEDIDO.get("ffmpeg", "ffmpeg"), "-v", "error", "-i", "-", "-f", "s16le", "-ac", "1", "-ar", str(TAXA), "-"],
                         input=bytes(mp3), capture_output=True, check=True).stdout
    a = array("h")
    a.frombytes(pcm[: len(pcm) // 2 * 2])
    # corta o silêncio do fim (o vídeo já põe o respiro dele)
    fim = len(a)
    while fim > 0 and abs(a[fim - 1]) < LIMIAR:
        fim -= 1
    a = a[: min(len(a), fim + int(0.08 * TAXA))]
    with open(f"{PEDIDO['pasta']}/{f['id']}.raw", "wb") as arq:
        arq.write(a.tobytes())
    tempos = []
    for prefixo in f.get("marcas", []):
        n = contar(prefixo)
        tempos.append(round(palavras[n] if n < len(palavras) else (palavras[-1] if palavras else 0.0), 3))
    return {"id": f["id"], "taxa": TAXA, "dur": len(a) / TAXA, "marcas": tempos}


async def main():
    trava = asyncio.Semaphore(4)
    res = await asyncio.gather(*(uma(f, trava) for f in PEDIDO["falas"]))
    print(json.dumps(res))


asyncio.run(main())
