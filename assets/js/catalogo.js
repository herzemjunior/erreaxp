// ERREAXP · página inicial (biblioteca). Carrega apenas JSON e imagens estáticas — nenhum GLB.
import { carregarCatalogo, carregarObjeto, urlPublica, esc, ROTULO_REPRESENTACAO } from './dados.js';
import { desenharQR, abrirQR } from './qr.js';
import { ICON } from './icones.js';

const $ = (s) => document.querySelector(s);
const TODAS = 'Todas';

function aplicarIcones(raiz = document) {
  raiz.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = ICON[el.dataset.icon] || ''; el.removeAttribute('data-icon'); });
  raiz.querySelectorAll('[data-icon-before]').forEach((el) => { el.insertAdjacentHTML('afterbegin', ICON[el.dataset.iconBefore] || ''); el.removeAttribute('data-icon-before'); });
}
aplicarIcones();

const estado = { objetos: [], categoria: TODAS, termo: '', catalogo: null };

const linkVisualizador = (o, ra = false) => `viewer.html?id=${encodeURIComponent(o.id)}${ra ? '&ra=1' : ''}`;

function normalizarTexto(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function textoDeBusca(o) {
  return normalizarTexto([o.nome, o.subtitulo, o.categoria, o.descricao, ...(o.tags || []), ...o.anotacoes.map((a) => a.nome)].join(' '));
}

function card(o, i) {
  const el = document.createElement('article');
  el.className = 'card' + (o.demonstracao ? ' is-demo' : '');
  el.style.animationDelay = `${Math.min(i, 8) * 60}ms`;
  const tags = [];
  if (o.demonstracao) tags.push('<span class="tag tag-warn">Demonstração</span>');
  else if (o.educacional) tags.push(`<span class="tag tag-accent"><span class="dot"></span>Conteúdo educacional${o.anotacoes.length ? ` · ${o.anotacoes.filter((a) => !a.variantes || a.variantes.includes(o.variantes[0].id)).length}` : ''}</span>`);
  if (o.tipo_representacao && ROTULO_REPRESENTACAO[o.tipo_representacao] && o.tipo_representacao !== 'objeto_demonstrativo') tags.push(`<span class="tag">${esc(ROTULO_REPRESENTACAO[o.tipo_representacao])}</span>`);
  if (o.experiencia) return cardExperiencia(o, i, tags);
  const temModelo = !o.demonstracao && o.arquivos.glb;
  el.innerHTML = `
    <div class="card-media">
      ${o.arquivos.preview ? `<img src="${esc(o.arquivos.preview)}" alt="${esc(o.nome)}" loading="lazy" decoding="async" width="1200" height="900">` : '<div class="noimg">Sem imagem de apresentação</div>'}
      <div class="tags">${tags.join('')}</div>
    </div>
    <div class="card-body">
      <div class="card-cat">${esc(o.categoria)}</div>
      <h3>${temModelo ? `<a href="${linkVisualizador(o)}">${esc(o.nome)}</a>` : esc(o.nome)}</h3>
      <p>${esc(o.descricao)}</p>
      ${temModelo ? `<button class="card-qr" type="button" aria-label="Ampliar QR Code de ${esc(o.nome)}"></button>` : ''}
    </div>
    <div class="card-actions">
      ${temModelo
        ? `<a class="btn btn-primary btn-sm" href="${linkVisualizador(o)}">${ICON.cubo} Explorar em 3D</a>
           <a class="btn btn-sm" href="${linkVisualizador(o, true)}">${ICON.ra} Realidade aumentada</a>`
        : '<span class="btn btn-sm" aria-disabled="true">Modelo 3D ainda não disponível</span>'}
    </div>`;
  if (temModelo) {
    const url = urlPublica(o.id, estado.catalogo);
    const alvo = el.querySelector('.card-qr');
    desenharQR(url, 128).then((c) => alvo.appendChild(c)).catch(() => alvo.remove());
    alvo.addEventListener('click', () => abrirQR(o, url));
  }
  return el;
}

function cardExperiencia(o, i, tags) {
  const el = document.createElement('article');
  el.className = 'card';
  el.style.animationDelay = `${Math.min(i, 8) * 60}ms`;
  const url = urlPublica(o.id, estado.catalogo, o);
  const selos = ['<span class="tag tag-accent"><span class="dot"></span>Experiência interativa</span>'];
  if (o.usa_camera) selos.push('<span class="tag">Usa a câmera</span>');
  el.innerHTML = `
    <div class="card-media">
      ${o.arquivos.preview ? `<img src="${esc(o.arquivos.preview)}" alt="${esc(o.nome)}" loading="lazy" decoding="async" width="1200" height="900">` : '<div class="noimg">Sem imagem de apresentação</div>'}
      <div class="tags">${selos.join('')}</div>
    </div>
    <div class="card-body">
      <div class="card-cat">${esc(o.categoria)}</div>
      <h3><a href="${esc(o.url_experiencia)}">${esc(o.nome)}</a></h3>
      <p>${esc(o.descricao)}</p>
      <button class="card-qr" type="button" aria-label="Ampliar QR Code de ${esc(o.nome)}"></button>
    </div>
    <div class="card-actions">
      <a class="btn btn-primary btn-sm" href="${esc(o.url_experiencia)}">${ICON.ra} Abrir experiência</a>
    </div>`;
  const alvo = el.querySelector('.card-qr');
  desenharQR(url, 128).then((c) => alvo.appendChild(c)).catch(() => alvo.remove());
  alvo.addEventListener('click', () => abrirQR(o, url));
  return el;
}

function cardProximo() {
  const el = document.createElement('div');
  el.className = 'card-next';
  el.innerHTML = `${ICON.mais}<b>Próximo objeto</b><span>Crie uma pasta em <code>modelos/</code> e acrescente o identificador em <code>data/catalogo.json</code>.</span>`;
  return el;
}

function renderFiltros() {
  const cont = new Map([[TODAS, estado.objetos.length]]);
  estado.objetos.forEach((o) => cont.set(o.categoria, (cont.get(o.categoria) || 0) + 1));
  const ordem = estado.catalogo.categorias || [];
  const cats = [TODAS, ...[...cont.keys()].filter((c) => c !== TODAS).sort((a, b) => {
    const ia = ordem.indexOf(a), ib = ordem.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, 'pt');
  })];
  const box = $('#filtros');
  box.hidden = cats.length <= 2; // com uma única categoria o filtro só adiciona ruído
  box.innerHTML = cats.map((c) => `<button class="chip" type="button" aria-pressed="${c === estado.categoria}" data-cat="${esc(c)}">${esc(c)}<span class="n">${cont.get(c)}</span></button>`).join('');
}

