"""Caixa de peças de massinha: elenco, objetos, gestos, expressões e cenários prontos.
O roteiro (JSON) só escolhe pelo nome; quem sabe modelar é este arquivo. Ver filme.py."""
from massa import *
PI = math.pi
CORES = dict(creme="#F2EEE7", vinho="#B3321F", ouro="#E2A23B", preto="#191612")   # paleta oficial
SOL, CEU, MAR = "#FFC93C", "#9ADCF0", "#38A3D1"
ALT = 1.95      # altura da raiz do boneco para o pé encostar no chão


# ================================================================ ELENCO
def _cabelo(b, partes, cor, amass=.07, freq=2.6): return bolas(partes, cor, .045, 7, amass, freq, pai=b.cab)
def _bone(b, cor, aba):
    bolas([((0, .06, .74), (.93, .90, .56))], cor, .045, 6, .02, pai=b.cab); bolas([((0, -.98, .80), (.60, .46, .07), (.16, 0, 0))], aba, .035, 5, .01, pai=b.cab)
def _oculos(b, cor="#3A3640"):
    for l in (-1, 1): anel(.40, .035, cor, b.cab, (l * .40 * b.L, -1.06, .15))
    Rolo(cor, b.cab).por([(-.06, -1.08, .20), (0, -1.10, .23), (.06, -1.08, .20)], .03)
def _bigode(b, cor):
    for l in (-1, 1): Rolo(cor, b.cab).por([(l * .02, -1.02, -.42), (l * .22, -.98, -.43), (l * .46, -.86, -.34)], [.10, .11, .04])
def _gola(b, cor): bolas([((.2, -.36, .68), (.22, .1, .13), (0, .5, 0)), ((-.2, -.36, .68), (.22, .1, .13), (0, -.5, 0))], cor, .03, 4, .01, pai=b.corpo)
def _b(calca="#345995", sapato="#FFFFFF", esc=1, **k):
    b = Boneco(mao_certa=True, **k); b.calca, b.sapato, b.esc = calca, sapato, esc; b.raiz.scale = (esc,) * 3; return b


def avo():
    b = _b("#8E5BA6", "#B3321F", .95, pele="#F6C3A4", roupa="#F48FB1", cabelo="#F4F1EC", corpo=(.6, .45, .8), bochecha="#F08A7C", brincos="#F2C46D")
    _cabelo(b, [((0, .20, .58), (.90, .76, .70)), ((0, .1, 1.35), (.42, .4, .36)), ((.72, .12, .2), (.26, .48, .42)), ((-.72, .12, .2), (.26, .48, .42))], "#F1EEE9"); _gola(b, "#FFFFFF"); return b
def avo_homem():
    b = _b("#7A6A58", "#4A2C1D", pele="#EDB692", roupa="#7FB5A0", cabelo="#EDEAE4", corpo=(.66, .5, .85), bochecha="#E9907F")
    for l in (-1, 1): _cabelo(b, [((l * .82, .22, .18), (.24, .50, .40)), ((l * .5, .72, .25), (.4, .3, .42))], "#EDEAE4")
    _bigode(b, "#EDEAE4"); _oculos(b); return b
def cuidadora():
    b = _b(pele="#A9683F", roupa="#38B6A8", cabelo="#2B1B16", corpo=(.6, .45, .85), brincos="#F2C46D")
    _cabelo(b, [((0, .28, .52), (.93, .75, .74)), ((.78, .18, .1), (.26, .5, .5)), ((-.78, .18, .1), (.26, .5, .5)), ((0, .75, .95), (.52, .48, .5)), ((.3, -.10, 1.02), (.5, .4, .24)), ((-.35, -.10, 1.0), (.45, .4, .24))], "#3A241C", .11, 3)
    caixas([((.28, -.52, .22), (.28, .06, .18))], "#FFFFFF", pai=b.corpo, amass=.01); return b
def comerciante():
    b = _b("#5B6B8C", "#3A3640", pele="#D99A6C", roupa="#FFFFFF", cabelo="#4A2C1D", corpo=(.72, .52, .85), larg_cab=1.06, manga=.5, tam_mao=.27)
    _cabelo(b, [((0, .3, .5), (.95, .72, .66)), ((.82, .15, .1), (.2, .4, .4)), ((-.82, .15, .1), (.2, .4, .4))], "#4A2C1D", .06, 3); _bigode(b, "#4A2C1D")
    caixas([((0, .1, 1.12), (1.35, 1.2, .5), (0, .08, 0))], "#FFFFFF", pai=b.cab); caixas([((0, .08, .95), (1.4, 1.25, .14), (0, .08, 0))], CORES["vinho"], pai=b.cab, amass=.01)
    caixas([((0, -.52, -.1), (.95, .10, 1.3))], CORES["vinho"], pai=b.corpo); return b
def reporter():
    b = _b("#2F3A56", "#191612", pele="#D9A07A", roupa=CORES["vinho"], cabelo="#5A3322", corpo=(.58, .43, .85), brincos=CORES["ouro"], manga=.92, bochecha="#E58A78")
    _cabelo(b, [((0, .24, .56), (.95, .78, .72)), ((.84, .16, -.10), (.24, .46, .66)), ((-.84, .16, -.10), (.24, .46, .66)), ((0, .62, -.1), (.8, .4, .7)), ((.40, -.52, .84), (.50, .30, .20), (0, .35, 0))], "#6B3D28", .06, 2.8)
    bolas([((0, -.40, .38), (.17, .10, .36))], "#FFFFFF", .03, 4, .01, pai=b.corpo)
    for l in (-1, 1): bolas([((l * .19, -.43, .42), (.10, .07, .36), (0, l * -.35, 0))], "#8E2517", .025, 4, .01, pai=b.corpo)
    return b
