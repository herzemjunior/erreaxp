#!/usr/bin/env python3
"""
ERREAXP · objeto "anticorpo-igg" — script-fonte reprodutível.

Gera, a partir da estrutura cristalográfica PDB 1IGY (IgG1 murina intacta,
Harris, Skaletsky & McPherson, J. Mol. Biol. 275:861, 1998):

  model.glb              versão molecular (violeta, sombreamento de oclusão)
  model-estrutural.glb   mesma geometria, cores por cadeia/região
  model-educacional.glb  estrutural + números 1–5, linhas e rótulos 3D
  build/hotspots.json    coordenadas e normais dos 5 pontos informativos
  build/regioes.json     resumo das regiões (diagnóstico)

Método
  1. Lê os átomos pesados das 4 cadeias proteicas e dos N-glicanos do Fc.
  2. Classifica cada átomo: cadeia leve (VL, CL), cadeia pesada (VH, CH1,
     dobradiça, CH2, CH3), CDRs (sítio de ligação) e glicanos.
  3. Orienta a molécula: Fc para baixo, os dois Fab para cima, plano do "Y"
     de frente para +Z. Base em y = 0. Escala: 30 cm de altura.
  4. Calcula uma superfície molecular gaussiana (densidade somada dos átomos
     com raios de van der Waals) e extrai a isossuperfície (marching cubes).
  5. Simplifica a malha preservando o contorno e colore cada vértice pelo
     átomo mais próximo; o sombreamento de cavidades vem do grau de
     "enterramento" local (número de átomos vizinhos).
  6. Escolhe os pontos informativos sobre vértices reais da superfície.

Dependências: numpy, scipy, scikit-image, trimesh, fast-simplification,
              shapely, matplotlib, mapbox-earcut.   Uso: python source.py
"""
from __future__ import annotations

import json
import math
import struct
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import trimesh
import fast_simplification
import os

AQUI = Path(__file__).resolve().parent
PDB = AQUI / "dados" / "1IGY.pdb"
BUILD = AQUI / "build"

# ----------------------------------------------------------------------------
# Parâmetros
# ----------------------------------------------------------------------------
ALTURA_M = 0.30          # altura final do objeto (m)
GRADE_A = float(os.environ.get("IGG_GRADE", 0.6))     # espaçamento da grade de densidade (Å)
RAIO_FATOR = float(os.environ.get("IGG_RAIO", 1.0))   # multiplicador dos raios de van der Waals
DUREZA = float(os.environ.get("IGG_B", 2.5))          # nitidez da fusão entre átomos (maior = esferas mais nítidas)
ISO = 1.0
FACES_ALVO = int(os.environ.get('IGG_FACES', 140_000))     # triângulos após simplificação
SUAVIZAR = 2             # iterações de suavização de Taubin após a simplificação
RAIO_VDW = {"C": 1.70, "N": 1.55, "O": 1.52, "S": 1.80, "P": 1.80}

# Domínios (numeração do arquivo PDB 1IGY; ver referencias.md)
LEVE = {"A", "C"}        # cadeias leves (kappa)
PESADA = {"B", "D"}      # cadeias pesadas (gama-1)
GLICANO = {"E", "F"}     # N-glicanos ligados à Asn 314 de B e D
PAR_FAB = {"A": "B", "C": "D"}
VL_FIM, VH_FIM = 107, 113
CDR_LEVE = [(24, 34), (50, 56), (89, 97)]     # L1, L2, L3 (Kabat)
CDR_PESADA = [(26, 35), (50, 65), (95, 102)]  # H1 (Chothia+Kabat), H2, H3

# Cores (sRGB 0–1)
VIOLETA = (0.64, 0.55, 0.92)
CORES = {
    "pesada": (0.58, 0.46, 0.90),     # violeta
    "leve": (0.55, 0.78, 0.95),       # azul-claro
    "cdr": (0.89, 0.74, 0.40),        # dourado discreto
    "dobradica": (0.80, 0.70, 0.97),  # lilás-claro
    "glicano": (0.66, 0.64, 0.72),    # cinza-lilás (açúcares do Fc)
}


