# Anticorpo IgG — referências e origem dos dados

## Estrutura utilizada
| Campo | Valor |
|---|---|
| Código PDB | **1IGY** |
| Título | Structure of immunoglobulin (IgG1 intact antibody mAb 61.1.3) |
| Organismo | *Mus musculus* (camundongo, BALB/c) — anticorpo monoclonal contra fenobarbital |
| Método | Difração de raios X, resolução 3,2 Å |
| Composição | 2 cadeias leves kappa (A, C), 2 cadeias pesadas gama-1 (B, D) e N-glicanos ligados à Asn 314 de cada cadeia pesada (E, F) |
| Por que é adequada | É uma imunoglobulina **completa** (dois Fab + Fc + dobradiça), não um fragmento isolado |
| Artigo | Harris, L. J.; Skaletsky, E.; McPherson, A. *Crystallographic structure of an intact IgG1 monoclonal antibody.* J. Mol. Biol. 275:861 (1998). doi:10.1006/jmbi.1997.1508 |
| Arquivo incluído | `dados/1IGY.pdb` (cópia usada pelo `source.py`; obtida do conjunto de testes da biblioteca Biotite, que redistribui o arquivo do wwPDB) |

### Limitações
- **IgG1 de camundongo**, não humana. A organização em domínios (VH, VL, CH1, CL, dobradiça, CH2, CH3) é a mesma das IgG humanas, mas detalhes de sequência, subclasses e funções efetoras diferem.
- A molécula é **assimétrica**: os dois braços Fab têm ângulos diferentes em relação ao Fc. Isso reflete a flexibilidade real da dobradiça no cristal, não um erro do modelo.
- Resolução de 3,2 Å: posições de cadeias laterais têm incerteza; trechos desordenados podem faltar.
- Hidrogênios e moléculas de água não foram usados.
- As cores são **didáticas** (não são cores reais de proteínas).
- Escala: cerca de **23 milhões de vezes** (30 cm de altura no modelo ≈ 13 nm na molécula).

## Como a geometria foi produzida (`source.py`)
1. Leitura dos 10.252 átomos pesados (proteína + glicanos).
2. Classificação de cada átomo por cadeia e domínio. Os limites da dobradiça, do CH2 e do CH3 foram localizados pela sequência (`VPRDCGCKPCICT…`, `KTISKTKG|KPRAPQ…`), e as CDRs pela numeração do arquivo: L1 24–34, L2 50–56, L3 89–97 (Kabat); H1 26–35 (Chothia + Kabat), H2 50–65, H3 95–102.
3. Orientação: Fc para baixo, Fab para cima, plano do “Y” voltado para a frente (+Z), base em y = 0.
4. Superfície: soma de funções “blobby” (Blinn, 1982) com os raios de van der Waals dos átomos, extraída por *marching cubes* (Lorensen & Cline, 1987), simplificada para 140 mil triângulos por colapso de arestas com métrica quádrica.
5. Sombreamento de oclusão ambiente calculado por mapas de profundidade (96 direções) e gravado nas cores dos vértices.
6. Os 5 pontos informativos foram escolhidos **sobre vértices reais** da malha, dentro da região correta (CDR, domínio variável, CH2, CH3) e com teste de visibilidade pela frente.

## Fundamentação científica dos textos
- Murphy, K.; Weaver, C.; Berg, L. *Janeway's Immunobiology.* 10. ed. New York: W. W. Norton, 2022.
- Abbas, A. K.; Lichtman, A. H.; Pillai, S. *Imunologia celular e molecular.* Rio de Janeiro: Elsevier (consultar a edição mais recente).
- Vidarsson, G.; Dekkers, G.; Rispens, T. IgG subclasses and allotypes: from structure to effector functions. *Frontiers in Immunology*, 5:520, 2014. doi:10.3389/fimmu.2014.00520
- Kabat, E. A. et al. *Sequences of Proteins of Immunological Interest.* 5. ed. NIH Publication 91-3242, 1991.
- Chothia, C.; Lesk, A. M. Canonical structures for the hypervariable regions of immunoglobulins. *J. Mol. Biol.*, 196:901–917, 1987.

## Dados e métodos
- Berman, H. M. et al. The Protein Data Bank. *Nucleic Acids Research*, 28(1):235–242, 2000.
- RCSB PDB — entrada 1IGY: https://www.rcsb.org/structure/1IGY
- Blinn, J. F. A generalization of algebraic surface drawing. *ACM Transactions on Graphics*, 1(3):235–256, 1982.
- Lorensen, W. E.; Cline, H. E. Marching cubes: a high resolution 3D surface construction algorithm. *SIGGRAPH Computer Graphics*, 21(4):163–169, 1987.

## Alternativa para versões futuras
- **PDB 1HZH** — IgG1 **humana** intacta (anticorpo b12 anti-HIV), Saphire et al., *Science* 293:1155 (2001). Não foi usada porque o arquivo não estava acessível neste ambiente de produção; o `source.py` pode ser adaptado a ela trocando o arquivo e os limites de domínio.

## Itens para a revisão do especialista
- Conferir os limites de CDR e dobradiça adotados (numeração do próprio arquivo 1IGY).
- Conferir se o ponto 3 (framework de VL do Fab esquerdo) representa bem “região variável” para o público-alvo.
- Revisar os textos dos pontos 4 e 5 (funções efetoras e classes), considerando que o modelo é murino.
