// Blocos opcionais das páginas (anúncio, apoio via Pix, afiliados, aviso e preferências de privacidade).
// Cada um só aparece quando está configurado em site.config.json. Todos recebem o objeto `site`.
import { esc } from '../ui/render.js';
import { urlHttps } from './seguranca.js';

export function anuncio({ cfg, temAds }, posicao) {
  if (!temAds) return '';
  const slot = (cfg.adsenseSlots || {})[posicao] || (cfg.adsenseSlots || {}).padrao || '';
  return `<div class="ad-slot" data-posicao="${esc(posicao)}"><ins class="adsbygoogle" data-ad-client="${esc(cfg.adsenseClient)}"${slot ? ` data-ad-slot="${esc(slot)}"` : ''} data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
}

export function apoie({ cfg }) {
  if (!cfg.pixChave) return '';
  return `<aside class="apoie" aria-label="Apoie o projeto"><strong>Apoie o projeto.</strong> O ${esc(cfg.nome)} é gratuito e não pede cadastro. Se uma conta daqui te ajudou, você pode contribuir com qualquer valor pelo Pix: <span class="pix">${esc(cfg.pixChave)}</span></aside>`;
}

export function afiliados({ cfg }, slugPagina) {
  const itens = Object.values(cfg.afiliados || {}).filter(
    a => a && urlHttps(a.url) && (!a.paginas || a.paginas.includes(slugPagina))
  );
  if (!itens.length) return '';
  return itens
    .map(
      a =>
        `<aside class="afiliado"><span class="rotulo-afiliado">link de afiliado</span><a href="${esc(a.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank">${esc(a.rotulo || a.url)}</a>${a.descricao ? ` — ${esc(a.descricao)}` : ''} <small>Se você contratar por este link, o ${esc(cfg.nome)} pode receber uma comissão, sem custo extra para você.</small></aside>`
    )
    .join('');
}

/** Opções de privacidade (uma caixa por serviço configurado, nenhuma pré-marcada) e os três botões. */
function opcoesPrivacidade({ temAds, temGa }, id) {
  const caixas = [
    temAds
      ? `<label class="marcar"><input type="checkbox" name="anuncios"> <span><strong>Anúncios</strong> (Google AdSense): permite que o Google use cookies para exibir e medir anúncios, inclusive personalizados.</span></label>`
      : '',
    temGa
      ? `<label class="marcar"><input type="checkbox" name="estatisticas"> <span><strong>Estatísticas</strong> (Google Analytics): permite contar visitas e saber quais páginas são mais usadas.</span></label>`
      : '',
  ].join('');
  return `<form class="privacidade-form" data-privacidade aria-labelledby="${id}">${caixas}<div class="acoes"><button type="button" class="botao igual" data-acao="recusar">Recusar tudo</button><button type="button" class="botao igual" data-acao="salvar">Salvar minha escolha</button><button type="button" class="botao igual" data-acao="aceitar">Aceitar tudo</button></div><p class="nota" data-privacidade-status role="status"></p></form>`;
}

/** Aviso de privacidade: só existe quando há anúncios ou estatísticas configurados. Nada carrega antes da escolha. */
export function consentimento(site) {
  const { temAds, temGa, url } = site;
  if (!temAds && !temGa) return '';
  const oQue = [temAds ? 'anúncios do Google AdSense' : '', temGa ? 'estatísticas de visita (Google Analytics)' : '']
    .filter(Boolean)
    .join(' e ');
  return `<section id="consentimento" role="region" aria-labelledby="consentimento-titulo" hidden><h2 id="consentimento-titulo">Sua privacidade</h2><p>Este site pode usar ${oQue}. Eles só são ligados se você aceitar, e você pode mudar de ideia quando quiser em "Preferências de privacidade", no rodapé. As contas que você faz não saem do seu aparelho em nenhum caso. <a href="${url('/privacidade/')}">Política de privacidade</a>.</p>${opcoesPrivacidade(site, 'consentimento-titulo')}</section>`;
}

/** Bloco "Preferências de privacidade" da página de privacidade: escolhas (se houver serviços) e apagar dados. */
export function preferencias(site) {
  const { temAds, temGa } = site;
  const escolhas =
    temAds || temGa
      ? `<p>Marque o que você aceita. Nada vem marcado, e recusar tem o mesmo peso de aceitar. A escolha fica guardada só neste aparelho.</p>${opcoesPrivacidade(site, 'preferencias')}`
      : `<p>Com a configuração atual, o site não usa anúncios nem estatísticas, então não há o que aceitar ou recusar: nenhum cookie é gravado e nenhuma informação é enviada a terceiros.</p>`;
  return `${escolhas}<h3>Apagar meus dados deste aparelho</h3><p>O botão abaixo apaga tudo o que este site guardou no seu navegador: os valores das calculadoras${temAds || temGa ? ', a sua escolha de privacidade e os cookies de anúncios e estatísticas deste endereço' : ''}.</p><p><button type="button" class="botao" data-apagar-dados>Apagar meus dados deste aparelho</button></p><p class="nota" data-apagar-status role="status"></p>`;
}
