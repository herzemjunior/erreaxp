#!/usr/bin/env python3
"""
ERREAXP Anatomy · Mão — constrói hand-right.glb, hand-left.glb e data/esqueleto.json
a partir das malhas de ossos do BodyParts3D (© DBCLS, CC BY-SA 2.1 JP / CC BY 4.0).

Para cada osso:
  * converte mm → m e o sistema do BodyParts3D para o "referencial da palma":
      origem  = punho (entre escafoide e semilunar, ligeiramente proximal)
      +Y      = do punho à cabeça do 3º metacarpo (distal)
      +X      = lado ulnar (mão direita) — na mão esquerda espelhada, lado radial
      +Z      = dorsal
  * define um pivô na extremidade proximal e eixos locais (Y ao longo do osso, Z dorsal),
    para que o osso possa girar como corpo rígido nas articulações.
  * rádio e ulna: mantém apenas os 7 cm distais (corte com tampa).
Saída: cada osso é um nó separado, com nome = identificador anatômico.
Uso: python construir_ossos.py <pasta_stl_bodyparts3d>
"""
import json, struct, sys, math
from pathlib import Path
import numpy as np
import trimesh

AQUI = Path(__file__).resolve().parent.parent          # anatomy/mao/
STL = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('stl')

OSSOS = [  # id, FMA, grupo
 ("carpal_scaphoid", "FMA24435", "carpo"), ("carpal_lunate", "FMA24437", "carpo"),
 ("carpal_triquetrum", "FMA24439", "carpo"), ("carpal_pisiform", "FMA24441", "carpo"),
 ("carpal_trapezium", "FMA24443", "carpo"), ("carpal_trapezoid", "FMA23725", "carpo"),
 ("carpal_capitate", "FMA24446", "carpo"), ("carpal_hamate", "FMA24448", "carpo"),
 ("metacarpal_01", "FMA24464", "metacarpo"), ("metacarpal_02", "FMA24466", "metacarpo"),
 ("metacarpal_03", "FMA24468", "metacarpo"), ("metacarpal_04", "FMA24470", "metacarpo"),
 ("metacarpal_05", "FMA24472", "metacarpo"),
 ("phalanx_proximal_thumb", "FMA24450", "falange_proximal"), ("phalanx_proximal_index", "FMA24451", "falange_proximal"),
 ("phalanx_proximal_middle", "FMA24452", "falange_proximal"), ("phalanx_proximal_ring", "FMA24453", "falange_proximal"),
 ("phalanx_proximal_little", "FMA24454", "falange_proximal"),
 ("phalanx_middle_index", "FMA24455", "falange_media"), ("phalanx_middle_middle", "FMA24456", "falange_media"),
 ("phalanx_middle_ring", "FMA24457", "falange_media"), ("phalanx_middle_little", "FMA24458", "falange_media"),
 ("phalanx_distal_thumb", "FMA24459", "falange_distal"), ("phalanx_distal_index", "FMA24460", "falange_distal"),
 ("phalanx_distal_middle", "FMA24461", "falange_distal"), ("phalanx_distal_ring", "FMA24462", "falange_distal"),
 ("phalanx_distal_little", "FMA24463", "falange_distal"),
 ("radius_distal", "FMA23464", "antebraco"), ("ulna_distal", "FMA23467", "antebraco"),
]
DEDOS = ["thumb", "index", "middle", "ring", "little"]
CADEIA = {  # osso: (pai, landmark inicial, landmark final) — landmarks do MediaPipe
 "metacarpal_01": (None, 1, 2), "phalanx_proximal_thumb": ("metacarpal_01", 2, 3), "phalanx_distal_thumb": ("phalanx_proximal_thumb", 3, 4),
 "phalanx_proximal_index": ("metacarpal_02", 5, 6), "phalanx_middle_index": ("phalanx_proximal_index", 6, 7), "phalanx_distal_index": ("phalanx_middle_index", 7, 8),
 "phalanx_proximal_middle": ("metacarpal_03", 9, 10), "phalanx_middle_middle": ("phalanx_proximal_middle", 10, 11), "phalanx_distal_middle": ("phalanx_middle_middle", 11, 12),
 "phalanx_proximal_ring": ("metacarpal_04", 13, 14), "phalanx_middle_ring": ("phalanx_proximal_ring", 14, 15), "phalanx_distal_ring": ("phalanx_middle_ring", 15, 16),
 "phalanx_proximal_little": ("metacarpal_05", 17, 18), "phalanx_middle_little": ("phalanx_proximal_little", 18, 19), "phalanx_distal_little": ("phalanx_middle_little", 19, 20),
}

