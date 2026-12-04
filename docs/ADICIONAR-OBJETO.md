# Como adicionar um novo objeto ao ERREAXP

Nenhum HTML novo é necessário. Cada objeto é **uma pasta + uma linha no catálogo**.

## 1. Produza o pacote com IA
Use o prompt de [`PROMPT-IA.md`](PROMPT-IA.md). Você receberá uma pasta assim:

```
mastocito/
  model.glb              ← obrigatório
  metadata.json          ← obrigatório
  preview.webp           ← recomendado (1200×900, fundo transparente)
  source.py              ← script que gera o modelo
  model-educacional.glb  ← opcional (rótulos incorporados)
  model.usdz / model.stl ← opcionais
```

O nome da pasta é o identificador: minúsculas, números e hífens (`anticorpo-igg`).

## 2. Coloque a pasta em `modelos/`
`modelos/mastocito/…`

## 3. Acrescente o identificador em `data/catalogo.json`
```json
"objetos": [
  "hk",
  "mastocito"
]
```
A ordem da lista é a ordem dos cards. `"destaque"` define o objeto do topo da página inicial.

## 4. Valide (recomendado)
```bash
python ferramentas/validar_objeto.py mastocito
```
Aponta arquivos ausentes, GLB inválido ou “plano”, tamanho excessivo, coordenadas de anotações fora do modelo e campos obrigatórios.

## 5. Confira no navegador
Na pasta do repositório:
```bash
python -m http.server 8000
```
Abra `http://localhost:8000/viewer.html?id=mastocito`. (Abrir o `index.html` com duplo clique não funciona: navegadores bloqueiam a leitura de JSON por `file://`.)

## 6. Publique
Envie os arquivos ao GitHub (pelo site: *Add file → Upload files*, arrastando a pasta). O GitHub Pages atualiza em 1–2 minutos. O QR Code do objeto passa a funcionar imediatamente:
`https://herzemjunior.github.io/erreaxp/viewer.html?id=mastocito`

---

## Ferramentas no navegador

| Ferramenta | Endereço | Para quê |
|---|---|---|
| Imagem de apresentação | `ferramentas/miniatura.html?id=mastocito` | Gira o modelo e baixa `preview.webp` (1200×900, transparente). Também copia o ângulo de câmera para o `metadata.json`. |
| Captura de coordenadas | `viewer.html?id=mastocito&coordenadas=1` | Clique na superfície: gera e copia `posicao` e `normal` prontos para colar em `anotacoes`. |
| Folha de QR Codes | `ferramentas/qrcodes.html` | Todos os QR Codes do catálogo, prontos para imprimir. |

## Campos mais usados do `metadata.json`
Modelo comentado em [`modelos/_modelo/metadata.json`](../modelos/_modelo/metadata.json); esquema formal em [`data/schema/metadata.schema.json`](../data/schema/metadata.schema.json).

- **`tipo_representacao`**: `realista`, `esquematico`, `simplificado`, `ilustrativo`, `fora_de_escala`, `objeto_demonstrativo`. Aparece como selo no card e no visualizador.
- **`validacao.status`**: `pendente` exibe um aviso de “conteúdo sem validação por especialista”; troque para `validado` e preencha `revisor` e `data` após a revisão.
- **`anotacoes`**: cada item tem `id`, `nome`, `posicao` `[x,y,z]` em metros, `normal`, e os textos (`resumo`, `funcao`, `caracteristicas`, `explicacao`, `curiosidade`, `relacoes`, `relevancia`). O campo opcional `variantes: ["id"]` restringe o ponto a uma versão do modelo.
- **Campos pedagógicos opcionais das anotações (v2.1)**: `subtitulo`, `estrutura`, `rotulo` (texto curto do modo Identificação), `analogia`, `mensagem` (em destaque), `termos` (lista) e `pergunta` (“Para pensar”). `lado_rotulo: "esquerda"` evita rótulos sobrepostos.
- **`modo_inicial`**: `exploracao`, `identificacao` ou `aprendizagem`. **`legenda_cores`**: lista `{cor, nome}` exibida no painel lateral.
- **`variantes`**: versões alternáveis do mesmo objeto (ex.: limpa e didática). O `educacional_glb` é acrescentado automaticamente como variante “Versão didática”.
- **`camera.orbita`**: ângulo inicial, no formato do Model Viewer (`"20deg 80deg auto"`).
- **`demonstracao: true`**: card identificado como DEMONSTRAÇÃO, sem botões de 3D/RA — use apenas para itens planejados que ainda não têm modelo real.
- **`extensoes`**: espaço reservado para recursos futuros (áudio, animações, cortes, questionários, trilhas) sem quebrar o formato.

## Endereço dos QR Codes
É calculado automaticamente a partir de onde o site está hospedado (GitHub Pages ou Netlify). Para forçar um domínio — por exemplo, gerar QR Codes do endereço oficial enquanto testa localmente — preencha `site.url_publica` em `data/catalogo.json`:
```json
"site": { "url_publica": "https://herzemjunior.github.io/erreaxp/" }
```