def moco():
    b = _b("#4A6FA5", "#FFFFFF", pele="#8A5636", roupa="#FFC145", cabelo="#1F1613", corpo=(.6, .45, .85)); _bone(b, "#2C7DA0", "#1F5F7D")
    for l in (-1, 1): _cabelo(b, [((l * .82, .20, .14), (.18, .46, .34))], "#2A1D18")
    return b
def moca():
    b = _b("#5B8DB8", "#F7857E", pele="#F2BE9A", roupa="#9AD27E", cabelo="#C8752E", corpo=(.55, .42, .82), bochecha="#F08A7C")
    _cabelo(b, [((0, .24, .56), (.95, .78, .72)), ((.92, .12, -.30), (.27, .48, 1.0)), ((-.92, .12, -.30), (.27, .48, 1.0)), ((0, .65, -.35), (.85, .36, .95)), ((-.35, -.50, .86), (.55, .30, .20), (0, -.3, 0))], "#C8752E"); return b
def crianca():
    b = _b("#F7857E", "#FFFFFF", .70, pele="#C98A5E", roupa="#5BC8C0", cabelo="#2B1B16", corpo=(.56, .43, .72), larg_cab=1.08, olho=.37, bochecha="#E58A78")
    _cabelo(b, [((0, .22, .62), (.95, .78, .66)), ((.25, -.35, 1.05), (.34, .3, .2)), ((-.2, -.38, 1.05), (.34, .3, .2)), ((0, .05, 1.25), (.3, .3, .22))], "#2F1E17", .12, 3.2); return b
def medica():
    b = _b("#7FC8E8", "#FFFFFF", pele="#7A4A30", roupa="#FFFFFF", cabelo="#1F1613", corpo=(.6, .46, .92), manga=.92, brincos="#FFFFFF")
    _cabelo(b, [((0, .24, .54), (.94, .76, .70)), ((0, .85, .75), (.46, .42, .44))], "#241813", .05); _oculos(b, CORES["vinho"])
    bolas([((0, -.42, .34), (.16, .10, .38))], "#7FC8E8", .03, 4, .01, pai=b.corpo)
    Rolo("#3A3640", b.corpo).por([(-.22, -.30, .80), (-.27, -.50, .45), (-.10, -.60, .08), (.10, -.60, .08), (.27, -.50, .45), (.22, -.30, .80)], .035); bolas([((0, -.62, -.02), (.10, .05, .10))], "#C9C4B8", .02, 3, 0, pai=b.corpo); return b
def operario():
    b = _b("#345995", "#6B4A2F", pele="#C08457", roupa="#FF9F45", cabelo="#3A2A22", corpo=(.68, .5, .88), tam_mao=.27)
    bolas([((0, .06, .70), (.98, .96, .60))], "#FFD84D", .045, 7, .015, pai=b.cab); bolas([((0, -.10, .66), (1.08, 1.12, .07))], "#FFD84D", .04, 5, .01, pai=b.cab); Rolo("#F2BC2C", b.cab).por([(0, -.88, .92), (0, -.3, 1.30), (0, .5, 1.27)], .09)
    for l in (-1, 1): caixas([((l * .30, -.52, .08), (.13, .08, 1.0))], "#FFF3A6", pai=b.corpo, amass=.01)
    caixas([((0, -.56, -.30), (1.05, .06, .14))], "#FFF3A6", pai=b.corpo, amass=.01); return b
def autoridade():       # figura genérica de terno: nunca representa uma pessoa real
    b = _b("#2F3A56", "#191612", pele="#EDB692", roupa="#3B4A6B", cabelo="#6B6660", corpo=(.68, .5, .92), manga=.92)
    _cabelo(b, [((0, .30, .52), (.93, .72, .68)), ((.35, -.30, .98), (.55, .42, .20), (0, .3, 0))], "#77716A", .05)
    bolas([((0, -.45, .36), (.19, .10, .38))], "#FFFFFF", .03, 4, .01, pai=b.corpo); bolas([((0, -.56, .52), (.08, .05, .08)), ((0, -.57, .22), (.09, .05, .30))], CORES["ouro"], .02, 4, .005, pai=b.corpo); return b
ELENCO = dict(reporter=reporter, avo=avo, avo_homem=avo_homem, cuidadora=cuidadora, comerciante=comerciante, moco=moco, moca=moca, crianca=crianca, medica=medica, operario=operario, autoridade=autoridade)


