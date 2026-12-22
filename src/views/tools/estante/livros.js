// Biblioteca de processos: um livro para cada processo do SUPPLY.
// Cores, proporções e motivos das capas vêm do catálogo da estante "complete-shelf" (mintdotgg/mint-playground, MIT),
// a mesma usada na Biblioteca do Hub. Os 6 primeiros foram escolhidos para combinar com a paleta da logo.
import { PROCESSOS } from '../../../lib/processos.js';

// [motivo, capa, detalhe, tinta, altura em polegadas]
const EDICOES = [
  ['schematic', '#2053ce', '#FAD705', '#eee5cf', 2.16],
  ['steps', '#1c304b', '#c34d43', '#f1e7d4', 2.12],
  ['continuum', '#356be9', '#c7a45e', '#eee7d6', 2.2],
  ['runner', '#FAD705', '#8e2f36', '#272523', 2.06],
  ['circuit', '#25282a', '#c84a3f', '#eee4ce', 2.14],
  ['lattice', '#123da1', '#d5a756', '#f4ead7', 2.1],
];

export const MARCA = 'HUB · SUPPLY';
export const SELO = 'PROCESSOS DO SUPPLY';
export const SELO_LOMBADA = 'IA';

export const LIVROS = PROCESSOS.map((p, i) => {
  const [motif, cover, accent, ink, height] = EDICOES[i % EDICOES.length];
  return {
    id: p.cod,
    indice: i,
    title: p.titulo,
    shortTitle: p.curto,
    author: `${p.cod} · dono: ${p.dono}`,
    description: p.obj,
    quote: p.etapas.map((e) => e[0]).join(' → '),
    quoteBy: `INDICADORES: ${p.ind.toUpperCase()}`,
    motif,
    cover,
    accent,
    ink,
    height,
    thickness: 0.16 + Math.min(16, Math.max(2, p.etapas.length * 2)) * 0.009,
  };
});

export const TOTAL_ETAPAS = PROCESSOS.reduce((s, p) => s + p.etapas.length, 0);
