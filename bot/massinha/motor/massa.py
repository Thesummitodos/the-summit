"""Motor de massinha: tudo é modelado por código e reposado a cada quadro (12 poses/s)."""
import math, os, random
import bpy, bmesh
from mathutils import Vector as V, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__))
_mats, _w = {}, []
_rng = random.Random(7)


def hexcor(h):
    h = h.lstrip("#")
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def ini(amostras=20, pct=100):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear(); _w.clear()
    c = bpy.context.scene
    c.render.engine = "CYCLES"
    placa = not os.environ.get("MASSINHA_CPU")      # na nuvem (GitHub) não há placa de vídeo
    if placa:
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "OPTIX"; p.refresh_devices()
        for d in p.devices: d.use = d.type == "OPTIX"
        if not any(d.use for d in p.devices): raise SystemExit("ERRO: sem placa de vídeo")
    c.cycles.device = "GPU" if placa else "CPU"
    c.cycles.samples = amostras
    c.cycles.use_adaptive_sampling = False
    c.cycles.use_denoising = True
    c.cycles.denoiser = "OPTIX" if placa else "OPENIMAGEDENOISE"; c.cycles.denoising_use_gpu = placa
    c.cycles.max_bounces = 4
    c.cycles.sample_clamp_indirect = 4
    c.render.use_persistent_data = True
    c.render.resolution_x, c.render.resolution_y = 720, 1280
    c.render.resolution_percentage = pct
    c.render.image_settings.file_format = "PNG"
    c.view_settings.view_transform = "Khronos PBR Neutral"
    return c


def mat(cor, rug=.48, brilho=0, relevo=1.0, liso=False):
    k = (cor, rug, brilho, relevo, liso)
    if k in _mats: return _mats[k]
    m = bpy.data.materials.new(cor); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = next(x for x in n if x.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = hexcor(cor)
    b.inputs["Roughness"].default_value = rug
    if brilho:
        b.inputs["Emission Color"].default_value = hexcor(cor)
        b.inputs["Emission Strength"].default_value = brilho
    if not liso:
        co = n.new("ShaderNodeTexCoord"); inf = n.new("ShaderNodeObjectInfo")
        ant = None
        # amassado de polegar, arrasto do dedo (esticado) e digital fina
        for esc, forca, dist, det, est in ((2.4, .8, .13, 2, (1, 1, 1)), (3.4, .55, .05, 5, (1, 1, 5)), (24, .28, .014, 3, (1, 1, 1.8))):
            mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = est
            r = n.new("ShaderNodeTexNoise"); r.noise_dimensions = "4D"
            r.inputs["Scale"].default_value = esc; r.inputs["Detail"].default_value = det
            so = n.new("ShaderNodeMath"); so.operation = "MULTIPLY_ADD"
            so.inputs[1].default_value = 37; so.inputs[2].default_value = 0
            l.new(inf.outputs["Random"], so.inputs[0]); l.new(so.outputs[0], r.inputs["W"])
            _w.append(so.inputs[2])
            bu = n.new("ShaderNodeBump")
            bu.inputs["Strength"].default_value = forca * relevo; bu.inputs["Distance"].default_value = dist
            l.new(co.outputs["Object"], mp.inputs["Vector"]); l.new(mp.outputs[0], r.inputs["Vector"])
            l.new(r.outputs[0], bu.inputs["Height"])
            if ant: l.new(ant.outputs["Normal"], bu.inputs["Normal"])
            ant = bu
        l.new(ant.outputs["Normal"], b.inputs["Normal"])
    _mats[k] = m
    return m


def ferver(pose):
    """A massa muda um pouco a cada pose, como se alguém tivesse acabado de tocar."""
    r = random.Random(pose)
    for w in _w: w.default_value = r.uniform(0, .10)


def link(nome, dado, pai=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(nome, dado)
    bpy.context.scene.collection.objects.link(o)
    o.parent = pai; o.location = loc; o.rotation_euler = rot
    return o


def vazio(pai=None, loc=(0, 0, 0), rot=(0, 0, 0)): return link("vazio", None, pai, loc, rot)


def assar(bm, m, voxel=None, suave=6, amass=.02, freq=1.6, pai=None, loc=(0, 0, 0), rot=(0, 0, 0), nome="massa"):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    o = link(nome, me)
    if voxel:
        r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = voxel
        s = o.modifiers.new("s", "SMOOTH"); s.iterations = suave; s.factor = .5
        dg = bpy.context.evaluated_depsgraph_get()
        novo = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        o.modifiers.clear(); o.data = novo; me = novo
    if amass:
        off = V((_rng.uniform(0, 90), _rng.uniform(0, 90), _rng.uniform(0, 90)))
        ns = [v.normal.copy() for v in me.vertices]
        for v, no in zip(me.vertices, ns):
            p = v.co * freq + off
            v.co += no * amass * (noise.noise(p) + .35 * noise.noise(p * 3.1))
        me.update()
    for p in me.polygons: p.use_smooth = True
    me.materials.clear(); me.materials.append(m)
    o.parent = pai; o.location = loc; o.rotation_euler = rot
    return o


def _mtx(loc, esc=(1, 1, 1), rot=(0, 0, 0)):
    return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*esc, 1))


