# Histórico de versões

## 2.1.0 — 2026-12-04
- Novo objeto: **Anticorpo IgG — Estrutura e função** (`modelos/anticorpo-igg/`), superfície molecular gerada da estrutura PDB 1IGY, com versões molecular, estrutural e didática e 5 pontos informativos.
- Painel de anotações aceita campos opcionais: subtítulo, identificação da estrutura, rótulo curto, analogia, mensagem principal, termos-chave e pergunta.
- `modo_inicial` e `legenda_cores` no metadata; rótulo de ponto à esquerda (`lado_rotulo`).
- Compatível com os objetos existentes (HK inalterado).

## 2.0.0 — 2026-12-02
- Novo nome e identidade visual: **ERREAXP** (substitui BioAR).
- Catálogo com cards, imagem estática, pesquisa, filtros por categoria e QR Code por objeto.
- Visualizador universal `viewer.html?id=…` alimentado por `metadata.json`.
- Pontos informativos (hotspots) com modos Exploração, Identificação e Aprendizagem.
- Guia de realidade aumentada em 6 passos com início explícito pelo usuário.
- QR Codes gerados no navegador: PNG, compartilhamento, cópia e impressão.
- Variantes de modelo por objeto (HK Signature e Monograma).
- HK migrado para `modelos/hk/`, com `source.py` reprodutível e `preview.webp`.
- Ferramentas: miniatura, folha de QR Codes, captura de coordenadas e validador.
- Documentação e prompt padronizado para produção por IA.
- Versão 1 preservada em `versoes/v1/`.

## 1.0.0
- Prova de conceito BioAR: monograma HK em GLB com RA validada no Galaxy S23 Ultra.
