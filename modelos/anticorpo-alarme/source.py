#!/usr/bin/env python3
"""
ERREAXP · objeto "anticorpo-alarme" — protótipo de realidade aumentada ANIMADA.

Cena esquemática (fora de escala): um anticorpo IgG estilizado se aproxima de uma
bactéria, as porções Fab se ligam a dois epítopos e a porção Fc passa a emitir
"ondas de alerta" (metáfora visual) até que duas células de defesa se aproximam.

Tudo é geometria 3D real + animação glTF 2.0 (translação, rotação e escala de nós),
reproduzida pelo Model Viewer, inclusive em realidade aumentada (WebXR).

Saída: model.glb.   Dependências: numpy, trimesh.   Uso: python source.py
"""
import json, math, struct
from pathlib import Path
import numpy as np
import trimesh

AQUI = Path(__file__).resolve().parent
DUR = 10.0          # duração do ciclo (s)
FPS = 30

def linear(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

# ---------------------------------------------------------------- escrita glTF
class GLB:
    def __init__(self):
        self.bin = bytearray()
        self.g = {"asset": {"version": "2.0", "generator": "ERREAXP anticorpo-alarme"}, "scene": 0,
                  "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "materials": [],
                  "accessors": [], "bufferViews": [], "buffers": [], "animations": []}
    def _acc(self, arr, tipo, comp, alvo=None, minmax=False):
        while len(self.bin) % 4: self.bin.append(0)
        off = len(self.bin); dados = arr.tobytes(); self.bin += dados
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(dados)}
        if alvo: bv["target"] = alvo
        self.g["bufferViews"].append(bv)
        a = {"bufferView": len(self.g["bufferViews"]) - 1, "componentType": comp, "count": int(arr.shape[0]), "type": tipo}
        if minmax: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        self.g["accessors"].append(a); return len(self.g["accessors"]) - 1
    def material(self, nome, cor, rug=0.55, metal=0.0, emissivo=None, alfa=None):
        m = {"name": nome, "pbrMetallicRoughness": {"baseColorFactor": [*map(float, linear(cor)), alfa or 1.0],
             "metallicFactor": metal, "roughnessFactor": rug}}
        if emissivo: m["emissiveFactor"] = [*map(float, linear(emissivo))]
        if alfa: m["alphaMode"] = "BLEND"; m["doubleSided"] = True
        self.g["materials"].append(m); return len(self.g["materials"]) - 1
    def malha(self, nome, m, mat):
        at = {"POSITION": self._acc(np.ascontiguousarray(m.vertices, np.float32), "VEC3", 5126, 34962, True),
              "NORMAL": self._acc(np.ascontiguousarray(m.vertex_normals, np.float32), "VEC3", 5126, 34962)}
        idx = self._acc(m.faces.astype(np.uint32).ravel(), "SCALAR", 5125, 34963)
        self.g["meshes"].append({"name": nome, "primitives": [{"attributes": at, "indices": idx, "material": mat}]})
        return len(self.g["meshes"]) - 1
    def no(self, nome, malha=None, t=None, r=None, s=None, pai=None):
        n = {"name": nome}
        if malha is not None: n["mesh"] = malha
        if t is not None: n["translation"] = [float(x) for x in t]
        if r is not None: n["rotation"] = [float(x) for x in r]
        if s is not None: n["scale"] = [float(x) for x in s]
        self.g["nodes"].append(n); i = len(self.g["nodes"]) - 1
        if pai is None: self.g["scenes"][0]["nodes"].append(i)
        else: self.g["nodes"][pai].setdefault("children", []).append(i)
        return i
    def animacao(self, nome, canais):
        """canais: lista de (no, caminho, funcao(t) -> valores)."""
        t = np.linspace(0, DUR, int(DUR * FPS) + 1).astype(np.float32)
        ent = self._acc(t, "SCALAR", 5126)
        self.g["accessors"][ent]["min"] = [0.0]; self.g["accessors"][ent]["max"] = [DUR]
        amostras, chs = [], []
        for no, caminho, f in canais:
            v = np.array([f(float(x)) for x in t], np.float32)
            sai = self._acc(v, "VEC4" if caminho == "rotation" else "VEC3", 5126)
            amostras.append({"input": ent, "output": sai, "interpolation": "LINEAR"})
            chs.append({"sampler": len(amostras) - 1, "target": {"node": no, "path": caminho}})
        self.g["animations"].append({"name": nome, "samplers": amostras, "channels": chs})
    def salvar(self, p):
        while len(self.bin) % 4: self.bin.append(0)
        self.g["buffers"] = [{"byteLength": len(self.bin)}]
        js = json.dumps(self.g, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4)
        with open(p, "wb") as fh:
            fh.write(struct.pack("<4sII", b"glTF", 2, 28 + len(js) + len(self.bin)))
            fh.write(struct.pack("<I4s", len(js), b"JSON")); fh.write(js)
            fh.write(struct.pack("<I4s", len(self.bin), b"BIN\x00")); fh.write(self.bin)