def bolas(partes, cor, voxel=.05, suave=8, amass=.03, freq=1.6, **k):
    """Várias bolotas fundidas numa peça só. partes: (loc, escala[, rot])"""
    bm = bmesh.new()
    for p in partes:
        bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1, matrix=_mtx(p[0], p[1], p[2] if len(p) > 2 else (0, 0, 0)))
    return assar(bm, cor if not isinstance(cor, str) else mat(cor), voxel, suave, amass, freq, **k)


def caixas(partes, cor, voxel=None, suave=7, amass=.025, freq=1.3, **k):
    """Blocos de cantos moles. partes: (loc, dimensões[, rot])"""
    bm = bmesh.new()
    for p in partes:
        bmesh.ops.create_cube(bm, size=1, matrix=_mtx(p[0], p[1], p[2] if len(p) > 2 else (0, 0, 0)))
    menor = min(min(p[1]) for p in partes); maior = max(max(p[1]) for p in partes)
    voxel = voxel or max(min(menor / 5, maior / 40), maior / 170)
    return assar(bm, cor if not isinstance(cor, str) else mat(cor), voxel, suave, amass, freq, **k)


def cone(r1, r2, alt, cor, voxel=None, suave=6, amass=.02, **k):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=r1, radius2=r2, depth=alt)
    return assar(bm, cor if not isinstance(cor, str) else mat(cor), voxel or max(min(max(r1, r2) / 12, alt / 5), max(alt, r1, r2) / 120), suave, amass, **k)


def parede(larg, alt, cor, loc, rot=(0, 0, 0), amass=.07, n=140, pai=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=n, y_segments=n, size=.5, matrix=Matrix.Diagonal((larg, alt, 1, 1)))
    return assar(bm, mat(cor) if isinstance(cor, str) else cor, None, 0, amass, .8, loc=loc, rot=rot, pai=pai)


def catmull(pts, n=6):
    pts = [V(p) for p in pts]
    if len(pts) < 3: return pts
    e = [2 * pts[0] - pts[1]] + pts + [2 * pts[-1] - pts[-2]]
    s = []
    for i in range(1, len(e) - 2):
        a, b, c, d = e[i - 1:i + 3]
        for j in range(n):
            t = j / n
            s.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return s + [pts[-1]]