# ----------------------------------------------------------------------------
# 1. Leitura e classificação
# ----------------------------------------------------------------------------
def ler_pdb(caminho: Path):
    atomos = []
    for l in caminho.read_text().splitlines():
        if l.startswith("ENDMDL"):
            break
        if not (l.startswith("ATOM") or l.startswith("HETATM")):
            continue
        cadeia = l[21]
        res = l[17:20].strip()
        if res == "HOH" or cadeia not in LEVE | PESADA | GLICANO:
            continue
        el = (l[76:78].strip() or l[12:14].strip()[0]).upper()
        if el == "H":
            continue
        num = int(l[22:26])
        ins = l[26].strip()
        atomos.append((cadeia, num, ins, res, el, float(l[30:38]), float(l[38:46]), float(l[46:54])))
    return atomos


def limites_pesada(atomos):
    """Localiza dobradiça, CH2 e CH3 pela sequência (independe da numeração)."""
    tres = {"ALA": "A", "ARG": "R", "ASN": "N", "ASP": "D", "CYS": "C", "GLN": "Q", "GLU": "E", "GLY": "G",
            "HIS": "H", "ILE": "I", "LEU": "L", "LYS": "K", "MET": "M", "PHE": "F", "PRO": "P", "SER": "S",
            "THR": "T", "TRP": "W", "TYR": "Y", "VAL": "V"}
    vistos, seq, nums = set(), [], []
    for c, n, i, r, *_ in atomos:
        if c == "B" and (n, i) not in vistos and r in tres:
            vistos.add((n, i)); seq.append(tres[r]); nums.append(n)
    s = "".join(seq)
    i_dob = s.index("VPRDCGCKPCICT")          # dobradiça superior/central da IgG1 murina
    i_ch2 = i_dob + len("VPRDCGCKPCICT")      # início do CH2 (VPEVSSVF...)
    i_ch3 = s.index("KTISKTKG") + len("KTISKTKG")  # CH3 começa em KPRAPQ...
    return nums[i_dob], nums[i_ch2], nums[i_ch3]


def classificar(atomos, dob_ini, ch2_ini, ch3_ini):
    regiao, cdr, fab = [], [], []
    for c, n, *_ in atomos:
        if c in GLICANO:
            regiao.append("glicano"); cdr.append(False); fab.append(None); continue
        if c in LEVE:
            regiao.append("VL" if n <= VL_FIM else "CL")
            cdr.append(any(a <= n <= b for a, b in CDR_LEVE))
            fab.append(c)
            continue
        dono = "A" if c == "B" else "C"
        if n <= VH_FIM:
            regiao.append("VH"); cdr.append(any(a <= n <= b for a, b in CDR_PESADA)); fab.append(dono)
        elif n < dob_ini:
            regiao.append("CH1"); cdr.append(False); fab.append(dono)
        elif n < ch2_ini:
            regiao.append("dobradica"); cdr.append(False); fab.append(None)
        elif n < ch3_ini:
            regiao.append("CH2"); cdr.append(False); fab.append(None)
        else:
            regiao.append("CH3"); cdr.append(False); fab.append(None)
    return np.array(regiao), np.array(cdr), np.array(fab, dtype=object)


# ----------------------------------------------------------------------------
# 2. Orientação
# ----------------------------------------------------------------------------
def orientar(xyz, regiao, fab):
    fab1 = xyz[fab == "A"].mean(0)
    fab2 = xyz[fab == "C"].mean(0)
    fc = xyz[np.isin(regiao, ["CH2", "CH3"])].mean(0)
    cima = (fab1 + fab2) / 2 - fc
    cima /= np.linalg.norm(cima)
    normal = np.cross(fab1 - fc, fab2 - fc)
    normal -= normal.dot(cima) * cima
    normal /= np.linalg.norm(normal)
    x = np.cross(cima, normal)
    R = np.vstack([x, cima, normal])          # linhas = novos eixos X, Y, Z
    centro = (fab1 + fab2 + fc) / 3
    p = (xyz - centro) @ R.T
    # O Fab da cadeia leve A fica à esquerda (x < 0) — escolha de convenção.
    if p[fab == "A", 0].mean() > 0:
        p[:, 0] *= -1; p[:, 2] *= -1          # rotação de 180° em torno de Y
    return p