# ================================================================ OBJETOS DE MÃO (cabo no eixo z, passando pela origem)
def _cabo(e, cor, z0=-.32, z1=.30, r=.055): Rolo(cor, e).por([(0, 0, z0), (0, 0, (z0 + z1) / 2), (0, 0, z1)], r)
def microfone(e, _): _cabo(e, "#3A3640", -.35, .32, .065); bolas([((0, 0, .46), (.17, .17, .19))], "#8C93A8", .025, 4, .01, pai=e); caixas([((0, 0, .22), (.30, .30, .17))], CORES["vinho"], pai=e, amass=.006)
def celular(e, _): caixas([((0, 0, .16), (.40, .09, .78))], "#3A3640", pai=e, amass=.006); caixas([((0, .05, .18), (.32, .02, .64))], mat("#BFEDE6", .3, .5), pai=e, amass=0)
def cartaz(e, t): _cabo(e, "#B9804F", -.45, 2.5, .06); caixas([((0, -.06, 3.05), (1.72, .10, 1.10))], "#FFFFFF", pai=e, amass=.02); texto(t or "CHEGA!", CORES["vinho"], .42, .03, e, (0, -.14, 3.05), larg=1.45)
def papel(e, t):
    caixas([((0, 0, .42), (.85, .05, 1.05))], "#FFFDF6", pai=e, amass=.012); texto(t or "CONTA", CORES["vinho"], .21, .012, e, (0, -.045, .78), larg=.70)
    for q in range(3): caixas([((-.06 * (q == 2), -.035, .56 - q * .13), (.60 - .12 * (q == 2), .02, .045))], "#8C93A8", pai=e, amass=0)
def dinheiro(e, _):
    for q in (-1, 0, 1): caixas([((q * .16, .02 * q, .38), (.42, .035, .85), (0, q * .28, 0))], ("#6DB57B", "#8FD3A0", "#5AA36A")[q + 1], pai=e, amass=.008); bolas([((q * .18, .02 * q - .03, .44), (.11, .02, .11))], "#E9F7EC", .018, 2, 0, pai=e)
def copo(e, _): cone(.15, .20, .56, mat("#9ADCF0", .1, relevo=.3), pai=e, loc=(0, 0, .04), amass=.006); cone(.17, .18, .06, "#FFFFFF", pai=e, loc=(0, 0, .31), amass=.004)
def leque(e, _):
    _cabo(e, CORES["vinho"], -.30, .42)
    for q in range(7): bolas([((math.sin((q - 3) * .27) * .50, .012 * (q % 2), .36 + math.cos((q - 3) * .27) * .50), (.125, .03, .46), (0, (q - 3) * .27, 0))], ("#F7857E", "#FFD166")[q % 2], .025, 3, .01, pai=e)
def sorvete(e, _): cone(.06, .28, .85, "#E8A95C", pai=e, loc=(0, 0, .08)); bolas([((0, 0, .62), (.36, .35, .32))], "#F48FB1", .03, 5, .03, 3, pai=e); bolas([((0, 0, 1.0), (.29, .28, .26))], "#A8E6CF", .03, 5, .03, 3, pai=e)
def guarda_chuva(e, _):
    _cabo(e, "#6B4A2F", -.40, 3.35, .05); n = 8
    for q in range(n):
        a = q * PI / 4; bolas([((math.cos(a) * .72, math.sin(a) * .72, 3.10), (.78, .52, .16), (0, .38, a))], (CORES["vinho"], "#FFFFFF")[q % 2], .045, 5, .01, pai=e)
    bolas([((0, 0, 3.40), (.16, .16, .14))], CORES["ouro"], .03, 3, 0, pai=e)
def sacola(e, _):
    Rolo("#8A5A34", e).por([(-.22, 0, -.45), (-.12, 0, -.05), (0, 0, .02), (.12, 0, -.05), (.22, 0, -.45)], .04); caixas([((0, 0, -.95), (.85, .48, 1.0))], "#E8C08A", pai=e, amass=.03)
    bolas([((-.2, 0, -.42), (.17, .15, .2))], "#6DB57B", .03, 4, .03, pai=e); bolas([((.18, 0, -.42), (.18, .16, .17))], "#D7263D", .03, 4, .01, pai=e)
def balde(e, _): Rolo("#8C93A8", e).por([(-.42, 0, -.50), (-.26, 0, -.05), (0, 0, .02), (.26, 0, -.05), (.42, 0, -.50)], .035); cone(.32, .45, .75, "#4FB0C6", pai=e, loc=(0, 0, -.88)); cone(.40, .41, .05, mat("#6EC6F2", .1), pai=e, loc=(0, 0, -.52), amass=.01)
def lanterna(e, _): cone(.09, .09, .55, "#3A3640", pai=e, amass=.005); cone(.10, .19, .22, "#F7857E", pai=e, loc=(0, 0, .36), amass=.005); bolas([((0, 0, .47), (.15, .15, .05))], mat("#FFF3A6", .3, 2.5), .02, 2, 0, pai=e)
OBJETOS = dict(microfone=microfone, celular=celular, cartaz=cartaz, papel=papel, dinheiro=dinheiro, copo=copo, leque=leque, sorvete=sorvete, guarda_chuva=guarda_chuva, sacola=sacola, balde=balde, lanterna=lanterna)
# onde cada objeto fica (x para fora, y, z no corpo), inclinação e raio que a mão precisa abraçar
SEGURA = dict(microfone=((.34, -1.15, .42), (.10, -.10), .065), celular=((.62, -1.05, .62), (-.25, 0), .20), cartaz=((.98, -.75, .60), (0, -.07), .06), papel=((.92, -.95, .50), (-.10, .06), .04), dinheiro=((.90, -.95, .62), (0, .1), .06), copo=((.80, -1.0, .30), (0, 0), .17),
    leque=((.80, -1.0, .30), (.12, .42), .055), sorvete=((.82, -1.0, .30), (0, .08), .15), guarda_chuva=((1.04, -.80, .45), (0, -.03), .05), sacola=((.98, -.25, -.55), (0, 0), .04), balde=((.98, -.25, -.55), (0, 0), .035), lanterna=((.85, -1.0, .35), (.9, 0), .09))


