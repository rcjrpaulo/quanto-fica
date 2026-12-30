import { readFileSync, readdirSync } from 'node:fs';

const pasta = new URL('../data/tabelas/', import.meta.url);
export const tabelas = {};
for (const arq of readdirSync(pasta)) {
  if (arq.endsWith('.json')) tabelas[arq.replace('.json', '')] = JSON.parse(readFileSync(new URL(arq, pasta), 'utf8'));
}
export const t26 = tabelas['2026'];
export const t27 = tabelas['2027'];
