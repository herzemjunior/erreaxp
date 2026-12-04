# ERREAXP · Anticorpo IgG v1.0.0 — pacote de inclusão

## Como publicar
Envie para o repositório **mantendo as pastas** (no GitHub: *Add file → Upload files*, arrastando o conteúdo desta pasta):

| Arquivo | O que faz |
|---|---|
| `modelos/anticorpo-igg/` | O novo objeto (pasta nova) |
| `data/catalogo.json` | Catálogo com `"hk"` e `"anticorpo-igg"` (nada mais foi alterado) |
| `assets/js/anotacoes.js`, `assets/js/visualizador.js`, `assets/js/dados.js`, `assets/css/erreaxp.css` | Atualização pequena e compatível do visualizador (v2.1): campos de analogia, mensagem principal, termos, pergunta, rótulo curto, modo inicial e legenda de cores |
| `index.html`, `VERSION`, `CHANGELOG.md`, `docs/ADICIONAR-OBJETO.md`, `data/schema/metadata.schema.json` | Número de versão e documentação |

Se preferir **não** atualizar o visualizador, envie só a pasta do objeto e o `catalogo.json`: o anticorpo funciona, mas os painéis mostram apenas título, resumo e explicação (sem analogia, mensagem, termos e pergunta), e o visualizador abre no modo Identificação.

Endereço após a publicação: `https://herzemjunior.github.io/erreaxp/viewer.html?id=anticorpo-igg`
O QR Code aparece no card do catálogo e no botão “QR Code” da página do objeto.

## O que foi entregue
- `model.glb` — versão molecular violeta (principal) · 3,6 MB · 140 mil triângulos
- `model-estrutural.glb` — mesmas geometria e coordenadas; pesadas violeta, leves azul-claro, CDRs dourado, dobradiça lilás, glicanos cinza-lilás · 3,3 MB
- `model-educacional.glb` — estrutural + números 1–5, linhas e rótulos Fab/Fc/Dobradiça em 3D (aparecem também no Scene Viewer e no Quick Look) · 3,5 MB
- `preview.webp` (1200×900, fundo grafite) · `anticorpo-igg-anotado.png` (3200×2400)
- `metadata.json` com 5 pontos informativos · `source.py` + `dados/1IGY.pdb` (reprodutível) · `referencias.md`

Dimensões em RA: 34,6 × 30,0 × 16,4 cm (L × A × P), base em y = 0.

## Relatório de testes

### Testado (Chrome sem interface, Linux, renderização por software; telas 1366×900 e 390×844 com toque)
| Verificação | Resultado |
|---|---|
| `source.py` executado do zero reproduz `model.glb` byte a byte e as mesmas coordenadas | ✅ |
| `validar_objeto.py` (HK e anticorpo-igg) | ✅ sem erros |
| Os 3 GLBs carregam no Model Viewer 4.0.0, sem erros no console | ✅ |
| Malha fechada, normais para fora, materiais PBR, cores em espaço linear | ✅ |
| Card no catálogo, pesquisa (“parátopo” → 1 resultado), filtro por categoria | ✅ |
| Abre no modo Exploração, sem marcações | ✅ |
| 5 pontos visíveis de frente (`data-visible`) e acompanhando a rotação | ✅ |
| Cada ponto abre o painel correto (título, subtítulo, explicação, analogia, mensagem, termos, pergunta) | ✅ |
| Versão Estrutural mantém os 5 pontos; versão Didática oculta os pontos HTML e os modos | ✅ |
| Objeto HK continua funcionando com o visualizador atualizado | ✅ |

### Ainda precisa de teste em celular real
| Item | Onde |
|---|---|
| Abrir a RA e posicionar o anticorpo (WebXR) | Galaxy S23 Ultra · Chrome |
| Pontos HTML dentro da sessão WebXR | Galaxy S23 Ultra · Chrome |
| Versão Didática no Scene Viewer | Android |
| AR Quick Look com USDZ gerado automaticamente | iPhone/iPad · Safari (as cores vêm dos materiais; o sombreamento por vértice pode não aparecer) |
| Desempenho com ~140 mil triângulos | Celulares de entrada |
| Leitura do QR Code impresso | Sala de aula |

A RA **não** foi testada fisicamente.
