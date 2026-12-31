"""Peças pedidas pelas notícias do The Summit (medidas em 295 matérias: ver caixa/medir.py)."""
from pecas import *
import pecas as _p
from pecas import _sala, _fora, _luzes, _cabelo, _b, _gola, _bigode, _oculos, _bone, _cabo
VI, OU, CR, PR = CORES["vinho"], CORES["ouro"], CORES["creme"], CORES["preto"]
VERDE, MADEIRA, CINZA, VIDRO = "#6DB57B", "#A8703F", "#8C93A8", "#BFEDE6"
nada = lambda i, _: None
def cx(x, y, z, a, b, c, cor, pai=None, am=.02, rot=(0, 0, 0)): return caixas([((x, y, z), (a, b, c), rot)], cor, amass=am, pai=pai)
def bo(x, y, z, a, b, c, cor, pai=None, rot=(0, 0, 0)): return bolas([((x, y, z), (a, b, c), rot)], cor, max(.02, min(a, b, c) / 6), 4, .015, pai=pai)
def fio(cor, r, *pts, pai=None): return Rolo(cor, pai).por(pts, r)
def coluna(x, y, h, cor="#FFFFFF", r=.24): cone(r, r * .85, h, cor, loc=(x, y, h / 2), amass=.02); cx(x, y, .12, r * 2.9, r * 2.9, .24, cor); cx(x, y, h - .1, r * 2.9, r * 2.9, .22, cor)
def bandeira(x, y, z, k=1, mastro=True):
    e = vazio(None, (x, y, z)); e.scale = (k,) * 3
    if mastro: fio(OU, .05, (-.82, .06, -z / k), (-.82, .06, -z / k / 2), (-.82, .06, .75), pai=e)
    cx(0, 0, 0, 1.5, .08, 1.05, "#2F9E5B", e); d = vazio(e, (0, -.05, 0)); d.scale = (1.42, 1, 1); cx(0, 0, 0, .60, .05, .60, "#FFD84D", d, .004, (0, PI / 4, 0)); bo(0, -.09, 0, .23, .04, .23, "#2C5FA8", e); return e
def moeda(e, loc=(0, 0, 0), r=.4, rot=(PI / 2, 0, 0)): g = vazio(e, loc); cone(r, r, r * .28, OU, pai=g, rot=rot, amass=.01); anel(r * .82, r * .06, "#FFD84D", g, (0, -r * .15, 0)); texto("$", "#8A5A1A", r * 1.15, .015, g, (0, -r * .17, 0)); return g


# ================================================================ MAIS ELENCO (sempre figuras genéricas, nunca uma pessoa real)
def juiza():
    b = _b("#191612", "#191612", pele="#C98A5E", roupa="#2B2830", cabelo="#3A241C", corpo=(.70, .5, .92), manga=.95, brincos="#FFFFFF"); _cabelo(b, [((0, .24, .56), (.95, .78, .72)), ((.84, .18, -.05), (.22, .44, .58)), ((-.84, .18, -.05), (.22, .44, .58)), ((0, .7, 0), (.7, .38, .6))], "#3A241C", .05)
    bolas([((0, -.46, .42), (.22, .09, .30)), ((0, -.52, .10), (.15, .07, .22))], "#FFFFFF", .03, 4, .02, pai=b.corpo); _oculos(b); return b
def padre():
    b = _b("#191612", "#191612", pele="#EDB692", roupa="#2B2830", cabelo="#8A817A", corpo=(.66, .5, .92), manga=.95, bochecha="#E9907F"); _cabelo(b, [((0, .32, .46), (.92, .70, .66))], "#8A817A", .05); cx(0, -.40, .74, .26, .10, .14, "#FFFFFF", b.corpo, .005)
    fio(OU, .025, (-.30, -.42, .62), (0, -.60, -.02), (.30, -.42, .62), pai=b.corpo); caixas([((0, -.62, -.16), (.07, .05, .34)), ((0, -.62, -.10), (.22, .05, .07))], OU, pai=b.corpo, amass=.004); return b
def policial():
    b = _b("#2F3A56", "#191612", pele="#A9683F", roupa="#5B7FB0", cabelo="#1F1613", corpo=(.68, .5, .88)); bolas([((0, .05, .80), (.98, .95, .40))], "#2F3A56", .045, 6, .02, pai=b.cab); bolas([((0, -.86, .66), (.62, .42, .07), (.2, 0, 0))], PR, .03, 4, .01, pai=b.cab); bo(0, -.88, .90, .13, .06, .14, OU, b.cab); bo(.30, -.47, .30, .12, .05, .14, OU, b.corpo); cx(0, -.02, -.62, 1.32, 1.02, .16, PR, b.corpo); return b
def bombeiro():
    b = _b("#C9A227", "#191612", pele="#D99A6C", roupa="#D8432B", cabelo="#3A2A22", corpo=(.70, .52, .90)); bolas([((0, .06, .72), (.98, .98, .60))], "#D8432B", .045, 7, .015, pai=b.cab); bolas([((0, .05, .66), (1.12, 1.22, .07))], "#D8432B", .04, 5, .01, pai=b.cab); bo(0, -.92, .92, .20, .07, .22, OU, b.cab)
    for z in (.05, -.35): cx(0, -.54, z, 1.05, .08, .13, "#FFF3A6", b.corpo, .008)
    return b
def gari():
    b = _b("#FF8A3D", "#191612", pele="#7A4A30", roupa="#FF8A3D", cabelo="#1F1613", corpo=(.64, .48, .88), manga=.6); _bone(b, "#FF8A3D", "#D96A1F"); cx(0, -.52, -.05, 1.0, .08, .14, "#FFF3A6", b.corpo, .008); return b
def agricultor():
    b = _b("#5B8DB8", "#6B4A2F", pele="#C08457", roupa="#E86A5C", cabelo="#4A2C1D", corpo=(.68, .5, .86)); bolas([((0, .05, .78), (.90, .88, .58))], "#E8C46A", .045, 6, .03, pai=b.cab); bolas([((0, .0, .68), (1.45, 1.40, .07))], "#E8C46A", .045, 5, .02, pai=b.cab); cx(0, -.52, -.25, .80, .10, .80, "#5B8DB8", b.corpo); [fio("#5B8DB8", .06, (l * .32, -.50, .1), (l * .36, -.42, .55), (l * .36, -.1, .84), pai=b.corpo) for l in (-1, 1)]; _bigode(b, "#4A2C1D"); return b
def motoboy():
    b = _b("#3A3640", "#D8432B", pele="#D99A6C", roupa="#6B4FA0", cabelo="#1F1613", corpo=(.62, .47, .86), manga=.92); bolas([((0, .10, .42), (1.04, 1.00, .96))], "#D8432B", .05, 6, .015, pai=b.cab) if False else bolas([((0, .16, .66), (1.02, .92, .66)), ((.86, .20, .05), (.20, .56, .60)), ((-.86, .20, .05), (.20, .56, .60))], "#D8432B", .045, 7, .015, pai=b.cab); cx(0, .92, .10, 1.35, .95, 1.35, "#D8432B", b.corpo); return b
def executiva():
    b = _b("#2F3A56", VI, pele="#8A5636", roupa="#4FB0C6", cabelo="#1F1613", corpo=(.58, .44, .88), manga=.92, brincos=OU); _cabelo(b, [((0, .26, .56), (.98, .80, .76)), ((.72, .3, .75), (.45, .5, .45)), ((-.72, .3, .75), (.45, .5, .45)), ((0, .4, 1.12), (.6, .5, .4))], "#241813", .13, 3.2); bolas([((0, -.42, .34), (.17, .10, .40))], "#FFFFFF", .03, 4, .01, pai=b.corpo); return b
def professora():
    b = _b("#8E5BA6", PR, pele="#A9683F", roupa="#FFD166", cabelo="#2B1B16", corpo=(.6, .45, .86), brincos="#F7857E"); _cabelo(b, [((0, .24, .56), (.95, .78, .72)), ((.95, .15, -.40), (.20, .22, .62)), ((-.95, .15, -.40), (.20, .22, .62))], "#2B1B16", .08); _oculos(b, "#8E5BA6"); return b
def turista():
    b = _b("#E8C46A", "#FFFFFF", pele="#F6C3A4", roupa="#F2EEE7", cabelo="#D9A441", corpo=(.70, .52, .86), bochecha="#F07A68"); _cabelo(b, [((0, .28, .50), (.93, .74, .68))], "#D9A441"); bolas([((0, .02, .92), (1.25, 1.2, .07)), ((0, .05, 1.0), (.75, .74, .36))], "#FFFFFF", .045, 5, .02, pai=b.cab)
    for q in range(9): bo(math.sin(q * 2.3) * .42, -.52 + .10 * abs(math.sin(q * 2.3)), -.45 + q * .115, .11, .04, .11, ("#F7857E", "#38B6A8", "#FFC145")[q % 3], b.corpo)
    return b
def papai_noel():
    b = _b("#D7263D", PR, pele="#F6C3A4", roupa="#D7263D", cabelo="#FFFFFF", corpo=(.84, .66, .92), manga=.92, bochecha="#F07A68"); _cabelo(b, [((0, -.62, -.72), (.66, .42, .50)), ((.6, -.40, -.45), (.34, .40, .42)), ((-.6, -.40, -.45), (.34, .40, .42)), ((0, .4, .1), (.98, .6, .8))], "#FFFFFF", .08); _bigode(b, "#FFFFFF")
    bolas([((0, .1, .92), (.86, .82, .46)), ((.30, .15, 1.38), (.46, .42, .36)), ((.72, .15, 1.40), (.26, .24, .24))], "#D7263D", .045, 7, .03, pai=b.cab); bolas([((0, .02, .68), (.99, .96, .17))], "#FFFFFF", .04, 5, .04, pai=b.cab); bo(.98, .12, 1.25, .19, .19, .19, "#FFFFFF", b.cab); cx(0, 0, -.18, 1.74, 1.42, .18, PR, b.corpo); cx(0, -.72, -.18, .32, .08, .26, OU, b.corpo, .006); return b
def torcedor():
    b = _b("#FFFFFF", PR, pele="#D99A6C", roupa="#2F9E5B", cabelo="#2B1B16", corpo=(.66, .5, .86)); _cabelo(b, [((0, .26, .56), (.95, .76, .70)), ((.1, -.2, 1.08), (.6, .5, .26))], "#2B1B16", .10, 3); fio("#FFD84D", .15, (-.42, -.20, .82), (0, -.42, .66), (.42, -.20, .82), pai=b.corpo); cx(.22, -.46, .25, .28, .10, .95, "#FFD84D", b.corpo); return b
