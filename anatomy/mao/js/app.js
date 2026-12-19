// ERREAXP Anatomy · Mão — aplicação principal.
import { Rastreador } from './hand-tracking.js';
import { Calibracao } from './calibration.js';
import { CenaAnatomica } from './anatomy-renderer.js';
import { Selecao } from './bone-selection.js';
import { Desafio } from './quiz.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const params = new URLSearchParams(location.search);
const IMAGEM_TESTE = params.get('teste');          // ?teste=arquivo.jpg — roda o pipeline sobre uma imagem (verificação)

const E = {
  fase: 'intro',            // intro | vivo | congelado | explorar3d
  modo: 'raiox', fonte: null, stream: null, facing: 'user',
  ultimoVisto: 0, ultimaInferencia: 0, intervalo: 33, tInferencia: 0,
  mao: null, orientacao: null, cfg: { grupos: false, nomes: false, articulacoes: false },
  desafio: null, selecionado: null, avisoAte: 0, brilhoT: 0, desempenhoReduzido: false,
  pulsoAnterior: null,
};
let dados, esqueleto, cena, rastreador, calib, selecao, desafio;

/* ------------------------------------------------------------------ início */
async function carregarBase() {
  const [d, e] = await Promise.all([fetch('data/ossos.json').then((r) => r.json()), fetch('data/esqueleto.json').then((r) => r.json())]);
  dados = d; esqueleto = e;
  cena = new CenaAnatomica($('#cena'), dados, esqueleto);
  await cena.carregar('assets/hand-right.glb');
  calib = new Calibracao(esqueleto);
  desafio = new Desafio(dados);
  selecao = new Selecao(cena, aoSelecionarOsso);
  ajustarTamanho();
  montarLegenda(); montarLista();
  definirModo('raiox');
  requestAnimationFrame(quadro);
}

function ajustarTamanho() {
  const r = $('#palco').getBoundingClientRect();
  cena.ajustarTela(r.width, r.height);
}
addEventListener('resize', () => cena && ajustarTamanho());
screen.orientation?.addEventListener?.('change', () => setTimeout(() => cena && ajustarTamanho(), 300));

/* ------------------------------------------------------------------ câmera */
async function iniciarCamera() {
  const erro = $('#intro-erro'); erro.hidden = true;
  if (!window.isSecureContext) return mostrarErroIntro('A câmera só funciona em endereços seguros (https). Abra o ERREAXP pelo endereço publicado.');
  if (!navigator.mediaDevices?.getUserMedia) return mostrarErroIntro('Este navegador não oferece acesso à câmera. Use o Chrome (Android/computador) ou o Safari (iPhone).');
  status('Solicitando a câmera…');
  try {
    pararCamera();
    E.stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: E.facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
  } catch (e) {
    const msg = {
      NotAllowedError: 'Permissão da câmera negada. Para usar o rastreamento, permita o acesso à câmera nas configurações do navegador. Enquanto isso, você pode explorar o modelo 3D sem câmera.',
      NotFoundError: 'Nenhuma câmera foi encontrada neste aparelho. Você pode explorar o modelo 3D sem câmera.',
      NotReadableError: 'A câmera está em uso por outro aplicativo. Feche-o e tente novamente.',
      OverconstrainedError: 'A câmera solicitada não está disponível. Tente alternar entre frontal e traseira.',
    }[e.name] || `Não foi possível abrir a câmera (${e.name || e.message}).`;
    return mostrarErroIntro(msg);
  }
  const v = $('#video');
  v.srcObject = E.stream;
  await v.play().catch(() => {});
  await new Promise((ok) => (v.videoWidth ? ok() : v.addEventListener('loadedmetadata', ok, { once: true })));
  E.fonte = v;
  await prepararRastreador();
  entrarVivo();
}

async function prepararRastreador() {
  if (rastreador) return;
  rastreador = new Rastreador();
  try {
    const delegado = await rastreador.iniciar((t) => status(t));
    $('#cfg-tecnico').textContent = `MediaPipe Hand Landmarker 0.10.35 · processamento: ${delegado} · Three.js r160`;
  } catch (e) {
    console.error(e); rastreador = null;
    throw mostrarErroIntro('A biblioteca de rastreamento (MediaPipe) não pôde ser carregada neste navegador. Você ainda pode explorar o modelo 3D sem câmera.');
  }
}

