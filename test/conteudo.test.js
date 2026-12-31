import test from 'node:test';
import assert from 'node:assert/strict';
import { lerConteudo, avalia, extraiFaq, contaPalavras, semTags } from '../src/site/conteudo.js';

test('cabeçalho e corpo dos arquivos de conteúdo', () => {
  const r = lerConteudo('---\ntitulo: Teste: com dois pontos\ndescricao: Uma descrição\n---\n<p>Corpo</p>\n');
  assert.equal(r.meta.titulo, 'Teste: com dois pontos');
  assert.equal(r.meta.descricao, 'Uma descrição');
  assert.equal(r.corpo.trim(), '<p>Corpo</p>');
  assert.deepEqual(lerConteudo('<p>sem cabeçalho</p>').meta, {});
});

test('expressões {{ }} são calculadas e erros apontam o arquivo', () => {
  const ctx = { v: {}, dobro: x => x * 2 };
  assert.equal(avalia('{{! v.a = 21 }}Resultado: {{ dobro(v.a) }}', ctx), 'Resultado: 42');
  assert.throws(() => avalia('{{ naoExiste(1) }}', ctx, 'arquivo.html'), /arquivo\.html/);
  assert.throws(() => avalia('{{ v.indefinido }}', ctx, 'x'), /resultado vazio/);
});

test('perguntas frequentes viram dados estruturados', () => {
  const html =
    '<section class="faq"><h2>Perguntas</h2><h3>Primeira?</h3><p>Resposta <b>um</b>.</p><h3>Segunda?</h3><p>Dois.</p><p>Mais.</p></section>';
  assert.deepEqual(extraiFaq(html), [
    { pergunta: 'Primeira?', resposta: 'Resposta um .' },
    { pergunta: 'Segunda?', resposta: 'Dois. Mais.' },
  ]);
  assert.deepEqual(extraiFaq('<p>nada</p>'), []);
  assert.equal(contaPalavras('<p>uma duas <b>três</b></p>'), 3);
  assert.equal(semTags('a&nbsp;b &amp; c'), 'a b & c');
});
