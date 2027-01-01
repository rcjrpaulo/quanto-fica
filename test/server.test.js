// The local server and the Chrome lookup are left out of the coverage measurement, but their rules are tested here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../scripts/serve.js';
import { chromePath } from '../scripts/_chrome.js';

/** Raw request: fetch would normalize the ../ before sending. */
const rawRequest = (port, path, method = 'GET') =>
  new Promise((ok, fail) => {
    const r = request({ host: '127.0.0.1', port: port, path, method, agent: false }, res => {
      let body = '';
      res.on('data', x => (body += x)).on('end', () => ok({ code: res.statusCode, body, headers: res.headers }));
    });
    r.on('error', fail).end();
  });

test('local server: respects the basePath and serves nothing from outside the folder', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'quanto-fica-srv-'));
  mkdirSync(join(folder, 'site/ferias'), { recursive: true });
  writeFileSync(join(folder, 'secret.txt'), 'secret');
  writeFileSync(join(folder, 'site/404.html'), 'nothing here');
  writeFileSync(join(folder, 'site/ferias/index.html'), 'férias');
  const port = 20000 + (process.pid % 20000);
  const s = await startServer({ folder: join(folder, 'site'), basePath: '/quanto-fica', port });
  t.after(async () => {
    await s.close();
    rmSync(folder, { recursive: true, force: true });
  });
  assert.equal((await rawRequest(port, '/quanto-fica/ferias/')).body, 'férias');
  assert.equal((await rawRequest(port, '/quanto-fica/ferias')).headers.location, '/quanto-fica/ferias/');
  assert.equal((await rawRequest(port, '/quanto-fica')).headers.location, '/quanto-fica/');
  assert.deepEqual(
    [(await rawRequest(port, '/quanto-fica/x')).code, (await rawRequest(port, '/quanto-fica/x')).body],
    [404, 'nothing here']
  );
  assert.equal((await rawRequest(port, '/other/')).code, 404);
  assert.equal((await rawRequest(port, '/quanto-fica/ferias/', 'POST')).code, 405);
  assert.equal((await rawRequest(port, '/quanto-fica/%zz')).code, 400);
  for (const p of ['/quanto-fica/../secret.txt', '/quanto-fica/..%2fsecret.txt', '/quanto-fica/%2e%2e%2fsecret.txt']) {
    const r = await rawRequest(port, p);
    assert.notEqual(r.code, 200, p);
    assert.ok(!r.body.includes('secret'), p);
  }
});

test('Chrome: CHROME_PATH takes priority', t => {
  const before = process.env.CHROME_PATH;
  process.env.CHROME_PATH = process.execPath;
  t.after(() => (before === undefined ? delete process.env.CHROME_PATH : (process.env.CHROME_PATH = before)));
  assert.equal(chromePath(), process.execPath);
});