def segura(b, l, e, nome, i, bal=0):
    (x, y, z), (rx, ry), r = SEGURA[nome]
    if nome == "leque": rx += .30 * math.sin(i * .9)
    if nome == "cartaz": z += .10 * math.sin(i * .7); ry += .06 * math.sin(i * .35)
    H = V((l * x, y, z + bal)); e.location = H; e.rotation_euler = (rx, l * ry, 0); R = e.rotation_euler.to_matrix(); n, d, a = R @ V((-l, 0, 0)), R @ V((0, -1, 0)), R @ V((0, 0, 1))
    if nome in ("sacola", "balde"): b.braco(l, tuple(H + V((l * .02, 0, .16))), (0, -.15, -1), (-l, 0, 0), pose=("agarra",)); return
    grosso = r > .12; b.braco(l, tuple(H - a * .06 - n * (.11 + r) - d * (.10 if not grosso else .04)), tuple(d), tuple(n), cot=(l * .7, .3, -.8), pose=("apoia", "agarra", .62 if grosso else 1))


# ================================================================ EXPRESSÕES
EXPRESSOES = dict(
    neutra=dict(sorriso=.2, fecha=.08, tilt=.35, sob=.35), feliz=dict(sorriso=1, fecha=.03, sob=.75, tilt=.45, baixo=.26), triste=dict(sorriso=-.85, tilt=1, sob=.35, fecha=.28), preocupada=dict(sorriso=-.6, tilt=.8, sob=.6, fecha=.05),
    assustada=dict(sorriso=-.3, sob=1.15, tilt=.3, fecha=-.08, aberta=.8), brava=dict(sorriso=-.8, tilt=-1.1, sob=-.25, fecha=.24), surpresa=dict(sorriso=0, sob=1.15, fecha=-.06, aberta=.55), cansada=dict(sorriso=-.5, tilt=.6, fecha=.48, sob=.1),
    aliviada=dict(sorriso=1, fecha=1, sob=.5, baixo=.3), desconfiada=dict(sorriso=-.35, tilt=-.5, fecha=.42, sob=.1))


# ================================================================ GESTOS: recebem (boneco, pose i, tempo t, lado da mão livre)
def g_parado(b, i, t, l): b.braco(l)
def g_fala(b, i, t, l): s = math.sin(i * .55); b.braco(l, (l * (.86 + .06 * s), -.80, .12 + .12 * s), (l * .35, -.75, .55), (0, .35, .95), cot=(l, .3, -.7), pose=("aberta", "relax", .35))
def g_acena(b, i, t, l): a, s = ease(i, 0, 6), math.sin(i * .9); b.braco(l, lerp((l * .9, -.3, -.6), (l * (1.02 + .09 * s), -.70, .95), a), lerp((0, 0, -1), (l * .3 * s, -.1, 1), a), lerp((-l, 0, 0), (0, -1, 0), a), pose=("relax", "aberta", a))
def g_aponta(b, i, t, l): a = volta(i, 2, 9) if i > 2 else 0; b.braco(l, lerp((l * .9, -.3, -.6), (l * 1.35, -.72, .72), a), lerp((0, 0, -1), (l * .92, -.25, .38), a), lerp((-l, 0, 0), (0, -.35, -.95), a), cot=(l * .3, .3, -1), pose=("relax", "aponta", a))
def g_aponta_cima(b, i, t, l): a = volta(i, 2, 9) if i > 2 else 0; b.braco(l, lerp((l * .9, -.3, -.6), (l * 1.10, -.55, 1.15), a), lerp((0, 0, -1), (l * .12, -.1, 1), a), lerp((-l, 0, 0), (-l * .2, -1, 0), a), pose=("relax", "aponta", a))
def g_pensa(b, i, t, l): a = ease(i, 0, 7); b.braco(l, lerp((l * .9, -.3, -.6), (l * .30, -1.12, .80), a), lerp((0, 0, -1), (-l * .25, .15, 1), a), lerp((-l, 0, 0), (-l * .3, .95, 0), a), cot=(l * .8, -.1, -1), pose=("relax", "aponta", a))
def g_cintura(b, i, t, l): b.braco(l, (l * (b.dim[0] + .17), -.18, -.22), (-l * .45, -.80, -.35), (-l, .30, -.1), cot=(l, .35, .1), pose=("apoia",))
def g_comemora(b, i, t, l): a, s = ease(i, 1, 7), abs(math.sin(i * .6)); b.braco(l, lerp((l * .9, -.3, -.6), (l * 1.12, -.45, 1.25 + .15 * s), a), lerp((0, 0, -1), (l * .25, -.1, 1), a), lerp((-l, 0, 0), (0, -1, 0), a), pose=("relax", "aberta", a))
def g_susto(b, i, t, l): a, s = ease(i, 2, 6), .02 * (i % 2); b.braco(l, lerp((l * .9, -.3, -.6), (l * (1.12 + s), -.72, 1.0), a), lerp((0, 0, -1), (l * .18, -.05, 1), a), lerp((-l, 0, 0), (0, -1, 0), a), pose=("relax", "aberta", a))
def g_dar_ombros(b, i, t, l): a = ease(i, 3, 9); b.braco(l, lerp((l * .9, -.3, -.6), (l * 1.22, -.62, .10), a), lerp((0, 0, -1), (l * .75, -.55, .15), a), lerp((-l, 0, 0), (0, -.15, 1), a), cot=(l * .2, .5, -1), pose=("relax", "aberta", a))
def g_pare(b, i, t, l): a = volta(i, 1, 7) if i > 1 else 0; b.braco(l, lerp((l * .9, -.3, -.6), (l * .78, -1.18, .62), a), lerp((0, 0, -1), (0, -.08, 1), a), lerp((-l, 0, 0), (0, -1, -.05), a), cot=(l, .2, -.8), pose=("relax", "aberta", a))
def g_testa(b, i, t, l): a, s = ease(i, 0, 7), .10 * math.sin(i * .5); b.braco(l, lerp((l * .9, -.3, -.6), (l * (.62 + s), -1.02, 2.62), a), lerp((0, 0, -1), (-l * .95, -.05, .12), a), lerp((-l, 0, 0), (0, 1, -.1), a), cot=(l, .1, 0), pose=("relax", "apoia", a))
def g_anda(b, i, t, l): s = math.sin(i * .62 + (0 if l > 0 else PI)); b.braco(l, (l * .92, -.10 + .50 * s, -.52 + .10 * abs(s)), (0, .5 * s - .25, -1), (-l, 0, 0))
GESTOS = {k[2:]: f for k, f in list(globals().items()) if k.startswith("g_")}


