// ERREAXP · ícones em linha (SVG, traço 1.6) — sem dependências externas.
const s = (body, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  marca: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 3 28 10v12L16 29 4 22V10L16 3Z" stroke="#eef1f4" stroke-width="1.4"/><path d="M4 10l12 7 12-7M16 17v12" stroke="#eef1f4" stroke-width="1.4" opacity=".45"/><circle cx="16" cy="17" r="2.6" fill="#8fe0d4"/></svg>`,
  cubo: s('<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>'),
  ra: s('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M12 7.5 16 9.75v4.5L12 16.5l-4-2.25v-4.5L12 7.5Z"/><path d="M8 9.75 12 12l4-2.25M12 12v4.5"/>'),
  qr: s('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2"/>'),
  busca: s('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  voltar: s('<path d="M15 5 8 12l7 7"/>'),
  fechar: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  girar: s('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4h-4"/>'),
  camera: s('<path d="M4 12h3M17 12h3M12 4v3M12 17v3"/><circle cx="12" cy="12" r="4"/>'),
  telaCheia: s('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  baixar: s('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  compartilhar: s('<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>'),
  copiar: s('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  imprimir: s('<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>'),
  info: s('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  play: s('<path d="M8 5.5v13l10.5-6.5L8 5.5Z"/>'),
  pausa: s('<path d="M8.5 5.5v13M15.5 5.5v13"/>'),
  mais: s('<path d="M12 5v14M5 12h14"/>'),
  alvo: s('<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),

  // Ilustrações do guia de RA (48×48)
  passos: [
    // 1. superfície plana
    `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 32 20 24h22L28 32H6Z"/><path d="M10 36v-4M38 32v4" opacity=".5"/><path d="M24 12v8M20 16l4 4 4-4" opacity=".7"/></svg>`,
    // 2. celular apontado
    `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="17" y="6" width="14" height="24" rx="3"/><path d="M22 26h4"/><path d="M14 40l10-6 10 6" opacity=".6"/><path d="M24 30v4" stroke-dasharray="2 2"/></svg>`,
    // 3. movimente lentamente
    `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="mover"><rect x="17" y="10" width="14" height="22" rx="3"/><path d="M22 28h4"/></g><path d="M8 38c5 3 27 3 32 0" opacity=".6"/><path d="M8 20l-3 3 3 3M40 20l3 3-3 3" opacity=".6"/></svg>`,
    // 4. aguarde o reconhecimento
    `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 30 20 22h22L28 30H6Z"/><g class="scan"><circle cx="21" cy="26" r="1.2" fill="currentColor"/><circle cx="27" cy="24.5" r="1.2" fill="currentColor"/><circle cx="17" cy="28" r="1.2" fill="currentColor"/><circle cx="31" cy="27" r="1.2" fill="currentColor"/></g><path d="M18 12a8 8 0 0 1 12 0M21 15a4 4 0 0 1 6 0" opacity=".6"/></svg>`,
    // 5. posicione o objeto
    `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 34 20 26h22L28 34H6Z" opacity=".6"/><path d="M24 10l7 4v8l-7 4-7-4v-8l7-4Z"/><path d="M17 14l7 4 7-4M24 18v8"/></svg>`,
    // 6. caminhe ao redor
    `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 18l5 3v6l-5 3-5-3v-6l5-3Z"/><g class="orbit"><ellipse cx="24" cy="24" rx="17" ry="17" stroke-dasharray="3 4" opacity=".6"/><circle cx="41" cy="24" r="2.2" fill="currentColor"/></g></svg>`,
  ],
};
