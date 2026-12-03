# Auditoria da versão 1 (BioAR / HK Signature)

Fonte: repositório `herzemjunior/erreaxp` (commit `da15d60`) — idêntico ao pacote `BioAR_HK_v1.zip`.

## Estrutura encontrada
| Arquivo | Conteúdo |
|---|---|
| `index.html` | Página única (3,5 KB) com Model Viewer 4.0.0 via CDN do Google |
| `HK_signature.glb` | 344 KB · 11 malhas · 28.832 triângulos · 27,8 × 30,1 × 25,3 cm |
| `HK_independente.glb` | 124 KB · 1 malha · 6.816 triângulos · 21,5 × 16,7 × 1,2 cm |
| `logo.webp` | Logotipo usado como fonte da vetorização |
| `build.py` | Script (OpenCV + Shapely + trimesh) que gera os dois GLBs |

## Mecanismo de RA
`<model-viewer ar ar-modes="webxr scene-viewer quick-look">` com botão próprio no slot `ar-button`. Sem USDZ: no iOS o Model Viewer gera o USDZ em tempo real. **Configuração preservada integralmente na v2** (mesma versão 4.0.0, mesmos modos, mesma câmera inicial `20deg 80deg`, exposição 1.1, sombra 1, ambiente neutro).

## Problemas e riscos identificados
1. Nome antigo “BioAR” no título e no cabeçalho.
2. Tudo em uma única página; cada novo objeto exigiria copiar o HTML.
3. “Vista frontal” usava `0deg 90deg`, diferente da câmera inicial (`20deg 80deg`) — a v2 redefine para a câmera declarada no metadata.
4. Sem imagem estática: qualquer listagem precisaria carregar GLBs.
5. Sem QR Code por objeto; o QR existente aponta para a raiz do site.
6. Sem tratamento para falha no carregamento da biblioteca do Model Viewer.
7. O botão de RA ficava oculto quando a RA não era suportada, sem orientar o usuário no computador.

## Verificações
- `build.py` foi executado novamente na v2 (como `modelos/hk/source.py`): reproduz os dois GLBs com a mesma geometria (mesmos limites e número de triângulos).
- O QR Code antigo (`https://herzemjunior.github.io/erreaxp/`) continua válido: agora abre o catálogo, onde o HK é o objeto em destaque.

A v1 foi preservada em `versoes/v1/` (acessível em `/erreaxp/versoes/v1/`), alterando apenas o texto “BioAR” para “ERREAXP v1 (arquivo)”.
