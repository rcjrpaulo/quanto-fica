// Optional blocks of the pages (ad, support via Pix, affiliates, privacy notice and preferences).
// Each one only appears when it is configured in site.config.json. They all receive the `site` object.
import { esc } from '../ui/render.js';
import { isHttpsUrl } from './security.js';

export function adSlot({ cfg, hasAds }, position) {
  if (!hasAds) return '';
  const slot = (cfg.adsenseSlots || {})[position] || (cfg.adsenseSlots || {}).default || '';
  return `<div class="ad-slot" data-position="${esc(position)}"><ins class="adsbygoogle" data-ad-client="${esc(cfg.adsenseClient)}"${slot ? ` data-ad-slot="${esc(slot)}"` : ''} data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
}

export function supportBlock({ cfg }) {
  if (!cfg.pixKey) return '';
  return `<aside class="support" aria-label="Apoie o projeto"><strong>Apoie o projeto.</strong> O ${esc(cfg.name)} é gratuito e não pede cadastro. Se uma conta daqui te ajudou, você pode contribuir com qualquer valor pelo Pix: <span class="pix">${esc(cfg.pixKey)}</span></aside>`;
}

export function affiliates({ cfg }, pageSlug) {
  const items = Object.values(cfg.affiliates || {}).filter(
    a => a && isHttpsUrl(a.url) && (!a.pages || a.pages.includes(pageSlug))
  );
  if (!items.length) return '';
  return items
    .map(
      a =>
        `<aside class="affiliate"><span class="affiliate-label">link de afiliado</span><a href="${esc(a.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank">${esc(a.label || a.url)}</a>${a.description ? ` — ${esc(a.description)}` : ''} <small>Se você contratar por este link, o ${esc(cfg.name)} pode receber uma comissão, sem custo extra para você.</small></aside>`
    )
    .join('');
}

/** Privacy options (one checkbox per configured service, none pre-checked) and the three buttons. */
function privacyOptions({ hasAds, hasGa }, id) {
  const checkboxes = [
    hasAds
      ? `<label class="check-label"><input type="checkbox" name="ads"> <span><strong>Anúncios</strong> (Google AdSense): permite que o Google use cookies para exibir e medir anúncios, inclusive personalizados.</span></label>`
      : '',
    hasGa
      ? `<label class="check-label"><input type="checkbox" name="analytics"> <span><strong>Estatísticas</strong> (Google Analytics): permite contar visitas e saber quais páginas são mais usadas.</span></label>`
      : '',
  ].join('');
  return `<form class="privacy-form" data-privacy aria-labelledby="${id}">${checkboxes}<div class="actions"><button type="button" class="button equal" data-action="reject">Recusar tudo</button><button type="button" class="button equal" data-action="save">Salvar minha escolha</button><button type="button" class="button equal" data-action="accept">Aceitar tudo</button></div><p class="note" data-privacy-status role="status"></p></form>`;
}

/** Privacy notice: it only exists when ads or analytics are configured. Nothing loads before the choice. */
export function consentBanner(site) {
  const { hasAds, hasGa, url } = site;
  if (!hasAds && !hasGa) return '';
  const subject = [hasAds ? 'anúncios do Google AdSense' : '', hasGa ? 'estatísticas de visita (Google Analytics)' : '']
    .filter(Boolean)
    .join(' e ');
  return `<section id="consent" role="region" aria-labelledby="consent-title" hidden><h2 id="consent-title">Sua privacidade</h2><p>Este site pode usar ${subject}. Eles só são ligados se você aceitar, e você pode mudar de ideia quando quiser em "Preferências de privacidade", no rodapé. As contas que você faz não saem do seu aparelho em nenhum caso. <a href="${url('/privacidade/')}">Política de privacidade</a>.</p>${privacyOptions(site, 'consent-title')}</section>`;
}

/** "Preferências de privacidade" block of the privacy page: choices (if there are services) and erasing data. */
export function preferences(site) {
  const { hasAds, hasGa } = site;
  const choices =
    hasAds || hasGa
      ? `<p>Marque o que você aceita. Nada vem marcado, e recusar tem o mesmo peso de aceitar. A escolha fica guardada só neste aparelho.</p>${privacyOptions(site, 'preferencias')}`
      : `<p>Com a configuração atual, o site não usa anúncios nem estatísticas, então não há o que aceitar ou recusar: nenhum cookie é gravado e nenhuma informação é enviada a terceiros.</p>`;
  return `${choices}<h3>Apagar meus dados deste aparelho</h3><p>O botão abaixo apaga tudo o que este site guardou no seu navegador: os valores das calculadoras${hasAds || hasGa ? ', a sua escolha de privacidade e os cookies de anúncios e estatísticas deste endereço' : ''}.</p><p><button type="button" class="button" data-erase-data>Apagar meus dados deste aparelho</button></p><p class="note" data-erase-status role="status"></p>`;
}
