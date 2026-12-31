// Servidor local só para desenvolvimento e testes: entrega dist/ debaixo do basePath, como no GitHub Pages.
// Uso: npm run serve  (porta 8101; PORTA=xxxx muda). Escuta apenas em 127.0.0.1.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/** Sobe o servidor e devolve { url, fecha() }. */
export function servidor({ pasta, basePath = '', porta = 8101 }) {
  const base = normalize(pasta);
  const srv = createServer(async (req, res) => {
    const responde = (codigo, corpo, tipo = 'text/plain; charset=utf-8') => {
      res.writeHead(codigo, { 'Content-Type': tipo, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      res.end(corpo);
    };
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') return responde(405, 'Método não permitido');
      let caminho = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (basePath && caminho === basePath) {
        res.writeHead(301, { Location: basePath + '/' });
        return res.end();
      }
      if (basePath && !caminho.startsWith(basePath + '/')) return responde(404, 'Fora do basePath ' + basePath);
      caminho = caminho.slice(basePath.length);
      let arquivo = normalize(join(base, caminho));
      if (arquivo !== base && !arquivo.startsWith(base + sep)) return responde(403, 'Proibido'); // nada de ../
      let info = await stat(arquivo).catch(() => null);
      if (info && info.isDirectory()) {
        if (!caminho.endsWith('/')) {
          res.writeHead(301, { Location: basePath + caminho + '/' });
          return res.end();
        }
        arquivo = join(arquivo, 'index.html');
        info = await stat(arquivo).catch(() => null);
      }
      if (!info || !info.isFile()) {
        const nao = await readFile(join(base, '404.html')).catch(() => 'Página não encontrada');
        return responde(404, nao, TIPOS['.html']);
      }
      responde(
        200,
        req.method === 'HEAD' ? '' : await readFile(arquivo),
        TIPOS[extname(arquivo)] || 'application/octet-stream'
      );
    } catch (e) {
      responde(400, 'Requisição inválida');
    }
  });
  return new Promise((ok, falha) => {
    srv.once('error', falha);
    srv.listen(porta, '127.0.0.1', () =>
      ok({ url: `http://localhost:${porta}${basePath}`, fecha: () => new Promise(r => srv.close(r)) })
    );
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const cfg = JSON.parse(readFileSync(join(raiz, 'site.config.json'), 'utf8'));
  const porta = Number(process.env.PORTA) || 8101;
  const s = await servidor({ pasta: join(raiz, 'dist'), basePath: cfg.basePath || '', porta });
  console.log(`Servindo dist/ em ${s.url}/  (Ctrl+C para parar)`);
}