def norm(v): v = np.asarray(v, float); return v / np.linalg.norm(v)

def carregar():
    M = {}
    for oid, fma, g in OSSOS:
        m = trimesh.load(STL / f"{fma}.stl")
        m.apply_scale(0.001)
        trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=4)   # suaviza facetas da redução de 95%
        M[oid] = m
    return M

def eixo_longo(m, ref_distal):
    """Eixo principal (PCA) orientado no sentido proximal→distal; devolve (eixo, p_prox, p_dist, comprimento)."""
    v = m.vertices; c = v.mean(0)
    w, U = np.linalg.eigh(np.cov((v - c).T)); a = U[:, -1]
    if a @ ref_distal < 0: a = -a
    t = (v - c) @ a
    return a, c + a * t.min(), c + a * t.max(), float(t.max() - t.min())

def main():
    M = carregar()
    cen = {k: m.vertices.mean(0) for k, m in M.items()}
    # direção distal aproximada (do carpo para os dedos)
    distal = norm(M["metacarpal_03"].vertices.mean(0) - cen["carpal_capitate"])
    eixos = {}
    for k, m in M.items():
        if k.startswith(("metacarpal", "phalanx")):
            ref = distal
            if "thumb" in k or k == "metacarpal_01":
                ref = norm(cen[k] - cen["carpal_trapezium"])
            eixos[k] = eixo_longo(m, ref)
    # referencial da palma (mesma definição usada no rastreamento)
    P = {}
    P[0] = (cen["carpal_scaphoid"] + cen["carpal_lunate"]) / 2 - distal * 0.006
    P[9] = eixos["metacarpal_03"][2]; P[5] = eixos["metacarpal_02"][2]
    P[13] = eixos["metacarpal_04"][2]; P[17] = eixos["metacarpal_05"][2]
    P[1] = eixos["metacarpal_01"][1]; P[2] = eixos["metacarpal_01"][2]
    P[3] = eixos["phalanx_proximal_thumb"][2]; P[4] = eixos["phalanx_distal_thumb"][2]
    for d, base in zip(DEDOS[1:], (5, 9, 13, 17)):
        P[base + 1] = eixos[f"phalanx_proximal_{d}"][2]; P[base + 2] = eixos[f"phalanx_middle_{d}"][2]; P[base + 3] = eixos[f"phalanx_distal_{d}"][2]
    Yp = norm(P[9] - P[0])
    radial = norm(P[5] - P[17])
    L = -radial                                          # mão direita: lateral local = ulnar
    Xp = norm(L - (L @ Yp) * Yp); Zp = np.cross(Xp, Yp)
    R = np.vstack([Xp, Yp, Zp])                           # mundo BP3D → palma
    para_palma = lambda p: (np.asarray(p) - P[0]) @ R.T
    # dorsal deve apontar para o lado oposto ao pisiforme (palmar)
    if para_palma(cen["carpal_pisiform"])[2] > para_palma(cen["carpal_lunate"])[2]:
        raise SystemExit("orientação dorsal invertida")
    rad_p = radial @ R.T; dors_p = np.array([0, 0, 1.0])

    ossos = {}
    for oid, fma, g in OSSOS:
        m = M[oid].copy(); m.vertices = para_palma(m.vertices)
        if oid in ("radius_distal", "ulna_distal"):
            topo = m.vertices[:, 1].max()
            m = m.slice_plane([0, topo - 0.07, 0], [0, 1, 0], cap=True)
        if oid in eixos:
            a, p0, p1, comp = eixos[oid]
            Y = norm(a @ R.T); o = para_palma(p0)
            if "thumb" in oid or oid == "metacarpal_01":
                z_ref = norm(rad_p * 0.75 + dors_p * 0.66)         # unha do polegar: dorsorradial
            else:
                z_ref = dors_p
            Z = norm(z_ref - (z_ref @ Y) * Y); X = np.cross(Y, Z)
            Rl = np.vstack([X, Y, Z])                            # palma → local
            verts = (m.vertices - o) @ Rl.T
        else:
            o = np.zeros(3); Rl = np.eye(3); verts = m.vertices.copy(); comp = None
        ossos[oid] = dict(grupo=g, fma=fma, origem=o, R=Rl, verts=verts, faces=m.faces, comp=comp)

    # folgas articulares (distância entre o fim do pai e o início do filho) no modelo de referência
    for oid, (pai, a, b) in CADEIA.items():
        if pai:
            fim_pai = ossos[pai]["origem"] + ossos[pai]["R"][1] * ossos[pai]["comp"]
            ossos[oid]["folga"] = float(np.linalg.norm(ossos[oid]["origem"] - fim_pai))
    Pp = {i: para_palma(p).round(5).tolist() for i, p in P.items()}

    def quat(Rl):            # matriz cujas linhas são os eixos locais → quaternion (x,y,z,w)
        Mx = Rl.T
        tr = np.trace(Mx)
        if tr > 0:
            s = math.sqrt(tr + 1) * 2; w = s / 4; x = (Mx[2, 1] - Mx[1, 2]) / s; y = (Mx[0, 2] - Mx[2, 0]) / s; z = (Mx[1, 0] - Mx[0, 1]) / s
        else:
            i = int(np.argmax(np.diag(Mx)))
            if i == 0:
                s = math.sqrt(1 + Mx[0, 0] - Mx[1, 1] - Mx[2, 2]) * 2; x = s / 4; y = (Mx[0, 1] + Mx[1, 0]) / s; z = (Mx[0, 2] + Mx[2, 0]) / s; w = (Mx[2, 1] - Mx[1, 2]) / s
            elif i == 1:
                s = math.sqrt(1 + Mx[1, 1] - Mx[0, 0] - Mx[2, 2]) * 2; y = s / 4; x = (Mx[0, 1] + Mx[1, 0]) / s; z = (Mx[1, 2] + Mx[2, 1]) / s; w = (Mx[0, 2] - Mx[2, 0]) / s
            else:
                s = math.sqrt(1 + Mx[2, 2] - Mx[0, 0] - Mx[1, 1]) * 2; z = s / 4; x = (Mx[0, 2] + Mx[2, 0]) / s; y = (Mx[1, 2] + Mx[2, 1]) / s; w = (Mx[1, 0] - Mx[0, 1]) / s
        q = np.array([x, y, z, w]); return (q / np.linalg.norm(q)).tolist()

    def gravar(espelhar, caminho):
        bin_ = bytearray(); acc, bvs, meshes, nodes = [], [], [], []
        def add(arr, tipo, comp, alvo, mm=False):
            while len(bin_) % 4: bin_.append(0)
            off = len(bin_); b = arr.tobytes(); bin_.extend(b)
            bvs.append({"buffer": 0, "byteOffset": off, "byteLength": len(b), "target": alvo})
            a = {"bufferView": len(bvs) - 1, "componentType": comp, "count": int(arr.shape[0]), "type": tipo}
            if mm: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
            acc.append(a); return len(acc) - 1
        S = np.diag([-1.0, 1, 1]) if espelhar else np.eye(3)
        for oid, o in ossos.items():
            v = o["verts"] @ S; f = o["faces"][:, ::-1] if espelhar else o["faces"]
            mm = trimesh.Trimesh(v, f, process=False)
            at = {"POSITION": add(v.astype(np.float32), "VEC3", 5126, 34962, True),
                  "NORMAL": add(mm.vertex_normals.astype(np.float32), "VEC3", 5126, 34962)}
            idx = add(f.astype(np.uint16 if f.max() < 65535 else np.uint32).ravel(), "SCALAR", 5123 if f.max() < 65535 else 5125, 34963)
            meshes.append({"name": oid, "primitives": [{"attributes": at, "indices": idx, "material": 0}]})
            Rl = S @ o["R"] @ S                     # espelhamento do referencial
            nodes.append({"name": oid, "mesh": len(meshes) - 1, "translation": (S @ o["origem"]).round(6).tolist(), "rotation": quat(Rl),
                          "extras": {"grupo": o["grupo"], "fma": o["fma"]}})
        g = {"asset": {"version": "2.0", "generator": "ERREAXP Anatomy construir_ossos.py",
                       "copyright": "Geometria: BodyParts3D, (c) Database Center for Life Science (DBCLS), CC BY-SA 2.1 JP / CC BY 4.0"},
             "scene": 0, "scenes": [{"nodes": [len(nodes)]}],
             "nodes": nodes + [{"name": "mao_" + ("esquerda" if espelhar else "direita"), "children": list(range(len(nodes)))}],
             "meshes": meshes, "materials": [{"name": "osso", "pbrMetallicRoughness": {"baseColorFactor": [0.78, 0.72, 0.6, 1], "metallicFactor": 0, "roughnessFactor": 0.7}}],
             "accessors": acc, "bufferViews": bvs, "buffers": [{"byteLength": len(bin_)}]}
        while len(bin_) % 4: bin_.append(0)
        g["buffers"][0]["byteLength"] = len(bin_)
        js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4)
        with open(caminho, "wb") as fh:
            fh.write(struct.pack("<4sII", b"glTF", 2, 28 + len(js) + len(bin_)))
            fh.write(struct.pack("<I4s", len(js), b"JSON")); fh.write(js)
            fh.write(struct.pack("<I4s", len(bin_), b"BIN\x00")); fh.write(bin_)

    gravar(False, AQUI / "assets" / "hand-right.glb")
    gravar(True, AQUI / "assets" / "hand-left.glb")
    esq = {"versao": 1, "unidade": "metro", "referencial": "palma (direita): +X ulnar, +Y distal, +Z dorsal; esquerda: X espelhado",
           "landmarks_referencia": Pp,
           "comprimento_palma": float(np.linalg.norm(np.array(Pp[9]))),
           "largura_palma": float(np.linalg.norm(np.array(Pp[5]) - np.array(Pp[17]))),
           "ossos": {oid: {"grupo": o["grupo"], "fma": o["fma"], "comprimento": o["comp"], "folga": o.get("folga", 0.0),
                           "cadeia": CADEIA.get(oid)} for oid, o in ossos.items()}}
    (AQUI / "data" / "esqueleto.json").write_text(json.dumps(esq, indent=1, ensure_ascii=False))
    tri = sum(len(o["faces"]) for o in ossos.values())
    print("ok", tri, "triângulos;", {k: round(v, 4) for k, v in [("palma", esq["comprimento_palma"]), ("largura", esq["largura_palma"])]})
    for k in ("metacarpal_03", "phalanx_proximal_index", "phalanx_distal_thumb"):
        print(k, round(ossos[k]["comp"], 4), ossos[k]["origem"].round(4), round(ossos[k].get("folga", 0), 4))

if __name__ == "__main__":
    main()
