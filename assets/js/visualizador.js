// ERREAXP · visualizador universal: viewer.html?id=<identificador>[&ra=1][&variante=<id>][&coordenadas=1]
import { carregarCatalogo, carregarObjeto, urlPublica, esc, aviso, ROTULO_REPRESENTACAO, ROTULO_VALIDACAO } from './dados.js';
import { desenharQR, abrirQR, compartilhar, baixarPNG } from './qr.js';
import { Anotacoes, anotacoesDaVariante } from './anotacoes.js';
import { abrirGuia, guiaJaVisto } from './guia-ra.js';
import { ICON } from './icones.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const ID = (params.get('id') || '').trim().toLowerCase();
let pediuRA = params.get('ra') === '1';
const MODO_COORD = params.get('coordenadas') === '1';
const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const toqueGrosso = matchMedia('(pointer: coarse)').matches;

document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = ICON[el.dataset.icon] || ''; });
document.querySelectorAll('[data-icon-before]').forEach((el) => el.insertAdjacentHTML('afterbegin', ICON[el.dataset.iconBefore] || ''));

const stage = $('#stage');
const status = (t) => { $('#status').textContent = t; };
let obj, catalogo, mv, anot, variante, urlObj;
let modo = 'identificacao';
let carregado = false;
let raPendente = false;

function erroFatal(titulo, texto) {
  stage.querySelector('.stage-error')?.remove();
  stage.insertAdjacentHTML('beforeend', `<div class="stage-error" role="alert"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p>
    <div><a class="btn btn-primary" href="./#biblioteca">${ICON.voltar} Voltar ao catálogo</a></div></div>`);
  $('#btn-ra').hidden = true;
}

