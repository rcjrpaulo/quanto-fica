// Apoio: gera o site numa pasta só do teste (dist-unidade-*) e apaga no fim.
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const raiz = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
export const HOJE = '2026-12-30';

/** Roda um script do projeto como na linha de comando. */
export function roda(script, env = {}) {
  const r = spawnSync(process.execPath, [join(raiz, 'scripts', script)], {
    cwd: raiz,
    env: { ...process.env, QF_HOJE: HOJE, ...env },
    encoding: 'utf8',
  });
  return { codigo: r.status, saida: r.stdout, erros: r.stderr };
}

/** Gera o site em dist-unidade-<nome>. */
export function geraSite(nome, env = {}) {
  const dist = `dist-unidade-${nome}`;
  const r = roda('build.js', { ...env, QF_DIST: dist });
  if (r.codigo !== 0) throw new Error(r.erros);
  return {
    ...r,
    dist,
    pasta: join(raiz, dist),
    pagina: p => readFileSync(join(raiz, dist, p), 'utf8'),
    apaga: () => rmSync(join(raiz, dist), { recursive: true, force: true }),
  };
}
