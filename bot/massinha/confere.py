"""confere.py pasta: regras do texto (as peças quem confere é o filme.py valida). Sai com erro e a lista do que corrigir."""
import json, re, sys
r = json.load(open(sys.argv[1] + "/roteiro.json")); e = []; C = r.get("cenas", [])
for k in ("titulo", "noticia", "legenda", "fontes"):
    if not r.get(k): e.append(f"falta '{k}'")
if len(r.get("fontes") or []) < 2 or not all(re.match(r"https?://", str(f)) for f in r.get("fontes") or []): e.append("fontes: no mínimo 2 endereços (https://...) de matérias que você leu")
if not 7 <= len(C) <= 10: e.append(f"{len(C)} cenas (use de 7 a 10)")
if C and C[-1].get("cenario") != "p_final": e.append("a última cena tem de ser p_final")
if [c.get("id") for c in C] != [f"c{n + 1:02d}" for n in range(len(C))]: e.append("ids têm de ser c01, c02, c03...")
for c in C:
    f, t = c.get("fala", ""), c.get("tela", ""); i = c.get("id")
    if not f.strip() or not t.strip(): e.append(f"{i}: falta fala ou tela"); continue
    if len(f.split("|")) != len(t.split("|")): e.append(f"{i}: fala e tela precisam do mesmo número de blocos |")
    if any(not re.search(r"\w", b) for b in f.split("|") + t.split("|")): e.append(f"{i}: bloco vazio")
    if re.search(r"\d", f): e.append(f"{i}: na fala, escreva os números por extenso")
    for b in t.split("|"):
        if len(b.strip()) > 26: e.append(f"{i}: legenda passa de 26 letras: {b.strip()}")
n = sum(len(c.get("fala", "").replace("|", " ").split()) for c in C)
if not 65 <= n <= 125: e.append(f"{n} palavras faladas (use de 65 a 125)")
L = r.get("legenda", ""); tudo = L + " ".join(c.get("fala", "") + c.get("tela", "") + (c.get("letreiro") or "") for c in C)
if re.search("[—–]", tudo): e.append("sem travessão")
if "Encenação em massinha" not in L: e.append("a legenda precisa dizer 'Encenação em massinha.'")
if "#TheSummit" not in L: e.append("a legenda precisa de #TheSummit")
if len(L) > 1500: e.append("legenda longa demais")
if e: print("CORRIGIR:\n- " + "\n- ".join(e)); sys.exit(1)
print("texto ok")