ELENCO.update(juiza=juiza, padre=padre, policial=policial, bombeiro=bombeiro, gari=gari, agricultor=agricultor, motoboy=motoboy, executiva=executiva, professora=professora, turista=turista, papai_noel=papai_noel, torcedor=torcedor)


# ================================================================ MAIS OBJETOS DE MÃO
def martelo(e, _): _cabo(e, MADEIRA, -.35, .50, .055); cone(.20, .20, .62, "#8A5A34", pai=e, loc=(0, 0, .58), rot=(0, PI / 2, 0), amass=.008); [anel(.205, .025, OU, e, (x, 0, .58), (0, 0, PI / 2)) for x in (-.2, .2)]
def cartao(e, _): cx(0, 0, .28, .72, .05, .46, "#4F6FD0", e, .004); cx(0, -.035, .38, .72, .02, .09, PR, e, 0); cx(-.2, -.035, .20, .15, .02, .11, OU, e, 0)
def carteira(e, _): cx(0, 0, .34, .62, .10, .86, "#2C5FA8", e, .008); texto("TRABALHO", "#FFD84D", .12, .01, e, (0, -.07, .30), larg=.5); bo(0, -.06, .54, .10, .02, .10, OU, e)
def presente(e, _): cx(0, 0, .48, .78, .70, .66, VI, e); cx(0, 0, .48, .16, .74, .70, OU, e, .005); [bo(l * .17, 0, .92, .18, .09, .13, OU, e, (0, l * .5, 0)) for l in (-1, 1)]
def livro(e, t): cx(0, 0, .38, .72, .16, .95, VI, e, .008); cx(.03, 0, .38, .70, .11, .87, "#FFFDF6", e, .002); texto(t or "LEI", "#FFE9B8", .24, .012, e, (0, -.10, .45), larg=.55)
def mala(e, _): fio(PR, .045, (-.2, 0, -.42), (-.12, 0, -.03), (.12, 0, -.03), (.2, 0, -.42), pai=e); cx(0, 0, -.88, 1.05, .42, .95, "#F2A03D", e, .02); [cx(x, 0, -.88, .09, .46, .98, "#8A5A34", e, .005) for x in (-.3, .3)]
def pasta(e, _): fio(PR, .04, (-.16, 0, -.34), (-.10, 0, -.02), (.10, 0, -.02), (.16, 0, -.34), pai=e); cx(0, 0, -.72, 1.05, .30, .75, "#6B4A2F", e, .015); cx(0, -.16, -.62, .16, .05, .14, OU, e, .003)
def megafone(e, _): _cabo(e, PR, -.30, .16, .06); cone(.12, .42, .85, "#F7857E", pai=e, loc=(0, -.25, .36), rot=(PI / 2, 0, 0), amass=.01); cone(.40, .44, .08, "#FFFFFF", pai=e, loc=(0, -.68, .36), rot=(PI / 2, 0, 0), amass=.004); cone(.34, .34, .05, "#8E2517", pai=e, loc=(0, -.71, .36), rot=(PI / 2, 0, 0), amass=0)
def bola(e, _): bo(0, 0, .42, .40, .40, .40, "#FFFFFF", e); [bo(.36 * math.cos(a) * math.cos(b_), -.36 * math.sin(a) * math.cos(b_), .42 + .36 * math.sin(b_), .11, .11, .11, PR, e) for a, b_ in ((PI / 2, 0), (.5, .5), (2.6, .5), (.5, -.6), (2.6, -.6))]
def espiga(e, _): _cabo(e, "#D9A441", -.45, .5, .04); [bo(l * .09, 0, .35 + q * .13, .09, .07, .12, "#E8B84A", e, (0, l * .4, 0)) for q in range(5) for l in (-1, 1)]
def cesta(e, _): fio(MADEIRA, .045, (-.42, 0, -.55), (-.28, 0, -.08), (0, 0, .02), (.28, 0, -.08), (.42, 0, -.55), pai=e); cone(.36, .50, .55, "#C98F4F", pai=e, loc=(0, 0, -.80), amass=.03); [bo(x, y, -.48, .18, .17, .17, c, e) for x, y, c in ((-.22, 0, "#D7263D"), (.2, -.05, "#FFB03A"), (0, .15, VERDE), (.02, -.2, "#FFD84D"))]
def seringa(e, _): cone(.10, .10, .55, mat("#DDF3F7", .15), pai=e, loc=(0, 0, .12), amass=.004); cone(.105, .105, .22, "#4FB0C6", pai=e, loc=(0, 0, .0), amass=.003); fio(CINZA, .015, (0, 0, .40), (0, 0, .55), (0, 0, .72), pai=e); cone(.13, .13, .05, "#FFFFFF", pai=e, loc=(0, 0, -.30), amass=0)
def panela(e, _): cone(.36, .40, .36, CINZA, pai=e, loc=(0, 0, .30), amass=.008); [bo(math.cos(a) * .2, math.sin(a) * .2, .50, .15, .15, .10, "#FFF6E3", e) for a in (0, 1.6, 3.1, 4.7)]
def chave(e, _): anel(.17, .05, OU, e, (0, 0, .42)); _cabo(e, OU, -.5, .26, .045); [cx(.10, 0, z, .18, .06, .07, OU, e, .002) for z in (-.44, -.28)]
def vassoura(e, _): _cabo(e, "#B9804F", -2.0, .9, .05); cone(.34, .12, .55, "#E8C46A", pai=e, loc=(0, 0, -2.2), amass=.03)
def bebe(e, _):
    bolas([((0, 0, .30), (.62, .36, .34)), ((-.42, 0, .22), (.30, .28, .25))], "#9ADCF0", .035, 6, .02, pai=e); bolas([((.50, -.04, .50), (.36, .33, .34))], "#D9A07A", .03, 6, .01, pai=e); bolas([((.55, .10, .60), (.38, .30, .34))], "#FFFFFF", .03, 6, .015, pai=e)
    [fio("#5A3322", .018, (.50 + d - .07, -.355, .50), (.50 + d, -.375, .475), (.50 + d + .07, -.355, .50), pai=e) for d in (-.13, .13)]; fio("#B3524A", .018, (.44, -.36, .37), (.50, -.375, .345), (.56, -.36, .37), pai=e); bo(.50, -.38, .44, .045, .05, .04, "#D9A07A", e); [bo(.50 + d, -.33, .40, .06, .03, .045, "#F08A7C", e) for d in (-.22, .22)]
OBJETOS.update(martelo=martelo, bebe=bebe, cartao=cartao, carteira=carteira, presente=presente, livro=livro, mala=mala, pasta=pasta, megafone=megafone, bola=bola, espiga=espiga, cesta=cesta, seringa=seringa, panela=panela, chave=chave, vassoura=vassoura)
SEGURA['bebe'] = ((.36, -1.10, -.02), (0, 0), .2)
_a, _alto = ((.86, -.95, .40), (0, .06)), ((.90, -.95, .60), (-.05, .08))
SEGURA.update(martelo=(*_alto, .055), cartao=(*_alto, .04), carteira=(*_alto, .06), presente=((.72, -1.08, .02), (0, 0), .20), livro=(*_alto, .09), mala=((.98, -.20, -.45), (0, 0), .04), pasta=((.98, -.20, -.55), (0, 0), .04), megafone=((.62, -1.18, .62), (0, 0), .06), bola=((.86, -.90, -.05), (0, 0), .16), espiga=(*_a, .045), cesta=((.98, -.25, -.55), (0, 0), .045), seringa=(*_alto, .10), panela=((.70, -1.05, .10), (0, 0), .18), chave=(*_alto, .045), vassoura=((.95, -.70, .10), (0, .04), .05))
_velho = _p.segura
def _segura(b, l, e, nome, i, bal=0):
    if nome in ("mala", "pasta", "cesta"):
        (x, y, z), _, _ = SEGURA[nome]; H = V((l * x, y, z)); e.location = H; e.rotation_euler = (0, 0, 0); b.braco(l, tuple(H + V((l * .02, 0, .16))), (0, -.15, -1), (-l, 0, 0), pose=("agarra",))
    elif nome in ("presente", "bola", "panela", "bebe"):      # apoiado na palma virada para cima
        (x, y, z), _, _ = SEGURA[nome]; H = V((l * x, y, z)); e.location = H; e.rotation_euler = (0, 0, 0); b.braco(l, tuple(H + V((l * .04, .06, 0))), (-l * .45, -.9, .10), (0, -.08, 1), cot=(l, .3, -.7), pose=("aberta", "relax", .3))
    else:
        _velho(b, l, e, nome, i, bal)
        if nome == "megafone": e.rotation_euler = (.12, 0, l * 1.0)      # a boca do megafone aponta para o lado de fora
segura = _segura