# ----------------------------------------------------------------------------
# 3. Superfície gaussiana
# ----------------------------------------------------------------------------
def superficie(xyz, raios):
    # "Blobby" de Blinn: cada átomo contribui exp(-B (d²/r² - 1)); com isovalor 1 um átomo
    # isolado tem exatamente o raio r. Átomos vizinhos se fundem suavemente, como em
    # representações de preenchimento espacial (space-filling).
    rr = raios * RAIO_FATOR
    alcance = int(np.ceil(rr.max() * math.sqrt(1 + 9.0 / DUREZA) / GRADE_A))
    margem = (alcance + 2) * GRADE_A
    lo = xyz.min(0) - margem
    forma = np.ceil((xyz.max(0) + margem - lo) / GRADE_A).astype(int) + 1
    rho = np.zeros(forma, dtype=np.float32)
    o = np.arange(-alcance, alcance + 1)
    OX, OY, OZ = np.meshgrid(o, o, o, indexing="ij")
    off = np.stack([OX.ravel(), OY.ravel(), OZ.ravel()], 1)
    base = np.round((xyz - lo) / GRADE_A).astype(int)
    for ini in range(0, len(xyz), 400):
        b = base[ini:ini + 400]
        idx = b[:, None, :] + off[None, :, :]                      # (n, k, 3)
        pos = lo + idx * GRADE_A
        d2 = ((pos - xyz[ini:ini + 400, None, :]) ** 2).sum(-1)
        r2 = (rr[ini:ini + 400] ** 2)[:, None]
        val = np.exp(-DUREZA * (d2 / r2 - 1.0)).astype(np.float32)
        np.add.at(rho, (idx[..., 0].ravel(), idx[..., 1].ravel(), idx[..., 2].ravel()), val.ravel())
    v, f, _, _ = marching_cubes(rho, level=ISO, spacing=(GRADE_A,) * 3)
    v = v + lo
    malha = trimesh.Trimesh(v, f, process=True)
    # mantém apenas o maior componente (descarta bolhas internas isoladas)
    partes = malha.split(only_watertight=False)
    malha = max(partes, key=lambda m: len(m.faces))
    if malha.volume < 0:          # marching cubes devolve as faces voltadas para dentro
        malha.invert()
    return malha


def simplificar(malha, alvo):
    """Decimação por colapso de arestas com métrica quádrica (PyMeshLab), preservando
    contorno e normais; recorre ao fast-simplification se o PyMeshLab não estiver disponível."""
    try:
        import pymeshlab
        ms = pymeshlab.MeshSet()
        ms.add_mesh(pymeshlab.Mesh(malha.vertices, malha.faces))
        ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(alvo), qualitythr=0.6, preserveboundary=True,
                                                    preservenormal=True, preservetopology=True, optimalplacement=True,
                                                    planarquadric=True, autoclean=True)
        mm = ms.current_mesh()
        m = trimesh.Trimesh(mm.vertex_matrix(), mm.face_matrix(), process=True)
    except Exception:
        v, f = fast_simplification.simplify(malha.vertices.astype(np.float32), malha.faces.astype(np.int32),
                                            target_reduction=1 - alvo / len(malha.faces))
        m = trimesh.Trimesh(v, f, process=True)
    trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=SUAVIZAR)
    m.fix_normals()
    if m.volume < 0:
        m.invert()
    return m


def oclusao_ambiente(V, N, direcoes=96, res=0.0012):
    """Oclusão ambiente por mapas de profundidade: para cada direção da esfera, projeta os
    vértices num plano e guarda a maior profundidade por pixel. Um vértice "vê o céu" naquela
    direção se nada estiver à frente dele. A média ponderada pelo cosseno vira o sombreamento
    (fendas entre átomos e sulcos entre domínios ficam mais escuros)."""
    from scipy.ndimage import maximum_filter
    i = np.arange(direcoes) + 0.5
    phi = np.arccos(1 - 2 * i / direcoes)
    th = np.pi * (1 + 5 ** 0.5) * i
    D = np.stack([np.cos(th) * np.sin(phi), np.sin(th) * np.sin(phi), np.cos(phi)], 1)
    luz = np.zeros(len(V)); peso = np.zeros(len(V))
    for d in D:
        a = np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0]); a /= np.linalg.norm(a)
        b = np.cross(d, a)
        u, v, z = V @ a, V @ b, V @ d
        iu = ((u - u.min()) / res).astype(int); iv = ((v - v.min()) / res).astype(int)
        zb = np.full((iu.max() + 1, iv.max() + 1), -np.inf)
        np.maximum.at(zb, (iu, iv), z)
        zb = maximum_filter(zb, size=3)
        visivel = z >= zb[iu, iv] - 0.0025
        c = np.clip(N @ d, 0, None)
        luz += c * visivel; peso += c
    ao = luz / np.maximum(peso, 1e-9)
    ao = (ao - np.percentile(ao, 2)) / (np.percentile(ao, 99) - np.percentile(ao, 2))
    return 0.30 + 0.70 * np.clip(ao, 0, 1) ** 0.8