class Rolo:
    """Rolinho de massa (braço, dedo, boca, fio) que pode ser remodelado a cada pose."""
    def __init__(s, cor, pai=None, n=6, res=6):
        s.n = n
        s.c = bpy.data.curves.new("rolo", "CURVE"); s.c.dimensions = "3D"; s.c.bevel_depth = 1
        s.c.bevel_resolution = res; s.c.use_fill_caps = True
        s.c.materials.append(mat(cor) if isinstance(cor, str) else cor)
        s.o = link("rolo", s.c, pai); s.q = 0

    def por(s, pts, raios, fechado=False):
        p = catmull(pts, s.n) if not fechado else [V(x) for x in pts]
        if isinstance(raios, (int, float)): raios = [raios, raios]
        m = len(p); rs = []
        for i in range(m):
            t = i / (m - 1) * (len(raios) - 1); k = min(int(t), len(raios) - 2)
            rs.append(raios[k] + (raios[k + 1] - raios[k]) * (t - k))
        if not fechado:   # pontas redondas
            d0 = (p[0] - p[1]).normalized(); d1 = (p[-1] - p[-2]).normalized(); r0, r1 = rs[0], rs[-1]
            a = [(math.cos(x), math.sin(x)) for x in (.25, .6, 1.0, 1.35)]
            p = [p[0] + d0 * r0 * c for c, _ in a] + p + [p[-1] + d1 * r1 * c for c, _ in reversed(a)]
            rs = [r0 * q for _, q in a] + rs + [r1 * q for _, q in reversed(a)]
        if s.q != len(p):
            s.c.splines.clear(); sp = s.c.splines.new("POLY"); sp.points.add(len(p) - 1); sp.use_smooth = True
            sp.use_cyclic_u = fechado; s.q = len(p)
        sp = s.c.splines[0]
        for q, co, r in zip(sp.points, p, rs): q.co = (*co, 1); q.radius = max(r, .001)
        s.c.update_tag()
        return s


def anel(raio, grosso, cor, pai=None, loc=(0, 0, 0), rot=(0, 0, 0), ex=1, ez=1):
    r = Rolo(cor, pai).por([(math.cos(a) * raio * ex, 0, math.sin(a) * raio * ez) for a in [i * math.tau / 32 for i in range(32)]], grosso, True)
    r.o.location = loc; r.o.rotation_euler = rot
    return r


def texto(t, cor, tam=1, prof=.08, pai=None, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), linha=.92, gordo=.004, larg=None):
    f = bpy.data.curves.new("txt", "FONT"); f.body = t; f.size = tam
    f.font = bpy.data.fonts.load(os.path.join(AQUI, "LilitaOne.ttf"), check_existing=True)
    f.space_character = 1.07; f.align_x = "CENTER"; f.align_y = "CENTER"; f.space_line = linha
    f.extrude = prof; f.bevel_depth = gordo * tam * 2; f.bevel_resolution = 2; f.offset = 0
    o = link("txt", f); dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(me)
    r = assar(bm, mat(cor) if isinstance(cor, str) else cor, tam * .015, 3, tam * .008, 3 / tam, pai=pai, loc=loc, rot=rot, nome="txt")
    if larg and r.dimensions.x > larg: r.scale = (larg / r.dimensions.x,) * 3
    return r


def balao(t, loc, larg=2.2, alt=1.1, tam=.42, rabo=(-.4, -.9), pai=None, cor="#FFFFFF", tinta="#191612", tras=0):
    e = vazio(pai, loc)
    n = 14; partes = []
    for i in range(n):      # contorno de bolotas, como nuvem achatada
        a = i * math.tau / n
        partes.append(((math.cos(a) * larg * .36, 0, math.sin(a) * alt * .30), (larg * .19, .10, alt * .25)))
    partes.append(((0, 0, 0), (larg * .47, .11, alt * .46)))
    x0, z0 = rabo[0] * .55, -alt * .38
    for i in range(6):
        q = i / 5
        partes.append(((x0 + (rabo[0] - x0) * q, 0, z0 + (rabo[1] - z0) * q), (.20 * (1 - q * .8), .08, .16 * (1 - q * .6))))
    bolas(partes, cor, voxel=.035, suave=6, amass=.02, pai=e)
    texto(t, tinta, tam, .05, e, (0, -.13, 0), larg=larg * .80)
    return e


# ---------------------------------------------------------------- mãos
POSES = {  # curvatura por dedo (ind, méd, anel, mín), polegar, abertura
    "relax": ((.35, .45, .5, .55), .35, .12), "aberta": ((.02, .0, .02, .05), .0, .26),
    "agarra": ((.98, 1, 1, 1), .9, .04), "apoia": ((.18, .16, .18, .2), .15, .16),
    "aponta": ((.03, .95, 1, 1), .8, .05), "aba": ((.55, .6, .6, .62), .55, .08),
}


