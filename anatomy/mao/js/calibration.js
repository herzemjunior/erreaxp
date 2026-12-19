// ERREAXP Anatomy · calibração das proporções da mão.
// Com a mão aberta, mede o comprimento relativo de cada segmento (em relação ao comprimento da palma)
// a partir das coordenadas 3D estimadas pelo MediaPipe. As proporções ficam fixas depois disso:
// a cada quadro muda só a escala global (distância da mão à câmera), nunca o comprimento de cada osso.

const QUADROS = 18;          // quadros válidos necessários
const LIMITE_MS = 12000;     // desiste e usa proporções-padrão depois disso

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const vetor = (a, b) => ({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });
const angulo = (u, v) => {
  const d = (u.x * v.x + u.y * v.y + u.z * v.z) / (Math.hypot(u.x, u.y, u.z) * Math.hypot(v.x, v.y, v.z) + 1e-9);
  return Math.acos(Math.max(-1, Math.min(1, d)));
};
const mediana = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

export class Calibracao {
  constructor(esqueleto) {
    this.esq = esqueleto;
    this.ref = esqueleto.landmarks_referencia;           // landmarks do modelo de referência
    this.palmaRef = Math.hypot(...this.ref[9]);
    this.segmentos = Object.entries(esqueleto.ossos).filter(([, o]) => o.cadeia).map(([id, o]) => ({ id, a: o.cadeia[1], b: o.cadeia[2] }));
    this.fatores = Object.fromEntries(this.segmentos.map((s) => [s.id, 1]));
    this.reiniciar();
  }

  reiniciar() { this.amostras = []; this.inicio = null; this.concluida = false; this.padrao = false; }

  /** Mão aberta: dedos aproximadamente retos. */
  static maoAberta(w) {
    for (const base of [5, 9, 13, 17]) {
      if (angulo(vetor(w[base], w[base + 1]), vetor(w[base + 1], w[base + 2])) > 0.6) return false;
      if (angulo(vetor(w[base + 1], w[base + 2]), vetor(w[base + 2], w[base + 3])) > 0.6) return false;
    }
    return true;
  }

  /** Recebe um quadro (landmarks 3D em metros). Devolve o progresso 0–1. */
  adicionar(mundo) {
    if (this.concluida) return 1;
    if (mundo && this.inicio === null) this.inicio = performance.now();   // conta a partir da 1ª mão vista
    if (this.inicio !== null && performance.now() - this.inicio > LIMITE_MS) { this._finalizar(true); return 1; }
    if (!mundo || !Calibracao.maoAberta(mundo)) return this.amostras.length / QUADROS;
    const palma = dist(mundo[0], mundo[9]);
    if (palma < 0.03) return this.amostras.length / QUADROS;
    this.amostras.push(this.segmentos.map((s) => dist(mundo[s.a], mundo[s.b]) / palma));
    if (this.amostras.length >= QUADROS) this._finalizar(false);
    return Math.min(1, this.amostras.length / QUADROS);
  }

  _finalizar(padrao) {
    this.concluida = true; this.padrao = padrao || this.amostras.length < 5;
    if (this.padrao) return;
    this.segmentos.forEach((s, i) => {
      const usuario = mediana(this.amostras.map((a) => a[i]));
      const refA = this.ref[s.a], refB = this.ref[s.b];
      const ref = Math.hypot(refA[0] - refB[0], refA[1] - refB[1], refA[2] - refB[2]) / this.palmaRef;
      // Limites anatômicos plausíveis: protege contra medições ruins.
      this.fatores[s.id] = Math.max(0.75, Math.min(1.35, usuario / ref));
    });
  }
}
