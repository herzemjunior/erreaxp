# Status de implementação e testes — v2.0.0

Legenda: ✅ testado · 🟡 implementado, depende de dispositivo real · ⬜ preparado para o futuro

## Testado (Chrome headless em Linux, renderização por software, viewports 1366×900 e 390×844 com toque)
| Item | Resultado |
|---|---|
| Catálogo carrega `catalogo.json` e `metadata.json`, sem baixar GLB | ✅ |
| Pesquisa (nome, categoria, descrição, nomes das estruturas) | ✅ “pedestal” → 1 resultado; “mastocito” → 0 |
| Filtros por categoria | ✅ ocultos automaticamente enquanto houver uma só categoria |
| QR Code gerado localmente e decodificado com OpenCV | ✅ aponta para `…/viewer.html?id=hk` |
| Janela do QR (PNG, compartilhar, copiar, imprimir) | ✅ abre; download/impressão não verificados em papel |
| Visualizador universal `viewer.html?id=hk` | ✅ modelo, poster, progresso, rotação, zoom |
| 5 hotspots (Signature) e 2 (Monograma) acompanhando a rotação | ✅ |
| Modos Exploração / Identificação / Aprendizagem | ✅ |
| Lista de estruturas → abre painel e gira a câmera | ✅ |
| Troca de variante (Signature ↔ Monograma) | ✅ |
| Identificador inexistente → mensagem amigável | ✅ |
| Guia de RA (6 passos, “Entendi, iniciar experiência”) | ✅ exibição |
| Navegador sem RA: botão vira “Abrir no celular” (abre QR) ou aviso no celular | ✅ |
| Ferramenta de miniatura gerou o `preview.webp` do HK | ✅ |
| `validar_objeto.py` sobre o HK | ✅ sem erros |
| `source.py` reproduz os GLBs | ✅ |

## Depende de validação em dispositivo real
| Item | Onde testar |
|---|---|
| Abertura da RA após o guia (WebXR) | 🟡 Galaxy S23 Ultra · Chrome |
| Hotspots visíveis dentro da sessão WebXR | 🟡 Galaxy S23 Ultra · Chrome |
| Scene Viewer como alternativa | 🟡 Android sem WebXR |
| AR Quick Look com USDZ gerado automaticamente | 🟡 iPhone/iPad · Safari |
| Escala, rotação e reposicionamento por gestos | 🟡 todos (recursos nativos do Model Viewer) |
| Leitura do QR impresso em sala | 🟡 impressão real |
| Compartilhamento com imagem (Web Share API) | 🟡 Android/iOS |
| Publicação no Netlify | 🟡 `netlify.toml` incluído, não publicado |

## Preparado para o futuro (não implementado)
⬜ animações · narração/áudio · modelos desmontáveis · cortes · transparência seletiva · comparações · questionários · trilhas e coleções — o campo `extensoes` do metadata e os módulos separados (`anotacoes.js`, `guia-ra.js`, `qr.js`) servem de ponto de encaixe.
