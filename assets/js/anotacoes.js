// ERREAXP · pontos informativos (hotspots) presos a coordenadas da geometria.
// Usa os "hotspots" do Model Viewer: cada ponto acompanha o objeto durante rotação e zoom.
import { esc } from './dados.js';
import { ICON } from './icones.js';

export const CAMPOS = [
  ['funcao', 'Função'],
  ['caracteristicas', 'Características'],
  ['explicacao', 'Explicação científica'],
  ['analogia', 'Analogia'],
  ['curiosidade', 'Curiosidade'],
  ['relacoes', 'Relação com outras estruturas'],
  ['relevancia', 'Relevância clínica ou biológica'],
];

const vec = (v, padrao, unidade = 'm') => {
  if (Array.isArray(v)) return v.map((n) => `${Number(n)}${unidade}`).join(' ');
  return v || padrao;
};

/** Anotações válidas para uma variante (campo opcional "variantes": ["id", ...]). */
export function anotacoesDaVariante(lista, varianteId) {
  return lista.filter((a) => !a.variantes || a.variantes.includes(varianteId));
}

export class Anotacoes {
  constructor(mv, painel, { aoSelecionar } = {}) {
    this.mv = mv; this.painel = painel; this.aoSelecionar = aoSelecionar;
    this.lista = []; this.ativa = null; this.modo = 'identificacao';
    painel.addEventListener('click', (e) => { if (e.target.closest('[data-fechar-info]')) this.limpar(); });
  }

  montar(lista) {
    this.mv.querySelectorAll('.hotspot').forEach((h) => h.remove());
    this.lista = lista; this.ativa = null; this.painel.hidden = true;
    lista.forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hotspot' + (a.lado_rotulo === 'esquerda' ? ' rotulo-esq' : '');
      b.slot = `hotspot-${a.id}`;
      b.dataset.id = a.id;
      b.dataset.position = vec(a.posicao, '0m 0m 0m');
      if (a.normal) b.dataset.normal = vec(a.normal, null, '');
      b.dataset.visibilityAttribute = 'visible'; // Model Viewer marca data-visible quando o ponto está de frente
      b.setAttribute('aria-label', a.nome);
      b.innerHTML = `<span class="pin">${i + 1}</span><span class="label">${esc(a.rotulo || a.nome)}</span>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); this.selecionar(a.id); });
      this.mv.appendChild(b);
    });
  }

  definirModo(modo) {
    this.modo = modo;
    if (modo === 'exploracao') this.limpar();
    else if (this.ativa) this.mostrar(this.ativa);
  }

  selecionar(id, { focar = false } = {}) {
    const a = this.lista.find((x) => x.id === id);
    if (!a) return;
    this.ativa = a;
    this.mv.querySelectorAll('.hotspot').forEach((h) => h.classList.toggle('active', h.dataset.id === id));
    this.mostrar(a);
    if (focar) this.focar(a);
    this.aoSelecionar?.(a);
  }

  mostrar(a) {
    const completo = this.modo === 'aprendizagem';
    const n = this.lista.indexOf(a) + 1;
    // Texto com parágrafos separados por linha em branco.
    const par = (t) => esc(t).split(/\n\s*\n/).join('</p><p>');
    const campos = completo ? CAMPOS.filter(([k]) => a[k]).map(([k, r]) => `<dt>${r}</dt><dd><p>${par(a[k])}</p></dd>`).join('') : '';
    const extras = completo ? [
      a.mensagem ? `<div class="mensagem"><span>Mensagem principal</span>${esc(a.mensagem)}</div>` : '',
      Array.isArray(a.termos) && a.termos.length ? `<div class="termos" aria-label="Termos-chave">${a.termos.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '',
      a.pergunta ? `<div class="pergunta"><span>Para pensar</span>${esc(a.pergunta)}</div>` : '',
    ].join('') : '';
    const temMais = CAMPOS.some(([k]) => a[k]) || a.mensagem || a.pergunta;
    this.painel.innerHTML = `
      <button class="btn btn-ghost btn-icon btn-sm close" type="button" data-fechar-info aria-label="Fechar">${ICON.fechar}</button>
      <div class="eyebrow" style="font-size:10.5px">Ponto ${n} de ${this.lista.length}${a.estrutura ? ` · ${esc(a.estrutura)}` : ''}</div>
      <h3 id="info-titulo">${esc(a.nome)}</h3>
      ${a.subtitulo ? `<p class="sub-info">${esc(a.subtitulo)}</p>` : ''}
      ${a.resumo ? `<p class="lead">${esc(a.resumo)}</p>` : ''}
      ${campos ? `<dl>${campos}</dl>` : ''}
      ${extras}
      ${!completo && temMais ? '<p style="font-size:12px;color:var(--text-3);margin:8px 0 0">Ative o modo Aprendizagem para ver a explicação completa.</p>' : ''}`;
    this.painel.scrollTop = 0;
    this.painel.hidden = false;
  }

  limpar() {
    this.ativa = null; this.painel.hidden = true;
    this.mv.querySelectorAll('.hotspot.active').forEach((h) => h.classList.remove('active'));
    this.aoSelecionar?.(null);
  }

  /** Gira a câmera para olhar a estrutura de frente (direção da normal), sem perder o objeto de vista. */
  focar(a) {
    const nrm = Array.isArray(a.normal) ? a.normal : null;
    if (!nrm) return;
    const atual = this.mv.getCameraOrbit();
    const theta = Math.atan2(nrm[0], nrm[2]);
    const phi = Math.min(Math.max(Math.acos(Math.max(-1, Math.min(1, nrm[1]))), 0.35), 2.8);
    this.mv.autoRotate = false;
    this.mv.cameraOrbit = `${theta}rad ${phi}rad ${atual.radius}m`;
    this.mv.dispatchEvent(new CustomEvent('erreaxp-rotacao', { detail: false }));
  }
}