function pararCamera() {
  E.stream?.getTracks().forEach((t) => t.stop());
  E.stream = null;
  if ($('#video').srcObject) $('#video').srcObject = null;
}
addEventListener('pagehide', () => { pararCamera(); rastreador?.fechar(); });

function mostrarErroIntro(msg) {
  const erro = $('#intro-erro'); erro.textContent = msg; erro.hidden = false;
  $('#intro').hidden = false; status('Câmera indisponível', 'alerta');
  return new Error(msg);
}

/* ------------------------------------------------------------------ fases */
function entrarVivo() {
  E.fase = 'vivo';
  $('#intro').hidden = true;
  $('#palco').classList.remove('explorando');
  $('#congelado').hidden = true; $('#video').hidden = false;
  $('#barra-congelado').hidden = true;
  $('#btn-congelar').classList.remove('ativo'); $('#btn-congelar').textContent = 'Congelar';
  cena.explorar(false);
  const v = E.fonte;
  cena.ajustarVideo(v.videoWidth || v.naturalWidth, v.videoHeight || v.naturalHeight);
  aplicarEspelho(E.facing === 'user' && !IMAGEM_TESTE);
  cena.definirVisibilidade(0);
  rastreador?.reiniciar();
  if (!calib.concluida) iniciarCalibracao();
  status('Procurando a mão…');
}

function iniciarCalibracao() {
  calib.reiniciar();
  $('#silhueta').hidden = false; $('#calib').hidden = false;
  progressoCalib(0, 'Mostre a mão aberta, com todos os dedos visíveis');
}
function progressoCalib(p, texto) {
  $('#calib-prog').style.strokeDashoffset = String(106.8 * (1 - p));
  if (texto) $('#calib-texto').textContent = texto;
}

function aplicarEspelho(sim) {
  E.espelhado = sim;
  ['#video', '#congelado', '#cena'].forEach((s) => $(s).classList.toggle('espelhado', sim));
  selecao.espelhado = sim;
}

