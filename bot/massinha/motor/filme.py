"""Transforma um roteiro JSON em filme, usando só a caixa de peças.
blender -b --factory-startup --python filme.py -- MODO roteiro.json SAIDA [cenas] [quadros]   (MODO: rascunho | zoom | final | valida)
Cena: {"id","cenario","letreiro","plano","movel","clima","pessoas":[{"quem","gesto","expressao","objeto","escrito","fala","olha"}],"balao":{"texto","quem"}}"""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pecas_noticias import *
from bpy_extras.object_utils import world_to_camera_view
PLANOS = dict(geral=(17, 3.6), medio=(13, 3.1), perto=(9.4, 3.25)); LUGAR = {1: (0,), 2: (-1.18, 1.18), 3: (-1.85, 0, 1.85)}
MAX = dict(balao=16, letreiro=30, escrito=14)


def valida(r):
    e = []; ids = set()
    def tem(c, campo, v, lista):
        if v is not None and v not in lista: e.append(f"{c}: {campo} '{v}' não existe. Opções: {', '.join(lista)}")
    for n, c in enumerate(r.get("cenas", [])):
        i = c.get("id") or f"cena {n + 1}"
        if i in ids: e.append(f"{i}: id repetido")
        for q in c.get("chao") or []: tem(i, "chao", q, CHAO)
        if len(c.get("chao") or []) > 2: e.append(f"{i}: no máximo 2 objetos de chão")
        ids.add(i); tem(i, "cenario", c.get("cenario", "?"), CENARIOS); tem(i, "plano", c.get("plano", "medio"), PLANOS); tem(i, "movel", c.get("movel"), MOVEIS); tem(i, "clima", c.get("clima"), CLIMAS); ps = c.get("pessoas", [])
        if len(ps) > 3: e.append(f"{i}: no máximo 3 pessoas por cena")
        for p in ps:
            tem(i, "quem", p.get("quem", "?"), ELENCO); tem(i, "gesto", p.get("gesto", "parado"), GESTOS); tem(i, "expressao", p.get("expressao", "neutra"), EXPRESSOES); tem(i, "objeto", p.get("objeto"), OBJETOS)
            if len(p.get("escrito") or "") > MAX["escrito"]: e.append(f"{i}: escrito do objeto passa de {MAX['escrito']} letras")
        if len(ps) == 3 and ps[1].get('objeto') in ('cartaz', 'guarda_chuva'): e.append(f"{i}: cartaz e guarda-chuva só com quem está na ponta")
        b = c.get("balao")
        if b and (len(b["texto"]) > MAX["balao"] or not 0 <= b.get("quem", 0) < len(ps)): e.append(f"{i}: balão longo demais ou sem dono")
        if len(c.get("letreiro") or "") > MAX["letreiro"]: e.append(f"{i}: letreiro longo demais")
    if not ids: e.append("roteiro sem cenas")
    return e


def monta(c):
    SEM_PLACA[0] = bool(c.get("balao")); anima = CENARIOS[c["cenario"]](c.get("letreiro")); cl = CLIMAS[c["clima"]]() if c.get("clima") else None
    if c.get("movel"): MOVEIS[c["movel"]]()
    for k, nome in enumerate(c.get("chao") or []): e = vazio(None, ((2.0, -2.0)[k], -.55, 0)); CHAO[nome](e)
    ps = c.get("pessoas", []); gente = []
    for k, p in enumerate(ps):
        b = ELENCO[p["quem"]](); b.x = LUGAR[len(ps)][k]; b.giro = -.22 * (b.x > .1) + .22 * (b.x < -.1); l = 1 if b.x > .1 else -1     # a mão do objeto fica do lado de fora
        ob = None
        if p.get("objeto"): ob = vazio(b.corpo); OBJETOS[p["objeto"]](ob, p.get("escrito"))
        gente.append((b, p, l, ob))
    bl = None
    if c.get("balao"):
        b = gente[c["balao"].get("quem", 0)][0]; topo = (ALT + 3.05) * b.esc; ld = -1 if b.x > .1 else 1; x = max(-.55, min(.55, b.x + ld * .6)); t = c["balao"]["texto"]; lar = 2.3 if len(t) > 8 else 1.9
        bl = balao(t.replace(" ", "\n", 1) if len(t) > 7 else t, (x, -1.3, topo + .85), lar, 1.35, .46, ((b.x - x) * .75, -.92))
    d, alvo = PLANOS[c.get("plano", "medio")]; cam = Camera(1.3)
    if gente:
        meia = max(abs(b.x) + 1.15 * b.esc for b, *_ in gente) + (.35 if any(p.get("gesto") in ("aponta", "comemora", "dar_ombros", "susto") or p.get("objeto") == "cartaz" for _, p, *_ in gente) else 0); d = max(d, 2 * meia / .3375 + 1)
        alto = max((ALT + 3.05) * b.esc for b, *_ in gente) + (1.75 if bl else .4) + (1.3 if any(p.get("objeto") in ("cartaz", "guarda_chuva") for _, p, *_ in gente) and not bl else 0); d = max(d, (alto - alvo) / .3 * 1.05)
    else: d, alvo = 17.5, 4.3

    def pose(i, t):
        anima(i, t); cl and cl(i)
        for k, (b, p, l, ob) in enumerate(gente):
            anda = p.get("gesto") == "anda"; pulo = .16 * abs(math.sin(i * .6)) if p.get("gesto") == "comemora" and i > 5 else 0
            b.raiz.location = (b.x, 0, ALT * b.esc + pulo + (.04 * abs(math.sin(i * .62)) if anda else .012 * math.sin(i * .4 + k))); b.raiz.rotation_euler = (0, 0, b.giro)
            b.pernas(b.calca, b.sapato, passo=i * .62 if anda else 0) if anda else _de_pe(b)
            g = GESTOS[p.get("gesto", "parado")]; ex = dict(EXPRESSOES[p.get("expressao", "neutra")]); pis = (i + k * 11) % 31
            if pis in (17, 18) and ex.get("fecha", .18) < .9: ex["fecha"] = 1
            if p.get("fala"): ex["aberta"] = .08 + .62 * abs(math.sin(i * 1.15 + k)) * (.55 + .45 * math.sin(i * .37))
            ol = dict(frente=(0, 0), esquerda=(-.8, 0), direita=(.8, 0), cima=(0, .9), baixo=(0, -.8), objeto=(l * .7, -.5)).get(p.get("olha", "frente"), (0, 0))
            b.rosto(olhar=ol, **ex); b.cab.rotation_euler = (-.10 * ol[1], .045 * math.sin(i * .33 + k * 2), -b.giro * .6 + .22 * ol[0])
            if ob: segura(b, l, ob, p["objeto"], i); g(b, i, t, -l) if p.get("gesto") not in ("comemora",) else GESTOS["parado"](b, i, t, -l)
            else:
                dois = p.get("gesto") in ("comemora", "susto", "dar_ombros", "cintura", "anda", "parado"); g(b, i, t, l); (g if dois else GESTOS["parado"])(b, i, t, -l)
        if bl: k = volta(i, 6, 13) if i >= 6 else .001; bl.scale = (max(k, .001),) * 3
        q = ease(t); cam.olha((0, lerp(-d - .5, -d + .3, q), alvo + 1.5), (0, 0, alvo), d)
    pose.gente, pose.cam = gente, cam
    return pose