class Mao:
    """Dedos em +Z, palma virada para -Y. Três juntas por dedo, polegar independente."""
    def __init__(s, pele, pai, lado=1, tam=.24):
        s.e = vazio(pai); s.k = tam; s.lado = lado; k = tam
        s.palma = bolas([((0, 0, k * .05), (k * .82, k * .36, k * .85)), ((lado * k * .45, -k * .1, -k * .15), (k * .42, k * .32, k * .55)), ((0, 0, -k * .7), (k * .5, k * .38, k * .5))], pele, voxel=k * .09, suave=6, amass=k * .07, freq=2 / k, pai=s.e)
        s.d = [Rolo(pele, s.e, 4) for _ in range(5)]; s.pontas = [V((0, 0, 0))] * 4
        s.pose("relax")

    def pose(s, a, b=None, t=0, dedo=None):
        A, B = POSES[a], POSES[b or a]; k = s.k; m = lambda x, y, q=t: x + (y - x) * max(0, min(1, q))
        ab = m(A[2], B[2])
        for i in range(4):
            q = max(0, min(1, t * 1.6 - i * .2)) if b else 0   # fecha dedo por dedo
            c = m(A[0][i], B[0][i], q) * 1.45
            x = s.lado * (.54 - .36 * i) * k; ang = s.lado * (1.5 - i) * ab
            comp = k * (.54, .60, .56, .44)[i]
            p = V((x, 0, k * (.72, .80, .74, .60)[i])); pts = [V((x * .9, 0, k * .4)), p]; f = 0
            for j in range(3):
                f += c * (.75, 1, .8)[j]
                p = p + V((math.sin(ang) * math.cos(f), -math.sin(f), math.cos(f) * math.cos(ang))) * comp * (1, .72, .55)[j]
                pts.append(p)
            s.pontas[i] = pts[-1]; s.d[i].por(pts, [k * .23, k * .245, k * .235, k * .22, k * .20])
        c = m(A[1], B[1]); L = s.lado
        s.d[4].por([(L * k * .45, -k * .05, -k * .35), (L * k * (.95 - .15 * c), -k * (.15 + .35 * c), k * .05), (L * k * (1.2 - .65 * c), -k * (.2 + .65 * c), k * (.42 + .05 * c)), (L * k * (1.32 - 1.15 * c), -k * (.2 + .85 * c), k * (.80 - .15 * c))], [k * .28, k * .28, k * .25, k * .22])
        return s

    def orienta(s, pos, dedos, palma):
        z = V(dedos).normalized(); y = -(V(palma) - V(palma).dot(z) * z).normalized(); x = y.cross(z)
        s.e.matrix_local = Matrix.Translation(pos) @ Matrix((x, y, z)).transposed().to_4x4()
        return s

    def encosta(s, alvo, dedos, palma, dedo=0):
        """Põe a PONTA do dedo exatamente no alvo; devolve onde ficou a palma."""
        s.orienta((0, 0, 0), dedos, palma); p = V(alvo) - s.e.matrix_local.to_3x3() @ s.pontas[dedo]
        s.orienta(p, dedos, palma); return p


