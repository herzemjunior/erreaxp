// ERREAXP Anatomy · Desafio Anatômico da Mão (pontuação local, sem cadastro).
const NIVEIS = {
  iniciante: { nome: 'Iniciante', descricao: 'Grupos de ossos' },
  intermediario: { nome: 'Intermediário', descricao: 'Metacarpos e falanges' },
  avancado: { nome: 'Avançado', descricao: 'Ossos do carpo, rádio e ulna' },
};
const PERGUNTAS_POR_RODADA = 8;
const embaralhar = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export class Desafio {
  constructor(dados) {
    this.dados = dados;
    this.info = Object.fromEntries(dados.ossos.map((o) => [o.id, o]));
  }
  static get niveis() { return NIVEIS; }

  iniciar(nivel) {
    this.nivel = nivel;
    let pool;
    if (nivel === 'iniciante') {
      pool = Object.entries(this.dados.grupos).map(([g, v]) => ({ tipo: 'grupo', alvo: g, texto: `Localize um osso do grupo: ${v.nome.toLowerCase()}` }));
    } else if (nivel === 'intermediario') {
      pool = this.dados.ossos.filter((o) => ['metacarpo', 'falange_proximal', 'falange_media', 'falange_distal'].includes(o.grupo))
        .map((o) => ({ tipo: 'osso', alvo: o.id, texto: `Selecione: ${o.nome.toLowerCase().replace(/^(\w)/, (c) => c)}` }));
    } else {
      pool = this.dados.ossos.filter((o) => ['carpo', 'antebraco'].includes(o.grupo))
        .map((o) => ({ tipo: 'osso', alvo: o.id, texto: `Localize o ${o.nome.split(' (')[0].toLowerCase()}` }));
    }
    this.perguntas = embaralhar(pool).slice(0, PERGUNTAS_POR_RODADA);
    this.i = 0; this.pontos = 0; this.acertos = 0; this.erros = 0; this.revisar = new Set();
    this.errosPergunta = 0; this.dicaUsada = false;
    return this.atual();
  }

  atual() { return this.perguntas[this.i] || null; }

  /** Avalia a resposta. Devolve { resultado: 'acerto'|'erro'|'revelado', mensagem, pontos }. */
  responder(id) {
    const p = this.atual(); if (!p || !id) return null;
    const osso = this.info[id];
    const certo = p.tipo === 'grupo' ? osso?.grupo === p.alvo : id === p.alvo;
    if (certo) {
      const ganho = this.dicaUsada || this.errosPergunta >= 2 ? 50 : 100;
      this.pontos += ganho; this.acertos += 1;
      const alvo = p.tipo === 'osso' ? this.info[p.alvo] : osso;
      const msg = p.tipo === 'grupo' ? `Correto! ${osso.nome} pertence a ${osso.grupo_nome.toLowerCase()}.` : `Correto! ${alvo.funcao}`;
      return { resultado: 'acerto', mensagem: msg, pontos: ganho };
    }
    this.erros += 1; this.errosPergunta += 1;
    this.revisar.add(p.tipo === 'osso' ? p.alvo : p.alvo);
    if (this.errosPergunta >= 3) {
      return { resultado: 'revelado', mensagem: p.tipo === 'osso' ? `A resposta é ${this.info[p.alvo].nome}: ${this.info[p.alvo].localizacao}` : `Os ossos destacados pertencem a ${this.dados.grupos[p.alvo].nome.toLowerCase()}.`, pontos: 0 };
    }
    return { resultado: 'erro', mensagem: `Essa estrutura é ${osso ? osso.nome : 'outra região'}, não corresponde à pergunta. Tente novamente.`, pontos: 0 };
  }

  dica() {
    const p = this.atual(); if (!p) return '';
    this.dicaUsada = true;
    return p.tipo === 'osso' ? this.info[p.alvo].dica : `Dica: procure os ossos ${this.dados.grupos[p.alvo].nome.toLowerCase()} destacados.`;
  }

  proxima() { this.i += 1; this.errosPergunta = 0; this.dicaUsada = false; return this.atual(); }

  resumo() {
    const total = this.acertos + this.erros;
    const nomes = [...this.revisar].map((a) => this.info[a]?.nome || this.dados.grupos[a]?.nome).filter(Boolean);
    return { pontos: this.pontos, acertos: this.acertos, erros: this.erros, percentual: this.perguntas.length ? Math.round((this.acertos / this.perguntas.length) * 100) : 0, revisar: nomes };
  }
}