# ================================================================ PEÇAS DE CENÁRIO
def gota(pai, r=.09): return bolas([((0, 0, 0), (r, r * .6, r)), ((0, 0, r), (r * .5, r * .4, r * .9))], mat("#6EC6F2", .12, relevo=.2), r * .2, 4, 0, pai=pai)
def nuvem(loc, k=1, cor="#FFFFFF"): return bolas([((0, 0, 0), (.8 * k, .25, .3 * k)), ((-.35 * k, 0, .2 * k), (.4 * k, .25, .33 * k)), ((.25 * k, 0, .28 * k), (.45 * k, .25, .38 * k))], cor, .05, 5, .04, loc=loc)
def sol(loc, k=1):
    s = vazio(None, loc); s.scale = (k,) * 3; bolas([((0, 0, 0), (1.05, .3, 1.05))], mat(SOL, .5, .55), .05, 4, .05, pai=s); r = vazio(s)
    for i in range(12): a = i * PI / 6; Rolo(mat("#FF9F45", .5, .3), r).por([(math.cos(a) * q, .1, math.sin(a) * q) for q in (1.3, 1.5, 1.8)], [.15, .13, .05])
    return r
def palmeira(loc, h=3.4):
    e = vazio(None, loc); Rolo("#B9804F", e).por([(0, 0, 0), (.15, 0, h * .5), (0, 0, h)], [.22, .16, .13]); fo = []
    for i in range(7):
        a = i * PI / 6; g = vazio(e, (0, -.05 * (i % 2), h)); Rolo("#4DB06A" if i % 2 else "#68C47F", g).por([(0, 0, 0), (math.cos(a) * .6, 0, .35 + math.sin(a) * .5), (math.cos(a) * 1.35, 0, -.25 + math.sin(a) * .75)], [.13, .20, .05]); fo.append(g)
    return fo
def arvore(loc, h=2.2): e = vazio(None, loc); Rolo("#8A5A34", e).por([(0, 0, 0), (.05, 0, h * .5), (0, 0, h)], [.24, .18, .16]); bolas([((0, 0, h + .7), (1.0, .7, .9)), ((-.65, 0, h + .35), (.7, .6, .6)), ((.65, 0, h + .4), (.7, .6, .65))], "#6DB57B", .06, 6, .10, pai=e)
def casinha(x, y, larg, h, cor, toldo): 
    caixas([((x, y, h / 2), (larg, 1.6, h))], cor, amass=.05); caixas([((x, y - .9, 1.2), (larg * .68, .2, 1.9))], "#7FC8E8", amass=.02)
    for q in range(6): caixas([((x + (q - 2.5) * larg * .155, y - 1.25, 2.5), (larg * .155, 1.0, .16), (.45, 0, 0))], toldo if q % 2 else "#FFFFFF", amass=.015)
    for q in (-.24, .24): caixas([((x + q * larg, y - .84, 4.2), (.8, .12, 1.0))], "#FFFFFF", amass=.01); caixas([((x + q * larg, y - .92, 4.2), (.58, .08, .76))], "#5B8DB8", amass=.01)
def janela(x, z, y=2.45): 
    caixas([((x, y, z), (1.9, .2, 2.3))], "#FFFFFF"); caixas([((x, y - .13, z + .2), (1.55, .06, 1.6))], mat(CEU, .5, .25), amass=.01); caixas([((x, y - .15, z - .75), (1.55, .07, .5))], "#6DB57B", amass=.03); caixas([((x, y - .21, z), (.08, .08, 2.0)), ((x, y - .21, z), (1.6, .08, .08))], "#FFFFFF", amass=.005)