/* ---------------- Model Viewer ---------------- */
function criarModelViewer() {
  const c = obj.camera, l = obj.iluminacao, r = obj.ra;
  variante = obj.variantes.find((v) => v.id === params.get('variante')) || obj.variantes[0];
  mv = document.createElement('model-viewer');
  const at = {
    id: 'mv',
    src: variante.glb,
    alt: `Modelo tridimensional: ${obj.nome}`,
    poster: obj.arquivos.preview || '',
    'camera-controls': '',
    'touch-action': 'pan-y',
    'interaction-prompt': 'auto',
    ar: '',
    'ar-modes': r.modos,
    'ar-scale': r.escala,
    'ar-placement': r.posicionamento,
    'camera-orbit': c.orbita,
    'camera-target': c.alvo,
    'field-of-view': c.campo_visao,
    'environment-image': l.ambiente,
    exposure: String(l.exposicao),
    'shadow-intensity': String(l.sombra),
    'shadow-softness': String(l.suavidade_sombra),
    'auto-rotate-delay': '2500',
    loading: 'eager',
    reveal: 'auto',
  };
  if (c.orbita_minima) at['min-camera-orbit'] = c.orbita_minima;
  if (c.orbita_maxima) at['max-camera-orbit'] = c.orbita_maxima;
  if (c.campo_visao_minimo) at['min-field-of-view'] = c.campo_visao_minimo;
  if (c.campo_visao_maximo) at['max-field-of-view'] = c.campo_visao_maximo;
  const iosSrc = variante.usdz || obj.arquivos.usdz;
  if (iosSrc) at['ios-src'] = iosSrc;
  if (!reduzMovimento && c.rotacao_automatica !== false) at['auto-rotate'] = '';
  if (obj.animacao) {
    at.autoplay = '';
    if (obj.animacao.nome) at['animation-name'] = obj.animacao.nome;
  }
  Object.entries(at).forEach(([k, v]) => v !== '' || ['camera-controls', 'ar', 'auto-rotate', 'autoplay'].includes(k) ? mv.setAttribute(k, v) : null);
  // Oculta o botão e a barra padrão — o ERREAXP usa os próprios.
  mv.innerHTML = '<span slot="ar-button" style="display:none"></span><span slot="progress-bar"></span>';
  stage.prepend(mv);
  $('#btn-girar').setAttribute('aria-pressed', String(mv.hasAttribute('auto-rotate')));

  mv.addEventListener('progress', (e) => {
    const p = e.detail.totalProgress;
    const barra = $('#progresso');
    barra.style.width = `${Math.round(p * 100)}%`;
    barra.style.opacity = p >= 1 ? '0' : '1';
  });
  mv.addEventListener('load', () => {
    carregado = true;
    stage.querySelector('.stage-error')?.remove();
    atualizarBotaoRA();
    status(mv.canActivateAR
      ? 'Arraste para girar · dois dedos ou roda do mouse para ampliar.'
      : 'Arraste para girar e amplie com dois dedos ou a roda do mouse. Realidade aumentada indisponível neste navegador — a visualização 3D continua completa.');
    if (pediuRA) {
      // Vindo do botão "Realidade aumentada" do catálogo: mostra o guia, que exige um toque para abrir a câmera.
      pediuRA = false; raPendente = false;
      const u = new URL(location.href); u.searchParams.delete('ra'); history.replaceState(null, '', u);
      iniciarRA({ semGesto: true });
    } else if (raPendente) { raPendente = false; iniciarRA(); }
  });
  mv.addEventListener('error', (e) => {
    console.error('[ERREAXP] falha ao carregar o modelo', e.detail);
    erroFatal('Não foi possível carregar o modelo', 'Verifique a conexão com a internet. Se o problema continuar, o arquivo GLB pode estar ausente ou corrompido.');
  });
  mv.addEventListener('ar-status', (e) => {
    const s = e.detail.status;
    if (s === 'session-started') status('Realidade aumentada ativa.');
    if (s === 'object-placed') status('Objeto posicionado. Caminhe ao redor para explorar.');
    if (s === 'not-presenting') status('De volta à visualização 3D.');
    if (s === 'failed') { status('Não foi possível iniciar a realidade aumentada. Continue explorando em 3D.'); aviso('A realidade aumentada não pôde ser iniciada'); }
  });
  mv.addEventListener('ar-tracking', (e) => {
    if (e.detail.status === 'not-tracking') aviso('Movimente o celular lentamente para reconhecer o ambiente', 3000);
  });
  // Clicar no modelo fora de um ponto fecha o painel; no modo coordenadas, captura a posição.
  mv.addEventListener('click', (e) => {
    if (MODO_COORD) return capturarCoordenada(e);
    if (!e.target.closest('.hotspot')) anot?.limpar();
  });

  if (obj.animacao) prepararAnimacao();
  anot = new Anotacoes(mv, $('#info'), { aoSelecionar: marcarNaLista });
  mv.addEventListener('erreaxp-rotacao', (e) => $('#btn-girar').setAttribute('aria-pressed', String(e.detail)));
  montarAnotacoes();
}

function montarAnotacoes() {
  const lista = anotacoesDaVariante(obj.anotacoes, variante.id);
  anot.montar(lista);
  anot.definirModo(modo);
  $('#modos').hidden = lista.length === 0;
  renderEstruturas(lista);
}

function trocarVariante(id) {
  const v = obj.variantes.find((x) => x.id === id);
  if (!v || v === variante) return;
  variante = v; carregado = false; atualizarBotaoRA();
  mv.src = v.glb;
  const ios = v.usdz || obj.arquivos.usdz;
  if (ios) mv.setAttribute('ios-src', ios); else mv.removeAttribute('ios-src');
  montarAnotacoes();
  status('Carregando versão do modelo…');
}

