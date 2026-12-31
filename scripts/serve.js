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

const informacao = caminho => stat(caminho).catch(() => null);

/** Decide a resposta para um caminho: { codigo, corpo, tipo } ou { para } quando é redirecionamento. */
async function resolve(url, base, basePath) {
  let caminho = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  if (basePath && caminho === basePath) return { para: basePath + '/' };
  if (basePath && !caminho.startsWith(basePath + '/')) return { codigo: 404, corpo: 'Fora do basePath ' + basePath };
  caminho = caminho.slice(basePath.length);
  let arquivo = normalize(join(base, caminho));
  if (arquivo !== base && !arquivo.startsWith(base + sep)) return { codigo: 403, corpo: 'Proibido' }; // nada de ../
  let info = await informacao(arquivo);
  if (info && info.isDirectory()) {
    if (!caminho.endsWith('/')) return { para: basePath + caminho + '/' };
    arquivo = join(arquivo, 'index.html');
    info = await informacao(arquivo);
  }
  if (!info || !info.isFile()) {
    const corpo = await readFile(join(base, '404.html')).catch(() => 'Página não encontrada');
    return { codigo: 404, corpo, tipo: TIPOS['.html'] };
  }
  return { codigo: 200, corpo: await readFile(arquivo), tipo: TIPOS[extname(arquivo)] || 'application/octet-stream' };
}

/** Sobe o servidor e devolve { url, fecha() }. */
export function servidor({ pasta, basePath = '', porta = 8101 }) {
  const base = normalize(pasta);
  const srv = createServer(async (req, res) => {
    const responde = ({ codigo, corpo, tipo = 'text/plain; charset=utf-8' }) => {
      res.writeHead(codigo, { 'Content-Type': tipo, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' && codigo === 200 ? '' : corpo);
    };
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD')
        return responde({ codigo: 405, corpo: 'Método não permitido' });
      const r = await resolve(req.url, base, basePath);
      if (r.para) {
        res.writeHead(301, { Location: r.para });
        return res.end();
      }
      responde(r);
    } catch {
      responde({ codigo: 400, corpo: 'Requisição inválida' });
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
