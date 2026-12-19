// ERREAXP Anatomy · seleção de ossos por toque ou clique (Raycaster do Three.js).
import * as THREE from 'three';

export class Selecao {
  constructor(cena, aoSelecionar) {
    this.cena = cena; this.aoSelecionar = aoSelecionar;
    this.ray = new THREE.Raycaster();
    this.espelhado = false; this.ativa = true;
    const c = cena.canvas;
    let inicio = null;
    c.addEventListener('pointerdown', (e) => { inicio = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    c.addEventListener('pointerup', (e) => {
      if (!inicio || !this.ativa) return;
      const mov = Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y);
      const dt = performance.now() - inicio.t; inicio = null;
      if (mov > 8 || dt > 600) return;            // foi um arraste (girar o modelo), não um toque
      this.aoSelecionar(this.escolher(e.clientX, e.clientY));
    });
  }

  /** Devolve o id do osso sob o ponto da tela (ou null). Ossos pequenos ganham uma tolerância extra. */
  escolher(clientX, clientY) {
    const r = this.cena.canvas.getBoundingClientRect();
    let x = (clientX - r.left) / r.width;
    if (this.espelhado) x = 1 - x;
    const ndc = new THREE.Vector2(x * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.cena.camera);
    const alvos = Object.values(this.cena.ossos).map((o) => o.malha).filter((m) => m.visible);
    const hits = this.ray.intersectObjects(alvos, false);
    if (hits.length) return hits[0].object.userData.id;
    // tolerância: osso cujo centro projetado está a menos de 22 px do toque
    let melhor = null, dmin = 22;
    const px = x * r.width, py = clientY - r.top;
    for (const id of Object.keys(this.cena.ossos)) {
      const c = this.cena.centroOsso(id); if (!c) continue;
      const p = this.cena.projetar(c);
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < dmin) { dmin = d; melhor = id; }
    }
    return melhor;
  }
}
