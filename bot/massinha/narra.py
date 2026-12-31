"""narra.py pasta: voz da Thalita (edge-tts) para cada cena. "fala" pode ter | separando as legendas (não é lido)."""
import asyncio, json, subprocess, os, sys, edge_tts
D = sys.argv[1]; C = json.load(open(D + "/roteiro.json"))["cenas"]; os.makedirs(D + "/voz", exist_ok=True)
async def um(c):
    fala = " ".join(c["fala"].replace("|", " ").split())
    for k in range(5):
        try:
            b, w = bytearray(), []
            async for x in edge_tts.Communicate(fala, "pt-BR-ThalitaMultilingualNeural", rate="+4%", boundary="WordBoundary").stream():
                if x["type"] == "audio": b.extend(x["data"])
                elif x["type"] == "WordBoundary": w.append([x["text"], x["offset"] / 1e7, (x["offset"] + x["duration"]) / 1e7])
            assert b and w; break
        except Exception:
            if k == 4: raise
            await asyncio.sleep(4 * (k + 1))
    r = subprocess.run([os.environ.get("FFMPEG", "ffmpeg"), "-v", "error", "-i", "-", "-ac", "1", "-ar", "24000", "-f", "f32le", "-"], input=bytes(b), capture_output=True, check=True)
    open(f"{D}/voz/{c['id']}.f32", "wb").write(r.stdout); return c["id"], w
async def main(): json.dump(dict([await um(c) for c in C]), open(D + "/voz/palavras.json", "w"), ensure_ascii=False)
asyncio.run(main())