# ================================================================ OBJETOS DE CHÃO (no canto da cena, campo "chao")
def ch_moedas(e): [cone(.42, .42, .13, OU if q % 2 else "#FFD84D", pai=e, loc=(.04 * math.sin(q * 2), 0, .08 + q * .14), amass=.008) for q in range(7)]; moeda(e, (-.55, -.35, .36), .36)
def ch_cofre(e): cx(0, .2, .85, 1.5, 1.2, 1.6, "#5E6B8C", e, .03); cx(0, -.42, .85, 1.2, .10, 1.3, "#7D8AAE", e); anel(.27, .05, OU, e, (0, -.52, .85)); [fio(OU, .035, (0, -.54, .85), (math.cos(a) * .14, -.54, .85 + math.sin(a) * .14), (math.cos(a) * .3, -.54, .85 + math.sin(a) * .3), pai=e) for a in (.5, 2.6, 4.7)]
def ch_botijao(e): bolas([((0, 0, .75), (.52, .52, .62)), ((0, 0, .35), (.48, .48, .30))], "#4F8FD0", .05, 6, .02, pai=e); anel(.30, .05, "#4F8FD0", e, (0, 0, 1.48), (PI / 2, 0, 0)); [fio("#4F8FD0", .04, (x, 0, 1.2), (x, 0, 1.35), (x, 0, 1.48), pai=e) for x in (-.3, .3)]; bo(0, 0, 1.38, .09, .09, .12, OU, e)
def ch_caixas(e): cx(0, 0, .45, 1.1, 1.0, .9, "#C98F4F", e, .025); cx(0, -.51, .45, .16, .02, .9, "#E8C08A", e, 0); cx(.1, .05, 1.2, .8, .75, .62, "#D9A066", e, .02)
def ch_cone(e): cone(.42, .09, 1.1, "#FF7A2F", pai=e, loc=(0, 0, .62)); cone(.29, .21, .20, "#FFFFFF", pai=e, loc=(0, 0, .60), amass=.004); cx(0, 0, .06, 1.0, 1.0, .12, "#FF7A2F", e)
def ch_ventilador(e): cone(.45, .35, .14, "#FFFFFF", pai=e, loc=(0, 0, .07)); fio("#FFFFFF", .07, (0, .05, .1), (0, .05, 1), (0, .05, 1.9), pai=e); anel(.70, .055, "#FFFFFF", e, (0, -.05, 2.2)); [bolas([((math.cos(a) * .34, -.02, 2.2 + math.sin(a) * .34), (.30, .05, .17), (0, -a, 0))], "#4FB0C6", .025, 4, .01, pai=e) for a in (0, 1.57, 3.14, 4.71)]; bo(0, -.10, 2.2, .13, .1, .13, "#4FB0C6", e)
def ch_urna(e): cx(0, 0, .70, 1.0, .8, 1.4, "#E8E4DA", e); cx(0, -.05, 1.62, 1.2, .8, .55, "#D5D0C4", e, .015); cx(-.18, -.47, 1.64, .60, .04, .40, mat("#9ADCF0", .3, .3), e, 0); [bo(.32 + .10 * (q % 3), -.47, 1.76 - .11 * (q // 3), .035, .03, .035, PR, e) for q in range(9)]
def ch_barris(e): [(cone(.40, .40, 1.05, c, pai=e, loc=(x, y, .53), amass=.012), [anel(.41, .035, "#FFFFFF", e, (x, y, z), (PI / 2, 0, 0)) for z in (.28, .78)]) for x, y, c in ((-.38, .1, VI), (.45, 0, "#3A3640"))]
def ch_arvore_natal(e): cone(.13, .13, .5, MADEIRA, pai=e, loc=(0, 0, .25)); [cone(1.0 - q * .24, .10, 1.05, "#2F9E5B", pai=e, loc=(0, 0, .95 + q * .62), amass=.04) for q in range(3)]; [bo(math.cos(q * 2.4 - 1.6) * (.80 - q * .075), -abs(math.sin(q * 2.4 - 1.6)) * (.80 - q * .075) - .05, .62 + q * .22, .09, .09, .09, (VI, OU, "#4FB0C6")[q % 3], e) for q in range(9)]; bo(0, 0, 2.85, .17, .08, .17, mat("#FFD84D", .4, .8), e)
def ch_cofrinho(e): bolas([((0, 0, .62), (.68, .50, .50)), ((-.62, -.02, .66), (.20, .22, .20)), ((-.32, -.20, 1.08), (.12, .08, .16)), ((-.32, .20, 1.08), (.12, .08, .16)), *[((x, y, .16), (.13, .13, .20)) for x in (-.35, .35) for y in (-.2, .2)]], "#F48FB1", .04, 5, .02, pai=e); bo(-.45, -.36, .78, .05, .04, .06, PR, e); cone(.22, .22, .07, OU, pai=e, loc=(0, 0, 1.22), rot=(PI / 2, 0, 0), amass=.003)
def ch_papelada(e): [cx(.05 * math.sin(q * 3), 0, .06 + q * .11, .95, .75, .10, ("#FFFDF6", "#F2EEE7", "#E8F1F7")[q % 3], e, .01, (0, 0, .12 * math.sin(q * 2))) for q in range(15)]
def ch_carrinho(e): caixas([((0, 0, 1.05), (1.2, .85, .07)), ((-.6, 0, 1.4), (.07, .85, .75)), ((.6, 0, 1.4), (.07, .85, .75)), ((0, .42, 1.4), (1.2, .07, .75)), ((0, -.42, 1.22), (1.2, .07, .35))], CINZA, pai=e, amass=.004, voxel=.03); [bo(x, -.05, z, .24, .24, .24, c, e) for x, z, c in ((-.32, 1.40, "#D7263D"), (.1, 1.45, "#FFB03A"), (.4, 1.4, VERDE), (-.08, 1.75, "#FFD84D"))]; [fio(CINZA, .04, (x, 0, 1.0), (x * .9, 0, .6), (x, 0, .22), pai=e) for x in (-.5, .5)]; [bo(x, 0, .13, .13, .08, .13, PR, e) for x in (-.5, .5)]
def ch_lixeira(e): cone(.42, .50, 1.3, "#FF8A3D", pai=e, loc=(0, 0, .65)); cone(.55, .50, .13, "#D96A1F", pai=e, loc=(0, 0, 1.36))
def ch_berco(e): cx(0, 0, .75, 1.7, 1.0, .16, "#FFFFFF", e); cx(0, 0, .95, 1.5, .85, .26, "#FFF3A6", e); [cx(x, 0, 1.0, .12, 1.0, 1.6, "#FFFFFF", e) for x in (-.85, .85)]; [fio("#FFFFFF", .04, (-.68 + q * .27, y, .8), (-.68 + q * .27, y, 1.2), (-.68 + q * .27, y, 1.6), pai=e) for q in range(6) for y in (-.45, .45)]; [cx(0, y, 1.62, 1.75, .10, .11, "#FFFFFF", e, .005) for y in (-.45, .45)]; [cx(x, y, .33, .12, .12, .66, "#FFFFFF", e, .005) for x in (-.8, .8) for y in (-.42, .42)]
CHAO = {k[3:]: f for k, f in list(globals().items()) if k.startswith("ch_")}


# ================================================================ PODER: governo, Congresso, tribunais
def palacio(t):
    _fora("#BFD9A8"); caixas([((0, 5.8, 1.0), (13, 4, .5))], "#FFFFFF"); cx(0, 6.6, 3.2, 10, 2, 4.2, mat("#8FC4DC", .25), None, .04); cx(0, 5.6, 5.5, 12.5, 4.4, .45, "#FFFFFF")
    for q in range(7): x = -4.8 + q * 1.6; fio("#FFFFFF", .16, (x, 4.0, .9), (x + .28, 3.85, 2.4), (x, 4.0, 5.4)); fio("#FFFFFF", .16, (x, 4.0, .9), (x - .28, 3.85, 2.4), (x, 4.0, 5.4))
    b = bandeira(2.15, 3.2, 7.0, 1.0); n = nuvem((-1.8, 9, 9.2), 1.1); t and placa(-.65, 3.0, 6.55, t, VI, 3.2, .85, "#FFE9B8", .5); _luzes(2100)
    def a(i, _): b.rotation_euler = (0, 0, .16 * math.sin(i * .35)); n.location.x = -1.8 + i * .015
    return a
def congresso(t):
    _fora("#BFD9A8"); cx(0, 7.5, 1.6, 14, 4, 1.0, "#FFFFFF"); [cx(-6 + q * 1.5, 5.6, .7, .22, .3, 1.4, "#FFFFFF") for q in range(9)]; [cx(x, 8.4, 5.2, .95, 1.0, 6.6, "#FFFFFF", None, .03) for x in (-.62, .62)]; [cx(0, 8.4, z, .5, .5, .3, "#FFFFFF") for z in (5.0,)]
    [cx(x, 7.86, 2.8 + q * .55, .8, .06, .16, "#7FA8C9", None, .003) for x in (-.62, .62) for q in range(10)]
    bolas([((-3.0, 7.0, 2.0), (1.45, 1.3, .95))], "#FFFFFF", .07, 6, .03); cone(.70, 1.55, .85, "#FFFFFF", loc=(3.0, 7.0, 2.6), amass=.02); b = bandeira(2.4, 4.6, 7.4, .9); n = nuvem((-2.3, 10, 9.4), 1.1); t and placa(-1.1, 4.0, 6.7, t, "#2F9E5B", 3.1, .85, "#FFFFFF", .5); _luzes(2100)
    def a(i, _): b.rotation_euler = (0, 0, .16 * math.sin(i * .35)); n.location.x = -2.3 + i * .015
    return a
def plenario(t):
    ceu("#FFF3E0", .55); parede(20, 14, "#D9B98A", (0, 5, 5), (PI / 2, 0, 0), .06); parede(20, 24, "#3F7FA8", (0, -5, 0)); cx(0, 4.0, 1.6, 7, 1.4, 3.2, MADEIRA); cx(0, 3.5, 3.3, 7.4, 1.2, .2, "#8A5A34"); placa(0, 4.8, 6.9, t or "PLENÁRIO", "#2F9E5B", 4.4, 1.0, "#FFFFFF", .65)
    for q in range(5): x = -2.6 + q * 1.3; bolas([((x, 4.3, 3.95), (.30, .28, .36)), ((x, 4.3, 3.35), (.42, .3, .4))], ("#C98A5E", "#F2BE9A", "#7A4A30", "#EDB692", "#A9683F")[q], .04, 5, .03); bolas([((x, 4.3, 3.40), (.46, .33, .34))], ("#2F3A56", VI, "#5E6B8C", "#38B6A8", "#2F3A56")[q], .04, 5, .03)
    bandeira(-2.75, 3.2, 5.4, .75); luz((-5, -8, 10), (0, 0, 3.2), 1500, 2.3, "#FFE3B5"); luz((6, -8, 6), (0, 2, 3.5), 520, 6.5, "#D6EBFF"); return nada
def tribunal(t):
    _sala("#C9A97E", "#8A5A34", MADEIRA); [cx(x, 2.45, 4, 1.25, .14, 6.6, "#B78F5E", None, .02) for x in (-2.8, -1.4, 0, 1.4, 2.8)]; placa(0, 2.25, 6.55, t or "TRIBUNAL", VI, 3.6, .85, "#FFE9B8", .56)
    e = vazio(None, (1.95, 1.9, 2.0)); fio(OU, .08, (0, 0, -2.0), (0, 0, .6), (0, 0, 3.0), pai=e); cone(.45, .2, .25, OU, pai=e, loc=(0, 0, -1.9)); br = vazio(e, (0, 0, 2.85)); fio(OU, .06, (-1.0, 0, 0), (0, 0, .08), (1.0, 0, 0), pai=br); pr = []
    for l in (-1, 1): g = vazio(br, (l, 0, 0)); [fio(OU, .018, (0, 0, 0), (d * .2, 0, -.6), (d * .38, 0, -1.2), pai=g) for d in (-1, 1)]; cone(.24, .46, .16, OU, pai=g, loc=(0, 0, -1.26), amass=.01); pr.append(g)
    bandeira(-2.1, 1.9, 4.9, .85); _luzes(1500)
    def a(i, _): s = .14 * math.sin(i * .22); br.rotation_euler = (0, s, 0); [setattr(g, "rotation_euler", (0, -s, 0)) for g in pr]
    return a
def delegacia(t):
    _sala("#B9CBE0", "#8C93A8"); placa(0, 2.25, 6.4, t or "DELEGACIA", "#2F3A56", 3.9, .9, "#FFFFFF", .58); cx(1.9, 2.4, 4.0, 1.9, .1, 1.7, "#C98F4F"); [cx(1.35 + (q % 3) * .55, 2.30, 4.4 - (q // 3) * .7, .42, .03, .5, ("#FFFDF6", "#FFF3A6", VIDRO)[q % 3], None, .004, (0, .1 * math.sin(q * 3), 0)) for q in range(6)]
    cx(-2.1, 2.1, 1.7, 1.3, .8, 3.4, "#7D8AAE"); [(cx(-2.1, 1.68, z, 1.1, .05, .7, "#5E6B8C", None, .005), bo(-2.1, 1.62, z, .1, .05, .05, OU)) for z in (.8, 1.7, 2.6)]; _luzes(1500); return nada
def fronteira_mundo(t):
    ceu("#FFF3E0", .6); parede(20, 16, "#24476B", (0, 4, 5), (PI / 2, 0, 0), .06); parede(20, 20, "#3F7FA8", (0, -5, 0)); g = vazio(None, (0, 3.0, 4.7)); bo(0, 0, 0, 2.0, 2.0, 2.0, "#4FA8D8", g); r = random.Random(4)
    for q in range(26): a, b_ = r.uniform(0, 6.28), r.uniform(-1.0, 1.1); k = r.uniform(.5, .95); d = 2.10 - k; bo(math.cos(a) * math.cos(b_) * d, math.sin(a) * math.cos(b_) * d, math.sin(b_) * d, k, k, k, "#7CC47F", g)
    [bo(r.uniform(-3.2, 3.2), 3.7, r.uniform(5, 9.5), .05, .04, .05, mat("#FFF3A6", .4, 1.5)) for _ in range(22)]; t and placa(0, .2, 6.6, t, VI, 3.6, .8, "#FFE9B8", .5); _luzes(1700)
    return lambda i, _: setattr(g, "rotation_euler", (0, 0, i * .035))


# ================================================================ DINHEIRO: bolsa, banco, preços
def bolsa(t, sobe=True):
    ceu("#FFF3E0", .55); parede(20, 14, "#2B3A55", (0, 2.6, 5), (PI / 2, 0, 0), .05); parede(20, 20, "#5E6B8C", (0, -5, 0)); cx(0, 2.4, 5.4, 5.3, .16, 3.1, "#16202F", None, .015); c = "#5FD08A" if sobe else "#FF6B5B"; h = [.5, .8, .65, 1.1, 1.0, 1.5, 1.9]; h = h if sobe else h[::-1]
    b = [cone(.19, .19, 1, mat(c, .4, .35), loc=(-2.1 + q * .7, 2.2, 4.0), amass=.006) for q in range(7)]; l = Rolo(mat("#FFD84D", .4, .6)); p = cone(.17, .01, .34, mat("#FFD84D", .4, .6), amass=0); P = [(-2.1 + q * .7, 2.0, 4.2 + h[q] + .25) for q in range(7)]; texto(t or ("BOLSA SOBE" if sobe else "BOLSA CAI"), "#FFFFFF", .42, .02, loc=(-.2, 2.25, 6.68), larg=4.2); _luzes(1500)
    def a(i, _):
        for q, o in enumerate(b): k = max(.02, h[q] * volta(i, 1 + q * 1.6, 8 + q * 1.6) if i > 1 + q * 1.6 else .02); o.scale = (1, 1, k); o.location.z = 4.05 + k / 2
        u = max(.02, ease(i, 5, 22)) * 6; k = min(5, int(u)); f = V(P[k]).lerp(V(P[k + 1]), u - k); pts = P[:k + 1] + [tuple(f + V((.001, 0, .001)))]; l.por(pts, .055); d = V(P[k + 1]) - V(P[k]); p.location = f + d.normalized() * .12; p.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return a
def bolsa_cai(t): return bolsa(t, False)
def banco(t):
    _sala("#DCE6F2", "#B9B2A6"); placa(0, 2.25, 6.4, t or "BANCO", "#2C5FA8", 3.6, .95, "#FFFFFF", .66)
    for x in (-1.95, 1.95): cx(x, 1.9, 2.3, 1.75, 1.0, 4.4, "#4F6FD0", None, .025); cx(x, 1.36, 3.35, 1.25, .08, .95, mat("#BFEDE6", .3, .4), None, .008); cx(x, 1.30, 2.35, 1.2, .22, .12, CINZA); [bo(x - .3 + .3 * (q % 3), 1.30, 2.05 - .2 * (q // 3), .08, .05, .06, "#FFFFFF") for q in range(9)]; cx(x + .38, 1.32, 2.68, .35, .06, .07, PR, None, .002)
    _luzes(1500); return nada
def supermercado(t):
    _sala("#FFF1C9", "#D9CDB8"); placa(0, 2.0, 6.4, t or "OFERTA", "#D7263D", 3.8, .95, "#FFD84D", .66)
    for z in (.9, 2.3, 3.7): 
        cx(0, 2.1, z - .1, 7, .9, .14, "#FFFFFF")
        for q in range(11): x = -3.2 + q * .62; k = (q * 7 + int(z * 5)) % 4; c = ("#F7857E", "#FFD166", "#38B6A8", "#7FC8E8", VERDE, "#FF9F45")[(q + int(z * 2)) % 6]; (cone(.18, .18, .62, c, loc=(x, 1.9, z + .28), amass=.01) if k == 0 else cx(x, 1.9, z + .34, .40, .35, .75, c) if k == 1 else bo(x, 1.9, z + .20, .22, .22, .22, c) if k == 2 else cx(x, 1.9, z + .22, .48, .35, .50, c)); q % 2 or cx(x, 1.60, z - .1, .40, .04, .20, "#FFD84D", None, .003)
    _luzes(1550); return nada
def feira(t):
    _fora("#BDB8C6"); [casinha(x, 7.5, 3.2, h, c, "#FFFFFF") for x, h, c in ((-3.4, 5.4, "#8FD3B6"), (0, 6.2, "#F9B4C4"), (3.4, 5.6, "#FFD166"))]
    for x, c in ((-2.0, VI), (2.0, "#2F9E5B")):
        [cx(x - 1.5 + q * .6, 2.6, 5.5, .6, 2.4, .13, c if q % 2 else "#FFFFFF", None, .012, (.22, 0, 0)) for q in range(6)]; [fio("#B9804F", .06, (x + d, 1.7, 0), (x + d, 1.7, 2.6), (x + d, 1.7, 5.2)) for d in (-1.5, 1.5)]; cx(x, 2.4, 1.7, 3.3, 1.5, .25, "#C98F4F"); cx(x, 2.6, .8, 3.1, 1.2, 1.5, "#E8C08A")
        for q in range(12): bo(x - 1.35 + (q % 6) * .54, 1.95 + .5 * (q // 6), 2.02 + .16 * (q // 6), .25, .25, .23, ("#D7263D", "#FFB03A", VERDE, "#FFD84D", "#8E5BA6", "#FF7A2F")[(q % 6 + (x > 0) * 3) % 6])
    t and placa(0, 1.5, 6.55, t, OU, 3.2, .8, PR, .5); _luzes(2100); return nada
def posto(t):
    _fora("#A9A6B8"); cx(0, 3.4, 6.1, 8.5, 3.6, .75, VI, None, .03); cx(0, 1.55, 6.1, 8.6, .1, .22, "#FFFFFF", None, .008); [cx(x, 3.8, 2.9, .4, .4, 5.8, "#FFFFFF") for x in (-3.0, 3.0)]; texto(t or "POSTO", "#FFFFFF", .62, .05, loc=(0, 1.50, 6.42), larg=4.4) if False else placa(0, 1.45, 6.1, t or "POSTO", VI, 3.6, .85, "#FFFFFF", .56)
    for x in (-1.95, 1.95): cx(x, 2.6, 1.75, 1.35, .9, 3.3, "#FFD166"); cx(x, 2.12, 2.65, 1.0, .06, .75, "#16202F", None, .006); texto("R$", mat("#FF9F45", .4, 1), .34, .01, loc=(x, 2.07, 2.65)); cx(x, 2.12, 1.5, .7, .06, .55, "#FFFFFF", None, .006); fio(PR, .055, (x + .72, 2.5, 2.7), (x + 1.1, 2.2, 1.6), (x + .95, 2.2, .7), (x + .74, 2.3, 1.7)); cx(x, 2.7, .06, 2.0, 1.6, .16, "#EDE7DC")
    n = nuvem((-1.6, 10, 9.6), 1.1); _luzes(2100); return lambda i, _: setattr(n.location, "x", -1.6 + i * .015)


# ================================================================ FÉ E FESTA
def igreja(t):
    _sala("#EBDDC4", "#C9A97E", "#D9C7A5"); [coluna(x, 1.9, 7.6, "#FFF6E3", .26) for x in (-2.75, 2.75)]; anel(1.28, .12, OU, None, (0, 2.45, 6.1)); [bo(math.cos(q * PI / 4) * .74, 2.42, 6.1 + math.sin(q * PI / 4) * .74, .33, .06, .33, mat(("#D7263D", "#4F8FD0", "#FFC93C", "#2F9E5B")[q % 4], .3, .5)) for q in range(8)]; bo(0, 2.40, 6.1, .33, .07, .33, mat("#FFF3A6", .3, .8))
    cx(0, 1.7, .8, 3.4, 1.0, 1.6, "#FFFFFF"); cx(0, 1.65, 1.65, 3.7, 1.2, .15, OU); caixas([((0, 2.2, 3.6), (.20, .16, 2.4)), ((0, 2.2, 4.1), (1.2, .16, .20))], MADEIRA); fl = []
    for x in (-1.35, 1.35): cone(.12, .12, .75, "#FFFDF6", loc=(x, 1.5, 2.1)); fl.append(bo(x, 1.5, 2.65, .08, .07, .17, mat("#FFB03A", .4, 2)))
    _luzes(1450)
    return lambda i, _: [setattr(f, "scale", (1, 1, 1 + .22 * math.sin(i * 1.7 + k * 2))) for k, f in enumerate(fl)]
def vaticano(t):
    _fora("#D9CDB8"); cx(0, 9, 2.9, 7.6, 2, 5.0, "#F2E6CF", None, .03); cx(0, 7.9, 5.6, 8.0, .5, .5, "#FFF6E3"); [coluna(-3.1 + q * 1.24, 7.6, 5.2, "#FFF6E3", .26) for q in range(6)]; cone(1.55, 1.55, 1.2, "#F2E6CF", loc=(0, 9.4, 6.5), amass=.02); bolas([((0, 9.4, 7.3), (1.65, 1.65, 1.75))], "#8FB3C9", .08, 6, .03); cone(.30, .22, .7, "#FFF6E3", loc=(0, 9.4, 9.2)); caixas([((0, 9.4, 9.95), (.09, .09, .75)), ((0, 9.4, 10.05), (.42, .09, .09))], OU, amass=.003)
    for l in (-1, 1): [coluna(l * (4.0 + .10 * q), 7.0 - q * 1.05, 3.6, "#FFF6E3", .22) for q in range(5)]; cx(l * 4.25, 4.9, 3.8, .9, 5.4, .35, "#F2E6CF")
    po = [bolas([((0, 0, 0), (.24, .10, .10)), ((l * .20, 0, .08), (.09, .09, .09))], "#FFFFFF", .025, 3, .01) for l in (-1, 1)]; _luzes(2200)
    def a(i, _): [setattr(p, "location", ((-2.2, 2.0)[k] + (.06, -.05)[k] * i, 4.5, 7.3 + k + .22 * math.sin(i * .5 + k))) for k, p in enumerate(po)]
    return a
def natal(t):
    _sala("#D9F0E2", "#A8703F"); janela(2.1, 5.9); e = vazio(None, (-1.95, 1.4, 0)); e.scale = (1.75,) * 3; ch_arvore_natal(e); cx(1.7, 1.9, 1.1, 3.0, 1.1, .2, VI); [cx(x, 1.9, .5, .2, .9, 1.0, MADEIRA) for x in (.4, 3.0)]; bolas([((1.3, 1.7, 1.55), (.62, .42, .32)), ((.85, 1.6, 1.5), (.2, .18, .2)), ((1.75, 1.6, 1.5), (.2, .18, .2))], "#C9803F", .04, 6, .02); cone(.36, .42, .62, "#C98F4F", loc=(2.45, 1.7, 1.55)); bo(2.45, 1.7, 1.9, .46, .46, .28, "#8A5A34")
    lz = [bo(-3 + q * .5, 2.3, 7.05 - .28 * abs(math.sin(q * PI / 4)), .09, .08, .12, mat(("#FF6B5B", "#FFD84D", "#5FD08A", "#6EC6F2")[q % 4], .4, 1.6)) for q in range(13)]; [cx(x, 1.0, .3, .65, .6, .6, c) for x, c in ((-1.1, "#4FB0C6"), (-2.75, "#F7857E"))]; _luzes(1450)
    return lambda i, _: [setattr(o, "scale", (1.35 if (q + i // 4) % 2 else .9,) * 3) for q, o in enumerate(lz)]


# ================================================================ TRABALHO, CIDADE, CAMPO
def escritorio(t):
    _sala("#CFE3D6", "#B9B2A6"); janela(-1.9, 5.9); placa(1.35, 2.3, 6.35, t or "TRABALHO", "#38B6A8", 2.7, .75, "#FFFFFF", .46); cx(1.6, 1.8, 1.85, 3.3, 1.2, .16, MADEIRA); [cx(x, 1.8, .9, .14, 1.0, 1.8, "#8A5A34") for x in (.1, 3.0)]; cx(1.6, 1.9, 2.75, 1.5, .12, 1.0, "#3A3640"); cx(1.6, 1.82, 2.77, 1.32, .04, .82, mat("#9ADCF0", .3, .4), None, .004); cx(1.6, 1.95, 2.1, .2, .15, .4, "#3A3640"); cx(-2.1, 2.0, 1.4, 1.4, .8, 2.8, CINZA); bolas([((-2.1, 1.9, 3.2), (.5, .4, .5)), ((-2.4, 1.9, 3.5), (.3, .25, .45), (0, -.4, 0)), ((-1.8, 1.9, 3.5), (.3, .25, .45), (0, .4, 0))], VERDE, .05, 5, .06); _luzes(1500); return nada
def fabrica(t):
    _sala("#C9CFDA", "#8C93A8", "#7D8AAE"); placa(0, 2.2, 6.45, t or "FÁBRICA", "#FF9F45", 3.4, .85, PR, .56); cx(0, 1.7, 1.55, 9, 1.1, .3, "#3A3640"); [cx(x, 1.7, .7, .2, .9, 1.4, "#5E6B8C") for x in (-2.7, 0, 2.7)]; ca = [cx(0, 0, 0, .8, .7, .75, ("#F7857E", "#FFD166", "#38B6A8", "#7FC8E8")[q]) for q in range(4)]; en = []
    for x, z, r in ((-1.9, 4.6, .8), (-.75, 4.05, .5)): g = vazio(None, (x, 2.35, z)); cone(r, r, .22, OU, pai=g, rot=(PI / 2, 0, 0)); [cx(math.cos(a) * r, 0, math.sin(a) * r, .28 * r + .1, .22, .26 * r + .05, OU, g, .004, (0, -a, 0)) for a in [k * PI / 5 for k in range(10)]]; bo(0, -.12, 0, .2 * r + .08, .1, .2 * r + .08, "#5E6B8C", g); en.append(g)
    _luzes(1500)
    def a(i, _): [setattr(o, "location", ((-3.9 + (q * 2 + i * .07) % 8), 1.6, 2.08)) for q, o in enumerate(ca)]; en[0].rotation_euler = (0, i * .10, 0); en[1].rotation_euler = (0, -i * .16 + .3, 0)
    return a
def obra(t):
    _fora("#D9B98A"); [cx(-2.0 + dx, 6.2, z, .3, .3, 2.2, CINZA) for dx in (-1.6, 0, 1.6) for z in (1.1, 3.5, 5.9)]; [cx(-2.0, 6.2, z, 4.0, 1.6, .28, "#A9A6B8") for z in (2.3, 4.7)]; [cx(-3.2 + q * .55, 5.4, .3 + r * .32, .5, .3, .27, "#C96A45", None, .01) for r in range(6) for q in range(5 - r // 2)]
    fio("#FFC93C", .13, (2.6, 7, 0), (2.6, 7, 4.5), (2.6, 7, 9.0)); fio("#FFC93C", .11, (3.8, 7, 8.7), (1, 7, 8.75), (-2.8, 7, 8.7)); g = vazio(None, (-1.2, 7, 8.7)); fio(PR, .025, (0, 0, 0), (0, 0, -.8), (0, 0, -1.7), pai=g); cx(0, 0, -1.95, 1.1, .5, .4, "#C96A45", g); t and placa(.9, 3.2, 6.1, t, "#FF9F45", 3.0, .8, PR, .5); ch = vazio(None, (2.2, 2.6, 0)); ch_cone(ch); _luzes(2100)
    def a(i, _): g.location.x = -1.2 + .9 * math.sin(i * .07); g.rotation_euler = (0, .07 * math.sin(i * .3), 0)
    return a
def predios(t):
    _fora("#C6C2CE"); caixas([((0, 3.4, .1), (24, 2.6, .28))], "#EDE7DC")
    for x, y, w_, h, c in ((-3.1, 6.6, 2.5, 7.6, "#F7857E"), (0, 7.4, 2.7, 9.4, "#7FC8E8"), (3.1, 6.6, 2.5, 6.8, "#FFD166")): cx(x, y, h / 2, w_, 1.6, h, c, None, .04); [cx(x + dx, y - .85, z, .62, .08, .72, "#FFF6E3" if (int(z) + (dx > 0)) % 3 else mat("#FFE27A", .4, .6), None, .006) for dx in (-.6, .6) for z in [1.6 + 1.25 * q for q in range(int((h - 1.6) / 1.25))]]
    t and placa(0, 2.8, 6.3, t, VI, 3.4, .85, "#FFE9B8", .54); arvore((-2.7, 3.0, .2), 1.7); n = nuvem((2.0, 10, 9.9), 1.0); _luzes(2100); return lambda i, _: setattr(n.location, "x", 2.0 - i * .015)
def favela(t):
    _fora("#D9B98A"); bolas([((0, 10, 1.0), (7.5, 1.8, 7.0))], VERDE, .16, 6, .15); C = ("#F7857E", "#FFD166", "#38B6A8", "#7FC8E8", "#FF9F45", "#C9A0DC", "#F9B4C4"); r = random.Random(5)
    for li, (n, z, y) in enumerate(((6, .9, 5.4), (6, 2.5, 6.2), (5, 4.1, 7.0), (4, 5.6, 7.7), (2, 7.0, 8.3))):
        for q in range(n): x = (q - (n - 1) / 2) * 1.42 + r.uniform(-.12, .12); h = 1.6 + r.uniform(0, .5); cx(x, y, z, 1.3, 1.2, h, C[(q * 3 + li * 2) % 7], None, .03); cx(x, y, z + h / 2 + .05, 1.42, 1.35, .13, "#B9A890"); cx(x - .28, y - .63, z + .1, .38, .06, .45, "#3F5D8A", None, .005); cx(x + .32, y - .63, z - .12, .36, .06, .85, "#8A5A34", None, .005); (q + li) % 3 or bolas([((x + .2, y, z + h / 2 + .35), (.3, .3, .28))], "#4F8FD0", .04, 4, .01)
    t and placa(0, 3.2, 6.6, t, VI, 3.2, .8, "#FFE9B8", .5); so = sol((2.6, 11, 11.2), .7); _luzes(2200); return lambda i, _: setattr(so, "rotation_euler", (0, i * .05, 0))
def metro(t):
    _sala("#EDE7DC", "#B9B2A6", "#FF9F45"); cx(0, 2.35, 6.55, 14, .12, .75, "#FF9F45"); texto(t or "ESTAÇÃO", "#FFFFFF", .52, .03, loc=(0, 2.24, 6.55), larg=4.4); tr = vazio(None); cx(0, 1.9, 2.9, 11, .8, 4.6, "#DDE3EA", tr, .03); cx(0, 1.47, 1.35, 11, .06, .5, "#4F6FD0", tr, .01)
    for q in range(6): x = -4.4 + q * 1.75; (cx(x, 1.46, 2.65, 1.25, .08, 3.6, "#B9C3D1", tr, .01), cx(x, 1.40, 3.5, .95, .05, 1.3, mat("#9ADCF0", .2, .25), tr, .005)) if q % 2 else cx(x, 1.44, 3.5, 1.35, .08, 1.4, mat("#9ADCF0", .2, .25), tr, .006)
    cx(0, .75, .03, 14, .35, .08, "#FFD84D"); _luzes(1500); return lambda i, _: setattr(tr, "location", (9 * (1 - ease(i, 0, 24)), 0, .02 * (i % 2) * (i < 24)))
def transito(t):
    _fora("#6F6B7C"); caixas([((0, 7.4, .12), (24, 2.4, .3))], "#EDE7DC"); [cx(x, 9.4, h / 2, 2.6, 1.6, h, c, None, .04) for x, h, c in ((-3.4, 6.8, "#8FD3B6"), (0, 8.2, "#F9B4C4"), (3.4, 6.2, "#7FC8E8"))]; [cx(-5 + q * 2, 2.6, .04, 1.1, .2, .05, "#FFFFFF", None, .005) for q in range(6)]; cs = []
    for q, c in enumerate(("#D7263D", "#FFD166", "#4F8FD0", "#FFFFFF")):
        e = vazio(None); bolas([((0, 0, .85), (1.15, .62, .42)), ((.05, 0, 1.4), (.70, .52, .45))], c, .05, 6, .02, pai=e); [bolas([((x, -.44, 1.45), (.27, .12, .24))], mat("#BFEDE6", .2, .2), .03, 4, .005, pai=e) for x in (-.25, .35)]; [cone(.27, .27, .22, PR, pai=e, loc=(x, -.5, .30), rot=(PI / 2, 0, 0), amass=.01) for x in (-.65, .65)]; bo(-1.10, -.3, .85, .08, .1, .1, mat("#FFF3A6", .3, 1.5), e); cs.append(e)
    s = vazio(None, (2.05, 1.7, 0)); s.scale = (.92,) * 3; fio("#5E574F", .08, (0, 0, 0), (0, 0, 2.6), (0, 0, 5.2), pai=s); cx(0, -.05, 6.0, .75, .5, 1.9, "#3A3640", s); luzes = [(bo(0, -.33, 6.6 - q * .6, .21, .08, .21, mat(c, .4, 1.4), s), bo(0, -.32, 6.6 - q * .6, .21, .07, .21, "#5E574F", s)) for q, c in enumerate(("#FF4B3B", "#FFC93C", "#5FD08A"))]; t and placa(-1.0, 2.6, 6.4, t, "#2F9E5B", 3.0, .8, "#FFFFFF", .5); _luzes(2100)
    def a(i, _):
        for q, e in enumerate(cs): e.location = (-4.6 + q * 2.55 - .35 * ease((i + q * 5) % 30, 0, 9), 4.2 + (q % 2) * 1.5, .012 * (i % 2))
        k = 0 if i < 24 else 2
        for q, (on, of) in enumerate(luzes): on.hide_render = q != k; of.hide_render = q == k
    return a
def aeroporto(t):
    _sala("#D6E6F2", "#B9B2A6"); cx(0, 2.4, 4.9, 6.4, .1, 3.9, mat(CEU, .4, .3), None, .02); [cx(x, 2.3, 4.9, .12, .14, 4.1, "#FFFFFF") for x in (-3.1, 0, 3.1)]; cx(0, 2.3, 2.95, 6.6, .2, .16, "#FFFFFF"); av = vazio(None); bolas([((0, 0, 0), (1.15, .16, .27)), ((.95, 0, .32), (.20, .06, .38), (0, .4, 0))], "#FFFFFF", .035, 5, .01, pai=av); bolas([((.1, -.15, -.06), (.24, .10, .55), (0, .7, 0))], VI, .03, 4, .005, pai=av); [bo(-.7 + q * .22, -.16, .06, .05, .03, .05, "#4F8FD0", av) for q in range(6)]; placa(0, 2.1, 7.0, t or "EMBARQUE", OU, 3.4, .7, PR, .48)
    [(cx(x, 1.6, 1.0, 1.7, .9, .22, "#4F6FD0"), cx(x, 2.0, 1.75, 1.7, .2, 1.3, "#4F6FD0")) for x in (-2.0, 2.0)]; _luzes(1500); return lambda i, _: (setattr(av, "location", (2.6 - i * .085, 2.15, 4.9 + i * .035)), setattr(av, "rotation_euler", (0, .30, 0)))
def fazenda(t):
    _fora("#9CCB6B"); [Rolo("#6FA94A" if j % 2 else "#D9B64A").por([(x * 1.6, 10 - j * .8, 1.5 - j * .17 + .07 * math.sin(x * 2 + j)) for x in range(-6, 7)], .42) for j in range(8)]; cx(-2.3, 6.4, 1.9, 2.7, 1.8, 2.7, VI, None, .04); [cx(-2.3 + l * .72, 6.4, 3.65, 1.75, 2.1, .2, "#FFFFFF", None, .02, (0, l * .62, 0)) for l in (-1, 1)]; cx(-2.3, 5.45, 1.35, 1.1, .1, 1.6, "#FFFFFF"); cone(.62, .62, 3.6, CINZA, loc=(-4.1, 6.8, 2.2)); bo(-4.1, 6.8, 4.0, .64, .64, .45, "#D8432B")
    v = vazio(None, (2.15, 4.4, 0)); bolas([((0, 0, 1.25), (.95, .48, .55)), ((-.95, -.05, 1.75), (.34, .30, .32)), *[((x, y, .45), (.14, .14, .5)) for x in (-.6, .6) for y in (-.25, .25)]], "#FFFFFF", .045, 6, .02, pai=v); [bo(x, -.40, z, .24, .12, .2, PR, v) for x, z in ((-.2, 1.4), (.45, 1.15))]; bo(-1.24, -.08, 1.65, .14, .22, .15, "#F9B4C4", v); [bo(-1.02 - .02 * l, -.30, 1.87, .05, .04, .06, PR, v) for l in (1,)]; r = sol((2.2, 11, 9.8), .8); t and placa(.2, 4.4, 6.0, t, MADEIRA, 3.2, .85, "#FFFFFF", .54); _luzes(2100)
    def a(i, _): r.rotation_euler = (0, i * .05, 0); v.rotation_euler = (0, .03 * math.sin(i * .3), 0)
    return a
def porto(t):
    _fora("#B9B2A6"); mar = [Rolo(("#38A3D1", "#5BC0DE", "#2F8FC0")[j % 3], None, 5) for j in range(6)]; n = vazio(None, (0, 8.4, 2.4)); cx(0, 0, 0, 7.6, 1.5, 1.7, VI, n, .04); cx(0, -.02, .72, 7.9, 1.55, .25, "#FFFFFF", n); [cx(-2.6 + (q % 5) * 1.12, -.1, 1.35 + (q // 5) * .85, 1.05, 1.2, .8, ("#FFD166", "#38B6A8", "#4F8FD0", "#FF9F45", VERDE)[(q * 3) % 5], n) for q in range(10)]; cx(3.0, 0, 2.2, 1.2, 1.2, 2.7, "#FFFFFF", n); [cx(3.0, -.62, 2.6 + q * .6, .85, .06, .3, "#3F5D8A", n, .004) for q in range(2)]; cone(.28, .32, .8, "#FF9F45", pai=n, loc=(3.0, 0, 3.9))
    [fio("#FF9F45", .12, *p) for p in (((-3.2, 5, 0), (-3.2, 5, 4), (-3.2, 5, 8.2)), ((-3.9, 5, 7.4), (-2, 5, 7.6), (1.2, 5, 7.4)), ((-3.2, 5, 8.2), (-1.2, 5, 8.0), (1.2, 5, 7.4)))]; g = vazio(None, (.6, 5, 7.4)); fio(PR, .025, (0, 0, 0), (0, 0, -.6), (0, 0, -1.3), pai=g); cx(0, 0, -1.65, 1.1, .7, .7, "#38B6A8", g); t and placa(1.4, 3.2, 6.6, t, "#2C5FA8", 2.6, .75, "#FFFFFF", .48); _luzes(2100)
    def a(i, _): n.location.z = 2.4 + .05 * math.sin(i * .25); n.rotation_euler = (0, .012 * math.sin(i * .25), 0); g.rotation_euler = (0, .08 * math.sin(i * .3), 0); [m.por([(x * 1.5, 7.4 - j * .5, 1.6 - j * .24 + .11 * math.sin(x * 1.3 + i * .35 + j * 1.5)) for x in range(-7, 8)], .34) for j, m in enumerate(mar)]
    return a
def floresta(t):
    _fora("#7FB868", "#BFE8D0"); r = random.Random(2)
    for q in range(11): x = -5 + q + r.uniform(-.3, .3); h = r.uniform(4.0, 6.5); y = 6 + (q % 3); fio("#8A5A34", .24, (x, y, 0), (x + .1, y, h / 2), (x, y, h)); bolas([((x, y, h + .7), (1.25, .8, 1.1)), ((x - .7, y, h), (.8, .6, .7)), ((x + .7, y, h + .1), (.8, .6, .75))], ("#4DA060", "#6DB57B", "#3F8F5A")[q % 3], .09, 5, .12)
    rio = Rolo("#5BC0DE").por([(-5, 4.6, .02), (-1, 3.8, .02), (2, 4.4, .02), (6, 3.6, .02)], .55); p = vazio(None, (2.1, 3.0, 5.6)); bolas([((0, 0, 0), (.30, .22, .42)), ((0, -.05, .48), (.24, .22, .24))], "#D7263D", .035, 5, .02, pai=p); bo(0, -.28, .45, .09, .16, .11, "#FFC93C", p); [bo(l * .10, -.22, .56, .05, .04, .05, PR, p) for l in (-1, 1)]; bolas([((.27, .02, -.05), (.10, .2, .36))], "#4F8FD0", .03, 4, .01, pai=p); bolas([((-.27, .02, -.05), (.10, .2, .36))], "#FFD84D", .03, 4, .01, pai=p); fio("#8A5A34", .13, (4, 3.2, 5.3), (2.6, 3.1, 5.15), (1.3, 3.0, 5.1)); t and placa(-.8, 2.8, 6.6, t, MADEIRA, 3.0, .8, "#FFFFFF", .5); _luzes(2100); return lambda i, _: setattr(p, "rotation_euler", (0, .12 * math.sin(i * .4), .3 * math.sin(i * .15)))


# ================================================================ RIO E LAZER
def cristo(t):
    _fora("#BFD9A8"); bolas([((.4, 11, 1.4), (3.2, 1.3, 4.3)), ((-3.6, 11, 1.0), (2.6, 1.0, 3.2)), ((4.2, 11, .8), (2.4, 1.0, 2.6))], VERDE, .13, 6, .14); c = vazio(None, (.4, 10.2, 5.35)); c.scale = (1.05,) * 3; cx(0, 0, .25, .8, .7, .55, "#D9D4C8", c); bolas([((0, 0, 1.5), (.34, .28, 1.15)), ((0, 0, 2.2), (.42, .28, .4)), ((0, -.04, 2.85), (.24, .24, .30)), ((.95, 0, 2.3), (.85, .20, .20)), ((-.95, 0, 2.3), (.85, .20, .20))], "#F2EEE7", .045, 6, .02, pai=c); nv = [nuvem((-2.4, 10, 7.6), .9), nuvem((2.7, 10, 8.9), 1.0)]; mar = Rolo("#5BC0DE").por([(-9, 8, 1.0), (0, 8, 1.05), (9, 8, 1.0)], .7); t and placa(-.8, 3.0, 6.9, t, VI, 2.6, .7, "#FFE9B8", .46); _luzes(2200); return lambda i, _: [setattr(n.location, "x", (-2.4, 2.7)[k] + (.018, -.015)[k] * i) for k, n in enumerate(nv)]
def pao_de_acucar(t):
    _fora("#F6D9A0"); bolas([((1.6, 11, 2.0), (1.55, .9, 5.6)), ((2.0, 11, 1.6), (2.2, .9, 3.2))], "#8A9A7A", .11, 6, .10); bolas([((-3.0, 11, 1.6), (2.0, .9, 5.2))], VERDE, .10, 6, .12); fio(PR, .025, (-2.8, 10.4, 6.8), (-.8, 10.4, 6.75), (1.4, 10.4, 7.6)); b = vazio(None); bolas([((0, 0, -.35), (.52, .3, .32))], VI, .03, 5, .01, pai=b); cx(0, -.28, -.30, .7, .06, .24, VIDRO, b, .004); fio(PR, .025, (0, 0, 0), (0, 0, -.05), (0, 0, -.1), pai=b); mar = [Rolo(("#38A3D1", "#5BC0DE")[j % 2], None, 5) for j in range(6)]; t and placa(-.6, 3.0, 6.1, t, VI, 2.8, .7, "#FFE9B8", .46); _luzes(2200)
    def a(i, _): u = min(1, i / 70); p = V((-2.8, 10.3, 6.8)).lerp(V((1.4, 10.3, 7.6)), u); p.z -= .42 * math.sin(u * PI); b.location = p; [m.por([(x * 1.5, 9.4 - j * .6, 1.9 - j * .28 + .11 * math.sin(x * 1.3 + i * .35 + j * 1.5)) for x in range(-7, 8)], .38) for j, m in enumerate(mar)]
    return a
def estadio(t):
    _fora("#5FB566"); [cx(0, 7 + q * .7, 1.2 + q * .75, 18, .8, .8, ("#EDE7DC", "#DDD5C6")[q % 2]) for q in range(7)]; r = random.Random(1); g = [bolas([((0, 0, 0), (.24, .2, .26)), ((0, -.02, .36), (.18, .17, .19))], r.choice(("#D7263D", "#FFD166", "#4F8FD0", "#FFFFFF", "#2F9E5B")), .035, 3, .02, loc=(-5.6 + (q % 13) * .92, 6.6 + (q // 13) * 1.4, 1.95 + (q // 13) * 1.5)) for q in range(52)]; z0 = [o.location.z for o in g]
    [cx(-6 + q * 2.4, 2 + 0, .05, 1.2, 9, .16, "#6FC476", None, .01) for q in range(6)]; caixas([((-1.9, 4.9, 1.3), (.12, .12, 2.6)), ((1.9, 4.9, 1.3), (.12, .12, 2.6)), ((0, 4.9, 2.6), (3.9, .12, .12))], "#FFFFFF", amass=.004); placa(0, 4.4, 6.75, t or "GOL!", PR, 3.4, 1.0, "#FFD84D", .66); _luzes(2100); return lambda i, _: [setattr(o.location, "z", z0[q] + .22 * max(0, math.sin(i * .5 - o.location.x * .7))) for q, o in enumerate(g)]
def palco(t):
    ceu("#FFF3E0", .45); parede(20, 14, "#5B3A7E", (0, 3, 5), (PI / 2, 0, 0), .06); parede(20, 20, MADEIRA, (0, -5, 0)); [Rolo(VI if q % 2 else "#8E2517").por([(l * (1.9 + q * .30), 2.3 - .15 * (q % 2), 9), (l * (2.0 + q * .30), 2.2, 4.5), (l * (1.95 + q * .32), 2.2 - .15 * (q % 2), .1)], .24) for l in (-1, 1) for q in range(5)]; placa(0, 2.7, 6.4, t or "SHOW", OU, 3.0, .95, PR, .66); es = [bo(-1.9 + q * .55, 2.6, 7.3 + .2 * (q % 2), .10, .06, .10, mat("#FFF3A6", .4, 1.8)) for q in range(8)]; cf = [cx(0, 0, 0, .15, .03, .15, ("#FFD84D", "#38B6A8", "#F7857E", "#7FC8E8")[q % 4], None, 0) for q in range(26)]; _luzes(1550); r = random.Random(3); P = [(r.uniform(-2.4, 2.4), r.uniform(.2, 1.8), r.uniform(0, 8)) for _ in cf]
    def a(i, _):
        for q, (o, (x, y, z)) in enumerate(zip(cf, P)): o.location = (x + .15 * math.sin(i * .3 + q), y, (z - i * .16) % 8); o.rotation_euler = (i * .4 + q, i * .3, q)
        [setattr(o, "scale", (1.4 if (q + i // 4) % 2 else .8,) * 3) for q, o in enumerate(es)]
    return a
def digital(t):
    ceu("#FFF3E0", .55); parede(20, 16, "#4B4E9E", (0, 3.4, 5), (PI / 2, 0, 0), .06); parede(20, 20, "#6B6EC4", (0, -5, 0)); cx(0, 2.6, 4.2, 4.3, .35, 7.4, "#2B2830", None, .02); cx(0, 2.38, 4.2, 3.85, .08, 6.7, mat("#E8F1F7", .4, .25), None, .008); cx(0, 2.30, 6.55, 3.4, .10, .95, "#4F6FD0", None, .01); texto(t or "APLICATIVO", "#FFFFFF", .46, .02, loc=(0, 2.22, 6.55), larg=3.0); b = []
    for q, (x, z, w_, c) in enumerate(((-.55, 5.5, 2.2, "#9AD27E"), (.55, 4.75, 2.2, "#FFFFFF"), (-.65, 4.0, 1.9, "#9AD27E"))): e = vazio(None, (x, 2.26, z)); cx(0, 0, 0, w_, .10, .56, c, e, .01); [bo(-.5 + k * .3, -.08, 0, .08, .03, .08, CINZA, e) for k in range(4)]; b.append(e)
    _luzes(1500); return lambda i, _: [setattr(e, "scale", (max(.001, volta(i, 3 + q * 6, 10 + q * 6) if i > 3 + q * 6 else .001),) * 3) for q, e in enumerate(b)]


# ================================================================ PAINÉIS: cenas sem gente, para número, prazo e comparação. letreiro = "TÍTULO|linha de baixo"
def _painel(cor="#BDE7F5"): ceu("#FFF3E0", .58); parede(20, 22, cor, (0, 1.6, 4), (PI / 2, 0, 0), .08); luz((-5, -9, 10), (0, 0, 4.2), 1500, 2.2, "#FFE3B5"); luz((6, -9, 5), (0, 0, 4.2), 430, 6.5, "#D6EBFF")
def _titulo(t, z=7.3):
    a, _, b = (t or "R$ 6").partition("|"); e = vazio(None, (0, .2, z)); cx(0, .2, 0, 5.0, .25, 2.2, VI, e, .04); texto(a, "#FFD84D", 1.3, .10, e, (0, -.05, .32 if b else 0), larg=4.4); b and texto(b, "#FFFFFF", .44, .05, e, (0, -.05, -.65), larg=4.4)
    return lambda i: setattr(e, "scale", (max(.001, volta(i, 1, 9)),) * 3)
def p_moedas(t):
    _painel("#CFEBD6"); ti = _titulo(t); m = [moeda(None, (0, 0, 0), .52) for _ in range(16)]
    def a(i, _): ti(i); [(setattr(o, "location", (-1.65 + (q % 4) * 1.1, 0, lerp(11, 1.35 + (q // 4) * 1.12, 1 - (1 - ease(i, 4 + q, 11 + q)) ** 1))), setattr(o, "rotation_euler", (0, 0, .5 * math.sin(i * .25 + q)))) for q, o in enumerate(m)]
    return a
def _grafico(t, sobe):
    _painel("#FFF1C9" if sobe else "#D6E3F2"); ti = _titulo(t); c = "#38B6A8" if sobe else "#E8604C"; H = [.9, 1.5, 2.1, 2.9, 3.7]; H = H if sobe else H[::-1]; b = [cone(.36, .36, 1, c if q % 2 else ("#5BC8C0" if sobe else "#F7857E"), loc=(-1.9 + q * .95, .3, 1), amass=.012) for q in range(5)]; s = Rolo(VI); p = cone(.34, .01, .62, VI, amass=.004); fio("#5E574F", .07, (-2.5, .3, .9), (0, .3, .92), (2.5, .3, .9)); A, B = (V((-2.1, -.5, 2.2)), V((1.75, -.5, 5.2))) if sobe else (V((-2.0, -.5, 5.2)), V((1.85, -.5, 2.3)))
    def a(i, _):
        ti(i); [(setattr(o, "scale", (1, 1, k)), setattr(o.location, "z", .95 + k / 2)) for q, o in enumerate(b) for k in (max(.02, H[q] * volta(i, 4 + q * 2, 12 + q * 2)) if i > 4 + q * 2 else .02,)]
        u = max(.03, ease(i, 14, 26)); f = A.lerp(B, u); s.por([tuple(A), tuple(A.lerp(f, .5) + V((0, 0, .12 * math.sin(u * PI)))), tuple(f)], [.10, .13, .14]); s.o.hide_render = p.hide_render = i < 14; d = (B - A).normalized(); p.location = f + d * .25; p.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return a
def p_sobe(t): return _grafico(t, True)
def p_desce(t): return _grafico(t, False)
def p_calendario(t):
    _painel("#F9D5DC"); a, _, b = (t or "31|ÚLTIMO DIA").partition("|"); e = vazio(None, (0, .3, 4.3)); cx(0, 0, 0, 4.2, .3, 4.4, "#FFFDF6", e, .03); cx(0, -.06, 1.75, 4.25, .36, 1.05, VI, e, .02); [fio(CINZA, .08, (x, -.25, 2.0), (x, -.30, 2.4), (x, 0, 2.6), pai=e) for x in (-1.2, 1.2)]; texto(b or "PRAZO", "#FFFFFF", .52, .03, e, (0, -.28, 1.72), larg=3.7); texto(a, PR, 2.2, .08, e, (0, -.22, -.45), larg=3.2); r = Rolo(VI, e, 5)
    def f(i, _): k = max(.03, ease(i, 10, 24)); n = max(3, int(34 * k)); r.por([(math.cos(2 + q * .2) * 1.65, -.42, -.45 + math.sin(2 + q * .2) * 1.45) for q in range(n)], .09); r.o.hide_render = i < 10; e.rotation_euler = (0, .02 * math.sin(i * .4), 0)
    return f
def p_balanca(t):
    _painel("#E8DCC6"); ti = _titulo(t); fio(OU, .13, (0, .3, .8), (0, .3, 3), (0, .3, 5.3)); cone(.9, .4, .4, OU, loc=(0, .3, .9)); br = vazio(None, (0, .2, 5.2)); fio(OU, .10, (-1.75, 0, 0), (0, 0, .15), (1.75, 0, 0), pai=br); g = []
    for l in (-1, 1): e = vazio(br, (l * 1.6, 0, 0)); [fio(OU, .025, (0, 0, 0), (d * .3, 0, -.9), (d * .6, 0, -1.9), pai=e) for d in (-1, 1)]; cone(.40, .74, .25, OU, pai=e, loc=(0, 0, -2.0), amass=.01); g.append(e)
    [moeda(g[0], (x, 0, z), .30) for x, z in ((-.28, -1.6), (.28, -1.6), (0, -1.15))]; bolas([((0, 0, -1.65), (.24, .22, .30)), ((0, 0, -1.2), (.22, .21, .22))], "#4F8FD0", .03, 5, .02, pai=g[1])
    def a(i, _): ti(i); s = -.24 * ease(i, 8, 22) + .03 * math.sin(i * .4); br.rotation_euler = (0, s, 0); [setattr(e, "rotation_euler", (0, -s, 0)) for e in g]
    return a
def p_votacao(t):
    _painel("#CFEBD6"); a, _, b = (t or "SIM 69|NÃO 2").partition("|"); e = []
    for q, (x, c) in enumerate(((a, "#2F9E5B"), (b or "NÃO", "#D8432B"))): g = vazio(None, (0, .2, 6.6 - q * 2.9)); cx(0, .15, 0, 4.8, .3, 2.3, c, g, .04); texto(x, "#FFFFFF", 1.2, .09, g, (0, -.08, 0), larg=4.2); e.append(g)
    return lambda i, _: [setattr(g, "scale", (max(.001, volta(i, 2 + q * 9, 10 + q * 9) if i > 2 + q * 9 else .001),) * 3) for q, g in enumerate(e)]
def p_antes_agora(t):
    _painel("#CFE3F2"); a, _, b = (t or "5 DIAS|10 DIAS").partition("|"); e = []
    for q, (x, r, c, k) in enumerate(((a, "ANTES", CINZA, .85), (b, "AGORA", "#2F9E5B", 1.12))): g = vazio(None, (0, .2, 6.75 - q * 2.95)); cx(0, .15, 0, 4.2 * k, .3, 2.1 * k, c, g, .04); texto(r, "#FFFFFF", .42, .04, g, (0, -.08, .68 * k), larg=3); texto(x, "#FFFFFF" if q == 0 else "#FFD84D", 1.05 * k, .09, g, (0, -.08, -.22), larg=3.7 * k); e.append(g)
    return lambda i, _: [setattr(g, "scale", (max(.001, volta(i, 2 + q * 12, 10 + q * 12) if i > 2 + q * 12 else .001),) * 3) for q, g in enumerate(e)]
def p_lampadas(t):
    _painel(); ti = _titulo(t); L = []
    for q in range(20): e = vazio(None, (-1.8 + (q % 5) * .9, 0, 5.1 - (q // 5) * 1.12)); L.append([bolas([((0, 0, .08), (.29, .26, .30)), ((0, 0, -.18), (.16, .16, .16))], m, .025, 4, .012, pai=e) for m in (mat("#FFD84D", .35, .8), mat(CINZA, .35))]); cone(.14, .15, .2, "#E8E4DA", pai=e, loc=(0, 0, -.38), amass=.01)
    o = list(range(20)); random.Random(3).shuffle(o)
    def a(i, _): ti(i); n = max(0, i - 7) * .9; [(setattr(L[j][0], "hide_render", q < n), setattr(L[j][1], "hide_render", q >= n)) for q, j in enumerate(o)]
    return a
def p_final(t):
    _painel(CR); a, _, b = (t or "THE SUMMIT|thesummitbrasil.com.br").partition("|"); r = [Rolo(c) for c in (OU, OU, VI, VI)]; im = _logo(); b and texto(b, PR, .34, .02, loc=(0, 0, 3.55), larg=4.2)
    def f(i, _):
        for q, o in enumerate(r): k = max(.02, ease(i, 1 + q // 2 * 3, 13 + q // 2 * 3)); s = 1 if q % 2 else -1; z = 5.4 + (.85, -.85, 1.05, -1.05)[q]; x = lerp(-2.2 * s, 2.2 * s, k); o.por([(-2.2 * s, .1, z), ((x - 2.2 * s) / 2, .08, z + .015), (x + .002 * s, .1, z)], (.065, .065, .035, .035)[q])
        for j, (o, x) in enumerate(im): c = 4 + j * 1.8; k = ease(i, c, c + 4); o.location = (x, lerp(-1.6, 0, k), 5.4 + lerp(2.6, 0, k)); o.rotation_euler = (lerp(1, 0, k), lerp(.8 * (-1) ** j, 0, k), 0); o.hide_render = i < c
    return f
def _logo(larg=4.3, alt=.14):
    """Letras modeladas direto do logo oficial (logo-nome.png), sem redesenhar."""
    import numpy as np; from massa import _mtx
    im = bpy.data.images.load(os.path.join(AQUI, "logo-nome.png")); W, H = im.size; a = np.empty(W * H * 4, dtype=np.float32); im.pixels.foreach_get(a); a = a.reshape(H, W, 4)[:, :, 3]; K = 4
    g = np.array([np.interp(np.linspace(0, W - 1, W * K), range(W), l) for l in a]); g = np.array([np.interp(np.linspace(0, H - 1, H * K), range(H), g[:, i]) for i in range(g.shape[1])]).T > .5
    def faixas(v):
        s, o = None, []
        for i, c in enumerate(list(v) + [False]):
            if c and s is None: s = i
            if not c and s is not None: o.append((s, i)); s = None
        return o
    q = larg / (W * K); out = []
    for x0, x1 in faixas(g.any(0)):
        bm = bmesh.new(); xc = (x0 + x1) / 2
        for y in range(H * K):
            for s, x in faixas(g[y, x0:x1]): bmesh.ops.create_cube(bm, size=1, matrix=_mtx((((s + x) / 2 + x0 - xc) * q, 0, (y + .5 - H * K / 2) * q), ((x - s) * q, alt, q * 1.3)))
        out.append((assar(bm, mat(VI, .42, relevo=.7), q * 1.5, 4, .008, 6, nome="letra"), (xc - W * K / 2) * q))
    assert len(out) == 9, len(out); return out
PAINEIS = {k: f for k, f in list(globals().items()) if k.startswith("p_") and callable(f)}
CENARIOS.update(palacio=palacio, congresso=congresso, plenario=plenario, tribunal=tribunal, delegacia=delegacia, mundo=fronteira_mundo, bolsa_sobe=bolsa, bolsa_cai=bolsa_cai, banco=banco, supermercado=supermercado, feira=feira, posto=posto, igreja=igreja, vaticano=vaticano, natal=natal, escritorio=escritorio, fabrica=fabrica, obra=obra, predios=predios, favela=favela, metro=metro, transito=transito, aeroporto=aeroporto, fazenda=fazenda, porto=porto, floresta=floresta, cristo=cristo, pao_de_acucar=pao_de_acucar, estadio=estadio, palco=palco, digital=digital, **PAINEIS)


# ================================================================ MAIS CLIMA
def alagado():
    on = [Rolo(("#7FB8D0", "#93C7DB")[j % 2], None, 5) for j in range(12)]; ch = CLIMAS["chuva"]()
    return lambda i: (ch(i), [o.por([(x * 1.3, 2.2 - j * .42, .42 + .07 * math.sin(x * 1.5 + i * .4 + j * 1.7)) for x in range(-6, 7)], .30) for j, o in enumerate(on)])
def neve_papel():
    r = random.Random(8); c = [(cx(0, 0, 0, .16, .03, .16, ("#FFD84D", "#38B6A8", "#F7857E", "#7FC8E8")[q % 4], None, 0), r.uniform(-2.6, 2.6), r.uniform(-1.6, 1.6), r.uniform(0, 9)) for q in range(34)]
    return lambda i: [(setattr(o, "location", (x + .15 * math.sin(i * .3 + q), y, (z - i * .16) % 9)), setattr(o, "rotation_euler", (i * .4 + q, i * .3, q))) for q, (o, x, y, z) in enumerate(c)]
CLIMAS.update(alagado=alagado, confete=neve_papel)
