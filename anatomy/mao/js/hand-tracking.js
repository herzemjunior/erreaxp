// ERREAXP Anatomy · rastreamento da mão (MediaPipe Hand Landmarker, processamento local).
// Nenhuma imagem sai do aparelho: o modelo roda no navegador via WebAssembly.
import { FilesetResolver, HandLandmarker } from '../libs/mediapipe/vision_bundle.mjs';

const AQUI = new URL('../', import.meta.url);
const WASM_LOCAL = new URL('libs/mediapipe/wasm/', AQUI).href;
// Aparelhos antigos sem WebAssembly SIMD usam a versão "nosimd" da mesma versão fixada, via CDN.
const WASM_CDN_NOSIMD = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm/';
const MODELO = new URL('assets/modelos/hand_landmarker.task', AQUI).href;

/** Filtro One Euro (Casiez, Roussel & Vogel, 2012): suaviza tremores sem atrasar movimentos rápidos. */
class UmEuro {
  constructor(minCorte = 1.2, beta = 6, dCorte = 1.0) { this.minCorte = minCorte; this.beta = beta; this.dCorte = dCorte; this.x = null; this.dx = 0; this.t = null; }
  static alfa(corte, dt) { const tau = 1 / (2 * Math.PI * corte); return 1 / (1 + tau / dt); }
  filtrar(x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    const dt = Math.max((t - this.t) / 1000, 1e-3); this.t = t;
    const dx = (x - this.x) / dt;
    this.dx += UmEuro.alfa(this.dCorte, dt) * (dx - this.dx);
    const corte = this.minCorte + this.beta * Math.abs(this.dx);
    this.x += UmEuro.alfa(corte, dt) * (x - this.x);
    return this.x;
  }
  reiniciar() { this.x = null; }
}

export class Rastreador {
  constructor() {
    this.detector = null; this.delegado = null;
    this.filtros = Array.from({ length: 63 }, () => new UmEuro());
    this.ultimoT = -1; this.ultimaMao = null;
  }

  async iniciar(aoProgresso = () => {}) {
    aoProgresso('Carregando o modelo de rastreamento…');
    let simd = true;
    try { simd = await FilesetResolver.isSimdSupported(); } catch { /* assume SIMD */ }
    const fileset = simd
      ? { wasmLoaderPath: WASM_LOCAL + 'vision_wasm_internal.js', wasmBinaryPath: WASM_LOCAL + 'vision_wasm_internal.wasm' }
      : { wasmLoaderPath: WASM_CDN_NOSIMD + 'vision_wasm_nosimd_internal.js', wasmBinaryPath: WASM_CDN_NOSIMD + 'vision_wasm_nosimd_internal.wasm' };
    const opcoes = (delegate) => ({
      baseOptions: { modelAssetPath: MODELO, delegate },
      runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    try {
      this.detector = await HandLandmarker.createFromOptions(fileset, opcoes('GPU'));
      this.delegado = 'GPU';
    } catch (e) {
      console.warn('[Anatomy] GPU indisponível para o MediaPipe, usando CPU:', e);
      this.detector = await HandLandmarker.createFromOptions(fileset, opcoes('CPU'));
      this.delegado = 'CPU';
    }
    return this.delegado;
  }

  /**
   * Processa um quadro. `espelhada` indica se a imagem exibida é espelhada (câmera frontal);
   * o MediaPipe recebe sempre o quadro original.
   * Devolve null se não houver mão.
   */
  detectar(fonte, t) {
    if (!this.detector) return null;
    if (t <= this.ultimoT) t = this.ultimoT + 1;
    this.ultimoT = t;
    const r = this.detector.detectForVideo(fonte, t);
    if (!r.landmarks?.length) { this.filtros.forEach((f) => f.reiniciar()); this.ultimaMao = null; return null; }
    const bruto = r.landmarks[0];
    const cat = r.handedness?.[0]?.[0] || r.handednesses?.[0]?.[0];
    // O quadro enviado é o original da câmera (sem espelhamento). Verificado com fotos reais
    // (mão levantada diante da câmera): nesse caso o rótulo do MediaPipe já corresponde à mão anatômica.
    // O espelhamento da câmera frontal é aplicado só na exibição (CSS), por isso não altera a lateralidade.
    const rotulo = cat?.categoryName === 'Left' ? 'esquerda' : 'direita';
    // Histerese: evita que a lateralidade "pisque" por oscilações de confiança.
    if (this.ultimaMao && this.ultimaMao !== rotulo && (cat?.score ?? 0) < 0.85) {
      return this._montar(bruto, r.worldLandmarks?.[0], this.ultimaMao, cat?.score ?? 0, t);
    }
    this.ultimaMao = rotulo;
    return this._montar(bruto, r.worldLandmarks?.[0], rotulo, cat?.score ?? 0, t);
  }

  _montar(bruto, mundo, mao, score, t) {
    const suave = bruto.map((p, i) => ({
      x: this.filtros[i * 3].filtrar(p.x, t),
      y: this.filtros[i * 3 + 1].filtrar(p.y, t),
      z: this.filtros[i * 3 + 2].filtrar(p.z, t),
    }));
    const fora = bruto.some((p) => p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02);
    return { pontos: suave, bruto, mundo, mao, score, fora };
  }

  reiniciar() { this.filtros.forEach((f) => f.reiniciar()); this.ultimaMao = null; }
  fechar() { try { this.detector?.close(); } catch { /* */ } this.detector = null; }
}