# ---------------------------------------------------------------- personagem
class Boneco:
    def __init__(s, pele="#F0B48C", roupa="#5BC0BE", cabelo="#3A2A22", palp=None, sobr=None, corpo=(.62, .46, .85), manga=.55, pai=None, tam_mao=.25, olho=.34, boca="#7A2A22", larg_cab=1.0, bochecha=None, brincos=None, mao_certa=False):
        s.raiz = vazio(pai); s.corpo = vazio(s.raiz); s.cab = vazio(s.corpo, (0, 0, 1.92)); s.pele = pele; s.manga = manga
        L = larg_cab; s.L = L
        s.cranio = bolas([((0, 0, .12), (.88 * L, .84, .95)), ((0, -.04, -.38), (.80 * L, .76, .58)),
                          ((0, -.98, -.17), (.21, .27, .20)), ((0, -.86, .02), (.12, .16, .24)),
                          ((.46 * L, -.56, -.36), (.27, .22, .23)), ((-.46 * L, -.56, -.36), (.27, .22, .23)),
                          ((.90 * L, .05, -.05), (.13, .20, .25), (0, .15, .2)), ((-.90 * L, .05, -.05), (.13, .20, .25), (0, -.15, -.2))],
                         pele, voxel=.036, suave=9, amass=.05, freq=2.2, pai=s.cab)
        me = s.cranio.data
        s.bvh = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
        s.R = olho; s.olhos = []; s.palps = []; s.sob = []
        palp = palp or pele
        for l in (-1, 1):
            c = V((l * .36 * L, -.66, .16)); e = vazio(s.cab, c)
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=olho)
            assar(bm, mat("#FFFDF8", .22, relevo=.25), pai=e, amass=.006, suave=0)
            g = vazio(e)
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1, matrix=_mtx((0, -olho * .93, 0), (olho * .42, olho * .12, olho * .42)))
            assar(bm, mat("#0E0C0B", .15, relevo=.2), pai=g, amass=0)
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1, matrix=_mtx((-olho * .13, -olho * 1.045, olho * .15), (olho * .09, olho * .03, olho * .09)))
            assar(bm, mat("#FFFFFF", .3, 1.2, liso=True), pai=g, amass=0)
            s.olhos.append(g)
            par = []
            for ci in (1, -1):
                bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=olho * 1.10)
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -ci), clear_outer=True)
                p = assar(bm, mat(palp), pai=e, amass=.008, freq=5, suave=0)
                so = p.modifiers.new("e", "SOLIDIFY"); so.thickness = .05; so.offset = 1
                par.append(p)
            # linha dos cílios na beirada da pálpebra: some no olho aberto, desenha o olho fechado
            Rolo(boca, par[0]).por([(math.cos(a) * olho * 1.13, math.sin(a) * olho * 1.13, .0) for a in [math.pi + .35 + i * (math.pi - .7) / 8 for i in range(9)]], [.012, .024, .024, .012])
            s.palps.append(par)
            s.sob.append(Rolo(sobr or cabelo, s.cab))
        s.boca = Rolo(boca, s.cab); s.bab = None; s.cor_boca = boca
        if bochecha:
            for l in (-1, 1):
                p, no = s.face(l * .55 * L, -.34)
                bolas([((0, 0, 0), (.17, .035, .13))], bochecha, .02, 4, .01, pai=s.cab, loc=p, rot=(0, 0, l * .5))
        if brincos:
            for l in (-1, 1): bolas([((0, 0, 0), (.09, .09, .09))], brincos, .02, 3, .01, pai=s.cab, loc=(l * .99 * L, -.02, -.34))
        a, b, h = corpo; s.dim = corpo
        cone(.2, .24, .5, pele, pai=s.corpo, loc=(0, .02, .98), amass=.02)
        s.tronco = bolas([((0, 0, .45), (a * .92, b, .42)), ((0, 0, -.05), (a, b * 1.08, .5)), ((0, 0, -.45), (a * 1.0, b * 1.05, .42)),
                          ((a * .72, 0, .55), (.26, .27, .25)), ((-a * .72, 0, .55), (.26, .27, .25))], roupa, voxel=.045, suave=8, amass=.05, pai=s.corpo)
        s.bracos = {}
        for l in (-1, 1):
            s.bracos[l] = (Rolo(pele, s.corpo), Rolo(roupa, s.corpo), Mao(pele, s.corpo, -l if mao_certa else l, tam_mao))
        s.rosto(); s.braco(-1); s.braco(1)

    def face(s, x, z):
        for q in range(8):      # se passar da borda do rosto, recua até encostar
            h = s.bvh.ray_cast(V((x * (1 - q * .05), -4, z)), V((0, 1, 0)))
            if h[0] and h[1].y < -.2: return h[0], h[1]
        return V((x, -.6, z)), V((0, -1, 0))

    def rosto(s, olhar=(0, 0), fecha=.18, baixo=.12, sob=0, tilt=0, sorriso=0, aberta=0, larg=.24):
        """olhar (x,z) -1..1; fecha 0..1; tilt + = triste/preocupado; sorriso -1..1; aberta 0..1"""
        for g in s.olhos: g.rotation_euler = (olhar[1] * -.5, 0, olhar[0] * .6)
        for i, (c, b) in enumerate(s.palps):
            c.rotation_euler = (math.radians(-62 + 124 * fecha), 0, 0)
            b.rotation_euler = (math.radians(62 - 80 * baixo - 30 * fecha), 0, 0)
        for i, l in enumerate((-1, 1)):
            pts = []
            for u in (-1, -.3, .4, 1):
                x = l * .34 * s.L + u * .22; z = .58 + sob * .13 + (.05 * (1 - u * u)) - tilt * .13 * u * l
                p, _ = s.face(x, min(z, .95)); pts.append((x, p.y - .035, z))
            s.sob[i].por(pts, [.045, .075, .075, .04])
        pts = []
        for u in (-1, -.5, 0, .5, 1):
            x = u * larg; z = -.62 + sorriso * .13 * (u * u - .45) + aberta * .10; p, _ = s.face(x, z)
            pts.append((x, p.y - .012, z))
        s.boca.por(pts, [.026, .034, .034, .034, .026])
        if aberta > .02 and not s.bab:
            s.bab = bolas([((0, 0, 0), (1, .25, 1))], s.cor_boca, .07, 3, 0, pai=s.cab)
        if s.bab:
            q = max(aberta, .001); p, _ = s.face(0, -.66)
            s.bab.location = (0, p.y + .02, -.62 - .03 * q); s.bab.scale = (.17 * min(1, q * 1.4), .13, .17 * q)
            s.boca.o.hide_render = aberta > .25; s.bab.hide_render = aberta < .05

    def braco(s, l, mao=None, dedos=(0, 0, -1), palma=None, cot=None, pose=("relax",), punho=.0):
        """mao = posição da palma no espaço do corpo. Cotovelo por IK de dois ossos."""
        a = s.dim[0]; om = V((l * a * .88, -.02, .56)); M = V(mao or (l * (a + .28), -.18, -.62))
        dz = V(dedos).normalized(); k = s.bracos[l][2].k; pu = M - dz * k * .85
        A = B = .72; d = pu - om; D = d.length
        if D > A + B - .02: A = B = (D + .02) / 2
        cot = V(cot or (l * .8, .5, -.5)); u = d.normalized(); cot = (cot - cot.dot(u) * u).normalized()
        x = D / 2; h = math.sqrt(max(A * A - x * x, 0)); el = om + u * x + cot * h
        eixo = [om, om.lerp(el, .55) + cot * .02, el, el.lerp(pu, .5), pu]
        s.bracos[l][0].por(eixo, [.17, .16, .15, .13, .115])
        cam = catmull(eixo, 6); q = max(3, int(len(cam) * s.manga)); idx = [cam[int(i * (q - 1) / 4)] for i in range(5)]
        s.bracos[l][1].por(idx, [.235, .225, .215, .21, .20])
        s.bracos[l][2].pose(*pose).orienta(M, dedos, palma or (-l, 0, 0))

    def braco_mundo(s, l, mao, dedos, palma, cot=None, pose=("relax",)):
        """Igual a braco(), mas com a mão dada em coordenadas do cenário."""
        m = cadeia(s.corpo).inverted(); r = m.to_3x3()
        s.braco(l, tuple(m @ V(mao)), tuple(r @ V(dedos)), tuple(r @ V(palma)), cot=cot, pose=pose)

    def pernas(s, cor="#345995", sapato="#FFFFFF", passo=0, alt=1.25):
        if not hasattr(s, "pr"):
            s.pr = {l: (Rolo(cor, s.raiz), bolas([((0, -.12, 0), (.19, .34, .14)), ((0, .05, .06), (.17, .18, .16))], sapato, .03, 5, .02, pai=s.raiz)) for l in (-1, 1)}
        for l in (-1, 1):
            f = math.sin(passo + (0 if l > 0 else math.pi)); up = max(0, math.cos(passo + (0 if l > 0 else math.pi)))
            pe = V((l * .27, -f * .42, -alt - .55 + up * .16)); q = V((l * .27, 0, -.6))
            s.pr[l][0].por([q, q.lerp(pe, .5) + V((0, -.10 - .15 * up, 0)), pe + V((0, 0, .1))], [.25, .21, .18])
            s.pr[l][1].location = pe; s.pr[l][1].rotation_euler = (up * -.35, 0, 0)


