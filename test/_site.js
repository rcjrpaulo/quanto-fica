// Support: generates the site in a folder used only by the test (dist-unit-*) and erases it at the end.
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
export const TODAY = '2026-12-30';

/** Runs a project script as on the command line. */
export function run(script, env = {}) {
  const r = spawnSync(process.execPath, [join(root, 'scripts', script)], {
    cwd: root,
    env: { ...process.env, QF_TODAY: TODAY, ...env },
    encoding: 'utf8',
  });
  return { code: r.status, output: r.stdout, errors: r.stderr };
}

/** Generates the site in dist-unit-<name>. */
export function generateSite(name, env = {}) {
  const dist = `dist-unit-${name}`;
  const r = run('build.js', { ...env, QF_DIST: dist });
  if (r.code !== 0) throw new Error(r.errors);
  return {
    ...r,
    dist,
    folder: join(root, dist),
    page: p => readFileSync(join(root, dist, p), 'utf8'),
    erase: () => rmSync(join(root, dist), { recursive: true, force: true }),
  };
}
