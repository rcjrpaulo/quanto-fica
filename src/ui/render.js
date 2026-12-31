// Transforma o resultado dos módulos de cálculo em HTML. Roda igual no build (páginas estáticas)
// e no navegador (resultado ao vivo), então o que o Google lê é o mesmo que a pessoa vê.
// Este arquivo só reúne: cada assunto mora em src/ui/render/.
export * from './render/pecas.js';
export * from './render/impostos.js';
export * from './render/salario.js';
export * from './render/demissao.js';
export * from './render/jornada.js';
export * from './render/pj.js';
export * from './render/financas.js';