def quadro(x, z, y=2.4): caixas([((x, y, z), (1.2, .14, .95))], CORES["vinho"]); caixas([((x, y - .09, z), (.95, .05, .7))], "#BFEDE6", amass=.01); bolas([((x, y - .13, z + .05), (.14, .04, .14))], SOL, .02, 3, 0)
SEM_PLACA = [False]      # cena com balão não leva placa: um taparia o outro
def placa(x, y, z, t, cor="#2C5FA8", larg=2.4, alt=.72, tinta="#FFFFFF", tam=.34):
    if SEM_PLACA[0]: return vazio()
    if y < 6:       # nunca deixa a placa sair pela borda da tela (câmera do plano médio)
        lx = .169 * (13 + y) - .28 - larg / 2; x = max(-lx, min(lx, x)) if lx > 0 else 0; z = min(z, 2.85 - 1.5 * y / 13 + .3 * (13 + y) - alt / 2)
    caixas([((x, y, z), (larg, .14, alt))], cor); return texto(t, tinta, tam, .03, loc=(x, y - .10, z), larg=larg * .86)
def _luzes(e=1650, k=1): luz((-6, -9, 10), (0, 0, 3.2), e, 2.3, "#FFE3B5"); luz((7, -9, 6), (0, 0, 3.2), e * .27 * k, 6.5, "#D6EBFF")
def _sala(par, chao, rodape="#FFFFFF"): ceu("#FFF3E0", .55); parede(20, 14, par, (0, 2.6, 5), (PI / 2, 0, 0), .10); parede(20, 20, chao, (0, -5, 0)); caixas([((0, 2.45, .25), (18, .18, .5))], rodape)
def _fora(chao, ceu_cor=CEU): ceu("#FFF3E0", .65); parede(40, 30, ceu_cor, (0, 12, 8), (PI / 2, 0, 0), .12); parede(40, 36, chao, (0, -4, 0), amass=.08, n=180)


# ================================================================ CENÁRIOS: devolvem anima(i, t)
def rua(t):
    _fora("#A9A6B8"); caixas([((0, 3.2, .10), (24, 3.0, .28))], "#EDE7DC")
    for x, c, h, to in ((-3.5, "#F7857E", 5.8, "#FFFFFF"), (0, "#FFD166", 7.0, "#38B6A8"), (3.5, "#8FD3B6", 5.4, "#F7857E")): casinha(x, 5.8, 3.2, h, c, to)
    if t: Rolo("#5E574F").por([(-1.6, 2.4, 0), (-1.6, 2.4, 3), (-1.6, 2.4, 6.0)], .08); placa(-1.35, 2.28, 6.2, t, tam=.40)
    r = sol((2.4, 9, 10.2), .8); n = [nuvem((-2.6, 8.5, 9.8), 1.1)]; arvore((3.0, 2.9, .2), 1.9); _luzes(2100)
    def a(i, _): r.rotation_euler = (0, i * .05, 0); n[0].location.x = -2.6 + i * .015
    return a
def praia(t):
    _fora("#F6D9A0"); mar = [Rolo(("#38A3D1", "#5BC0DE", "#2F8FC0")[j % 3], None, 5) for j in range(8)]
    bolas([((-4.2, 11, 3.2), (2.4, .6, 2.9)), ((-1.8, 11, 2.4), (1.8, .6, 1.5))], "#6DB57B", .08, 6, .12); r = sol((2.2, 11, 9.4), .85); n = nuvem((-1.8, 10.5, 9.6), 1.1); fo = palmeira((-2.5, 2.2, 0), 5.4)
    e = vazio(None, (2.6, 2.6, 0), (0, .12, 0)); Rolo("#FFFFFF", e).por([(0, 0, 0), (0, 0, 2), (0, 0, 4.2)], .07)
    for q in range(8): a_ = q * PI / 4; bolas([((math.cos(a_) * .75, math.sin(a_) * .75, 4.0), (.82, .54, .17), (0, .38, a_))], ("#F7857E", "#FFFFFF")[q % 2], .05, 5, .01, pai=e)
    _luzes(2100)
    def a(i, _):
        r.rotation_euler = (0, i * .05, 0); n.location.x = -1.8 + i * .015
        for j, m in enumerate(mar): m.por([(x * 1.5, 10 - j * .6, 2.6 - j * .34 + .12 * math.sin(x * 1.3 + i * .35 + j * 1.5)) for x in range(-7, 8)], .38)
        for j, f in enumerate(fo): f.rotation_euler = (0, .06 * math.sin(i * .5 + j), 0)
    return a
def sala(t):
    _sala("#FFE08A", "#E9A36B"); janela(-2.1, 6.1); quadro(1.9, 6.4)
    caixas([((0, 1.75, 1.0), (4.6, 1.4, 1.0)), ((0, 2.2, 1.9), (4.6, .5, 1.9))], "#4FB0C6", amass=.05); caixas([((-2.35, 1.6, 1.35), (.55, 1.5, 1.5)), ((2.35, 1.6, 1.35), (.55, 1.5, 1.5))], "#3B94AA", amass=.04)
    bolas([((-1.5, 1.35, 1.95), (.52, .2, .48), (0, .2, 0))], "#F7857E", .04, 5, .03); bolas([((1.5, 1.35, 1.95), (.52, .2, .48), (0, -.2, 0))], "#FFD166", .04, 5, .03); bolas([((0, -.2, .02), (3.0, 1.7, .06))], "#F9B4C4", .06, 4, .02); _luzes(1500)
    return lambda i, _: None