# ---------------------------------------------------------------- utilidades
def suave(x):                      # rampa 0→1 com início e fim suaves
    x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)
def entre(t, a, b): return suave((t - a) / (b - a))
def quat_z(a): return [0.0, 0.0, math.sin(a / 2), math.cos(a / 2)]
def capsula(a, b, r, secoes=24):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a; L = float(np.linalg.norm(d))
    c = trimesh.creation.capsule(height=L, radius=r, count=[secoes, secoes])
    c.apply_translation([0, 0, L / 2])          # base em z=0, topo em z=L
    z = np.array([0, 0, 1.0]); u = d / L; eixo = np.cross(z, u)
    if np.linalg.norm(eixo) > 1e-9:
        c.apply_transform(trimesh.transformations.rotation_matrix(math.acos(np.clip(z @ u, -1, 1)), eixo))
    elif u[2] < 0:
        c.apply_transform(trimesh.transformations.rotation_matrix(math.pi, [1, 0, 0]))
    c.apply_translation(a); return c
def esfera(c, r, sub=3):
    s = trimesh.creation.icosphere(subdivisions=sub, radius=r); s.apply_translation(c); return s
def celula(r, semente):
    rng = np.random.default_rng(semente)
    s = trimesh.creation.icosphere(subdivisions=4, radius=r)
    n = s.vertex_normals
    # superfície irregular: soma de ondas suaves (aspecto de célula com pseudópodes)
    k = rng.normal(size=(6, 3)); fase = rng.uniform(0, 6.28, 6)
    desl = sum(0.035 * np.sin(s.vertices @ k[i] * (6 / r) + fase[i]) for i in range(6))
    s.vertices = s.vertices + n * (desl[:, None] * r)
    return s

