# Status de implementação e testes — v1.0.0

Ambiente de teste: Chrome sem interface (Linux, renderização por software), telas 1280×820 e 390×844 com toque.
Entradas: 8 fotografias reais de mãos (conjunto de testes público do MediaPipe) e uma câmera simulada do Chrome alimentada por uma dessas fotos.
**Nenhum teste foi feito em celular físico.**

## 1. Implementado
Câmera com autorização explícita · MediaPipe local (GPU com recuo para CPU) · lateralidade · face palmar/dorsal/lateral · filtro One Euro · calibração e recalibração · 29 ossos rígidos com pivôs e quaternions · limites articulares · alinhamento vídeo/cena com espelhamento · modos Raio X, Anatômico, Didático e Identificação · opacidade real ↔ modelo · Congelar (examinar imagem / explorar 3D / voltar ao vivo) · seleção por toque/clique + lista anatômica · painel com nome, grupo, localização, articulações, função, curiosidade e pergunta · aprendizagem gradual (grupos, nomes, articulações) · Desafio com 3 níveis, dicas, pontuação e resumo · modo 3D sem câmera (mão direita/esquerda) · troca frontal/traseira · encerramento da câmera · mensagens de erro e de orientação · integração ao catálogo com QR Code.

## 2. Testado (resultado observado)
| Teste | Resultado |
|---|---|
| MediaPipe carrega das cópias locais e detecta a mão nas fotos | ✅ 7 de 8 fotos (a não detectada tem a mão muito pequena no quadro) |
| Lateralidade em fotos de pessoas levantando a mão diante da câmera | ✅ correta nas 7 fotos com detecção (conferido visualmente) |
| Face da mão (palmar, palma voltada para a câmera) | ✅ 7/7 |
| Ossos sobre os dedos reais (pontos do MediaPipe desenhados para conferência) | ✅ pontas e articulações alinhadas após a calibração |
| Dedos flexionados (gesto “quatro” com polegar dobrado; gesto com dedos médio e anelar fechados) | ✅ |
| Câmera simulada: permissão, vídeo espelhado na frontal, rastreamento, desligar a câmera (0 trilhas ativas) | ✅ |
| Modos, legenda por grupo, opacidade | ✅ |
| Congelar → examinar → explorar 3D (girar arrastando) → voltar ao vivo | ✅ |
| Seleção de ossos (toque no centro projetado de vários ossos) e lista anatômica | ✅ |
| Desafio intermediário completo: erro, acerto, 8 perguntas, resumo | ✅ |
| Modo sem câmera no formato celular | ✅ |
| Catálogo: card, filtro “Anatomia”, QR Code decodificado, `viewer.html?id=anatomia-mao` redireciona | ✅ |
| Console sem erros de JavaScript | ✅ |

## 3. Parcialmente implementado
- Articulações: marcadores e siglas (MCF, IFP, IFD, CMC, IF, radiocarpal) no dedo médio, no polegar e no punho; sem painel próprio.
- Sesamoides: citados nos textos, sem geometria.
- Oclusão pelo contorno da mão (segmentação): não implementada.

## 4. Depende de validação física
- Taxa de quadros e aquecimento no Galaxy S23 Ultra (no teste sem GPU, o sistema ativou o modo de desempenho reduzido).
- Movimento contínuo ao vivo (abrir/fechar, girar, oposição do polegar) — testado apenas quadro a quadro com fotos.
- Câmera traseira em uso em dupla.
- Safari no iPhone (import maps e WebAssembly SIMD exigem iOS 16.4 ou superior).
- Iluminação real, fundos complexos e duas mãos na imagem (o módulo rastreia uma mão).
- Face dorsal e faces laterais: o cálculo está implementado, mas as fotos de teste mostravam só a palma.

## 5. Limitações conhecidas
Ver `README.md` (carpo como bloco, metacarpos rígidos, profundidade estimada, sem segmentação, sem medidas absolutas).
