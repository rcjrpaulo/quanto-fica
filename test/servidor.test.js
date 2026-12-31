// O servidor local e a busca do Chrome ficam fora da medição de cobertura, mas a regra deles é testada aqui.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { servidor } from '../scripts/serve.js';
import { caminhoDoChrome } from '../scripts/_chrome.js';

/** Pedido cru: o fetch arrumaria o ../ antes de enviar. */
const pede = (porta, path, method = 'GET') =>
  new Promise((ok, falha) => {
    const r = request({ host: '127.0.0.1', port: porta, path, method, agent: false }, res => {
      let corpo = '';
      res.on('data', x => (corpo += x)).on('end', () => ok({ codigo: res.statusCode, corpo, cabecalhos: res.headers }));
    });
    r.on('error', falha).end();
  });

test('servidor local: respeita o basePath e não entrega nada de fora da pasta', async t => {
  const pasta = mkdtempSync(join(tmpdir(), 'quanto-fica-srv-'));
  mkdirSync(join(pasta, 'site/ferias'), { recursive: true });
  writeFileSync(join(pasta, 'segredo.txt'), 'segredo');
  writeFileSync(join(pasta, 'site/404.html'), 'nada aqui');
  writeFileSync(join(pasta, 'site/ferias/index.html'), 'férias');
  const porta = 20000 + (process.pid % 20000);
  const s = await servidor({ pasta: join(pasta, 'site'), basePath: '/quanto-fica', porta });
  t.after(async () => {
    await s.fecha();
    rmSync(pasta, { recursive: true, force: true });
  });
  assert.equal((await pede(porta, '/quanto-fica/ferias/')).corpo, 'férias');
  assert.equal((await pede(porta, '/quanto-fica/ferias')).cabecalhos.location, '/quanto-fica/ferias/');
  assert.equal((await pede(porta, '/quanto-fica')).cabecalhos.location, '/quanto-fica/');
  assert.deepEqual(
    [(await pede(porta, '/quanto-fica/x')).codigo, (await pede(porta, '/quanto-fica/x')).corpo],
    [404, 'nada aqui']
  );
  assert.equal((await pede(porta, '/outro/')).codigo, 404);
  assert.equal((await pede(porta, '/quanto-fica/ferias/', 'POST')).codigo, 405);
  assert.equal((await pede(porta, '/quanto-fica/%zz')).codigo, 400);
  for (const p of [
    '/quanto-fica/../segredo.txt',
    '/quanto-fica/..%2fsegredo.txt',
    '/quanto-fica/%2e%2e%2fsegredo.txt',
  ]) {
    const r = await pede(porta, p);
    assert.notEqual(r.codigo, 200, p);
    assert.ok(!r.corpo.includes('segredo'), p);
  }
});

test('Chrome: CHROME_PATH tem prioridade', t => {
  const antes = process.env.CHROME_PATH;
  process.env.CHROME_PATH = process.execPath;
  t.after(() => (antes === undefined ? delete process.env.CHROME_PATH : (process.env.CHROME_PATH = antes)));
  assert.equal(caminhoDoChrome(), process.execPath);
});