# ----------------------------------------------------------------------------
# 4. Escrita GLB (mínima, sem dependências; atributos compartilhados)
# ----------------------------------------------------------------------------
def linear(c):
    """sRGB (0–1) → linear."""
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


class GLB:
    def __init__(self):
        self.bin = bytearray()
        self.g = {"asset": {"version": "2.0", "generator": "ERREAXP source.py (anticorpo-igg)"},
                  "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [],
                  "materials": [], "accessors": [], "bufferViews": [], "buffers": []}

    def _view(self, dados: bytes, alvo=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        off = len(self.bin)
        self.bin += dados
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(dados)}
        if alvo:
            bv["target"] = alvo
        self.g["bufferViews"].append(bv)
        return len(self.g["bufferViews"]) - 1

    def _acc(self, arr, tipo, comp, alvo, normalizado=False, minmax=False):
        bv = self._view(arr.tobytes(), alvo)
        a = {"bufferView": bv, "componentType": comp, "count": int(arr.shape[0]), "type": tipo}
        if normalizado:
            a["normalized"] = True
        if minmax:
            a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        self.g["accessors"].append(a)
        return len(self.g["accessors"]) - 1

    def material(self, nome, cor, rug=0.62, metal=0.0, emissivo=None):
        # glTF armazena cores em espaço linear; as constantes deste script estão em sRGB.
        cor = [round(float(linear(c)), 4) for c in cor]
        m = {"name": nome, "pbrMetallicRoughness": {"baseColorFactor": [*cor, 1.0], "metallicFactor": metal, "roughnessFactor": rug}}
        if emissivo:
            m["emissiveFactor"] = list(emissivo)
        self.g["materials"].append(m)
        return len(self.g["materials"]) - 1

    def atributos(self, v, n, cor=None):
        at = {"POSITION": self._acc(np.ascontiguousarray(v, np.float32), "VEC3", 5126, 34962, minmax=True),
              "NORMAL": self._acc(np.ascontiguousarray(n, np.float32), "VEC3", 5126, 34962)}
        if cor is not None:
            cor = linear(np.asarray(cor, float))
            c = np.clip(np.round(cor * 255), 0, 255).astype(np.uint8)
            c = np.concatenate([c, np.full((len(c), 1), 255, np.uint8)], 1)
            at["COLOR_0"] = self._acc(c, "VEC4", 5121, 34962, normalizado=True)
        return at

    def primitiva(self, at, faces, mat):
        f = faces.astype(np.uint32 if faces.max() > 65535 else np.uint16).ravel()
        comp = 5125 if f.dtype == np.uint32 else 5123
        return {"attributes": at, "indices": self._acc(f, "SCALAR", comp, 34963), "material": mat}

    def malha(self, nome, prims):
        self.g["meshes"].append({"name": nome, "primitives": prims})
        self.g["nodes"].append({"name": nome, "mesh": len(self.g["meshes"]) - 1})
        self.g["scenes"][0]["nodes"].append(len(self.g["nodes"]) - 1)

    def salvar(self, caminho: Path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.g["buffers"] = [{"byteLength": len(self.bin)}]
        js = json.dumps(self.g, separators=(",", ":")).encode()
        js += b" " * ((4 - len(js) % 4) % 4)
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(caminho, "wb") as fh:
            fh.write(struct.pack("<4sII", b"glTF", 2, total))
            fh.write(struct.pack("<I4s", len(js), b"JSON")); fh.write(js)
            fh.write(struct.pack("<I4s", len(self.bin), b"BIN\x00")); fh.write(self.bin)


# ----------------------------------------------------------------------------
# 5. Elementos didáticos 3D (versão educacional)
# ----------------------------------------------------------------------------
def fonte():
    from matplotlib.font_manager import FontProperties
    for c in (AQUI / "dados" / "Manrope-700.ttf", Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")):
        if c.exists():
            return FontProperties(fname=str(c))
    return FontProperties(weight="bold")


def texto_3d(s, altura, espessura, centro, ancora="c"):
    """Texto extrudado (geometria real), voltado para +Z."""
    from matplotlib.textpath import TextPath
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    tp = TextPath((0, 0), s, size=1.0, prop=fonte())
    # Fontes TrueType: contornos externos e furos têm sentidos opostos. Usar o sentido
    # (área com sinal) evita apagar contornos sobrepostos, comuns em fontes variáveis.
    def area_sinal(p):
        x, y = p[:, 0], p[:, 1]
        return 0.5 * float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))
    aneis = [p for p in tp.to_polygons() if len(p) >= 3 and abs(area_sinal(p)) > 1e-6]
    sinal_ext = np.sign(area_sinal(max(aneis, key=lambda p: abs(area_sinal(p)))))
    externos = [Polygon(p).buffer(0) for p in aneis if np.sign(area_sinal(p)) == sinal_ext]
    furos = [Polygon(p).buffer(0) for p in aneis if np.sign(area_sinal(p)) != sinal_ext]
    forma = unary_union(externos)
    if furos:
        forma = forma.difference(unary_union(furos))
    forma = unary_union(forma)
    x0, y0, x1, y1 = forma.bounds
    k = altura / 0.73                                   # altura de maiúscula ~0,73 em
    geoms = forma.geoms if hasattr(forma, "geoms") else [forma]
    partes = [trimesh.creation.extrude_polygon(g, espessura / k) for g in geoms]
    m = trimesh.util.concatenate(partes)
    m.apply_scale(k)
    b = m.bounds
    dx = {"c": -(b[0][0] + b[1][0]) / 2, "e": -b[0][0], "d": -b[1][0]}[ancora]
    m.apply_translation([dx, -(b[0][1] + b[1][1]) / 2, 0])
    m.apply_translation(centro)
    return m