function congelar() {
  if (E.fase !== 'vivo') return;
  const v = E.fonte, c = $('#congelado');
  c.width = v.videoWidth || v.naturalWidth; c.height = v.videoHeight || v.naturalHeight;
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);   // fica só na memória da página
  c.hidden = false; $('#video').hidden = true;
  E.fase = 'congelado';
  $('#barra-congelado').hidden = false; marcarCongelado('examinar');
  $('#btn-congelar').classList.add('ativo'); $('#btn-congelar').textContent = 'Ao vivo';
  $('#silhueta').hidden = true; $('#calib').hidden = true;
  cena.definirVisibilidade(cena.emRepouso ? 0 : 1);
  status('Imagem congelada · toque nos ossos');
  if (cena.emRepouso || cena.visibilidade < 0.5) aviso('Nenhuma mão rastreada neste quadro. Use “Explorar modelo 3D” ou volte ao vivo.', 4000);
}
function marcarCongelado(qual) {
  document.querySelectorAll('[data-cong]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cong === qual)));
}
function explorar3D(semCamera = false) {
  if (semCamera) {
    E.fase = 'explorar3d'; $('#intro').hidden = true;
    cena.posarRepouso(cena.mao || 'direita');
    cena.definirVisibilidade(1);
    status('Modelo 3D · arraste para girar');
  }
  $('#palco').classList.add('explorando');
  aplicarEspelho(false);
  cena.explorar(true);
  $('#silhueta').hidden = true; $('#calib').hidden = true;
}

/* ------------------------------------------------------------------ laço principal */
function quadro(t) {
  requestAnimationFrame(quadro);
  if (!cena) return;
  if (E.fase === 'vivo' && rastreador && E.fonte && t - E.ultimaInferencia >= E.intervalo) {
    E.ultimaInferencia = t;
    const t0 = performance.now();
    let r = null;
    try { r = rastreador.detectar(E.fonte, Math.round(t0)); } catch (e) { console.warn(e); }
    const dt = performance.now() - t0;
    E.tInferencia = E.tInferencia ? E.tInferencia * 0.9 + dt * 0.1 : dt;
    ajustarDesempenho();
    tratarResultado(r, t);
    verificarIluminacao(t);
  }
  cena.renderizar();
  atualizarRotulos();
}

function tratarResultado(r, t) {
  if (r) {
    E.ultimoVisto = t; E.ultimo = r;
    cena.posar(r.pontos, r.mao, calib.concluida && !calib.padrao ? calib.fatores : {});
    cena.definirVisibilidade(Math.min(1, cena.visibilidade + 0.25));
    E.mao = r.mao; E.orientacao = cena.orientacao();
    status(`Mão ${r.mao} · face ${E.orientacao}`, 'ok');
    if (!calib.concluida) {
      const p = calib.adicionar(r.mundo);
      if (calib.concluida) {
        $('#silhueta').hidden = true; $('#calib').hidden = true;
        aviso(calib.padrao ? 'Calibração não concluída: usando proporções-padrão. Use “Recalibrar” com a mão bem aberta.' : 'Calibração concluída. Movimente a mão devagar.', 3200);
      } else progressoCalib(p, p > 0 ? 'Calibrando… mantenha a mão aberta' : 'Abra bem a mão, com os dedos visíveis');
    }
    if (r.fora) aviso('Mantenha os dedos dentro da área de visualização.');
    // movimento rápido demais (pulso em proporções da imagem por segundo)
    const pulso = r.bruto[0];
    if (E.pulsoAnterior) {
      const v = Math.hypot(pulso.x - E.pulsoAnterior.x, pulso.y - E.pulsoAnterior.y) / Math.max((t - E.pulsoAnterior.t) / 1000, 0.016);
      if (v > 1.6) aviso('Movimente a mão um pouco mais devagar.');
    }
    E.pulsoAnterior = { x: pulso.x, y: pulso.y, t };
  } else {
    E.pulsoAnterior = null;
    const perdido = t - E.ultimoVisto;
    if (perdido > 300) cena.definirVisibilidade(Math.max(0, cena.visibilidade - 0.12));   // não mostra posições inventadas
    if (perdido > 900) {
      status(E.ultimoVisto ? 'Rastreamento perdido' : 'Procurando a mão…', 'alerta');
      if (E.ultimoVisto && perdido < 4000) aviso('Rastreamento perdido. Reposicione a mão.');
      else if (!calib.concluida) progressoCalib(0, 'Mostre sua mão aberta para a câmera.');
    }
  }
}

function ajustarDesempenho() {
  if (!E.desempenhoReduzido && E.tInferencia > 45) {
    E.desempenhoReduzido = true; E.intervalo = 66;
    cena.renderer.setPixelRatio(1); ajustarTamanho();
    aviso('Desempenho reduzido automaticamente para manter a fluidez.', 3000);
  }
}

const amostra = document.createElement('canvas'); amostra.width = 32; amostra.height = 24;
function verificarIluminacao(t) {
  if (t - E.brilhoT < 2000 || !E.fonte) return;
  E.brilhoT = t;
  try {
    const g = amostra.getContext('2d', { willReadFrequently: true });
    g.drawImage(E.fonte, 0, 0, 32, 24);
    const d = g.getImageData(0, 0, 32, 24).data;
    let soma = 0; for (let i = 0; i < d.length; i += 4) soma += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (soma / (d.length / 4) < 45) aviso('Procure um ambiente mais iluminado.', 2600);
  } catch { /* quadro indisponível */ }
}

/* ------------------------------------------------------------------ interface */
let tAviso;
function aviso(texto, ms = 2200) {
  const el = $('#aviso');
  if (!el.hidden && el.textContent === texto) { clearTimeout(tAviso); tAviso = setTimeout(() => (el.hidden = true), ms); return; }
  el.textContent = texto; el.hidden = false;
  clearTimeout(tAviso); tAviso = setTimeout(() => (el.hidden = true), ms);
}
function status(texto, tipo = '') {
  const s = $('#status'); s.className = 'anat-status' + (tipo ? ' ' + tipo : '');
  s.querySelector('span').textContent = texto;
}

function definirModo(m) {
  E.modo = m;
  document.querySelectorAll('.modos [data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === m)));
  if (E.desafio) encerrarDesafio();
  cena.definirModo(m);
  cena.destacarGrupo(null);
  $('#legenda').hidden = m !== 'didatico';
  $('#btn-lista').hidden = m !== 'identificacao';
  $('#video').classList.toggle('filtro-raiox', m === 'raiox');
  $('#congelado').classList.toggle('filtro-raiox', m === 'raiox');
  if (m !== 'identificacao') fecharPainelOsso();
}

function aplicarOpacidade() {
  const t = Number($('#opacidade').value) / 100;
  cena.definirOpacidade(Math.min(1, t * 1.6));
  const escurecer = Math.max(0, (t - 0.55) / 0.45);         // acima de 55%: o modelo predomina
  $('#video').style.opacity = String(1 - 0.85 * escurecer);
  $('#congelado').style.opacity = String(1 - 0.85 * escurecer);
}

function montarLegenda() {
  $('#legenda').innerHTML = Object.entries(dados.grupos).map(([g, v]) => `<button type="button" data-grupo="${g}" aria-pressed="false"><i style="background:${v.cor}"></i>${esc(v.nome)}</button>`).join('');
  $('#legenda').addEventListener('click', (e) => {
    const b = e.target.closest('[data-grupo]'); if (!b) return;
    const ativo = b.getAttribute('aria-pressed') !== 'true';
    document.querySelectorAll('#legenda [data-grupo]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', String(ativo));
    cena.destacarGrupo(ativo ? b.dataset.grupo : null);
  });
}

function montarLista() {
  const porGrupo = {};
  dados.ossos.forEach((o) => (porGrupo[o.grupo] = porGrupo[o.grupo] || []).push(o));
  $('#lista-corpo').innerHTML = Object.entries(dados.grupos).map(([g, v]) => `<h4><i style="background:${v.cor}"></i>${esc(v.nome)}</h4>
    <div class="itens">${(porGrupo[g] || []).map((o) => `<button type="button" data-osso="${o.id}">${esc(o.nome)}</button>`).join('')}</div>`).join('');
  $('#lista-corpo').addEventListener('click', (e) => {
    const b = e.target.closest('[data-osso]'); if (!b) return;
    $('#lista').close(); mostrarOsso(b.dataset.osso);
  });
}

function aoSelecionarOsso(id) {
  if (E.desafio) return responderDesafio(id);
  if (!id) { fecharPainelOsso(); return; }
  if (E.modo !== 'identificacao') definirModo('identificacao');
  mostrarOsso(id);
}

function mostrarOsso(id) {
  const o = dados.ossos.find((x) => x.id === id); if (!o) return;
  E.selecionado = id; cena.destacar(id);
  const p = $('#painel-osso');
  p.innerHTML = `
    <button class="btn btn-ghost btn-icon btn-sm fechar" type="button" data-fechar-osso aria-label="Fechar">✕</button>
    <span class="chip-grupo"><i style="background:${o.cor_didatica}"></i>${esc(o.grupo_nome)}</span>
    <h2 id="osso-nome" style="margin-top:8px">${esc(o.nome)}</h2>
    ${o.nome_alternativo ? `<p class="alt">${esc(o.nome_alternativo)}</p>` : ''}
    <dl>
      <dt>Localização</dt><dd>${esc(o.localizacao)}</dd>
      <dt>Descrição</dt><dd>${esc(o.descricao)}</dd>
      <dt>Função</dt><dd>${esc(o.funcao)}</dd>
      <dt>Articulações</dt><dd><ul>${o.articulacoes.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></dd>
      <dt>Curiosidade</dt><dd>${esc(o.curiosidade)}</dd>
    </dl>
    <details class="revisao"><summary>Pergunta de revisão</summary><p>${esc(o.pergunta_revisao)}</p></details>`;
  p.hidden = false;
}
function fecharPainelOsso() { $('#painel-osso').hidden = true; E.selecionado = null; cena?.destacar(null); }

/* ------------------------------------------------------------------ rótulos */
const RotulosArt = [
  ['phalanx_proximal_middle', 'MCF'], ['phalanx_middle_middle', 'IFP'], ['phalanx_distal_middle', 'IFD'],
  ['metacarpal_01', 'CMC'], ['phalanx_proximal_thumb', 'MCF'], ['phalanx_distal_thumb', 'IF'],
];
function atualizarRotulos() {
  const cont = $('#rotulos');
  const visivel = cena.visibilidade > 0.3 && (E.fase !== 'intro');
  if (!visivel || (!E.cfg.grupos && !E.cfg.nomes && !E.cfg.articulacoes)) { if (cont.innerHTML) cont.innerHTML = ''; return; }
  const W = cena.tela.largura;
  const pos = (v) => { const p = cena.projetar(v); if (E.espelhado) p.x = W - p.x; return p; };
  let html = '';
  if (E.cfg.grupos) {
    for (const [g, v] of Object.entries(dados.grupos)) {
      const c = cena.centroGrupo(g); if (!c) continue;
      const p = pos(c);
      html += `<span class="rotulo grupo" style="left:${p.x}px;top:${p.y}px;color:${v.cor}">${esc(v.nome.split(' (')[0])}</span>`;
    }
  }
  if (E.cfg.nomes) {
    const ids = E.selecionado ? [E.selecionado] : cena.grupoDestaque ? dados.ossos.filter((o) => o.grupo === cena.grupoDestaque).map((o) => o.id) : [];
    for (const id of ids) {
      const c = cena.centroOsso(id); if (!c) continue;
      const p = pos(c); const o = dados.ossos.find((x) => x.id === id);
      html += `<span class="rotulo" style="left:${p.x}px;top:${p.y - 18}px">${esc(o.nome.replace(/ \(.+\)/, ''))}</span>`;
    }
  }
  if (E.cfg.articulacoes) {
    for (const [id, nome] of RotulosArt) {
      const c = cena.pontoProximal(id); if (!c) continue;
      const p = pos(c);
      html += `<span class="rotulo ponto" style="left:${p.x}px;top:${p.y}px"></span><span class="rotulo art" style="left:${p.x + 22}px;top:${p.y}px">${nome}</span>`;
    }
    const c = cena.pontoProximal('carpal_lunate');
    if (c) { const p = pos(c); html += `<span class="rotulo art" style="left:${p.x}px;top:${p.y + 6}px">Radiocarpal</span>`; }
  }
  cont.innerHTML = html;
}

/* ------------------------------------------------------------------ desafio */
function abrirDesafio() {
  fecharPainelOsso();
  E.desafio = true;
  document.querySelectorAll('.modos [data-acao="desafio"]').forEach((b) => b.setAttribute('aria-pressed', 'true'));
  document.querySelectorAll('.modos [data-modo]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  cena.definirModo('desafio'); cena.destacar(null); cena.destacarGrupo(null);
  $('#legenda').hidden = true; $('#btn-lista').hidden = true;
  const p = $('#painel-desafio');
  p.innerHTML = `<button class="btn btn-ghost btn-icon btn-sm fechar" type="button" data-sair-desafio aria-label="Sair do desafio">✕</button>
    <p class="eyebrow" id="desafio-titulo">Desafio Anatômico da Mão</p>
    <p style="margin:6px 0 0;font-size:13.5px;color:var(--text-2)">Escolha um nível. Toque no osso pedido — com a mão ao vivo, na imagem congelada ou no modelo 3D.</p>
    <div class="niveis">${Object.entries(Desafio.niveis).map(([k, v]) => `<button class="btn" type="button" data-nivel="${k}">${v.nome}<small>${v.descricao}</small></button>`).join('')}</div>`;
  p.hidden = false;
}

function perguntaAtual(retorno = '', tipo = '') {
  const q = desafio.atual();
  if (!q) return resultadoDesafio();
  const p = $('#painel-desafio');
  p.innerHTML = `<button class="btn btn-ghost btn-icon btn-sm fechar" type="button" data-sair-desafio aria-label="Sair do desafio">✕</button>
    <div class="placar"><span>Pergunta <b>${desafio.i + 1}/${desafio.perguntas.length}</b></span><span>Pontos <b>${desafio.pontos}</b></span></div>
    <p class="pergunta" id="desafio-titulo">${esc(q.texto)}</p>
    <div class="linha"><button class="btn btn-sm" type="button" data-dica>Dica</button><button class="btn btn-sm btn-ghost" type="button" data-pular>Pular</button></div>
    ${retorno ? `<p class="retorno ${tipo}" role="status">${esc(retorno)}</p>` : ''}`;
}

function responderDesafio(id) {
  if (!id || E.travaDesafio) return;
  const r = desafio.responder(id); if (!r) return;
  const q = desafio.atual();
  if (r.resultado === 'acerto') {
    cena.fixarCor(id, '#3ddc84');
    E.travaDesafio = true;
    perguntaAtual(`${r.mensagem} (+${r.pontos})`, 'acerto');
    setTimeout(() => { cena.fixarCor(id, null); cena.destacarGrupo(null); E.travaDesafio = false; desafio.proxima(); perguntaAtual(); }, 1700);
  } else if (r.resultado === 'revelado') {
    cena.piscar(id, '#ff6b5a', 700);
    E.travaDesafio = true;
    if (q.tipo === 'osso') cena.fixarCor(q.alvo, '#3ddc84'); else cena.destacarGrupo(q.alvo);
    perguntaAtual(r.mensagem, 'erro');
    setTimeout(() => { if (q.tipo === 'osso') cena.fixarCor(q.alvo, null); cena.destacarGrupo(null); E.travaDesafio = false; desafio.proxima(); perguntaAtual(); }, 2600);
  } else {
    cena.piscar(id, '#ff6b5a', 800);
    let msg = r.mensagem;
    if (desafio.errosPergunta >= 2) msg += ' ' + desafio.dica();
    if (desafio.errosPergunta >= 2 && q.tipo === 'grupo') cena.destacarGrupo(q.alvo);
    perguntaAtual(msg, 'erro');
  }
}

function resultadoDesafio() {
  const s = desafio.resumo();
  $('#painel-desafio').innerHTML = `<button class="btn btn-ghost btn-icon btn-sm fechar" type="button" data-sair-desafio aria-label="Sair do desafio">✕</button>
    <p class="eyebrow" id="desafio-titulo">Resultado · ${Desafio.niveis[desafio.nivel].nome}</p>
    <p class="pergunta">${s.pontos} pontos</p>
    <div class="placar"><span>Acertos <b>${s.acertos}</b></span><span>Erros <b>${s.erros}</b></span><span>Aproveitamento <b>${s.percentual}%</b></span></div>
    ${s.revisar.length ? `<p class="retorno">Para revisar: ${esc(s.revisar.join(', '))}.</p>` : '<p class="retorno acerto">Excelente! Nenhuma estrutura para revisar.</p>'}
    <div class="linha"><button class="btn btn-sm btn-primary" type="button" data-nivel="${desafio.nivel}">Jogar de novo</button><button class="btn btn-sm" type="button" data-niveis>Outro nível</button></div>`;
}

function encerrarDesafio() {
  E.desafio = false; E.travaDesafio = false;
  $('#painel-desafio').hidden = true;
  document.querySelectorAll('.modos [data-acao="desafio"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  Object.keys(cena.ossos).forEach((id) => cena.fixarCor(id, null));
  cena.destacarGrupo(null);
}

$('#painel-desafio').addEventListener('click', (e) => {
  const n = e.target.closest('[data-nivel]');
  if (n) { desafio.iniciar(n.dataset.nivel); perguntaAtual(); return; }
  if (e.target.closest('[data-niveis]')) return abrirDesafio();
  if (e.target.closest('[data-dica]')) {
    const q = desafio.atual(); const d = desafio.dica();
    if (q?.tipo === 'grupo') cena.destacarGrupo(q.alvo);
    perguntaAtual(d);
    return;
  }
  if (e.target.closest('[data-pular]')) { desafio.erros += 1; desafio.revisar.add(desafio.atual().alvo); cena.destacarGrupo(null); desafio.proxima(); perguntaAtual(); return; }
  if (e.target.closest('[data-sair-desafio]')) { encerrarDesafio(); definirModo(E.modo === 'desafio' ? 'anatomico' : E.modo); }
});

/* ------------------------------------------------------------------ eventos */
$('#btn-iniciar').addEventListener('click', () => iniciarCamera().catch(() => {}));
$('#btn-sem-camera').addEventListener('click', () => explorar3D(true));
document.querySelector('.modos').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !cena) return;
  if (b.dataset.modo) return definirModo(b.dataset.modo);
  if (b.dataset.acao === 'congelar') {
    if (E.fase === 'vivo') congelar();
    else if (E.fase === 'congelado') entrarVivo();
    else aviso('Inicie a câmera para congelar uma imagem.');
  }
  if (b.dataset.acao === 'desafio') { if (E.desafio) { encerrarDesafio(); definirModo('anatomico'); } else abrirDesafio(); }
});
$('#opacidade').addEventListener('input', () => cena && aplicarOpacidade());
$('#barra-congelado').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cong]'); if (!b) return;
  if (b.dataset.cong === 'vivo') return entrarVivo();
  marcarCongelado(b.dataset.cong);
  if (b.dataset.cong === 'explorar') { cena.definirVisibilidade(1); explorar3D(false); }
  else { $('#palco').classList.remove('explorando'); cena.explorar(false); aplicarEspelho(E.facing === 'user' && !IMAGEM_TESTE); }
});
$('#painel-osso').addEventListener('click', (e) => { if (e.target.closest('[data-fechar-osso]')) fecharPainelOsso(); });
$('#btn-lista').addEventListener('click', () => $('#lista').showModal());
$('#btn-config').addEventListener('click', () => $('#config').showModal());
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fechar]')) d.close(); }));
['grupos', 'nomes', 'articulacoes'].forEach((k) => $('#cfg-' + k).addEventListener('change', (e) => { E.cfg[k] = e.target.checked; }));
$('#cfg-recalibrar').addEventListener('click', () => { $('#config').close(); if (E.fase === 'vivo') iniciarCalibracao(); else aviso('Inicie a câmera para recalibrar.'); });
$('#cfg-trocar').addEventListener('click', async () => {
  $('#config').close();
  E.facing = E.facing === 'user' ? 'environment' : 'user';
  if (E.stream) { await iniciarCamera().catch(() => {}); aviso(E.facing === 'user' ? 'Câmera frontal' : 'Câmera traseira'); }
});
$('#cfg-parar').addEventListener('click', () => { $('#config').close(); pararCamera(); E.fase = 'intro'; $('#intro').hidden = false; status('Câmera desligada'); });
document.querySelectorAll('[data-mao]').forEach((b) => b.addEventListener('click', () => { $('#config').close(); cena.posarRepouso(b.dataset.mao); explorar3D(true); }));
$('#btn-tela').addEventListener('click', () => {
  const el = document.documentElement;
  if (document.fullscreenElement) document.exitFullscreen();
  else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => aviso('Tela cheia indisponível neste navegador.'));
});

/* ------------------------------------------------------------------ verificação com imagem */
async function modoTeste(arquivo) {
  // Usado apenas para testes reproduzíveis: alimenta o rastreador com uma imagem em vez da câmera.
  const img = new Image(); img.src = arquivo; await img.decode();
  E.fonte = img;
  const v = $('#video'); v.hidden = true;
  const c = $('#congelado'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); c.hidden = false;
  await prepararRastreador();
  entrarVivo();
  $('#video').hidden = true; $('#congelado').hidden = false;
}

carregarBase().then(() => {
  aplicarOpacidade();
  window.__anat = { E, cena, calib, get rastreador() { return rastreador; }, dados, desafio, selecao };   // diagnóstico
  if (IMAGEM_TESTE && /^[\w./-]+\.(jpe?g|png|webp)$/i.test(IMAGEM_TESTE)) modoTeste(IMAGEM_TESTE).catch((e) => console.error(e));
}).catch((e) => {
  console.error(e);
  mostrarErroIntro('O modelo anatômico 3D não pôde ser carregado. Verifique a conexão e recarregue a página.');
});
