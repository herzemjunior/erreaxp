// ERREAXP · orientação breve antes da realidade aumentada.
// A câmera só é ativada pelo toque explícito em "Entendi, iniciar experiência".
import { ICON } from './icones.js';
import { guardar, ler } from './dados.js';

const PASSOS = [
  'Procure uma superfície plana, como uma mesa ou o chão.',
  'Segure o celular e aponte a câmera para a superfície.',
  'Movimente o celular lentamente para reconhecer o ambiente.',
  'Aguarde o reconhecimento da superfície.',
  'Toque para posicionar o objeto. Use dois dedos para girar e mudar a escala.',
  'Caminhe ao redor para ver outras perspectivas.',
];

export function guiaJaVisto() { return ler('guia-ra-dispensado', false) === true; }

/**
 * Abre o guia. `aoIniciar` é chamado de forma síncrona dentro do clique em
 * "Entendi, iniciar experiência" — iOS e WebXR exigem que activateAR() ocorra no próprio gesto.
 */
export function abrirGuia(dialogo, aoIniciar) {
  const lista = dialogo.querySelector('#passos-ra');
  if (!lista.children.length) {
    lista.innerHTML = PASSOS.map((t, i) => `<li>${ICON.passos[i]}<span>${t}</span></li>`).join('');
  }
  return new Promise((resolver) => {
    const iniciar = dialogo.querySelector('#iniciar-ra');
    const fim = (ok) => {
      iniciar.onclick = null; dialogo.onclose = null; dialogo.onclick = null;
      if (dialogo.open) dialogo.close();
      resolver(ok);
    };
    iniciar.onclick = () => {
      if (dialogo.querySelector('#nao-mostrar').checked) guardar('guia-ra-dispensado', true);
      fim(true);
      aoIniciar?.();
    };
    dialogo.onclick = (e) => { if (e.target === dialogo || e.target.closest('[data-fechar]')) fim(false); };
    dialogo.onclose = () => fim(false);
    dialogo.showModal();
    iniciar.focus();
  });
}
