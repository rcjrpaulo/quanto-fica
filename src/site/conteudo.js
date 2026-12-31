// Leitura dos arquivos de conteúdo (conteudo/**.html): cabeçalho "chave: valor", corpo em HTML
// e expressões {{ ... }} que são calculadas pelos mesmos módulos das calculadoras.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Separa o cabeçalho (entre linhas ---) do corpo. */
export function lerConteudo(texto) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(texto);
  if (!m) return { meta: {}, corpo: texto };
  const meta = {};
  for (const linha of m[1].split(/\r?\n/)) {
    const i = linha.indexOf(':');
    if (i < 1 || linha.trim().startsWith('#')) continue;
    meta[linha.slice(0, i).trim()] = linha.slice(i + 1).trim();
  }
  return { meta, corpo: m[2] };
}

/**
 * Avalia o texto: {{! código }} executa (use o objeto v para guardar valores) e {{ expressão }} imprime.
 * O contexto traz as funções de cálculo, a tabela vigente (t), T(ano), brl(), pct() etc.
 */
export function avalia(texto, contexto, origem = '') {
  return texto.replace(/\{\{(!?)([\s\S]*?)\}\}/g, (_, exec, codigo) => {
    try {
      if (exec) {
        // eslint-disable-next-line no-new-func -- só no build, com texto do próprio repositório
        new Function('ctx', `with (ctx) { ${codigo} }`)(contexto);
        return '';
      }
      // eslint-disable-next-line no-new-func -- idem
      const valor = new Function('ctx', `with (ctx) { return (${codigo}); }`)(contexto);
      if (valor === undefined || valor === null || (typeof valor === 'number' && Number.isNaN(valor)))
        throw new Error('resultado vazio');
      return String(valor);
    } catch (e) {
      throw new Error(`Erro na expressão {{${codigo.trim()}}} em ${origem}: ${e.message}`, { cause: e });
    }
  });
}

export function semTags(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extrai as perguntas (h3) e respostas de <section class="faq">. */
export function extraiFaq(html) {
  const sec = /<section class="faq"[^>]*>([\s\S]*?)<\/section>/.exec(html);
  if (!sec) return [];
  const partes = sec[1].split(/<h3[^>]*>/).slice(1);
  return partes
    .map(p => {
      const i = p.indexOf('</h3>');
      return { pergunta: semTags(p.slice(0, i)), resposta: semTags(p.slice(i + 5)) };
    })
    .filter(x => x.pergunta && x.resposta);
}

export function contaPalavras(html) {
  const txt = semTags(html.replace(/<script[\s\S]*?<\/script>/g, ' '));
  return txt ? txt.split(' ').length : 0;
}

/** Lê todos os arquivos .html de uma pasta de conteúdo. */
export function lerPasta(pasta) {
  return readdirSync(pasta)
    .filter(a => a.endsWith('.html'))
    .sort()
    .map(a => ({
      slug: a.replace(/\.html$/, ''),
      arquivo: join(pasta, a),
      ...lerConteudo(readFileSync(join(pasta, a), 'utf8')),
    }));
}
