#!/usr/bin/env python3
"""ERREAXP · validador de pacotes de objetos (somente biblioteca padrão do Python).

Uso, a partir da raiz do repositório:
    python ferramentas/validar_objeto.py            # valida todos os objetos do catálogo
    python ferramentas/validar_objeto.py mastocito  # valida um objeto

Verifica: metadata.json, arquivos referenciados, cabeçalho e geometria do GLB,
limites das coordenadas das anotações, tamanho dos arquivos e presença no catálogo.
"""
import json, re, struct, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MODELOS = RAIZ / "modelos"
CATALOGO = RAIZ / "data" / "catalogo.json"
REPRESENTACOES = {"realista", "esquematico", "simplificado", "ilustrativo", "fora_de_escala", "objeto_demonstrativo"}
VALIDACOES = {"validado", "pendente", "em_revisao", "nao_aplicavel"}


def ler_glb(caminho):
    """Lê o chunk JSON de um GLB e devolve (gltf, limites[min,max] ou None)."""
    dados = caminho.read_bytes()
    if len(dados) < 20:
        raise ValueError("arquivo muito pequeno")
    magia, versao, total = struct.unpack_from("<4sII", dados, 0)
    if magia != b"glTF":
        raise ValueError("não é um GLB (assinatura glTF ausente)")
    if versao != 2:
        raise ValueError(f"glTF versão {versao}; o esperado é 2")
    tam, tipo = struct.unpack_from("<I4s", dados, 12)
    if tipo != b"JSON":
        raise ValueError("primeiro bloco não é JSON")
    gltf = json.loads(dados[20:20 + tam])
    mins, maxs = [], []
    for malha in gltf.get("meshes", []):
        for prim in malha.get("primitives", []):
            idx = prim.get("attributes", {}).get("POSITION")
            if idx is None:
                continue
            acc = gltf["accessors"][idx]
            if "min" in acc and "max" in acc:
                mins.append(acc["min"]); maxs.append(acc["max"])
    # Aproximação: ignora transformações de nós (suficiente para alertas).
    lim = None
    if mins:
        lim = [[min(m[i] for m in mins) for i in range(3)], [max(m[i] for m in maxs) for i in range(3)]]
    return gltf, lim


