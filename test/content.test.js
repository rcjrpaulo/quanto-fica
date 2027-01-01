import test from 'node:test';
import assert from 'node:assert/strict';
import { parseContent, evaluateTemplate, extractFaq, countWords, stripTags } from '../src/site/content.js';

test('front matter and body of the content files', () => {
  const r = parseContent('---\ntitle: Teste: com dois pontos\ndescription: Uma descrição\n---\n<p>Corpo</p>\n');
  assert.equal(r.meta.title, 'Teste: com dois pontos');
  assert.equal(r.meta.description, 'Uma descrição');
  assert.equal(r.body.trim(), '<p>Corpo</p>');
  assert.deepEqual(parseContent('<p>sem cabeçalho</p>').meta, {});
});

test('{{ }} expressions are evaluated and errors point to the file', () => {
  const ctx = { v: {}, double: x => x * 2 };
  assert.equal(evaluateTemplate('{{! v.a = 21 }}Resultado: {{ double(v.a) }}', ctx), 'Resultado: 42');
  assert.throws(() => evaluateTemplate('{{ missing(1) }}', ctx, 'file.html'), /file\.html/);
  assert.throws(() => evaluateTemplate('{{ v.missing }}', ctx, 'x'), /empty result/);
});

test('frequently asked questions become structured data', () => {
  const html =
    '<section class="faq"><h2>Perguntas</h2><h3>Primeira?</h3><p>Resposta <b>um</b>.</p><h3>Segunda?</h3><p>Dois.</p><p>Mais.</p></section>';
  assert.deepEqual(extractFaq(html), [
    { question: 'Primeira?', answer: 'Resposta um .' },
    { question: 'Segunda?', answer: 'Dois. Mais.' },
  ]);
  assert.deepEqual(extractFaq('<p>nada</p>'), []);
  assert.equal(countWords('<p>uma duas <b>três</b></p>'), 3);
  assert.equal(stripTags('a&nbsp;b &amp; c'), 'a b & c');
});
