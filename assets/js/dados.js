// ERREAXP · camada de dados (catálogo + metadata.json de cada objeto).
// Tudo é estático: funciona no GitHub Pages, no Netlify ou em qualquer servidor de arquivos.

export const VERSAO = '2.1.0';

// Raiz do site calculada a partir deste arquivo (assets/js/dados.js → ../../).
// Assim os endereços ficam corretos em https://usuario.github.io/erreaxp/ e em https://site.netlify.app/.
export const BASE = new URL('../../', import.meta.url);

let _catalogo = null;
const _meta = new Map();

export async function carregarCatalogo() {
  if (_catalogo) return _catalogo;
  const r = await fetch(new URL('data/catalogo.json', BASE), { cache: 'no-cache' });
  if (!r.ok) throw new Error(`catalogo.json não encontrado (HTTP ${r.status})`);
  _catalogo = await r.json();
  _catalogo.objetos = (_catalogo.objetos || []).map((o) => (typeof o === 'string' ? { id: o } : o));
  return _catalogo;
}

export function pastaDoObjeto(id) {
  return new URL(`modelos/${encodeURIComponent(id)}/`, BASE);
}

/** Carrega e normaliza o metadata.json de um objeto. */
export async function carregarObjeto(id) {
  if (_meta.has(id)) return _meta.get(id);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id || '')) throw new Error(`Identificador inválido: "${id}"`);
  const pasta = pastaDoObjeto(id);
  const r = await fetch(new URL('metadata.json', pasta), { cache: 'no-cache' });
  if (!r.ok) throw new Error(`Objeto "${id}" não encontrado (HTTP ${r.status})`);
  const m = normalizar(await r.json(), id, pasta);
  _meta.set(id, m);
  return m;
}

const url = (p, pasta) => (p ? new URL(p, pasta).href : null);

function normalizar(m, id, pasta) {
  const a = m.arquivos || {};
  const out = {
    ...m,
    id: m.id || id,
    pasta: pasta.href,
    nome: m.nome || id,
    categoria: m.categoria || 'Outras áreas do conhecimento',
    descricao: m.descricao || '',
    demonstracao: !!m.demonstracao,
    arquivos: {
      glb: url(a.glb, pasta),
      usdz: url(a.usdz, pasta),
      educacional_glb: url(a.educacional_glb, pasta),
      stl: url(a.stl, pasta),
      fonte: url(a.fonte, pasta),
      preview: url(a.preview, pasta),
    },
    camera: { orbita: '0deg 75deg auto', alvo: 'auto auto auto', campo_visao: 'auto', ...(m.camera || {}) },
    iluminacao: { ambiente: 'neutral', exposicao: 1, sombra: 1, suavidade_sombra: 1, ...(m.iluminacao || {}) },
    ra: { modos: 'webxr scene-viewer quick-look', escala: 'auto', posicionamento: 'floor', ...(m.ra || {}) },
    anotacoes: Array.isArray(m.anotacoes) ? m.anotacoes : [],
    referencias: Array.isArray(m.referencias) ? m.referencias : [],
    validacao: m.validacao || { status: 'pendente' },
  };
  // Variantes: sempre existe ao menos a principal.
  const vars = Array.isArray(m.variantes) && m.variantes.length ? m.variantes : [{ id: 'principal', nome: 'Principal', glb: a.glb }];
  out.variantes = vars.map((v) => ({ ...v, glb: url(v.glb, pasta), usdz: url(v.usdz, pasta) }));
  if (out.arquivos.educacional_glb && !out.variantes.some((v) => v.glb === out.arquivos.educacional_glb)) {
    out.variantes.push({ id: 'educacional', nome: 'Versão didática (legendas no modelo)', glb: out.arquivos.educacional_glb, usdz: null });
  }
  out.educacional = out.anotacoes.length > 0 || !!m.pedagogia || !!out.arquivos.educacional_glb;
  // Experiências interativas (v2.3): páginas próprias, abertas por endereço, em vez do visualizador de GLB.
  out.experiencia = m.tipo === 'experiencia' && !!m.url;
  if (out.experiencia) out.url_experiencia = new URL(m.url, BASE).href;
  return out;
}

/** Endereço público e permanente da página do objeto (usado no QR Code). */
export function urlPublica(id, catalogo, obj) {
  const fixo = catalogo?.site?.url_publica;
  const base = fixo ? new URL(fixo.endsWith('/') ? fixo : fixo + '/') : BASE;
  // Experiências interativas apontam direto para a própria página (ex.: anatomy/mao/).
  if (obj?.experiencia && obj.url) return new URL(obj.url, base).href;
  return new URL(`viewer.html?id=${encodeURIComponent(id)}`, base).href;
}

export const ROTULO_REPRESENTACAO = {
  realista: 'Modelo realista',
  esquematico: 'Modelo esquemático',
  simplificado: 'Modelo simplificado',
  ilustrativo: 'Modelo ilustrativo',
  fora_de_escala: 'Fora de escala',
  objeto_demonstrativo: 'Objeto demonstrativo',
};

export const ROTULO_VALIDACAO = {
  validado: 'Validado por especialista',
  pendente: 'Validação científica pendente',
  em_revisao: 'Em revisão',
  nao_aplicavel: 'Validação não aplicável',
};

export function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function guardar(chave, valor) {
  try { localStorage.setItem('erreaxp:' + chave, JSON.stringify(valor)); } catch { /* armazenamento indisponível */ }
}
export function ler(chave, padrao) {
  try { const v = localStorage.getItem('erreaxp:' + chave); return v == null ? padrao : JSON.parse(v); } catch { return padrao; }
}

export function aviso(texto, ms = 2200) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = texto;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
