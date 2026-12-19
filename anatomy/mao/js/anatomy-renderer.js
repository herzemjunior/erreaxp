// ERREAXP Anatomy · cena 3D: carrega os ossos (GLB), aplica os materiais de cada modo e posiciona
// cada osso como corpo rígido a partir dos 21 pontos do MediaPipe.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const RIGIDOS_METACARPOS = ['metacarpal_02', 'metacarpal_03', 'metacarpal_04', 'metacarpal_05'];
// Limites articulares aproximados (graus): [flexão mín (extensão), flexão máx, desvio lateral máx]
const LIMITES = {
  phalanx_proximal: [-40, 100, 30], phalanx_middle: [-15, 115, 10], phalanx_distal: [-30, 95, 10],
  phalanx_proximal_thumb: [-30, 80, 25], phalanx_distal_thumb: [-35, 95, 15],
};
const RAD = Math.PI / 180;

const XRAY_VERT = `
varying vec3 vN; varying vec3 vV;
void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const XRAY_FRAG = `
uniform vec3 uCor; uniform vec3 uCorDestaque; uniform float uDestaque; uniform float uOpacidade; uniform float uOrto;
varying vec3 vN; varying vec3 vV;
void main(){
  vec3 n = normalize(vN); vec3 v = uOrto > 0.5 ? vec3(0.0,0.0,1.0) : normalize(vV);
  float borda = 1.0 - abs(dot(n, v));
  float a = (0.14 + 0.86 * pow(borda, 1.6)) * uOpacidade;
  gl_FragColor = vec4(mix(uCor, uCorDestaque, uDestaque), a);
}`;

export class CenaAnatomica {
  constructor(canvas, dados, esqueleto) {
    this.canvas = canvas; this.dados = dados; this.esq = esqueleto;
    this.info = Object.fromEntries(dados.ossos.map((o) => [o.id, o]));
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.cena = new THREE.Scene();
    this.raiz = new THREE.Group(); this.raiz.name = 'mao';
    this.cena.add(this.raiz);
    this.orto = new THREE.OrthographicCamera(0, 1, 0, -1, 0.1, 40000);
    this.orto.position.set(0, 0, 20000);
    this.persp = new THREE.PerspectiveCamera(35, 1, 0.001, 100);
    this.camera = this.orto;
    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x2a2a35, 1.1));
    this.luz = new THREE.DirectionalLight(0xffffff, 1.6); this.luz.position.set(0.3, 0.6, 1); this.cena.add(this.luz);
    this.modo = 'raiox'; this.opacidade = 0.85; this.visibilidade = 1;
    this.destaque = null; this.grupoDestaque = null; this.flashes = new Map();
    this.ossos = {}; this.fatores = {}; this.mao = 'direita'; this.k = null;
    this.controles = null; this.explorando = false;
  }

  async carregar(url) {
    const gltf = await new GLTFLoader().loadAsync(url);
    const grupo = gltf.scene.getObjectByName('mao_direita') || gltf.scene;
    const malhas = [];
    grupo.traverse((o) => { if (o.isMesh) malhas.push(o); });
    for (const m of malhas) {
      const id = m.name || m.parent.name;
      const no = m.parent && m.parent.name === id ? m.parent : m;   // nó com a transformação
      const pos = no.position.clone(), quat = no.quaternion.clone();
      const malha = new THREE.Mesh(m.geometry, null);
      malha.name = id; malha.userData.id = id;
      malha.geometry.computeBoundingSphere();
      const e = this.esq.ossos[id];
      const grupoId = this.info[id]?.grupo || e?.grupo;
      const corDid = new THREE.Color(this.dados.grupos[grupoId]?.cor || '#ffffff');
      const mats = {
        raiox: new THREE.ShaderMaterial({
          vertexShader: XRAY_VERT, fragmentShader: XRAY_FRAG, transparent: true, depthWrite: false,
          blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          uniforms: { uCor: { value: new THREE.Color(0.72, 0.86, 1.0) }, uCorDestaque: { value: new THREE.Color(0.55, 1.0, 0.85) },
                      uDestaque: { value: 0 }, uOpacidade: { value: 1 }, uOrto: { value: 1 } },
        }),
        anatomico: new THREE.MeshStandardMaterial({ color: 0xe8dcc3, roughness: 0.62, metalness: 0, transparent: true, side: THREE.DoubleSide }),
        didatico: new THREE.MeshStandardMaterial({ color: corDid, roughness: 0.55, metalness: 0, transparent: true, side: THREE.DoubleSide }),
      };
      malha.material = mats.raiox;
      this.raiz.add(malha);
      this.ossos[id] = { malha, mats, base: { pos, quat }, grupo: grupoId, comp: e?.comprimento || 0, folga: e?.folga || 0, cadeia: e?.cadeia || null };
    }
    this.aplicarModo();
    this.posarRepouso();
  }

  /* ------------------------------------------------------------ aparência */
  definirModo(modo) { this.modo = modo; this.aplicarModo(); }
  definirOpacidade(a) { this.opacidade = a; this.aplicarModo(); }

  aplicarModo() {
    const tipo = this.modo === 'identificacao' || this.modo === 'desafio' ? 'anatomico' : this.modo;
    for (const [id, o] of Object.entries(this.ossos)) {
      const m = o.mats[tipo] || o.mats.anatomico;
      o.malha.material = m;
      const selecionado = this.destaque === id;
      const noGrupo = this.grupoDestaque && o.grupo === this.grupoDestaque;
      const algumDestaque = this.destaque || this.grupoDestaque;
      const atenuar = algumDestaque && !selecionado && !noGrupo;
      const flash = this.flashes.get(id);
      const opac = this.opacidade * this.visibilidade * (atenuar ? 0.28 : 1);
      if (m.isShaderMaterial) {
        m.uniforms.uOpacidade.value = opac;
        m.uniforms.uDestaque.value = selecionado || noGrupo || flash ? 0.85 : 0;
        if (flash) m.uniforms.uCorDestaque.value.set(flash);
        else m.uniforms.uCorDestaque.value.setRGB(0.55, 1.0, 0.85);
        m.uniforms.uOrto.value = this.camera === this.orto ? 1 : 0;
      } else {
        m.opacity = opac;
        m.depthWrite = opac > 0.5;
        const cor = flash || (selecionado || noGrupo ? '#5fe0c8' : '#000000');
        m.emissive = new THREE.Color(cor);
        m.emissiveIntensity = flash ? 0.75 : (selecionado || noGrupo ? 0.45 : 0);
      }
      o.malha.renderOrder = selecionado ? 2 : 1;
    }
  }

  destacar(id) { this.destaque = id; this.aplicarModo(); }
  destacarGrupo(g) { this.grupoDestaque = g; this.aplicarModo(); }
  piscar(id, cor, ms = 900) {
    this.flashes.set(id, cor); this.aplicarModo();
    clearTimeout(this._tf?.[id]); this._tf = this._tf || {};
    this._tf[id] = setTimeout(() => { this.flashes.delete(id); this.aplicarModo(); }, ms);
  }
  fixarCor(id, cor) { if (cor) this.flashes.set(id, cor); else this.flashes.delete(id); this.aplicarModo(); }
  definirVisibilidade(v) { if (Math.abs(v - this.visibilidade) > 0.01) { this.visibilidade = v; this.aplicarModo(); } }

  /* ------------------------------------------------------------ câmera */
  ajustarTela(largura, altura) {
    this.renderer.setSize(largura, altura, false);
    this.persp.aspect = largura / Math.max(altura, 1); this.persp.updateProjectionMatrix();
    this.tela = { largura, altura };
    if (this.video) this.ajustarVideo(this.video.largura, this.video.altura);
  }

  /** Enquadra a câmera ortográfica na mesma região do vídeo exibida com object-fit: cover. */
  ajustarVideo(vw, vh) {
    this.video = { largura: vw, altura: vh };
    if (!this.tela) return;
    const { largura: cw, altura: ch } = this.tela;
    const s = Math.max(cw / vw, ch / vh);
    const w = cw / s, h = ch / s;
    const esq = (vw - w) / 2, topo = (vh - h) / 2;
    Object.assign(this.orto, { left: esq, right: esq + w, top: -topo, bottom: -(topo + h) });
    this.orto.updateProjectionMatrix();
  }

  /* ------------------------------------------------------------ poses */
  posarRepouso(mao = this.mao) {
    this.mao = mao;
    this.raiz.scale.set(mao === 'esquerda' ? -1 : 1, 1, 1);
    this.raiz.position.set(0, 0, 0);
    for (const o of Object.values(this.ossos)) {
      o.malha.position.copy(o.base.pos); o.malha.quaternion.copy(o.base.quat); o.malha.scale.set(1, 1, 1);
    }
    this.raiz.updateMatrixWorld(true);
    this.emRepouso = true;
  }

  /**
   * Posiciona os ossos a partir dos landmarks normalizados do MediaPipe.
   * Mão esquerda: os pontos são espelhados para usar a mesma solução da mão direita,
   * e o grupo inteiro é espelhado de volta (geometria idêntica à da mão esquerda real).
   */
  posar(pontos, mao, fatores = {}) {
    if (!this.video) return;
    const { largura: W, altura: H } = this.video;
    const sx = mao === 'esquerda' ? -1 : 1;
    const P = pontos.map((p) => new THREE.Vector3(sx * p.x * W, -p.y * H, -p.z * W));
    this.raiz.scale.set(sx, 1, 1);
    this.mao = mao; this.emRepouso = false;

    const ref = this.esq;
    const Yp = P[9].clone().sub(P[0]).normalize();
    const radial = P[5].clone().sub(P[17]).normalize();
    const L = radial.clone().negate();                               // lado ulnar (mão direita)
    const Xp = L.clone().addScaledVector(Yp, -L.dot(Yp)).normalize();
    const Zp = new THREE.Vector3().crossVectors(Xp, Yp);              // dorsal
    // escala (pixels por metro), separada em largura (X) e comprimento (Y) da palma, suavizada.
    // Isso ajusta o modelo de referência às proporções da mão rastreada.
    const kComp = P[9].distanceTo(P[0]) / ref.comprimento_palma;
    const kLarg = P[5].distanceTo(P[17]) / ref.largura_palma;
    const suav = (antigo, novo) => (antigo ? antigo + 0.35 * (novo - antigo) : novo);
    this.kx = suav(this.kx, Math.min(kLarg, kComp * 1.35));
    this.ky = suav(this.ky, kComp);
    this.k = (this.kx + this.ky) / 2;
    const k = this.k;
    const Mp = new THREE.Matrix4().makeBasis(Xp, Yp, Zp);
    const qPalma = new THREE.Quaternion().setFromRotationMatrix(Mp);
    const escalaPalma = new THREE.Vector3(this.kx, this.ky, k);
    const daPalma = (v) => v.clone().multiply(escalaPalma).applyQuaternion(qPalma).add(P[0]);
    this.palma = { Xp, Yp, Zp, radial, origem: P[0] };

    // 1) ossos rígidos do carpo, antebraço e metacarpos 2–5
    for (const [id, o] of Object.entries(this.ossos)) {
      if (o.cadeia && id !== 'metacarpal_01' && !RIGIDOS_METACARPOS.includes(id)) continue;
      if (id === 'metacarpal_01') continue;
      o.malha.position.copy(daPalma(o.base.pos));
      o.malha.quaternion.copy(qPalma).multiply(o.base.quat);
      o.malha.scale.setScalar(k);
    }
    // 2) cadeias articuladas (polegar e dedos)
    const quadro = {};                 // eixos e extremidade de cada osso posicionado
    const eixosDe = (q) => {
      const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
      const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
      m.extractBasis(X, Y, Z); return { X, Y, Z };
    };
    for (const id of RIGIDOS_METACARPOS) {
      const o = this.ossos[id];
      quadro[id] = { ...eixosDe(o.malha.quaternion) };
    }
    const ordem = ['metacarpal_01', 'phalanx_proximal_thumb', 'phalanx_distal_thumb',
      ...['index', 'middle', 'ring', 'little'].flatMap((d) => [`phalanx_proximal_${d}`, `phalanx_middle_${d}`, `phalanx_distal_${d}`])];
    for (const id of ordem) {
      const o = this.ossos[id]; if (!o) continue;
      const [pai, a, b] = o.cadeia;
      let d = P[b].clone().sub(P[a]); if (d.lengthSq() < 1e-6) d = Yp.clone(); d.normalize();
      // Origem: combina a posição prevista pela cadeia rígida com o ponto articular rastreado,
      // para que os ossos fiquem sobre os dedos reais sem mudar o tamanho de cada osso.
      const doRastreio = P[a].clone().addScaledVector(d, 0.003 * k);
      let origem;
      if (!pai) origem = daPalma(o.base.pos).lerp(doRastreio, 0.5);
      else if (RIGIDOS_METACARPOS.includes(pai)) origem = daPalma(o.base.pos).lerp(doRastreio, 0.75);
      else origem = quadro[pai].fim.clone().addScaledVector(quadro[pai].Y, o.folga * k).lerp(doRastreio, 0.6);
      const fator = fatores[id] || 1;
      const comp = o.comp * fator * k;
      let X, Y, Z;
      if (id === 'metacarpal_01') {
        if (d.dot(Yp) < -0.3) d.addScaledVector(Yp, 0.6).normalize();   // evita apontar para o antebraço
        Y = d;
        const zRef = radial.clone().multiplyScalar(0.75).addScaledVector(Zp, 0.66).normalize();
        Z = zRef.addScaledVector(Y, -zRef.dot(Y)).normalize();
        X = new THREE.Vector3().crossVectors(Y, Z);
      } else {
        const p = quadro[pai];
        d = this._limitar(d, p, id);
        Y = d;
        X = p.X.clone().addScaledVector(Y, -p.X.dot(Y)).normalize();
        Z = new THREE.Vector3().crossVectors(X, Y);
      }
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
      o.malha.position.copy(origem); o.malha.quaternion.copy(q); o.malha.scale.set(k, k * fator, k);
      quadro[id] = { X, Y, Z, fim: origem.clone().addScaledVector(Y, comp) };
    }
    this.raiz.updateMatrixWorld(true);
  }

  /** Mantém a direção do osso dentro de limites articulares plausíveis, no referencial do osso pai. */
  _limitar(d, pai, id) {
    const chave = id.includes('thumb') ? id : id.replace(/_(index|middle|ring|little)$/, '');
    const lim = LIMITES[chave]; if (!lim) return d;
    const dx = d.dot(pai.X), dy = d.dot(pai.Y), dz = d.dot(pai.Z);
    let flex = Math.atan2(-dz, dy);
    let abd = Math.asin(Math.max(-1, Math.min(1, dx)));
    flex = Math.max(lim[0] * RAD, Math.min(lim[1] * RAD, flex));
    abd = Math.max(-lim[2] * RAD, Math.min(lim[2] * RAD, abd));
    return pai.X.clone().multiplyScalar(Math.sin(abd))
      .add(pai.Y.clone().multiplyScalar(Math.cos(flex) * Math.cos(abd)))
      .add(pai.Z.clone().multiplyScalar(-Math.sin(flex) * Math.cos(abd))).normalize();
  }

  /** Face da mão voltada para a câmera (orientação estimada). */
  orientacao() {
    if (!this.palma) return null;
    // Zp/radial estão no espaço espelhado da mão direita; a componente z não muda com o espelhamento.
    const zd = this.palma.Zp.z, zr = this.palma.radial.z;
    if (Math.abs(zd) >= Math.abs(zr) * 0.9) return zd > 0 ? 'dorsal' : 'palmar';
    return zr > 0 ? 'lateral radial' : 'lateral ulnar';
  }

  /* ------------------------------------------------------------ exploração livre */
  explorar(ativo) {
    this.explorando = ativo;
    if (ativo) {
      this.camera = this.persp;
      this.cena.background = new THREE.Color(0x0c0d10);
      const caixa = new THREE.Box3().setFromObject(this.raiz);
      const esfera = caixa.getBoundingSphere(new THREE.Sphere());
      const dist = esfera.radius / Math.sin((this.persp.fov * RAD) / 2) * 1.05;
      this.persp.near = esfera.radius / 100; this.persp.far = esfera.radius * 40; this.persp.updateProjectionMatrix();
      // olha a mão pelo mesmo lado que a câmera do celular via
      this.persp.position.copy(esfera.center).add(new THREE.Vector3(0, 0, dist));
      this.persp.lookAt(esfera.center);
      if (!this.controles) {
        this.controles = new OrbitControls(this.persp, this.canvas);
        this.controles.enableDamping = true;
      }
      this.controles.target.copy(esfera.center);
      this.controles.minDistance = esfera.radius * 0.6; this.controles.maxDistance = esfera.radius * 8;
      this.controles.enabled = true; this.controles.update();
      this.luz.position.set(0.4, 0.8, 1).multiplyScalar(esfera.radius * 10).add(esfera.center);
    } else {
      this.camera = this.orto;
      this.cena.background = null;
      if (this.controles) this.controles.enabled = false;
      this.luz.position.set(3000, 6000, 20000);
    }
    this.aplicarModo();
  }

  /* ------------------------------------------------------------ utilidades */
  centroOsso(id) {
    const o = this.ossos[id]; if (!o) return null;
    const s = o.malha.geometry.boundingSphere;
    return s.center.clone().applyMatrix4(o.malha.matrixWorld);
  }
  centroGrupo(g) {
    const pts = Object.entries(this.ossos).filter(([, o]) => o.grupo === g).map(([id]) => this.centroOsso(id));
    if (!pts.length) return null;
    return pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  }
  /** Ponto da articulação entre o fim de um osso e o início do seguinte (para rótulos). */
  pontoProximal(id) {
    const o = this.ossos[id]; if (!o) return null;
    return new THREE.Vector3(0, 0, 0).applyMatrix4(o.malha.matrixWorld);
  }
  /** Projeta um ponto 3D para pixels CSS do canvas (antes do espelhamento por CSS). */
  projetar(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.tela.largura, y: (-p.y * 0.5 + 0.5) * this.tela.altura, visivel: p.z < 1 && p.z > -1 };
  }

  renderizar() {
    if (this.controles?.enabled) this.controles.update();
    if (this.camera === this.orto) this.luz.position.set(3000, 6000, 20000);
    this.renderer.render(this.cena, this.camera);
  }

  liberar() {
    for (const o of Object.values(this.ossos)) { o.malha.geometry.dispose(); Object.values(o.mats).forEach((m) => m.dispose()); }
    this.controles?.dispose(); this.renderer.dispose();
  }
}