/* ---------------- Animação (metadata "animacao") ---------------- */
function prepararAnimacao() {
  const etapas = (obj.animacao.etapas || []).slice().sort((a, b) => a.inicio - b.inicio);
  // A legenda fica dentro do <model-viewer> para acompanhar a tela cheia e a RA em WebXR.
  stage.classList.add('tem-animacao');
  const leg = document.createElement('div');
  leg.className = 'legenda-anim';
  leg.setAttribute('aria-live', 'polite');
  mv.appendChild(leg);
  const btn = document.createElement('button');
  btn.className = 'btn btn-icon'; btn.type = 'button'; btn.id = 'btn-anim';
  btn.setAttribute('aria-pressed', 'true'); btn.title = 'Pausar ou continuar a animação';
  btn.setAttribute('aria-label', 'Pausar ou continuar a animação');
  const icone = () => { btn.innerHTML = mv.paused ? ICON.play : ICON.pausa; btn.setAttribute('aria-pressed', String(!mv.paused)); };
  btn.addEventListener('click', () => { mv.paused ? mv.play() : mv.pause(); icone(); });
  document.querySelector('.stage-tools').prepend(btn);
  icone();
  mv.addEventListener('play', icone); mv.addEventListener('pause', icone);
  let atual = -1;
  const passo = () => {
    if (etapas.length && mv.loaded) {
      const t = mv.currentTime;
      let i = -1;
      etapas.forEach((e, k) => { if (t >= e.inicio) i = k; });
      if (i !== atual) {
        atual = i;
        leg.textContent = i >= 0 ? etapas[i].texto : '';
        leg.hidden = i < 0;
        document.querySelectorAll('#etapas button').forEach((b, k) => b.classList.toggle('active', k === i));
      }
    }
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

function irParaEtapa(k) {
  const e = (obj.animacao.etapas || [])[k];
  if (!e || !mv) return;
  mv.currentTime = e.inicio + 0.01;
  if (mv.paused) mv.play();
}

/* ---------------- Realidade aumentada ---------------- */
function atualizarBotaoRA() {
  const b = $('#btn-ra');
  const rotulo = b.querySelector('span');
  b.classList.remove('unavailable');
  if (!carregado) { b.disabled = true; rotulo.textContent = 'Preparando…'; return; }
  b.disabled = false;
  if (mv.canActivateAR) rotulo.textContent = 'Ver em realidade aumentada';
  else { b.classList.add('unavailable'); rotulo.textContent = toqueGrosso ? 'RA indisponível neste navegador' : 'Abrir no celular para RA'; }
}

function iniciarRA({ semGesto = false } = {}) {
  if (!carregado) { raPendente = true; status('Carregando o modelo para a realidade aumentada…'); return; }
  if (!mv.canActivateAR) {
    if (toqueGrosso) {
      aviso('Este navegador não oferece realidade aumentada. Continue explorando em 3D.', 3600);
      status('Realidade aumentada indisponível neste navegador. No Android, use o Chrome atualizado; no iPhone/iPad, o Safari.');
    } else {
      abrirQR(obj, urlObj);
      aviso('Escaneie com o celular para abrir em realidade aumentada', 3600);
    }
    return;
  }
  const ativar = () => {
    try { mv.activateAR(); } catch (err) { console.error(err); status('Não foi possível iniciar a realidade aumentada.'); }
  };
  // Sem um toque do usuário a câmera não pode ser aberta: nesse caso o guia é sempre exibido.
  if (guiaJaVisto() && !semGesto) ativar();
  else abrirGuia($('#guia-ra'), ativar);
}

/* ---------------- Painel lateral ---------------- */
function renderLateral() {
  const tags = [`<span class="tag">${esc(obj.categoria)}</span>`];
  if (obj.tipo_representacao && !(obj.tipo_representacao === 'objeto_demonstrativo' && obj.categoria === 'Objetos demonstrativos')) tags.push(`<span class="tag">${esc(ROTULO_REPRESENTACAO[obj.tipo_representacao] || obj.tipo_representacao)}</span>`);
  const val = obj.validacao?.status;
  if (val && val !== 'nao_aplicavel') tags.push(`<span class="tag ${val === 'validado' ? 'tag-accent' : 'tag-warn'}">${esc(ROTULO_VALIDACAO[val] || val)}</span>`);
  if (obj.demonstracao) tags.push('<span class="tag tag-warn">Demonstração</span>');

  const ped = obj.pedagogia || {};
  const d = obj.dimensoes_m;
  const arquivos = [
    ['glb', 'GLB'], ['usdz', 'USDZ'], ['stl', 'STL (impressão 3D)'], ['educacional_glb', 'GLB didático'], ['fonte', 'Arquivo-fonte'],
  ].filter(([k]) => obj.arquivos[k]).map(([k, r]) => `<a class="btn btn-sm" href="${esc(obj.arquivos[k])}" download>${ICON.baixar} ${r}</a>`).join('');

  $('#lateral').innerHTML = `
    <div class="tags">${tags.join('')}</div>
    <h1>${esc(obj.nome)}</h1>
    ${obj.subtitulo ? `<p class="sub">${esc(obj.subtitulo)}</p>` : ''}
    <p>${esc(obj.descricao)}</p>
    ${val === 'pendente' || val === 'em_revisao' ? '<p class="notice">Conteúdo produzido com auxílio de IA, ainda sem validação por especialista. Use com cautela em contexto didático.</p>' : ''}
    ${obj.observacao_escala ? `<p class="notice">${esc(obj.observacao_escala)}</p>` : ''}

    ${obj.variantes.length > 1 ? `<section><h2>Versão do modelo</h2>
      <select class="variant" id="variante" aria-label="Versão do modelo">${obj.variantes.map((v) => `<option value="${esc(v.id)}" ${v === variante ? 'selected' : ''}>${esc(v.nome)}</option>`).join('')}</select></section>` : ''}

    ${Array.isArray(obj.legenda_cores) && obj.legenda_cores.length ? `<section><h2>Cores da versão estrutural</h2><ul class="legenda">${obj.legenda_cores.map((c) => `<li><i style="background:${esc(c.cor)}"></i>${esc(c.nome)}</li>`).join('')}</ul></section>` : ''}

    ${obj.animacao?.etapas?.length ? `<section><h2>Etapas da animação</h2><ul class="structures" id="etapas">${obj.animacao.etapas.map((e, i) => `<li><button type="button" data-etapa="${i}"><span class="n">${i + 1}</span><span>${esc(e.titulo || e.texto)}${e.titulo ? `<small>${esc(e.texto)}</small>` : ''}</span></button></li>`).join('')}</ul></section>` : ''}

    <section id="sec-estruturas" hidden><h2>Estruturas identificadas</h2><ul class="structures" id="estruturas"></ul></section>

    ${ped.resumo || ped.objetivos?.length ? `<section><h2>Aprendizagem</h2>
      ${ped.resumo ? `<p>${esc(ped.resumo)}</p>` : ''}
      ${ped.objetivos?.length ? `<p style="margin-bottom:6px;color:var(--text)">Objetivos</p><ul>${ped.objetivos.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
      ${ped.publico ? `<p style="font-size:13px;color:var(--text-3)">Público: ${esc(ped.publico)}</p>` : ''}
      ${ped.sugestao_uso ? `<p style="font-size:13px;color:var(--text-3)">${esc(ped.sugestao_uso)}</p>` : ''}</section>` : ''}

    <section><h2>Realidade aumentada</h2>
      <p>Toque em <b>Ver em realidade aumentada</b> para posicionar o objeto no seu ambiente. Funciona no Chrome (Android, com ARCore) e no Safari (iPhone e iPad).</p>
      ${obj.anotacoes.length ? '<p style="font-size:13px;color:var(--text-3)">No Android com WebXR as marcações acompanham o objeto. Nos visualizadores nativos (Scene Viewer e AR Quick Look) as marcações HTML não aparecem; nesses casos, use a versão didática quando disponível.</p>' : ''}
      <button class="btn btn-sm" type="button" id="ver-guia">${ICON.info} Ver instruções</button></section>

    <section><h2>Compartilhar</h2>
      <div class="qr-mini"><button class="card-qr" type="button" id="qr-lateral" aria-label="Ampliar QR Code"></button>
        <div class="files"><button class="btn btn-sm" type="button" id="sh-share">${ICON.compartilhar} Compartilhar</button>
        <button class="btn btn-sm" type="button" id="sh-png">${ICON.baixar} QR em PNG</button></div></div></section>

    <section><h2>Ficha técnica</h2><dl class="meta">
      ${obj.autor ? `<dt>Autoria</dt><dd>${esc(obj.autor)}</dd>` : ''}
      ${obj.producao ? `<dt>Produção</dt><dd>${esc(obj.producao)}</dd>` : ''}
      ${obj.versao ? `<dt>Versão</dt><dd>${esc(obj.versao)}</dd>` : ''}
      ${obj.data ? `<dt>Data</dt><dd>${esc(obj.data)}</dd>` : ''}
      ${d ? `<dt>Dimensões</dt><dd>${[d.largura, d.altura, d.profundidade].map((x) => `${Math.round(x * 1000) / 10} cm`).join(' × ')} (L × A × P)</dd>` : ''}
      ${obj.licenca ? `<dt>Licença</dt><dd>${esc(obj.licenca)}</dd>` : ''}
      ${obj.validacao?.revisor ? `<dt>Revisão</dt><dd>${esc(obj.validacao.revisor)}${obj.validacao.data ? `, ${esc(obj.validacao.data)}` : ''}</dd>` : ''}
    </dl>${arquivos ? `<div class="files" style="margin-top:14px">${arquivos}</div>` : ''}</section>

    ${obj.referencias.length ? `<section><h2>Referências</h2><ul>${obj.referencias.map((r) => `<li>${typeof r === 'string' ? esc(r) : `${esc(r.texto)}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener">link</a>` : ''}`}</li>`).join('')}</ul></section>` : ''}

    ${MODO_COORD ? `<section><h2>Captura de coordenadas</h2><p>Toque ou clique sobre a superfície do modelo. O trecho abaixo pode ser colado em <code>anotacoes</code> no metadata.json.</p><div class="coord-out" id="coord-out">Aguardando clique…</div></section>` : ''}

    <section style="border-bottom:0"><a class="btn btn-sm btn-ghost" href="./#biblioteca">${ICON.voltar} Voltar ao catálogo</a></section>`;

  $('#variante')?.addEventListener('change', (e) => trocarVariante(e.target.value));
  $('#etapas')?.addEventListener('click', (e) => { const b = e.target.closest('[data-etapa]'); if (b) irParaEtapa(Number(b.dataset.etapa)); });
  $('#ver-guia').addEventListener('click', () => abrirGuia($('#guia-ra'), () => (carregado && mv.canActivateAR ? mv.activateAR() : iniciarRA())));
  desenharQR(urlObj, 160).then((c) => $('#qr-lateral').appendChild(c));
  $('#qr-lateral').addEventListener('click', () => abrirQR(obj, urlObj));
  $('#sh-share').addEventListener('click', () => compartilhar(obj, urlObj));
  $('#sh-png').addEventListener('click', () => baixarPNG(obj, urlObj));
}

function renderEstruturas(lista) {
  const sec = $('#sec-estruturas');
  if (!sec) return;
  sec.hidden = !lista.length;
  $('#estruturas').innerHTML = lista.map((a, i) => `<li><button type="button" data-id="${esc(a.id)}"><span class="n">${i + 1}</span><span>${esc(a.nome)}${a.resumo ? `<small>${esc(a.resumo)}</small>` : ''}</span></button></li>`).join('');
  $('#estruturas').onclick = (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    if (modo === 'exploracao') definirModo('aprendizagem');
    anot.selecionar(b.dataset.id, { focar: true });
    if (innerWidth <= 960) stage.scrollIntoView({ behavior: reduzMovimento ? 'auto' : 'smooth', block: 'start' });
  };
}

function marcarNaLista(a) {
  document.querySelectorAll('#estruturas button').forEach((b) => b.classList.toggle('active', !!a && b.dataset.id === a.id));
}

function definirModo(m) {
  modo = m;
  stage.dataset.modo = m;
  document.querySelectorAll('#modos [data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === m)));
  anot?.definirModo(m);
}

/* ---------------- Ferramenta de coordenadas (?coordenadas=1) ---------------- */
function capturarCoordenada(e) {
  const r = mv.getBoundingClientRect();
  const hit = mv.positionAndNormalFromPoint(e.clientX - r.left, e.clientY - r.top);
  const out = $('#coord-out');
  if (!hit) { out.textContent = 'Nenhuma superfície neste ponto. Clique sobre o modelo.'; return; }
  const f = (v) => [v.x, v.y, v.z].map((n) => Number(n.toFixed(4)));
  const trecho = { id: 'nova-estrutura', nome: 'Nova estrutura', posicao: f(hit.position), normal: f(hit.normal), resumo: '' };
  out.textContent = JSON.stringify(trecho, null, 2);
  navigator.clipboard?.writeText(JSON.stringify(trecho, null, 2)).then(() => aviso('Coordenadas copiadas')).catch(() => {});
  let marca = mv.querySelector('[slot="hotspot-coord"]');
  if (!marca) { marca = document.createElement('div'); marca.slot = 'hotspot-coord'; marca.className = 'hotspot'; marca.dataset.visibilityAttribute = 'visible'; marca.innerHTML = '<span class="pin">+</span>'; mv.appendChild(marca); }
  marca.dataset.position = trecho.posicao.map((n) => `${n}m`).join(' ');
  marca.dataset.normal = trecho.normal.join(' ');
  mv.updateHotspot({ name: 'hotspot-coord', position: marca.dataset.position, normal: marca.dataset.normal });
}

/* ---------------- Controles ---------------- */
$('#modos').addEventListener('click', (e) => { const b = e.target.closest('[data-modo]'); if (b) definirModo(b.dataset.modo); });
$('#btn-girar').addEventListener('click', (e) => {
  mv.autoRotate = !mv.autoRotate;
  e.currentTarget.setAttribute('aria-pressed', String(mv.autoRotate));
});
$('#btn-camera').addEventListener('click', () => {
  anot?.limpar();
  mv.cameraTarget = obj.camera.alvo;
  mv.cameraOrbit = obj.camera.orbita;
  mv.fieldOfView = obj.camera.campo_visao;
});
$('#btn-tela').addEventListener('click', () => {
  const alvo = stage;
  if (document.fullscreenElement) document.exitFullscreen();
  else if (alvo.requestFullscreen) alvo.requestFullscreen().catch(() => aviso('Tela cheia indisponível neste navegador'));
  else if (alvo.webkitRequestFullscreen) alvo.webkitRequestFullscreen();
  else aviso('Tela cheia indisponível neste navegador');
});
$('#btn-ra').addEventListener('click', iniciarRA);
$('#btn-qr').addEventListener('click', () => obj && abrirQR(obj, urlObj));
// Libera GPU/memória ao sair da página (inclusive quando ela entra no cache de navegação).
addEventListener('pagehide', () => { if (mv) mv.removeAttribute('src'); });
addEventListener('pageshow', (e) => { if (e.persisted && mv && variante) mv.src = variante.glb; });

/* ---------------- Início ---------------- */
async function iniciar() {
  if (!ID) { erroFatal('Nenhum objeto selecionado', 'Abra um objeto a partir do catálogo ou escaneie o QR Code dele.'); $('#lateral').innerHTML = ''; return; }
  try {
    [catalogo, obj] = await Promise.all([carregarCatalogo().catch(() => ({})), carregarObjeto(ID)]);
  } catch (e) {
    console.error(e);
    erroFatal('Objeto não encontrado', `Não existe um objeto com o identificador “${ID}” neste catálogo.`);
    $('#lateral').innerHTML = '';
    return;
  }
  if (obj.experiencia) { location.replace(obj.url_experiencia); return; }   // QR/links antigos de experiências
  urlObj = urlPublica(obj.id, catalogo, obj);
  document.title = `${obj.nome} · ERREAXP`;
  document.querySelector('meta[name="description"]').content = obj.descricao || document.title;
  if (obj.demonstracao || !obj.variantes[0]?.glb) {
    renderLateral();
    erroFatal('Demonstração sem modelo 3D', 'Este item ainda não possui um arquivo tridimensional publicado.');
    return;
  }
  renderLateral();
  criarModelViewer();
  definirModo(obj.anotacoes.length ? (params.get('modo') || obj.modo_inicial || 'identificacao') : 'exploracao');

  // Se a biblioteca do visualizador não carregar (ex.: sem internet), avisa em vez de ficar em branco.
  setTimeout(() => {
    if (!customElements.get('model-viewer')) erroFatal('Visualizador indisponível', 'A biblioteca de visualização 3D não pôde ser carregada. Verifique a conexão e recarregue a página.');
  }, 12000);
}

iniciar();
