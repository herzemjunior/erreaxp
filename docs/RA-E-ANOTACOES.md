# Informações dentro da realidade aumentada — análise e decisões

O mesmo botão “Ver em realidade aumentada” pode abrir **três motores diferentes**, escolhidos pelo Model Viewer na ordem `webxr → scene-viewer → quick-look`:

| Motor | Onde | Anotações HTML (hotspots) | Observação |
|---|---|---|---|
| **WebXR** (dentro do Chrome) | Android com ARCore (ex.: Galaxy S23 Ultra) | **Sim** — o Model Viewer mantém os hotspots sobre o objeto via DOM Overlay | Precisa de HTTPS. É o modo preferencial no Android. |
| **Scene Viewer** (app do Google) | Android sem WebXR | **Não** | Exibe apenas o GLB. |
| **AR Quick Look** (app da Apple) | iPhone/iPad | **Não** | Usa USDZ; o Model Viewer converte o GLB automaticamente quando não há `model.usdz`. |

Portanto: **uma anotação que funciona no navegador não aparece automaticamente em toda RA.**

## Estratégia adotada na v2.0 (em camadas)

1. **Hotspots HTML** na visualização 3D convencional — implementado, com os modos Exploração / Identificação / Aprendizagem.
2. **Os mesmos hotspots em WebXR** — já ativos sem código adicional; a página informa que eles não aparecem nos visualizadores nativos. *Depende de validação no S23 Ultra.*
3. **Versão didática com legendas incorporadas à geometria** (`model-educacional.glb`): texto 3D extrudado, setas e linhas indicadoras fazem parte do próprio modelo, logo aparecem em **todos** os motores, inclusive Quick Look. A arquitetura já suporta: basta declarar `arquivos.educacional_glb` e o visualizador cria a variante “Versão didática”. O prompt de IA pede essa versão como opcional.
4. **Variantes alternáveis** (limpa ↔ didática), sem tocar na RA que já funciona.

## Recomendações para legendas incorporadas
- Texto com no mínimo ~8 mm de altura para um objeto de 25 cm; espessura de 1–2 mm.
- Cor clara com contorno escuro (ou placa de fundo), material não metálico, para legibilidade sob qualquer luz.
- Rótulos voltados para +Z (frente). Em RA o aluno caminha ao redor; para objetos explorados por todos os lados, repita rótulos essenciais na parte de trás.
- Linhas indicadoras como cilindros finos (0,8–1 mm), não como linhas de 1 px (que somem em RA).

## O que não foi feito, de propósito
- Nenhuma sessão WebXR personalizada (Three.js próprio) substituindo o Model Viewer: duplicaria o que já funciona e perderia a compatibilidade com iOS.
- Nenhuma ativação automática da câmera: o guia sempre exige o toque em “Entendi, iniciar experiência”.
