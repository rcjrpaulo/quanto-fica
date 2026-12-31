// Sobre, Contato, Privacidade e Termos: o texto vem inteiro de conteudo/paginas/.
import { avaliaConteudo } from './comum.js';

export function paginasInstitucionais(site, arquivos) {
  return arquivos.map(a => {
    const { meta, corpo } = avaliaConteudo(site, a, `conteudo/paginas/${a.slug}.html`);
    const caminho = `/${a.slug}/`;
    return {
      caminho,
      html: site.pagina({
        caminho,
        titulo: meta.titulo,
        descricao: meta.descricao,
        migalhas: [[caminho, meta.h1 || meta.titulo]],
        corpo: `<article class="prosa"><div class="abre"><h1>${meta.h1 || meta.titulo}</h1></div>${corpo}</article>`,
      }),
    };
  });
}
