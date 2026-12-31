// Junta os módulos do navegador num arquivo só, sem ferramenta externa. É simples de propósito e por isso tem
// regras: import/export só nas formas que as expressões abaixo reconhecem e nome de primeiro nível único no
// pacote inteiro (os módulos passam a dividir o mesmo escopo). O que fugir disso faz o build parar.

/** Módulos do pacote, em src/, cada um depois dos que ele importa. */
export const MODULOS = [
  'calc/util.js',
  'calc/datas.js',
  'calc/tabelas.js',
  'calc/inss.js',
  'calc/irrf.js',
  'calc/salario.js',
  'calc/decimo.js',
  'calc/ferias.js',
  'calc/rescisao.js',
  'calc/jornada.js',
  'calc/fgts.js',
  'calc/seguro.js',
  'calc/mei.js',
  'calc/financas.js',
  'calc/cltpj.js',
  'ui/render/pecas.js',
  'ui/render/impostos.js',
  'ui/render/salario.js',
  'ui/render/demissao.js',
  'ui/render/jornada.js',
  'ui/render/pj.js',
  'ui/render/financas.js',
  'ui/seguro.js',
  'ui/calculadoras/campos.js',
  'ui/calculadoras/salario.js',
  'ui/calculadoras/demissao.js',
  'ui/calculadoras/jornada.js',
  'ui/calculadoras/pj.js',
  'ui/calculadoras/financas.js',
  'ui/calculadoras.js',
  'ui/guardado.js',
  'ui/formulario.js',
  'ui/privacidade.js',
  'ui/app.js',
];

export function juntaModulos({ nome, tabelas, modulos, leModulo }) {
  const nomes = new Map();
  let saida = `/* ${nome} — gerado por scripts/build.js; não edite. */\n(function(){"use strict";\nconst TABELAS=${JSON.stringify(tabelas)};\n`;
  for (const m of modulos) {
    const original = leModulo(m);
    let codigo = original;
    codigo = codigo.replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '');
    codigo = codigo.replace(/^export\s+\{[^}]*\};?[ \t]*$/gm, '');
    codigo = codigo.replace(/^export\s+(?=(async\s+)?(function|const|let|class)\s)/gm, '');
    if (/^(import|export)\s/m.test(codigo)) throw new Error(`Sobrou import/export em ${m}`);
    // apelido (a as b) e import sem chaves sumiriam em silêncio na limpeza acima e só quebrariam no navegador
    if (/^import\s+(?!\{)|^import\s+\{[^}]*\sas\s/m.test(original))
      throw new Error(`Import não aceito no pacote em ${m}`);
    for (const x of codigo.matchAll(/^(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      if (nomes.has(x[1])) throw new Error(`Nome repetido no pacote: "${x[1]}" em ${m} e ${nomes.get(x[1])}`);
      nomes.set(x[1], m);
    }
    codigo = codigo
      .replace(/\/\*\*[\s\S]*?\*\/\n?/g, '')
      .replace(/^\s*\/\/.*\n/gm, '')
      .replace(/^[ \t]+/gm, '')
      .replace(/\n{2,}/g, '\n');
    saida += `// ${m}\n${codigo}\n`;
  }
  return saida + '})();\n';
}