def cozinha(t):
    _sala("#BFEDE6", "#F3C98B"); janela(.55, 5.9)
    caixas([((-2.2, 1.7, 2.6), (1.7, 1.4, 5.2))], "#FFFFFF", amass=.03); caixas([((-2.2, .96, 3.3), (1.72, .05, .06))], "#8C93A8", amass=0); Rolo("#8C93A8").por([(-1.6, .85, 3.6), (-1.6, .80, 4.1), (-1.6, .85, 4.6)], .06); Rolo("#8C93A8").por([(-1.6, .85, 2.0), (-1.6, .80, 2.5), (-1.6, .85, 3.0)], .06)
    caixas([((1.55, 1.75, 1.2), (4.4, 1.3, 2.4))], "#F7857E", amass=.03); caixas([((1.55, 1.68, 2.48), (4.5, 1.5, .18))], "#FFFFFF", amass=.02)
    for x in (.3, 1.5, 2.7): bolas([((x, 1.05, 1.9), (.08,) * 3)], SOL, .02, 2, 0)
    cone(.45, .50, .55, "#8C93A8", loc=(2.2, 1.5, 2.88)); cone(.52, .52, .07, "#7D7788", loc=(2.2, 1.5, 3.18)); bolas([((2.2, 1.5, 3.28), (.09,) * 3)], "#3A3640", .02, 2, 0)
    vap = [bolas([((0, 0, 0), (.2, .15, .2)), ((.12, 0, .1), (.14, .12, .15))], "#FFFFFF", .03, 4, .02) for _ in range(3)]; _luzes(1500)
    def a(i, _):
        for q, v in enumerate(vap): u = ((i + q * 9) % 27) / 27; v.location = (2.2 + .15 * math.sin(i * .4 + q), 1.5, 3.4 + u * 1.6); v.scale = (max(.001, math.sin(u * PI)),) * 3
    return a
def loja(t):
    _sala("#F9B4C4", "#E9A36B")
    for z in (2.2, 3.7, 5.2): caixas([((0, 2.25, z), (6.2, .5, .16))], "#FFFFFF"); [caixas([((-2.6 + q * .75, 2.15, z + .42), (.45, .35, .30 + .30 * ((q * 7 + int(z * 3)) % 3) / 2 + .1))], ("#FFD166", "#8FD3B6", "#7FC8E8", "#C9A0DC", "#F7857E")[(q + int(z)) % 5], amass=.02) for q in range(8)]
    placa(0, 2.05, 6.25, t or "MERCADINHO", CORES["vinho"], 4.2, .95, "#FFE9B8", .62); _luzes(1550)
    return lambda i, _: None
def balcao():
    caixas([((0, -1.1, 1.0), (7.0, 1.2, 2.0))], "#7FD1C7"); caixas([((0, -1.15, 2.08), (7.2, 1.5, .22))], "#FFFFFF")
def hospital(t):
    _sala("#D9F0F2", "#BFD9DE"); placa(-1.75, 2.35, 6.6, t or "HOSPITAL", "#4FB0C6", 2.7, .80, "#FFFFFF", .46); caixas([((1.9, 2.4, 6.5), (1.2, .12, 1.2))], "#FFFFFF"); caixas([((1.9, 2.28, 6.5), (.28, .1, .86)), ((1.9, 2.28, 6.5), (.86, .1, .28))], "#D7263D", amass=.01)
    caixas([((1.0, 1.7, 1.5), (4.2, 1.5, .45))], "#FFFFFF", amass=.04); caixas([((3.0, 1.7, 2.0), (.2, 1.6, 2.0)), ((-1.1, 1.7, 1.6), (.2, 1.6, 1.3))], "#8C93A8"); bolas([((2.2, 1.6, 1.95), (.65, .6, .28))], "#BFEDE6", .05, 5, .03); caixas([((0, 1.68, 1.78), (2.2, 1.56, .22))], "#7FC8E8", amass=.03)
    Rolo("#8C93A8").por([(-2.4, 1.6, 0), (-2.4, 1.6, 2.5), (-2.4, 1.6, 5.2)], .06); bolas([((-2.4, 1.45, 4.7), (.30, .12, .45))], mat("#9ADCF0", .15), .03, 5, .01); Rolo("#9ADCF0").por([(-2.4, 1.4, 4.3), (-2.1, 1.3, 3.0), (-1.2, 1.4, 2.0)], .025); _luzes(1500)
    return lambda i, _: None
def escola(t):
    _sala("#FFE9B8", "#E9A36B"); caixas([((0, 2.4, 5.7), (5.0, .18, 2.7))], "#B9804F"); caixas([((0, 2.28, 5.7), (4.6, .08, 2.3))], "#2F8F6B", amass=.01); texto(t or "ESCOLA", "#FFFFFF", .75, .02, loc=(0, 2.20, 5.75), larg=4.0)
    for x in (-2.2, 2.2): caixas([((x, .9, 1.65), (1.7, 1.1, .16))], "#FFD166"); [Rolo("#5E574F").por([(x + q, .9, 0), (x + q, .9, .8), (x + q, .9, 1.6)], .06) for q in (-.65, .65)]
    caixas([((2.0, .8, 1.84), (.7, .5, .16))], CORES["vinho"]); caixas([((2.05, .8, 2.0), (.62, .45, .14))], "#5BC8C0"); bolas([((-2.2, .8, 1.98), (.22, .22, .22))], "#D7263D", .03, 4, .01); _luzes(1500)
    return lambda i, _: None
