// O app.js publicado é a junção de src/calc e src/ui feita por scripts/_empacotador.js. Os outros testes rodam
// os módulos soltos; estes garantem que o arquivo juntado tem tudo, na ordem certa, e funciona numa página.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { JSDOM } from 'jsdom';
import { empacota } from '../scripts/build.js';
import { MODULOS } from '../scripts/_empacotador.js';
import { CALCULADORAS } from '../src/ui/calculadoras.js';
import { DE_SALARIO } from '../src/ui/calculadoras/salario.js';
import { DE_DEMISSAO } from '../src/ui/calculadoras/demissao.js';
import { DE_JORNADA } from '../src/ui/calculadoras/jornada.js';
import { DE_PJ } from '../src/ui/calculadoras/pj.js';
import { DE_FINANCAS } from '../src/ui/calculadoras/financas.js';
import { hojeBrasil } from '../src/calc/datas.js';
import { anoVigente } from '../src/calc/tabelas.js';
import { salarioLiquido } from '../src/calc/salario.js';
import { brl } from '../src/calc/util.js';
import { formulario } from '../src/site/form.js';
import { raiz } from './_site.js';
import { tabelas } from './_tabelas.js';

const ler = m => readFileSync(join(raiz, 'src', m), 'utf8');
const importados = m =>
  [...ler(m).matchAll(/^(?:import|export)\s[^;]*?from\s+'([^']+)';$/gm)].map(x => posix.join(posix.dirname(m), x[1]));
/** Arquivo que só reexporta (render.js): não entra no pacote, quem entra são os que ele reúne. */
const soReune = m =>
  !ler(m)
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/^export \* from '[^']+';$/gm, '')
    .trim();
const dependencias = m => importados(m).flatMap(x => (soReune(x) ? dependencias(x) : [x]));

test('empacotador: a lista tem todos os módulos que o app.js alcança, cada um depois dos que ele importa', () => {
  const alcancados = new Set();
  const visita = m => {
    if (alcancados.has(m)) return;
    alcancados.add(m);
    dependencias(m).forEach(visita);
  };
  visita('ui/app.js');
  assert.deepEqual([...MODULOS].sort(), [...alcancados].sort());
  for (const m of MODULOS)
    for (const d of dependencias(m)) assert.ok(MODULOS.indexOf(d) < MODULOS.indexOf(m), `${d} vem antes de ${m}`);
});

test('empacotador: recusa os imports que quebrariam só no navegador', () => {
  const junta = codigo => () => empacota(['x.js'], () => codigo);
  assert.throws(junta("import { a as b } from './a.js';\nb();\n"), /Import não aceito no pacote em x\.js/);
  assert.throws(junta("import './efeito.js';\nimport { a } from './a.js';\n"), /Import não aceito/);
  assert.throws(junta("import * as tudo from './a.js';\n"), /Import não aceito/);
  assert.doesNotThrow(junta("import {\n  a,\n  b,\n} from './a.js';\na(b);\n"));
});

test('empacotador: o arquivo juntado roda numa página e calcula igual ao módulo', () => {
  const hoje = hojeBrasil();
  const t = tabelas[anoVigente(tabelas, hoje)];
  const def = CALCULADORAS['salario-liquido'];
  const form = formulario('salario-liquido', def, { t, hoje, base: '', tabelas, ano: t.ano }, tabelas);
  const dom = new JSDOM(
    `<html data-base=""><body>${form.html}<div id="resultado"></div><p id="status"></p></body></html>`,
    {
      url: 'https://exemplo.com.br/salario-liquido/?bruto=7350',
      runScripts: 'outside-only',
    }
  );
  dom.window.eval(empacota());
  const { document } = dom.window;
  // o jsdom pode ainda estar em "loading": dispara o mesmo evento que o navegador dispararia
  document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  assert.equal(
    document.querySelector('#resultado .res-valor').textContent,
    brl(salarioLiquido({ bruto: 7350 }, t).liquido)
  );
});

test('catálogo: toda calculadora definida aparece na lista do site', () => {
  const definidas = Object.keys({ ...DE_SALARIO, ...DE_DEMISSAO, ...DE_JORNADA, ...DE_PJ, ...DE_FINANCAS });
  assert.deepEqual(Object.keys(CALCULADORAS).sort(), definidas.sort());
  for (const [slug, def] of Object.entries(CALCULADORAS)) assert.ok(def, slug);
});