def validar(id_, no_catalogo):
    erros, alertas = [], []
    pasta = MODELOS / id_
    meta_p = pasta / "metadata.json"
    if not meta_p.exists():
        return [f"{meta_p.relative_to(RAIZ)} não existe"], alertas
    try:
        m = json.loads(meta_p.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        return [f"metadata.json inválido: {e}"], alertas

    if m.get("id") != id_:
        erros.append(f'"id" ({m.get("id")}) difere do nome da pasta ({id_})')
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", id_):
        erros.append("o nome da pasta deve usar apenas letras minúsculas, números e hífens")
    for campo in ("nome", "categoria", "descricao", "arquivos", "tipo_representacao", "validacao"):
        if not m.get(campo):
            erros.append(f'campo obrigatório ausente: "{campo}"')
    if m.get("tipo_representacao") and m["tipo_representacao"] not in REPRESENTACOES:
        erros.append(f'tipo_representacao inválido: {m["tipo_representacao"]}')
    st = (m.get("validacao") or {}).get("status")
    if st and st not in VALIDACOES:
        erros.append(f"validacao.status inválido: {st}")
    if st == "validado" and not m["validacao"].get("revisor"):
        alertas.append('validacao.status = "validado" sem "revisor" informado')
    if len(m.get("descricao", "")) > 400:
        alertas.append("descrição longa demais para o card (máx. 400 caracteres)")

    arq = m.get("arquivos") or {}
    demo = bool(m.get("demonstracao"))
    if m.get("tipo") == "experiencia":
        # Experiência interativa: página própria (ex.: anatomy/mao/), sem GLB obrigatório nesta pasta.
        alvo = RAIZ / (m.get("url") or "")
        if not m.get("url") or not ((alvo / "index.html").exists() or alvo.is_file()):
            erros.append(f'experiência: endereço "{m.get("url")}" não encontrado no repositório')
        for chave, caminho in arq.items():
            if caminho and not (pasta / caminho).exists():
                erros.append(f'arquivos.{chave}: "{caminho}" não encontrado')
        if not no_catalogo:
            alertas.append('o objeto não está listado em data/catalogo.json (não aparecerá no catálogo)')
        print(f"   · experiência interativa → {m.get('url')}")
        return erros, alertas
    for chave, caminho in arq.items():
        if caminho and not (pasta / caminho).exists():
            erros.append(f'arquivos.{chave}: "{caminho}" não encontrado')
    if not demo and not arq.get("glb"):
        erros.append('arquivos.glb ausente (use "demonstracao": true para cards sem modelo)')
    if not arq.get("preview"):
        alertas.append("sem preview.webp — o card ficará sem imagem")

    variantes = m.get("variantes") or ([{"id": "principal", "glb": arq.get("glb")}] if arq.get("glb") else [])
    limites = {}
    for v in variantes:
        p = pasta / (v.get("glb") or "")
        if not v.get("glb") or not p.is_file():
            erros.append(f'variante "{v.get("id")}": GLB "{v.get("glb")}" não encontrado'); continue
        mb = p.stat().st_size / 1e6
        if mb > 15: erros.append(f"{p.name} tem {mb:.1f} MB (limite recomendado: 15 MB)")
        elif mb > 5: alertas.append(f"{p.name} tem {mb:.1f} MB — considere compressão Draco/Meshopt")
        try:
            gltf, lim = ler_glb(p)
        except Exception as e:
            erros.append(f"{p.name}: {e}"); continue
        if not gltf.get("meshes"):
            erros.append(f"{p.name} não contém malhas")
        tri = 0
        for malha in gltf.get("meshes", []):
            for prim in malha.get("primitives", []):
                if "indices" in prim:
                    tri += gltf["accessors"][prim["indices"]]["count"] // 3
        if tri > 500_000: alertas.append(f"{p.name}: ~{tri:,} triângulos — pode pesar em celulares")
        if lim:
            dims = [lim[1][i] - lim[0][i] for i in range(3)]
            if min(dims) < 1e-4 and len(gltf.get("meshes", [])) <= 1:
                erros.append(f"{p.name} parece plano (espessura ~0): o ERREAXP exige geometria 3D real")
            if max(dims) > 5: alertas.append(f"{p.name} mede {max(dims):.1f} m — confira a unidade (o GLB usa metros)")
            if max(dims) < 0.01: alertas.append(f"{p.name} mede {max(dims)*1000:.1f} mm — pequeno demais para RA")
            limites[v.get("id")] = lim
        print(f"   · {p.name}: {mb:.2f} MB, {tri:,} triângulos")

    ids_var = {v.get("id") for v in variantes}
    vistos = set()
    for a in m.get("anotacoes", []):
        nome = a.get("id", "?")
        if nome in vistos: erros.append(f'anotação duplicada: "{nome}"')
        vistos.add(nome)
        pos = a.get("posicao")
        if not (isinstance(pos, list) and len(pos) == 3 and all(isinstance(x, (int, float)) for x in pos)):
            erros.append(f'anotação "{nome}": "posicao" deve ser [x, y, z] em metros'); continue
        if "normal" in a and not (isinstance(a["normal"], list) and len(a["normal"]) == 3):
            erros.append(f'anotação "{nome}": "normal" deve ser [x, y, z]')
        alvo = a.get("variantes") or list(ids_var)
        for vid in alvo:
            if vid not in ids_var:
                erros.append(f'anotação "{nome}" cita variante inexistente "{vid}"'); continue
            lim = limites.get(vid)
            if lim:
                fora = any(pos[i] < lim[0][i] - 0.02 or pos[i] > lim[1][i] + 0.02 for i in range(3))
                if fora: alertas.append(f'anotação "{nome}" está fora dos limites do modelo "{vid}" — confira as coordenadas')
    if not no_catalogo:
        alertas.append('o objeto não está listado em data/catalogo.json (não aparecerá no catálogo)')
    return erros, alertas


def main():
    cat = json.loads(CATALOGO.read_text(encoding="utf-8"))
    ids_cat = [o if isinstance(o, str) else o["id"] for o in cat.get("objetos", [])]
    alvos = sys.argv[1:] or ids_cat
    falhou = False
    for id_ in alvos:
        print(f"▸ {id_}")
        erros, alertas = validar(id_, id_ in ids_cat)
        for e in erros: print(f"   ✗ {e}")
        for a in alertas: print(f"   ! {a}")
        if not erros: print("   ✓ pronto para publicação" + (" (com alertas)" if alertas else ""))
        falhou |= bool(erros)
    pastas = {p.name for p in MODELOS.iterdir() if p.is_dir() and not p.name.startswith("_")}
    for sobra in sorted(pastas - set(ids_cat)):
        print(f"! pasta modelos/{sobra} existe mas não está em data/catalogo.json")
    sys.exit(1 if falhou else 0)


if __name__ == "__main__":
    main()