def cadeia(o):
    m = o.matrix_basis.copy()
    while o.parent: o = o.parent; m = o.matrix_basis @ m
    return m


class Colcha:
    """Um tecido só: retalhos costurados, pernas por baixo, caimento nos lados e no pé.
    Local: x = largura, -y = em direção aos pés. toque = lista de (x, y, afunda, franze)."""
    def __init__(s, meia, comp, z0, cores, cai=.72, cai_pe=.75, pai=None, loc=(0, 0, 0), rot=(0, 0, 0), perna=.52, colo=.16, col=6, dobra=.46):
        import numpy as np
        s.np = np; s.meia, s.comp, s.z0, s.perna, s.colo = meia, comp, z0, perna, colo
        s.r = .20; U = meia + cai; W = comp + cai_pe; nu, nv = 132, 150
        u = np.linspace(-U, U, nu); w = np.linspace(0, W, nv); s.u, s.w = np.meshgrid(u, w); s.dobra = dobra
        lado = 2 * U / col; s.lado = lado
        me = bpy.data.meshes.new("colcha"); q = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]
        me.from_pydata([(0, 0, 0)] * (nu * nv), [], q)
        for c in cores: me.materials.append(mat(c))
        me.materials.append(mat("#FFFFFF")); n = len(cores)
        for p, (a, *_r) in zip(me.polygons, q):
            j, i = divmod(a, nu); p.use_smooth = True; ww = w[j]
            p.material_index = n if ww < dobra else (int((u[i] + U) / lado) + 3 * int((ww - dobra) / lado)) % n
        s.o = link("colcha", me, pai, loc, rot); so = s.o.modifiers.new("e", "SOLIDIFY"); so.thickness = .10; so.offset = -1
        s.ru = np.array([[noise.noise(V((a * 1.3, b * 1.3, 4.2))) + .4 * noise.noise(V((a * 4, b * 4, 9))) for a in u] for b in w]) * .035
        s.toque(())

    def topo(s, x, y, toques=()):
        np = s.np; x, y = np.asarray(x, float), np.asarray(y, float); d = np.clip(-y, 0, None); fim = s.comp
        per = np.exp(-((np.abs(x) - s.perna) / .27) ** 2) * (.17 * np.clip((fim - .15 - d) / .3, 0, 1) + .13 * np.exp(-((d - fim + .40) / .20) ** 2))
        z = s.z0 + per + s.colo * np.exp(-(x / .75) ** 2) * np.exp(-(d / .8) ** 2)
        for tx, ty, af, fr in toques:
            q = (x - tx) ** 2 + (y - ty) ** 2
            z = z - af * np.exp(-q / .055) + af * .45 * np.exp(-((np.sqrt(q) - .36) / .12) ** 2)
            z = z + fr * np.exp(-((x - tx) / .15) ** 2 - ((y - ty + .20) / .09) ** 2) + fr * .30 * np.cos((x - tx) * 26) * np.exp(-q / .10)
        return z

    def toque(s, toques, puxa=0):
        np = s.np; r = s.r; a = np.abs(s.u); sg = np.sign(s.u)
        def quina(t, lim):      # anda reto, vira na quina arredondada, cai
            k = lim - r; ang = np.clip((t - k) / r, 0, np.pi / 2)
            return np.where(t < k, t, k + r * np.sin(ang)), np.where(t < k, 0, r * (1 - np.cos(ang))) + np.clip(t - k - r * np.pi / 2, 0, None)
        x, qx = quina(a, s.meia + .10); y, qy = quina(s.w, s.comp + .10); x = x * sg
        vira = np.minimum(1, (qx + qy) / .3)
        z = s.topo(x, -y, toques) * (1 - vira) + s.z0 * vira - np.maximum(qx, qy) - .25 * np.minimum(qx, qy)
        lu = (s.u + s.u.max()) / s.lado; lw = (s.w - s.dobra) / s.lado
        fofo = np.where(s.w < s.dobra, .075 * np.sqrt(np.clip(np.sin(np.pi * s.w / s.dobra), 0, 1)), .060 * np.sqrt(np.abs(np.sin(np.pi * lu) * np.sin(np.pi * lw)) + 1e-6)) + s.ru
        onda = .05 * np.sin(s.w * 5 + 1) * np.minimum(1, qx / .5); ondy = .05 * np.sin(s.u * 5) * np.minimum(1, qy / .5)
        x = x + sg * (fofo * np.minimum(1, qx / .15) + onda + .10 * np.minimum(1, qx)); y = y + fofo * np.minimum(1, qy / .15) + ondy + .06 * np.minimum(1, qy)
        z = z + fofo * (1 - vira)
        y = y - puxa * np.exp(-((s.w - .25) / .6) ** 2)
        s.o.data.vertices.foreach_set("co", np.stack([x, -y, z], -1).astype(np.float32).ravel()); s.o.data.update()

    def maos(s, b, xs=.55, y=-.42, fecha=0, puxa=0, bal=0, fundo=.07):
        """Apoia as duas mãos no tecido: a palma encosta, o pano afunda; ao fechar, o pano franze dentro do punho."""
        m = cadeia(s.o); r = m.to_3x3(); t = [(l * xs, y, fundo * (1 - .4 * fecha), .065 * fecha) for l in (-1, 1)]; s.toque(t, puxa)
        for l, (tx, ty, af, fr) in zip((-1, 1), t):
            z = float(s.topo(tx, ty, [(tx, ty, af, 0)])) + .165 + .07 * fecha + bal
            b.braco_mundo(l, m @ V((tx, ty + puxa * .6, z)), r @ V((-l * .18, -1, .10)), r @ V((0, -.12, -1)), cot=(l, .25, -.15), pose=("apoia", "agarra", fecha))