function render() {
  const termo = normalizarTexto(estado.termo.trim());
  const lista = estado.objetos.filter((o) =>
    (estado.categoria === TODAS || o.categoria === estado.categoria) && (!termo || o._busca.includes(termo)));
  const grade = $('#grade');
  grade.innerHTML = '';
  lista.forEach((o, i) => grade.appendChild(card(o, i)));
  if (!lista.length) grade.innerHTML = '<div class="empty">Nenhum objeto corresponde à pesquisa.</div>';
  else if (!termo && estado.categoria === TODAS) grade.appendChild(cardProximo());
  const n = estado.objetos.filter((o) => !o.demonstracao && !o.experiencia).length;
  const x = estado.objetos.filter((o) => o.experiencia).length;
  $('#contagem').textContent = `${n} ${n === 1 ? 'objeto tridimensional publicado' : 'objetos tridimensionais publicados'}` + (x ? ` · ${x} ${x === 1 ? 'experiência interativa' : 'experiências interativas'}` : '');
}

function renderHeroi() {
  const o = estado.objetos.find((x) => x.id === estado.catalogo.destaque) || estado.objetos.find((x) => !x.demonstracao);
  if (!o) return;
  const st = $('#hero-stage');
  if (o.arquivos.preview) st.insertAdjacentHTML('afterbegin', `<a href="viewer.html?id=${encodeURIComponent(o.id)}" aria-label="Explorar ${esc(o.nome)}"><img src="${esc(o.arquivos.preview)}" alt="${esc(o.nome)}" fetchpriority="high" width="1200" height="900"></a>`);
  st.querySelector('figcaption').innerHTML = `<span class="tag">${esc(o.categoria)}</span><span class="tag tag-accent">${esc(o.nome)}</span>`;
  $('#hero-ra').href = `viewer.html?id=${encodeURIComponent(o.id)}&ra=1`;
}

async function iniciar() {
  try {
    estado.catalogo = await carregarCatalogo();
    const resultados = await Promise.allSettled(estado.catalogo.objetos.map((e) => carregarObjeto(e.id)));
    resultados.forEach((r, i) => {
      if (r.status === 'fulfilled') estado.objetos.push(Object.assign(r.value, { _busca: textoDeBusca(r.value) }));
      else console.warn(`[ERREAXP] objeto "${estado.catalogo.objetos[i].id}" ignorado:`, r.reason);
    });
    renderHeroi(); renderFiltros(); render();
  } catch (e) {
    console.error(e);
    $('#contagem').textContent = 'Não foi possível carregar o catálogo.';
    $('#grade').innerHTML = `<div class="empty">${esc(e.message)}<br><small>Se estiver abrindo o arquivo diretamente do computador, use um servidor local (veja docs/ADICIONAR-OBJETO.md).</small></div>`;
  }
}

$('#busca').addEventListener('input', (e) => { estado.termo = e.target.value; render(); });
$('#filtros').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]'); if (!b) return;
  estado.categoria = b.dataset.cat; renderFiltros(); render();
});

iniciar();
