# Referências

## Dados anatômicos e geometria
- **BodyParts3D** — Database Center for Life Science (DBCLS), Japão. Malhas dos ossos da mão direita (FMA23464 rádio, FMA23467 ulna, FMA24435–FMA24448 carpo e FMA23725 trapezoide, FMA24464–FMA24472 metacarpos, FMA24450–FMA24463 falanges), versão 3.0 com redução de 95 % dos polígonos.
  Obtidas do repositório GitHub *Kevin-Mattheus-Moerman/BodyParts3D* (conversão em STL dos arquivos OBJ originais).
  https://dbarchive.biosciencedbc.jp/en/bodyparts3d/
- Mitsuhashi, N. et al. BodyParts3D: 3D structure database for anatomical concepts. *Nucleic Acids Research*, 37 (Database issue): D782–D785, 2009.
- **Foundational Model of Anatomy (FMA)** — identificadores dos ossos usados pelo BodyParts3D.

## Conteúdo anatômico (textos de `ossos.json`)
- Federative International Programme for Anatomical Terminology (FIPAT). *Terminologia Anatomica*, 2. ed., 2019.
- OpenStax. *Anatomy and Physiology 2e*. Houston: OpenStax, 2022 — capítulo 8 (esqueleto apendicular: ossos do carpo, metacarpos e falanges).
- Standring, S. (ed.). *Gray's Anatomy: The Anatomical Basis of Clinical Practice*. Elsevier (seção do punho e da mão).
- Netter, F. H. *Atlas de Anatomia Humana*. Elsevier (pranchas dos ossos do punho e da mão).

## Rastreamento e métodos
- Google. MediaPipe Hand Landmarker — documentação: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker
- Zhang, F. et al. MediaPipe Hands: On-device Real-time Hand Tracking. arXiv:2006.10214, 2020.
- Casiez, G.; Roussel, N.; Vogel, D. 1€ Filter: a simple speed-based low-pass filter for noisy input in interactive systems. *Proceedings of CHI 2012*, p. 2527–2530.
- Three.js — https://threejs.org/

## Referências visuais consultadas (sem uso de código ou recursos)
- Sebastian Antes — Hands Anatomy (https://www.sebastianantes.at/projects/hands-anatomy)
- Richard Collinge — X-Ray Hand (https://richardcollinge.co.uk/demo-breakdowns/xray-hand)

## Distinção entre fontes
| Elemento | Origem |
|---|---|
| Forma de cada osso | Geometria derivada do BodyParts3D (malhas reais segmentadas), apenas suavizada e reorientada |
| Rádio e ulna | BodyParts3D, cortados nos 7 cm distais |
| Posição dos ossos na tela | **Estimativa** a partir dos 21 pontos do MediaPipe |
| Movimento do carpo | **Simplificação**: bloco rígido com a palma |
| Proporções individuais | Estimadas na calibração (comprimento relativo dos segmentos) |
| Cores do modo Didático e brilho do modo Raio X | Recursos visuais didáticos |