# ---------------------------------------------------------------- cena
def main():
    g = GLB()
    M = {
        "pesada": g.material("Cadeias pesadas", (0.58, 0.46, 0.90)),
        "leve": g.material("Cadeias leves", (0.55, 0.78, 0.95)),
        "cdr": g.material("Sitios de ligacao (Fab)", (0.95, 0.78, 0.35), 0.4),
        "dob": g.material("Dobradica", (0.82, 0.72, 0.98)),
        "bac": g.material("Bacteria", (0.93, 0.58, 0.44), 0.6),
        "epi": g.material("Epitopos", (0.86, 0.26, 0.38), 0.45),
        "onda": g.material("Ondas de alerta (metafora)", (0.56, 0.90, 0.84), 0.3, emissivo=(0.35, 0.75, 0.68), alfa=0.55),
        "farol": g.material("Sinal da porcao Fc", (0.75, 1.0, 0.95), 0.3, emissivo=(0.45, 0.95, 0.85)),
        "cel": g.material("Celulas de defesa", (0.93, 0.91, 0.86), 0.7),
        "nucleo": g.material("Nucleo", (0.55, 0.48, 0.72), 0.6),
    }
    # bactéria (bastonete deitado sobre a superfície): raio 6 cm, 26 cm de comprimento
    R_BAC = 0.06
    bac = capsula([-0.07, R_BAC, 0], [0.07, R_BAC, 0], R_BAC, 48)
    g.no("Bacteria", g.malha("Bacteria", bac, M["bac"]))
    epis = []
    for i, x in enumerate((-0.05, 0.05)):
        e = esfera([0, 0, 0], 0.011)
        epis.append(g.no(f"Epitopo {i+1}", g.malha(f"Epitopo {i+1}", e, M["epi"]), t=[x, 2 * R_BAC + 0.004, 0]))
    # outros epítopos espalhados (não ligados), para mostrar que a bactéria tem muitos
    for i, (x, a) in enumerate([(-0.09, 2.2), (0.0, 1.0), (0.095, 0.7), (-0.02, -1.0), (0.06, 2.6)]):
        p = [x, R_BAC + R_BAC * math.sin(a), R_BAC * math.cos(a)]
        g.no(f"Epitopo livre {i+1}", g.malha(f"Epitopo livre {i+1}", esfera(p, 0.009), M["epi"]))

    # anticorpo — origem na dobradiça; pontas dos Fab em (±0.05, -0.055)
    Y_LIGADO = 2 * R_BAC + 0.004 + 0.011 + 0.0085 + 0.055 - 0.004   # pontas encostam nos epítopos
    # Pose de repouso = pose final da animação: o enquadramento e a RA usam a caixa dessa pose.
    raiz = g.no("Anticorpo IgG (esquematico)", t=[0, Y_LIGADO, 0])
    fc = trimesh.util.concatenate([capsula([-0.008, 0.008, 0], [-0.008, 0.07, 0], 0.011),
                                   capsula([0.008, 0.008, 0], [0.008, 0.07, 0], 0.011)])
    g.no("Fc", g.malha("Fc", fc, M["pesada"]), pai=raiz)
    g.no("Dobradica", g.malha("Dobradica", esfera([0, 0.002, 0], 0.012), M["dob"]), pai=raiz)
    PONTA = np.array([0.05, -0.055, 0.0])
    fabs = []
    for lado in (-1, 1):
        ponta = PONTA * [lado, 1, 1]
        u = ponta / np.linalg.norm(ponta)
        perp = np.array([-u[1], u[0], 0]) * lado          # para fora do Y
        pesada = capsula([0, 0, 0], ponta, 0.0115)
        leve = capsula(ponta * 0.35 + perp * 0.017, ponta * 0.92 + perp * 0.014, 0.0095)
        cdr = trimesh.util.concatenate([esfera(ponta + u * 0.006, 0.0085), esfera(ponta * 0.95 + perp * 0.014 + u * 0.005, 0.0075)])
        pivo = g.no(f"Fab {'esquerdo' if lado < 0 else 'direito'}", pai=raiz)
        g.no("Cadeia pesada (Fab)", g.malha("Cadeia pesada Fab", pesada, M["pesada"]), pai=pivo)
        g.no("Cadeia leve", g.malha("Cadeia leve", leve, M["leve"]), pai=pivo)
        g.no("Sitio de ligacao", g.malha("Sitio de ligacao", cdr, M["cdr"]), pai=pivo)
        fabs.append((pivo, lado))
    farol = g.no("Sinal Fc", g.malha("Sinal Fc", esfera([0, 0, 0], 0.009), M["farol"]), t=[0, 0.085, 0], pai=raiz)
    ondas = []
    for i in range(3):
        tor = trimesh.creation.torus(major_radius=0.02, minor_radius=0.0022, major_sections=64, minor_sections=12)
        tor.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))   # anel horizontal
        ondas.append(g.no(f"Onda {i+1}", g.malha(f"Onda {i+1}", tor, M["onda"]), t=[0, 0.085, 0], s=[0, 0, 0], pai=raiz))

    # duas células de defesa esquemáticas (fagócitos)
    cels = []
    for i, lado in enumerate((-1, 1)):
        c = celula(0.045, 7 + i)
        n = esfera([0.012 * lado, 0.006, 0.01], 0.018)
        no = g.no(f"Celula de defesa {i+1}", t=[0.135 * lado, 0.27, 0.02])
        g.no("Membrana", g.malha(f"Celula {i+1}", c, M["cel"]), pai=no)
        g.no("Nucleo", g.malha(f"Nucleo {i+1}", n, M["nucleo"]), pai=no)
        cels.append((no, lado))

    # ------------------------------------------------------------ animação
    def raiz_t(t):
        k = entre(t, 0.0, 2.4)
        return [0.10 * (1 - k), Y_LIGADO + 0.22 * (1 - k), 0.0]
    def raiz_r(t):
        return quat_z(0.45 * (1 - entre(t, 0.2, 2.4)))
    canais = [(raiz, "translation", raiz_t), (raiz, "rotation", raiz_r)]
    for pivo, lado in fabs:                    # braços "fechados" que se abrem ao encaixar
        canais.append((pivo, "rotation", lambda t, l=lado: quat_z(-l * 0.32 * (1 - entre(t, 1.4, 2.5)))))
    for e in epis:                              # epítopos pulsam no momento da ligação
        def pe(t):
            x = (t - 2.45) / 0.6
            s = 1 + 0.55 * math.sin(math.pi * x) if 0 <= x <= 1 else 1.0
            return [s, s, s]
        canais.append((e, "scale", pe))
    def farol_s(t):                             # sinal da Fc "liga" após a ligação e pisca
        if t < 3.0: return [0.0, 0.0, 0.0]
        a = entre(t, 3.0, 3.3)
        s = a * (1 + 0.35 * (0.5 + 0.5 * math.sin((t - 3.0) * 2 * math.pi / 0.6)))
        return [s, s, s]
    canais.append((farol, "scale", farol_s))
    PER, VIDA = 0.6, 1.8
    for i, o in enumerate(ondas):               # ondas que se expandem como um radar
        def os_(t, i=i):
            if t < 3.2 or t > DUR - 0.3: return [0.0, 0.0, 0.0]
            fase = (t - 3.2 - i * PER) % (3 * PER)
            if t - 3.2 < i * PER or fase > VIDA: return [0.0, 0.0, 0.0]
            k = fase / VIDA
            s = 0.6 + 5.4 * k
            return [s, 1.0 + 1.5 * k, s]
        canais.append((o, "scale", os_))
    for no, lado in cels:                       # células atraídas: surgem longe e se aproximam
        ini = np.array([0.48 * lado, 0.30, -0.30]); fim = np.array([0.135 * lado, 0.27, 0.02])
        def ct(t, ini=ini, fim=fim):
            k = entre(t, 4.6, 8.2)
            p = ini + (fim - ini) * k
            p[1] += 0.012 * math.sin(t * 3.1)   # leve flutuação
            return list(p)
        def cs(t, lado=lado):
            a = entre(t, 4.3, 4.9) * (1 - entre(t, DUR - 0.35, DUR))
            w = 1 + 0.05 * math.sin(t * 4 + lado)
            return [a * w, a / w, a * w]
        canais += [(no, "translation", ct), (no, "scale", cs)]
    g.animacao("Reconhecimento e alerta", canais)
    g.salvar(AQUI / "model.glb")
    print(f"model.glb: {(AQUI / 'model.glb').stat().st_size / 1e3:.0f} kB, {len(canais)} canais de animação")

if __name__ == "__main__":
    main()