def gabinete(t):
    _sala("#C9D6E8", "#8A5A34"); caixas([((-2.0, 2.2, 3.2), (2.2, .6, 6.4))], "#8A5A34", amass=.03)
    for z in range(4): [caixas([((-2.85 + q * .24, 1.82, 1.25 + z * 1.45), (.18, .35, .8 + .12 * ((q * 5 + z) % 3)))], (CORES["vinho"], "#4FB0C6", CORES["ouro"], "#6DB57B")[(q + z) % 4], amass=.008) for q in range(8)]
    janela(2.0, 4.3); placa(.75, 2.2, 6.35, t or "GABINETE", CORES["ouro"], 3.5, .8, CORES["preto"], .50); _luzes(1500)
    return lambda i, _: None
def mesa():
    caixas([((0, -1.1, 1.0), (4.6, 1.2, 2.0))], "#A8703F", amass=.03); caixas([((0, -1.15, 2.08), (4.9, 1.5, .2))], "#8A5A34", amass=.02)
def ponto_onibus(t):
    _fora("#8E8A9C"); caixas([((0, 1.2, .10), (24, 5, .26))], "#EDE7DC"); [arvore((x, 9, 0), 2.6) for x in (-4.5, 4.4)]; n = nuvem((-1.8, 11, 9.4), 1.2)
    o = vazio(None, (0, 5.2, 0)); caixas([((0, 0, 2.7), (8.4, 2.2, 4.1))], "#F2A03D", amass=.05, pai=o); caixas([((0, -.05, 1.35), (8.45, 2.24, .55))], CORES["vinho"], pai=o, amass=.02)
    for q in range(5): caixas([((-3.2 + q * 1.6, -1.10, 3.35), (1.3, .10, 1.35))], mat("#BFEDE6", .2, .15), pai=o, amass=.01)
    ro = [vazio(o, (x, -1.05, .75)) for x in (-2.6, 2.6)]
    for r in ro: cone(.72, .72, .35, "#3A3640", pai=r, rot=(PI / 2, 0, 0)); bolas([((math.cos(a) * .32, -.2, math.sin(a) * .32), (.10, .05, .10)) for a in (0, 2.1, 4.2)], "#C9C4B8", .025, 2, 0, pai=r)
    placa_o = vazio(o, (-1.6, -1.18, 4.42)); caixas([((0, 0, 0), (4.0, .12, .58))], "#191612", pai=placa_o, amass=.01); texto(t or "CENTRO", "#FFD84D", .40, .02, placa_o, (0, -.09, 0), larg=3.5)
    Rolo("#5E574F").por([(-1.95, 1.6, 0), (-1.95, 1.6, 3), (-1.95, 1.6, 5.9)], .08); caixas([((-1.95, 1.5, 6.1), (1.0, .14, 1.0))], "#2C5FA8"); texto("BUS", "#FFFFFF", .36, .03, loc=(-1.95, 1.40, 6.1)); _luzes(2100)
    def a(i, _): x = 9.5 * (1 - ease(i, 0, 26)); o.location = (x + .6, 5.2, .03 * (i % 2)); [setattr(r, "rotation_euler", (0, x / .72, 0)) for r in ro]; n.location.x = -1.8 + i * .015
    return a
def estudio(t):
    ceu("#FFF3E0", .6); parede(20, 16, CORES["creme"], (0, 2.6, 5), (PI / 2, 0, 0), .07); parede(20, 20, "#E8DCC6", (0, -5, 0), amass=.05)
    if t: caixas([((0, 2.35, 6.30), (4.4, .22, 1.35))], CORES["vinho"], amass=.04); texto(t, "#FFE9B8", .80, .07, loc=(0, 2.18, 6.30), larg=3.8)
    for z, c in ((5.38, "ouro"), (5.21, "vinho")): Rolo(CORES[c]).por([(-2.6, 2.4, z), (0, 2.38, z + .01), (2.6, 2.4, z)], .06 if c == "ouro" else .035)
    _luzes(1450); return lambda i, _: None
CENARIOS = dict(rua=rua, praia=praia, sala=sala, cozinha=cozinha, loja=loja, hospital=hospital, escola=escola, gabinete=gabinete, ponto_onibus=ponto_onibus, estudio=estudio)
MOVEIS = dict(balcao=balcao, mesa=mesa)


# ================================================================ CLIMA (por cima de qualquer cenário)
def chuva():
    gs = [(Rolo(mat("#7FC8E8", .15)), random.Random(q)) for q in range(46)]; P = [(r.uniform(-3.6, 3.6), r.uniform(-1.6, 2.0), r.uniform(0, 9)) for _, r in gs]
    def a(i):
        for (g, _), (x, y, z) in zip(gs, P): h = (z - i * .85) % 9; g.por([(x + .06, y, h + .42), (x, y, h)], [.012, .035])
    return a
CLIMAS = dict(chuva=chuva)