# ---------------------------------------------------------------- luz e câmera
def luz(loc, alvo, energia, tam, cor="#FFFFFF"):
    d = bpy.data.lights.new("luz", "AREA"); d.energy = energia; d.size = tam; d.color = hexcor(cor)[:3]
    o = link("luz", d, loc=loc); o.rotation_euler = (V(alvo) - V(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def ceu(cor, forca):
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    f = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    f.inputs[0].default_value = hexcor(cor); f.inputs[1].default_value = forca
    return f.inputs[1]


class Camera:
    def __init__(s, fstop=.9, lente=60):
        s.d = bpy.data.cameras.new("cam"); s.d.lens = lente; s.d.sensor_fit = "VERTICAL"; s.d.sensor_height = 36
        s.o = link("cam", s.d); bpy.context.scene.camera = s.o
        s.d.dof.use_dof = True; s.d.dof.aperture_fstop = fstop

    def olha(s, de, para, foco=None):
        de, para = V(de), V(para); s.o.location = de
        s.o.rotation_euler = (para - de).to_track_quat("-Z", "Y").to_euler()
        s.d.dof.focus_distance = foco or (para - de).length


def lerp(a, b, t):
    t = max(0, min(1, t))
    return a + (b - a) * t if isinstance(a, (int, float)) else tuple(x + (y - x) * t for x, y in zip(a, b))


def ease(t, a=0, b=1):
    """0 antes de a, 1 depois de b, com aceleração e freio."""
    t = max(0, min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t)


def volta(t, a, b):
    """Passa um pouco do ponto e assenta (antecipação ao contrário)."""
    t = max(0, min(1, (t - a) / (b - a))); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2
