// ERREAXP · QR Codes gerados localmente no navegador (biblioteca qrcode-generator, MIT, em assets/js/vendor).
// Nenhum serviço externo é consultado.
import { BASE, esc, aviso } from './dados.js';
import { ICON } from './icones.js';

let _lib;
function biblioteca() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (_lib) return _lib;
  _lib = new Promise((ok, falha) => {
    const sc = document.createElement('script');
    sc.src = new URL('assets/js/vendor/qrcode.js', BASE).href;
    sc.onload = () => ok(window.qrcode);
    sc.onerror = () => falha(new Error('Biblioteca de QR Code não carregou'));
    document.head.appendChild(sc);
  });
  return _lib;
}

/**
 * Desenha o QR em um canvas: preto sobre branco, zona de silêncio de 4 módulos, correção de erro "M".
 * @param {string} texto   endereço a codificar
 * @param {number} px      tamanho aproximado em pixels
 * @param {string} [rotulo] texto opcional impresso abaixo do código (para PNG/impressão)
 */
export async function desenharQR(texto, px = 512, rotulo = '') {
  const qrcode = await biblioteca();
  const q = qrcode(0, 'M');
  q.addData(texto, 'Byte');
  q.make();
  const n = q.getModuleCount();
  const margem = 4;
  const total = n + margem * 2;
  const cel = Math.max(1, Math.floor(px / total));
  const lado = cel * total;
  const faixa = rotulo ? Math.round(lado * 0.14) : 0;
  const c = document.createElement('canvas');
  c.width = lado; c.height = lado + faixa;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (q.isDark(y, x)) g.fillRect((x + margem) * cel, (y + margem) * cel, cel, cel);
  }
  if (rotulo) {
    g.fillStyle = '#111';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = Math.round(faixa * 0.42);
    g.font = `700 ${fs}px Manrope, system-ui, sans-serif`;
    while (g.measureText(rotulo).width > lado * 0.9 && fs > 10) { fs -= 1; g.font = `700 ${fs}px Manrope, system-ui, sans-serif`; }
    g.fillText(rotulo, lado / 2, lado + faixa * 0.25);
  }
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', `QR Code para ${texto}`);
  return c;
}

const nomeArquivo = (id) => `erreaxp-qr-${id}.png`;

export async function baixarPNG(obj, url) {
  const c = await desenharQR(url, 1024, obj.nome);
  const a = document.createElement('a');
  a.download = nomeArquivo(obj.id);
  a.href = c.toDataURL('image/png');
  document.body.appendChild(a); a.click(); a.remove();
}

export async function compartilhar(obj, url) {
  const dados = { title: `ERREAXP · ${obj.nome}`, text: `Explore “${obj.nome}” em 3D e realidade aumentada.`, url };
  try {
    if (navigator.share) {
      // Tenta compartilhar também a imagem do QR quando o sistema permitir.
      const c = await desenharQR(url, 1024, obj.nome);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
      const arq = blob && new File([blob], nomeArquivo(obj.id), { type: 'image/png' });
      if (arq && navigator.canShare?.({ files: [arq] })) await navigator.share({ ...dados, files: [arq] });
      else await navigator.share(dados);
      return;
    }
  } catch (e) { if (e?.name === 'AbortError') return; }
  await copiar(url);
}

export async function copiar(url) {
  try { await navigator.clipboard.writeText(url); aviso('Link copiado'); }
  catch { prompt('Copie o endereço:', url); }
}

export async function imprimir(obj, url) {
  const c = await desenharQR(url, 1024);
  let folha = document.querySelector('.print-sheet');
  if (!folha) { folha = document.createElement('div'); folha.className = 'print-sheet'; document.body.appendChild(folha); }
  folha.innerHTML = `<h1>${esc(obj.nome)}</h1><p>Escaneie para explorar em 3D e realidade aumentada</p>
    <img src="${c.toDataURL('image/png')}" alt="QR Code"><br><code>${esc(url)}</code><footer>ERREAXP</footer>`;
  document.body.classList.add('print-qr');
  const fim = () => { document.body.classList.remove('print-qr'); window.removeEventListener('afterprint', fim); };
  window.addEventListener('afterprint', fim);
  setTimeout(() => window.print(), 60);
}

let _dlg;
/** Abre a janela do QR Code com download, compartilhamento, cópia e impressão. */
export async function abrirQR(obj, url) {
  if (!_dlg) {
    _dlg = document.createElement('dialog');
    _dlg.className = 'modal';
    _dlg.setAttribute('aria-labelledby', 'qr-titulo');
    document.body.appendChild(_dlg);
    _dlg.addEventListener('click', (e) => { if (e.target === _dlg) _dlg.close(); });
  }
  _dlg.innerHTML = `
    <div class="modal-head"><div><h2 id="qr-titulo">${esc(obj.nome)}</h2><p>QR Code individual deste objeto</p></div>
      <button class="btn btn-ghost btn-icon" data-a="fechar" aria-label="Fechar">${ICON.fechar}</button></div>
    <div class="modal-body">
      <div class="qr-box" data-qr></div>
      <div class="qr-url">${esc(url)}</div>
      <div class="btn-row">
        <button class="btn btn-primary" data-a="png">${ICON.baixar} Baixar PNG</button>
        <button class="btn" data-a="share">${ICON.compartilhar} Compartilhar</button>
        <button class="btn" data-a="copy">${ICON.copiar} Copiar link</button>
        <button class="btn" data-a="print">${ICON.imprimir} Imprimir</button>
      </div>
    </div>`;
  _dlg.querySelector('[data-qr]').appendChild(await desenharQR(url, 600));
  _dlg.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'fechar') _dlg.close();
    if (a === 'png') baixarPNG(obj, url);
    if (a === 'share') compartilhar(obj, url);
    if (a === 'copy') copiar(url);
    if (a === 'print') { _dlg.close(); imprimir(obj, url); }
  };
  _dlg.showModal();
}