def cilindro_entre(a, b, raio):
    a, b = np.asarray(a), np.asarray(b)
    d = b - a
    L = np.linalg.norm(d)
    c = trimesh.creation.cylinder(radius=raio, height=L, sections=12)
    z = np.array([0, 0, 1.0])
    eixo = np.cross(z, d / L)
    if np.linalg.norm(eixo) > 1e-8:
        ang = math.acos(np.clip(z.dot(d / L), -1, 1))
        c.apply_transform(trimesh.transformations.rotation_matrix(ang, eixo))
    c.apply_translation((a + b) / 2)
    return c


# ----------------------------------------------------------------------------
# Programa principal
# ----------------------------------------------------------------------------
def main():
    BUILD.mkdir(exist_ok=True)
    atomos = ler_pdb(PDB)
    dob_ini, ch2_ini, ch3_ini = limites_pesada(atomos)
    xyz = np.array([a[5:8] for a in atomos])
    el = np.array([a[4] for a in atomos])
    raios = np.array([RAIO_VDW.get(e, 1.7) for e in el])
    regiao, cdr, fab = classificar(atomos, dob_ini, ch2_ini, ch3_ini)
    cadeia = np.array([a[0] for a in atomos])
    print(f"átomos: {len(atomos)}  dobradiça a partir de {dob_ini}, CH2 {ch2_ini}, CH3 {ch3_ini}")

    p = orientar(xyz, regiao, fab)
    malha = superficie(p, raios)
    print(f"isossuperfície: {len(malha.faces):,} triângulos")
    malha = simplificar(malha, FACES_ALVO)
    print(f"simplificada: {len(malha.faces):,} triângulos, {len(malha.vertices):,} vértices")

    # escala e posição: base em y = 0, centrado em x/z
    b = malha.bounds
    k = ALTURA_M / (b[1][1] - b[0][1])
    desloc = np.array([-(b[0][0] + b[1][0]) / 2, -b[0][1], -(b[0][2] + b[1][2]) / 2])
    V = (malha.vertices + desloc) * k
    N = malha.vertex_normals.copy()
    F = malha.faces
    P = (p + desloc) * k                                  # átomos no mesmo sistema
    arvore = cKDTree(P)

    # rótulo de cada vértice = átomo mais próximo
    _, ia = arvore.query(V)
    reg_v, cdr_v, fab_v, cad_v = regiao[ia], cdr[ia], fab[ia], cadeia[ia]
    ao = oclusao_ambiente(V, N)
    AO = np.repeat(ao[:, None], 3, 1)

    # categoria didática de cada face (maioria dos vértices)
    cat_v = np.where(cdr_v, "cdr", np.where(reg_v == "dobradica", "dobradica", np.where(reg_v == "glicano", "glicano",
                     np.where(np.isin(cad_v, list(LEVE)), "leve", "pesada"))))
    cat_f = []
    for f in F:
        c = cat_v[f]
        vals, cont = np.unique(c, return_counts=True)
        cat_f.append(vals[cont.argmax()])
    cat_f = np.array(cat_f)

    # --- pontos informativos -------------------------------------------------
    malha_m = trimesh.Trimesh(V, F, process=False)
    centro_fab = {f: P[fab == f].mean(0) for f in ("A", "C")}
    centro_dob = P[regiao == "dobradica"].mean(0)

    def visivel(i):
        o = V[i] + N[i] * 0.002
        hits = malha_m.ray.intersects_any([o], [[0, 0, 1.0]])
        return not hits[0]

    def escolher(mask, score, longe_de=(), dist_min=0.0, n=400):
        idx = np.where(mask & (N[:, 2] > 0.30))[0]
        idx = idx[np.argsort(-score[idx])]
        for i in idx[:n]:
            if any(np.linalg.norm(V[i] - q) < dist_min for q in longe_de):
                continue
            if visivel(i):
                return i
        raise RuntimeError("nenhum vértice visível para o ponto")

    def ponta(fid):
        eixo = centro_fab[fid] - centro_dob
        eixo /= np.linalg.norm(eixo)
        return (V - centro_dob) @ eixo

    esq = "A" if centro_fab["A"][0] < centro_fab["C"][0] else "C"
    dir_ = "C" if esq == "A" else "A"
    i1 = escolher(cdr_v & (fab_v == esq), ponta(esq) + 0.25 * N[:, 2] * 0.05)
    i2 = escolher(cdr_v & (fab_v == dir_), ponta(dir_) + 0.25 * N[:, 2] * 0.05)
    mask_v = (fab_v == esq) & np.isin(reg_v, ["VH", "VL"]) & ~cdr_v
    cv = P[(fab == esq) & np.isin(regiao, ["VH", "VL"])].mean(0)
    s3 = -np.linalg.norm((V - cv)[:, :2], axis=1) + 0.02 * N[:, 2]
    i3 = escolher(mask_v, s3, longe_de=[V[i1]], dist_min=0.07)
    m_ch2 = reg_v == "CH2"
    c2 = P[regiao == "CH2"].mean(0)
    s4 = -np.abs(V[:, 0] - c2[0]) * 0.6 + (V[:, 1] - c2[1]) * 0.5 + V[:, 2] * 1.5 + 0.02 * N[:, 2]
    i4 = escolher(m_ch2, s4)
    m_ch3 = reg_v == "CH3"
    c3 = P[regiao == "CH3"].mean(0)
    s5 = -np.linalg.norm((V - c3)[:, :2], axis=1) + 0.02 * N[:, 2]
    i5 = escolher(m_ch3, s5, longe_de=[V[i4]], dist_min=0.05)
    pontos = [i1, i2, i3, i4, i5]
    ids = ["antigeno", "bivalencia", "regiao-variavel", "fc-efetora", "classes"]
    hot = []
    for hid, i in zip(ids, pontos):
        hot.append({"id": hid, "posicao": [round(float(x), 4) for x in V[i]], "normal": [round(float(x), 3) for x in N[i]],
                    "regiao": str(reg_v[i]), "cadeia": str(cad_v[i]), "cdr": bool(cdr_v[i])})
    (BUILD / "hotspots.json").write_text(json.dumps(hot, indent=2, ensure_ascii=False))

    # --- regiões (diagnóstico / documentação) --------------------------------
    resumo = {"pdb": "1IGY", "atomos": int(len(atomos)), "faces": int(len(F)), "vertices": int(len(V)),
              "dimensoes_m": [round(float(x), 4) for x in (V.max(0) - V.min(0))],
              "escala_m_por_angstrom": round(float(k), 6),
              "ampliacao_aprox": f"{k / 1e-10:.2e}",
              "limites_pesada": {"dobradica": dob_ini, "CH2": ch2_ini, "CH3": ch3_ini},
              "faces_por_categoria": {c: int((cat_f == c).sum()) for c in np.unique(cat_f)},
              "centros": {"fab_esquerdo": V[fab_v == esq].mean(0).round(4).tolist(), "fab_direito": V[fab_v == dir_].mean(0).round(4).tolist(),
                          "dobradica": centro_dob.round(4).tolist(), "fc": P[np.isin(regiao, ['CH2', 'CH3'])].mean(0).round(4).tolist(),
                          "ch2": c2.round(4).tolist(), "ch3": c3.round(4).tolist()}}
    (BUILD / "regioes.json").write_text(json.dumps(resumo, indent=2, ensure_ascii=False))

    # --- 1) versão molecular -------------------------------------------------
    g = GLB()
    at = g.atributos(V, N, AO)
    g.malha("Anticorpo IgG (1IGY) - superficie molecular", [g.primitiva(at, F, g.material("Superficie molecular", VIOLETA, 0.5))])
    g.salvar(AQUI / "model.glb")

    # --- 2) versão estrutural ------------------------------------------------
    def estrutural(g):
        at = g.atributos(V, N, AO)
        nomes = {"pesada": "Cadeias pesadas", "leve": "Cadeias leves", "cdr": "Sitios de ligacao (CDRs)",
                 "dobradica": "Regiao de dobradica", "glicano": "N-glicanos do Fc"}
        prims = []
        for c in ("pesada", "leve", "cdr", "dobradica", "glicano"):
            sel = F[cat_f == c]
            if len(sel):
                prims.append(g.primitiva(at, sel, g.material(nomes[c], CORES[c], 0.55 if c != "cdr" else 0.45)))
        g.malha("Anticorpo IgG (1IGY) - cadeias e regioes", prims)

    g = GLB(); estrutural(g); g.salvar(AQUI / "model-estrutural.glb")

    # --- 3) versão educacional -----------------------------------------------
    g = GLB(); estrutural(g)
    mat_disco = g.material("Marcador", (0.17, 0.09, 0.33), 0.5)
    mat_branco = g.material("Texto e linhas", (0.97, 0.97, 1.0), 0.5, emissivo=(0.12, 0.12, 0.14))
    mat_placa = g.material("Placa de rotulo", (0.07, 0.06, 0.10), 0.7)

    # silhueta frontal (para posicionar marcadores fora da molécula)
    res = 0.002
    xy0 = V[:, :2].min(0) - 0.1
    tam = np.ceil((V[:, :2].max(0) + 0.1 - xy0) / res).astype(int)
    occ = np.zeros(tam, bool)
    ij = np.floor((V[:, :2] - xy0) / res).astype(int)
    occ[ij[:, 0], ij[:, 1]] = True
    from scipy.ndimage import binary_closing, binary_fill_holes, binary_dilation
    occ = binary_fill_holes(binary_closing(occ, iterations=4))
    occ_folga = binary_dilation(occ, iterations=int(0.004 / res))
    arvore_v = cKDTree(V[:, :2])

    def livre(xy, r):
        ii = np.floor((xy - xy0) / res).astype(int)
        rr = int(math.ceil(r / res))
        x0, y0 = ii - rr
        if x0 < 0 or y0 < 0 or ii[0] + rr >= tam[0] or ii[1] + rr >= tam[1]:
            return False
        return not occ_folga[x0:ii[0] + rr + 1, y0:ii[1] + rr + 1].any()

    prims_branco = []
    # rótulos de região
    fe, fd = V[fab_v == esq], V[fab_v == dir_]
    fcv = V[np.isin(reg_v, ["CH2", "CH3"])]
    dobv = V[reg_v == "dobradica"]
    rotulos = [
        ("Fab", np.array([fe[:, 0].min() - 0.012, fe[:, 1].mean() - 0.01]), "d", 0.017),
        ("Fab", np.array([fd[:, 0].max() + 0.012, fd[:, 1].mean() - 0.01]), "e", 0.017),
        ("Fc", np.array([fcv[:, 0].min() - 0.014, fcv[:, 1].mean()]), "d", 0.017),
        ("Dobradiça", np.array([dobv[:, 0].max() + 0.035, dobv[:, 1].mean()]), "e", 0.0105),
    ]
    zf = float(V[:, 2].max()) * 0.25
    placas = []
    for s, xy, anc, h in rotulos:
        tx = texto_3d(s, h, 0.0016, [xy[0], xy[1], zf + 0.002], anc)
        bb = tx.bounds
        placa = trimesh.creation.box(extents=[bb[1][0] - bb[0][0] + h * 0.9, h * 1.75, 0.0016])
        placa.apply_translation([(bb[0][0] + bb[1][0]) / 2, (bb[0][1] + bb[1][1]) / 2, zf])
        prims_branco.append(tx)
        placas.append(placa)
        # reserva a área do rótulo para que nenhum marcador numerado o cubra
        (x0p, y0p, _), (x1p, y1p, _) = placa.bounds
        i0 = np.floor((np.array([x0p, y0p]) - 0.006 - xy0) / res).astype(int)
        i1 = np.ceil((np.array([x1p, y1p]) + 0.006 - xy0) / res).astype(int)
        occ_folga[max(i0[0], 0):i1[0], max(i0[1], 0):i1[1]] = True
    # linha curta indicando a dobradiça
    alvo_dob = dobv[np.argmax(dobv[:, 2] - 2 * np.abs(dobv[:, 1] - dobv[:, 1].mean()))]
    ini = alvo_dob + np.array([0, 0, 0.002])
    fimd = np.array([dobv[:, 0].max() + 0.031, dobv[:, 1].mean(), zf + 0.002])
    prims_branco.append(cilindro_entre(ini, fimd, 0.0006))
    esf = trimesh.creation.icosphere(subdivisions=2, radius=0.0017); esf.apply_translation(ini)
    prims_branco.append(esf)

    preferida = {0: 150, 1: 45, 2: 100, 3: -20, 4: -10}      # graus no plano XY
    R_DISCO = 0.0115
    discos, prims_disco = [], []
    for n, i in enumerate(pontos):
        pt = V[i]
        melhor = None
        for d in np.arange(0.02, 0.14, 0.004):
            for dang in (0, 15, -15, 30, -30, 45, -45, 60, -60, 90, -90):
                a = math.radians(preferida[n] + dang)
                c = pt[:2] + d * np.array([math.cos(a), math.sin(a)])
                if c[1] > R_DISCO + 0.008 and livre(c, R_DISCO + 0.002) and all(np.linalg.norm(c - q) > 2.4 * R_DISCO for q in discos):
                    melhor = c; break
            if melhor is not None:
                break
        discos.append(melhor)
        viz_z = V[arvore_v.query_ball_point(melhor, 0.04), 2]
        zc = max(float(viz_z.max()) if len(viz_z) else pt[2], pt[2]) + 0.006
        centro = np.array([melhor[0], melhor[1], zc])
        disco = trimesh.creation.cylinder(radius=R_DISCO, height=0.003, sections=48)
        disco.apply_translation(centro)
        anel = trimesh.creation.annulus(r_min=R_DISCO * 0.86, r_max=R_DISCO, height=0.0036, sections=48)
        anel.apply_translation(centro + [0, 0, 0.0004])
        num = texto_3d(str(n + 1), 0.0115, 0.0012, centro + [0, 0, 0.0015])
        inicio = pt + N[i] * 0.0015
        dirl = centro - inicio
        fim = centro - dirl / np.linalg.norm(dirl) * R_DISCO
        linha = cilindro_entre(inicio, fim, 0.0007)
        ponta_esf = trimesh.creation.icosphere(subdivisions=2, radius=0.0019)
        ponta_esf.apply_translation(inicio)
        prims_disco.append(disco)
        prims_branco += [anel, num, linha, ponta_esf]

    def add(lista, mat, nome):
        m = trimesh.util.concatenate(lista)
        at = g.atributos(m.vertices, m.vertex_normals)
        g.malha(nome, [g.primitiva(at, m.faces, mat)])

    add(prims_disco, mat_disco, "Marcadores 1-5")
    add(placas, mat_placa, "Placas dos rotulos")
    add(prims_branco, mat_branco, "Numeros, linhas e rotulos")
    g.salvar(AQUI / "model-educacional.glb")

    for nome in ("model.glb", "model-estrutural.glb", "model-educacional.glb"):
        print(f"{nome}: {(AQUI / nome).stat().st_size / 1e6:.2f} MB")
    print(json.dumps(hot, ensure_ascii=False))


if __name__ == "__main__":
    main()
