import { readFileSync, readdirSync } from 'node:fs';

const leJson = (url) => JSON.parse(readFileSync(url, 'utf8'));
const pasta = new URL('../data/tabelas/', import.meta.url);

/** Tabelas reais do site. Use só para conferir estrutura e coerência, nunca um valor provisório. */
export const tabelas = {};
for (const arq of readdirSync(pasta)) {
  if (arq.endsWith('.json')) tabelas[arq.replace('.json', '')] = leJson(new URL(arq, pasta));
}
export const t26 = tabelas['2026'];
/** Cópia congelada da tabela provisória de 2027 (30/12/2026): as contas à mão não quebram quando a portaria de janeiro sair. */
export const t27 = leJson(new URL('./fixtures/tabela-2027-provisoria.json', import.meta.url));
