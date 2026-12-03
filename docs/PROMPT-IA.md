# Prompt padronizado para produzir objetos ERREAXP com IA

Copie o bloco abaixo e envie a qualquer IA capaz de executar código (Claude, ChatGPT com análise de dados etc.). Preencha os campos entre `«»`. Anexe imagens de referência quando houver.

---

```text
Você vai produzir um objeto tridimensional para o ERREAXP, uma plataforma estática
de experiências 3D e realidade aumentada (Google Model Viewer: WebXR, Scene Viewer,
AR Quick Look). Siga rigorosamente esta especificação.

## Objeto
- Identificador (pasta): «mastocito»   (minúsculas, números e hífens)
- Nome: «Mastócito»
- Categoria: «Imunologia»
- Tipo de representação: «esquematico»  (realista | esquematico | simplificado |
  ilustrativo | fora_de_escala | objeto_demonstrativo)
- Público e objetivo didático: «estudantes de graduação; reconhecer as estruturas
  envolvidas na degranulação»
- Estruturas a identificar: «núcleo; membrana plasmática; grânulos de histamina;
  receptores FcεRI; IgE ligada ao receptor»
- Tamanho desejado em RA: «cerca de 25 cm de diâmetro» (fora de escala, se biológico)
- Referências visuais: «imagens anexadas / descrição»

## Regras de geometria
1. Geometria 3D REAL (malhas fechadas com volume). Proibido: imagens ou fotos
   aplicadas sobre planos, sprites, billboards.
2. Unidade: metros. Eixo Y para cima, frente voltada para +Z.
   A base do objeto fica em y = 0 (assim ele "pousa" na superfície em RA).
   Centralize em x = 0 e z = 0.
3. Leveza para celulares: idealmente < 3 MB e < 150 mil triângulos por GLB
   (máximo absoluto: 15 MB). Evite texturas maiores que 2048 px.
4. Materiais PBR (glTF metallic-roughness), com cores e nomes de material legíveis.
   Nomeie cada nó/malha com o nome da estrutura (ex.: "Núcleo", "Grânulo 01").
5. Estruturas internas devem ser visíveis: use corte, transparência moderada
   (alphaMode BLEND) ou explosão controlada — e informe qual foi usada.
6. Produza um script-fonte reprodutível (Python com trimesh/numpy/shapely ou
   script do Blender) que gere o GLB do zero. Execute-o e entregue o resultado.

## Regras científicas
7. Não invente estruturas para melhorar a estética. Proporções, localização e
   terminologia devem seguir a literatura. Quando simplificar ou sair de escala,
   declare isso em "tipo_representacao" e "observacao_escala".
8. Cite de 2 a 5 referências confiáveis (livros-texto, artigos, bases oficiais).
9. Marque "validacao.status": "pendente". A publicação definitiva depende de
   revisão humana especializada.

## Anotações (pontos informativos)
10. Para cada estrutura, calcule um ponto SOBRE a superfície visível da malha
    (lançando um raio contra a geometria) e a normal da face nesse ponto.
    Informe "posicao": [x, y, z] e "normal": [x, y, z] em metros, no mesmo
    sistema do GLB. Confira se cada ponto está dentro dos limites do modelo.
11. Textos curtos, didáticos e em português do Brasil:
    resumo (1 frase), funcao, caracteristicas, explicacao (2–4 frases),
    curiosidade, relacoes, relevancia (clínica ou biológica, quando pertinente).

## Opcional, quando viável
12. model-educacional.glb: versão com rótulos 3D (texto extrudado), setas e
    linhas indicadoras incorporadas à geometria — aparece também em Scene Viewer
    e AR Quick Look, onde anotações HTML não existem.
13. model.usdz (iOS), model.stl (impressão 3D, em milímetros).

## Entrega
Uma pasta «identificador»/ compactada em .zip contendo:
- model.glb               (obrigatório)
- metadata.json           (obrigatório, formato abaixo)
- preview.webp            (1200×900, fundo transparente; se você não puder
                           renderizar, omita — eu gero no navegador)
- source.py ou source.blend (script-fonte)
- model-educacional.glb, model.usdz, model.stl (opcionais)

metadata.json (preencha todos os campos aplicáveis; use null para arquivos ausentes):
{
  "schema": "erreaxp/objeto@1",
  "id": "...", "nome": "...", "subtitulo": "...", "categoria": "...",
  "descricao": "até 2 frases para o card",
  "tags": [], "tipo_representacao": "...", "observacao_escala": "...",
  "versao": "1.0.0", "autor": "Prof. Herzem Junior",
  "producao": "ferramenta de IA e método", "data": "AAAA-MM",
  "arquivos": { "glb": "model.glb", "preview": "preview.webp", "usdz": null,
                "stl": null, "educacional_glb": null, "fonte": "source.py" },
  "dimensoes_m": { "largura": 0, "altura": 0, "profundidade": 0 },
  "camera": { "orbita": "0deg 75deg auto", "alvo": "auto auto auto",
              "campo_visao": "auto", "rotacao_automatica": true },
  "iluminacao": { "ambiente": "neutral", "exposicao": 1, "sombra": 1, "suavidade_sombra": 1 },
  "ra": { "modos": "webxr scene-viewer quick-look", "escala": "auto", "posicionamento": "floor" },
  "pedagogia": { "resumo": "...", "objetivos": ["..."], "publico": "..." },
  "anotacoes": [ { "id": "nucleo", "nome": "Núcleo", "posicao": [0,0,0], "normal": [0,0,1],
                   "resumo": "...", "funcao": "...", "caracteristicas": "...",
                   "explicacao": "...", "curiosidade": "...", "relacoes": "...",
                   "relevancia": "..." } ],
  "referencias": [ { "texto": "Autor. Título. Editora, ano.", "url": "..." } ],
  "validacao": { "status": "pendente", "revisor": "", "data": "", "observacao": "" }
}

Ao final, informe: dimensões reais (bounding box), número de triângulos, tamanho
dos arquivos, simplificações adotadas e quaisquer dúvidas científicas que exijam
revisão do especialista.
```

---

## Refinamentos rápidos (mensagens de continuação)

- “Aumente os grânulos em 20% e reduza o número para 40, mantendo o restante.”
- “A membrana está opaca demais; use 35% de opacidade e mantenha o núcleo sólido.”
- “Recalcule as coordenadas das anotações depois da alteração.”
- “Gere a versão `model-educacional.glb` com rótulos 3D para as cinco estruturas.”