def _de_pe(b): b.pernas(b.calca, b.sapato); [setattr(b.pr[l][1], "location", V((l * .27, 0, -1.80))) or setattr(b.pr[l][1], "rotation_euler", (0, 0, 0)) or b.pr[l][0].por([V((l * .27, 0, -.6)), V((l * .27, -.02, -1.15)), V((l * .27, 0, -1.70))], [.25, .21, .18]) for l in (-1, 1)]


def confere(c, pose):
    """Rosto cortado pela borda ou tapado pela legenda (abaixo de 74% da tela) é erro, não gosto."""
    bpy.context.view_layer.update(); s = bpy.context.scene; ruim = []
    for b, p, *_ in pose.gente:
        m = cadeia(b.cab)
        for v in ((-.95, 0, .1), (.95, 0, .1), (0, 0, 1.15), (0, -.9, -.8)):
            q = world_to_camera_view(s, pose.cam.o, m @ V(v))
            if not (0 <= q.x <= 1 and .26 <= q.y <= 1): ruim.append(f"{p['quem']} ({q.x:.2f},{q.y:.2f})"); break
    return ruim


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]; modo, arq, saida = a[0], a[1], os.path.expanduser(a[2]); r = json.load(open(arq)); er = valida(r)
    if er: print("ERRO no roteiro:\n  " + "\n  ".join(er)); sys.exit(1)
    print("roteiro válido", flush=True)
    if modo == "valida": sys.exit(0)
    # 8 poses por segundo: a pose 3k+2 nunca aparece no filme (monta.py), então nem é renderizada
    sj = os.path.join(os.path.dirname(os.path.abspath(arq)), "sincronia.json"); dur = json.load(open(sj))["dur"] if os.path.exists(sj) else {}
    for c in r["cenas"]:
        if len(a) > 3 and a[3] != "tudo" and c["id"] not in a[3].split(","): continue
        t0 = time.time(); cena = ini(*({"rascunho": (8, 50), "zoom": (12, 75)}.get(modo, (16, 100)))); pose = monta(c); n = dur.get(c["id"], c.get("poses", 36)); d = os.path.join(saida, c["id"]); os.makedirs(d, exist_ok=True)
        qs = [int(q) for q in a[4].split(",")] if len(a) > 4 else ([min(26, n - 1)] if modo == "rascunho" else [q for q in range(n) if q % 3 != 2]); t1 = time.time()
        for i in qs:
            f = os.path.join(d, f"{i:04d}.png")
            if modo == "final" and os.path.exists(f): continue
            ferver(i); pose(i, min(1, i / 35)); x = confere(c, pose); x and print(f"AVISO {c['id']} pose {i}: rosto fora do lugar: {', '.join(x)}")
            cena.render.filepath = f; bpy.ops.render.render(write_still=True)
        print(f"CENA {c['id']}: montar {t1 - t0:.1f}s, {(time.time() - t1) / max(1, len(qs)):.2f}s por quadro", flush=True)
