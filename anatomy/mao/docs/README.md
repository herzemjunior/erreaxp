# ERREAXP Anatomy · Mão humana (v1.0.0)

Experiência web que usa a câmera para reconhecer a mão e sobrepor, em tempo real, os 27 ossos da mão e as extremidades distais do rádio e da ulna.
**Simulação anatômica baseada em rastreamento — não é uma radiografia real nem uma ferramenta de diagnóstico.**

Endereço: `https://herzemjunior.github.io/erreaxp/anatomy/mao/`

## Como funciona
1. **Rastreamento** — MediaPipe Hand Landmarker 0.10.35 (WebAssembly, no próprio aparelho) fornece 21 pontos da mão por quadro, a lateralidade (direita/esquerda) e coordenadas 3D estimadas. Nada é enviado a servidores.
2. **Suavização** — filtro One Euro em cada coordenada; histerese na lateralidade; o modelo desaparece gradualmente quando a mão é perdida (não mostra posições inventadas).
3. **Calibração** — com a mão aberta, mede o comprimento relativo de cada segmento (mediana de 18 quadros). Depois disso, as proporções ficam fixas; a cada quadro muda só a escala global (distância da mão à câmera).
4. **Articulação** — cada osso é um corpo rígido (sem deformação):
   - carpo, rádio, ulna e metacarpos 2–5 acompanham o referencial da palma (punho → 3º metacarpo; lado radial → ulnar);
   - polegar e dedos são cadeias articuladas com pivôs nas articulações, orientadas por quaternions a partir dos vetores entre os pontos;
   - limites articulares aproximados (flexão, extensão e desvio lateral) evitam posições anatomicamente impossíveis.
5. **Alinhamento** — câmera ortográfica do Three.js enquadrada exatamente na região do vídeo exibida (`object-fit: cover`), com o mesmo espelhamento da câmera frontal.
6. **Mão esquerda** — usa a mesma geometria, espelhada (imagem especular exata da mão direita).

## Limitações conhecidas
- Os 21 pontos não permitem reconstruir o movimento individual dos ossos do carpo: o carpo move-se como um bloco com a palma.
- Os metacarpos 2–5 são rígidos em relação à palma (a leve concavidade ao fechar a mão não é reproduzida).
- A profundidade (z) do MediaPipe é estimada; rotações fortes, mão de perfil e dedos sobrepostos reduzem a precisão.
- Não há recorte pelo contorno da mão (segmentação): no modo Raio X os ossos aparecem sobre a pele, sem oclusão pelos próprios dedos.
- Sem referência de escala conhecida, a aplicação não apresenta medidas absolutas.

## Estrutura
```
anatomy/mao/
  index.html                 interface
  css/styles.css
  js/app.js                  estados, interface, desafio, rótulos
  js/hand-tracking.js        MediaPipe + filtro One Euro
  js/calibration.js          proporções da mão
  js/anatomy-renderer.js     cena Three.js, materiais, pose dos ossos
  js/bone-selection.js       seleção por toque/clique (Raycaster)
  js/quiz.js                 Desafio Anatômico da Mão
  data/ossos.json            textos dos 29 ossos (pt-BR)
  data/esqueleto.json        comprimentos, cadeias e pontos de referência
  assets/hand-right.glb      29 ossos individualizados (nós com nome = identificador)
  assets/modelos/hand_landmarker.task   modelo do MediaPipe (sem modificações)
  libs/                      Three.js r160 e MediaPipe tasks-vision 0.10.35 (cópias locais)
  ferramentas/construir_ossos.py        gera o GLB e o esqueleto.json a partir do BodyParts3D
  docs/                      este arquivo, referências, licenças e testes
```

## Identificadores dos ossos
`carpal_scaphoid`, `carpal_lunate`, `carpal_triquetrum`, `carpal_pisiform`, `carpal_trapezium`, `carpal_trapezoid`, `carpal_capitate`, `carpal_hamate`, `metacarpal_01`–`metacarpal_05`, `phalanx_proximal_{thumb,index,middle,ring,little}`, `phalanx_middle_{index,middle,ring,little}`, `phalanx_distal_{thumb,index,middle,ring,little}`, `radius_distal`, `ulna_distal`.

## Camadas futuras
O GLB e o `ossos.json` usam identificadores estáveis; ligamentos, tendões, músculos, nervos e vasos podem entrar como novos arquivos GLB com os mesmos referenciais (palma e ossos), e novos grupos em `ossos.json`.

## Verificação com imagem (desenvolvedores)
`index.html?teste=_teste/foto.jpg` executa o mesmo pipeline sobre uma imagem local em vez da câmera (usado nos testes reproduzíveis; a pasta `_teste` não é publicada).
