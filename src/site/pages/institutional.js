// About, Contact, Privacy and Terms: the whole text comes from content/pages/.
import { evaluateContent } from './common.js';

export function institutionalPages(site, files) {
  return files.map(a => {
    const { meta, body } = evaluateContent(site, a, `conteudo/paginas/${a.slug}.html`);
    const path = `/${a.slug}/`;
    return {
      path,
      html: site.page({
        path,
        title: meta.title,
        description: meta.description,
        breadcrumbs: [[path, meta.h1 || meta.title]],
        body: `<article class="prose"><div class="intro"><h1>${meta.h1 || meta.title}</h1></div>${body}</article>`,
      }),
    };
  });
}
