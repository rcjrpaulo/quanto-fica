// Testes da tela: o app.js de verdade ligado às páginas geradas pelo build, dentro do jsdom.
import test, { before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { brl as brlCru } from '../src/calc/util.js';
import { salarioLiquido } from '../src/calc/salario.js';
import { rescisao } from '../src/calc/rescisao.js';
import { horaExtra } from '../src/calc/jornada.js';
import { abre, armazenamentoBloqueado } from './_dom.js';
import { geraSite, HOJE } from './_site.js';
import { tabelas, t26 } from './_tabelas.js';

const ORIGEM = 'https://rcjrpaulo.github.io/quanto-fica';
const brl = n => brlCru(n).replace(/\u00a0/g, ' ');
const CHAVE = 'qf:privacidade';
const escolha = (anuncios, estatisticas) => JSON.stringify({ v: 1, anuncios, estatisticas });

let site;
let comServicos;
before(() => {
  site = geraSite('app');
  comServicos = geraSite('app-servicos', { QF_CONFIG: 'test/fixtures/config-consentimento.json' });
});
after(() => {
  site.apaga();
  comServicos.apaga();
});
beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date(HOJE + 'T15:00:00Z') }));
afterEach(() => mock.timers.reset());

const pagina = (p, o = {}) =>
  abre({
    html: (o.servicos ? comServicos : site).pagina(p + 'index.html'),
    url: `${ORIGEM}/${p}${o.busca || ''}`,
    tabelas,
    ...o,
  });
const privacidade = (o = {}) => pagina('privacidade/', { servicos: true, ...o });

// ---------- calculadoras ----------

test('calculadora: abre com o resultado calculado, o ano vigente e o anúncio para leitor de tela', async () => {
  const p = await pagina('salario-liquido/');
  assert.equal(p.campo('ano').value, '2026');
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 4.498,49'); // 5.000 − 501,51 de INSS, IR zerado
  assert.equal(p.$('#resultado').dataset.pronto, '1');
  assert.equal(p.$('#resultado').dataset.ano, '2026');
  assert.match(p.texto('#status'), /Salário líquido em 2026: R\$ 4\.498,49/);
  assert.deepEqual(p.terceiros(), []);
});

test('calculadora: endereço vale mais que o valor guardado, que vale mais que o padrão', async () => {
  const salvo = { 'qf:salario-liquido': JSON.stringify({ bruto: '3.000,00', dependentes: '2' }) };
  let p = await pagina('salario-liquido/', { salvo });
  assert.equal(p.campo('bruto').value, '3.000,00');
  assert.equal(p.campo('dependentes').value, '2');
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 2.751,40');
  p = await pagina('salario-liquido/', { salvo, busca: '?bruto=10000&ano=2027' });
  assert.equal(p.campo('bruto').value, '10000');
  assert.equal(p.campo('dependentes').value, '2');
  assert.equal(p.campo('ano').value, '2027');
  assert.equal(
    p.texto('#resultado .res-valor'),
    brl(salarioLiquido({ bruto: 10000, dependentes: 2 }, tabelas[2027]).liquido)
  );
});

test('calculadora: endereço e armazenamento adulterados são ignorados', async () => {
  const xss = '<img src=x onerror=alert(1)>';
  const p = await pagina('salario-liquido/', {
    busca: `?bruto=${encodeURIComponent(xss)}&ano=__proto__`,
    salvo: { 'qf:salario-liquido': `{"dependentes":"${xss}","__proto__":{"sujo":1}}` },
  });
  assert.equal(p.campo('bruto').value, '5.000,00');
  assert.equal(p.campo('ano').value, '2026');
  assert.equal(p.$('img[src="x"]'), null);
  assert.equal({}.sujo, undefined);
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 4.498,49');
});

test('digitar guarda só valores válidos e recalcula uma vez, 120 ms depois da última tecla', async () => {
  const p = await pagina('salario-liquido/');
  p.digita('bruto', '600');
  p.digita('bruto', '6000');
  mock.timers.tick(119);
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 4.498,49', 'ainda não recalculou');
  mock.timers.tick(1);
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 4.973,39');
  const guardado = () => JSON.parse(p.window.localStorage.getItem('qf:salario-liquido'));
  assert.deepEqual(guardado(), { bruto: '6000' });
  p.digita('bruto', '<b>9</b>');
  assert.deepEqual(guardado(), {}, 'texto inválido apaga o valor guardado em vez de guardar lixo');
  p.digita('ano', '2027');
  assert.deepEqual(guardado(), {}, 'o ano não é um campo guardado');
  p.evento(p.$('form[data-calc]'), 'input');
  assert.deepEqual(guardado(), {}, 'evento sem campo não guarda nada');
});

test('caixa de marcar é guardada e volta marcada na próxima visita', async () => {
  let p = await pagina('ferias/', { busca: '?ano=2026' });
  p.digita('adiantar13', true);
  const salvo = p.window.localStorage.getItem('qf:ferias');
  assert.deepEqual(JSON.parse(salvo), { adiantar13: true });
  p = await pagina('ferias/', { salvo: { 'qf:ferias': salvo }, busca: '?ano=2026' });
  assert.equal(p.campo('adiantar13').checked, true);
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 5.131,40'); // férias 3.631,40 + metade de 3.000
  p = await pagina('ferias/', { salvo: { 'qf:ferias': salvo }, busca: '?ano=2026&adiantar13=0' });
  assert.equal(p.campo('adiantar13').checked, false);
});

test('armazenamento bloqueado: a calculadora funciona, só não guarda', async () => {
  const p = await pagina('salario-liquido/', { local: armazenamentoBloqueado() });
  p.digita('bruto', '3000', 'input');
  p.digita('bruto', '3000', 'change');
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 2.751,40');
  p.clica('#limpar');
  assert.deepEqual(p.chamadas.assign, ['/quanto-fica/salario-liquido/']);
});

test('enviar o formulário calcula na hora, sem recarregar, e no celular rola até o resultado', async () => {
  for (const celular of [false, true]) {
    const p = await pagina('salario-liquido/', { celular });
    p.digita('bruto', '3000');
    const seguiu = p.evento(p.$('form[data-calc]'), 'submit');
    assert.equal(seguiu, false, 'o envio normal é cancelado');
    assert.equal(p.texto('#resultado .res-valor'), 'R$ 2.751,40');
    assert.deepEqual(
      p.chamadas.rolagem.map(([id]) => id),
      celular ? ['resultado'] : []
    );
  }
});

test('ao sair do campo, dinheiro é formatado; texto inválido, vazio e outros campos ficam como estão', async () => {
  const p = await pagina('salario-liquido/');
  assert.equal(p.digita('bruto', '1234,5', 'focusout').value, '1.234,50');
  assert.equal(p.digita('bruto', 'abc', 'focusout').value, 'abc');
  assert.equal(p.digita('bruto', '  ', 'focusout').value, '  ');
  assert.equal(p.digita('dependentes', '02', 'focusout').value, '02');
});

test('rescisão: o motivo muda os avisos possíveis e os campos visíveis', async () => {
  const p = await pagina('rescisao/', {
    busca: '?ano=2026&salario=3000&admissao=2023-03-10&saida=2026-09-25&saldoFgts=10000',
  });
  const livres = () => [...p.campo('aviso').options].filter(o => !o.disabled && !o.hidden).map(o => o.value);
  const caixa = p.$('[data-campo="diasRestantes"]');
  assert.deepEqual(livres(), ['indenizado', 'trabalhado']);
  assert.equal(caixa.hidden, true);
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 11.165,28'); // conta à mão em rescisao.test.js

  p.digita('tipo', 'pedido-demissao', 'change');
  assert.deepEqual(livres(), ['trabalhado', 'nao-cumprido', 'dispensado']);
  assert.equal(p.campo('aviso').value, 'trabalhado', 'a opção que deixou de valer é trocada pela primeira válida');
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 6.704,45');

  p.digita('tipo', 'antecipada-empregador', 'change');
  assert.deepEqual(livres(), ['nenhum']);
  assert.equal(caixa.hidden, false);
});

test('rescisão: datas padrão vêm da data de hoje', async () => {
  const p = await pagina('rescisao/');
  assert.equal(p.campo('saida').value, HOJE);
  assert.equal(p.campo('admissao').value, '2024-07-01'); // 30 meses antes, mais um dia
  assert.equal(
    p.texto('#resultado .res-valor'),
    brl(
      rescisao(
        { salario: 3000, admissao: '2024-07-01', saida: HOJE, tipo: 'sem-justa-causa', aviso: 'indenizado' },
        t26
      ).liquido
    )
  );
});

test('hora extra: divisor e método do DSR padrão seguem a jornada em vigor', async () => {
  const p = await pagina('hora-extra/');
  assert.equal(p.campo('divisor').value, '210');
  assert.equal(p.campo('dsrMetodo').value, 'sexto');
  assert.equal(p.$('[data-campo="diasUteis"]').hidden, true);
  assert.equal(
    p.texto('#resultado .res-valor'),
    brl(horaExtra({ salario: 2500, divisor: 210, horas50: 10, dsrMetodo: 'sexto' }, t26).total)
  );
  p.digita('dsrMetodo', 'dias', 'change');
  assert.equal(p.$('[data-campo="diasUteis"]').hidden, false);
});

test('página sem seletor de ano, sem status e sem botões continua calculando com a tabela vigente', async () => {
  const p = await pagina('juros-compostos/', {
    antes: d => {
      for (const id of ['status', 'copiar-link', 'limpar']) d.getElementById(id).remove();
      d.querySelector('[data-campo="aporte"]').remove(); // campo que não existe na página conta como vazio
      d.documentElement.removeAttribute('data-base');
    },
  });
  assert.equal(p.campo('ano'), null);
  assert.equal(p.$('#resultado').dataset.ano, '2026');
  p.digita('taxa', '0', 'change');
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 1.000,00');
});

test('valores que não formam uma conta mostram a mensagem de erro, sem valor no status', async () => {
  const p = await pagina('salario-liquido/');
  p.digita('bruto', '', 'change');
  assert.match(p.texto('#resultado .aviso-erro'), /Informe o salário bruto/);
  assert.equal(p.texto('#status'), 'Resultado atualizado.');
});

test('falha inesperada no cálculo vira mensagem fixa, sem quebrar a página', async () => {
  const quebrada = { 2026: { ano: 2026, trabalho: tabelas[2026].trabalho } };
  const p = await pagina('salario-liquido/', { tabelas: quebrada });
  assert.equal(p.texto('#resultado'), 'Não foi possível calcular com esses valores. Confira os campos.');
  assert.equal(p.$('#resultado [role="alert"]') !== null, true);
});

test('formulário de calculadora desconhecida é ignorado', async () => {
  const p = await pagina('salario-liquido/', {
    antes: d => (d.querySelector('form[data-calc]').dataset.calc = 'constructor'),
  });
  assert.equal(p.$('#resultado').dataset.pronto, undefined);
});

test('copiar link: leva só valores válidos e o ano; o botão volta ao texto original', async () => {
  const p = await pagina('ferias/', { clipboard: 'aceita', busca: '?ano=2026' });
  p.digita('salario', '4.200,00');
  p.digita('mediaVariaveis', '<script>');
  p.digita('adiantar13', true);
  const original = p.texto('#copiar-link');
  p.clica('#copiar-link');
  await Promise.resolve();
  const url = new URL(p.chamadas.copiado[0]);
  assert.equal(url.origin + url.pathname, ORIGEM + '/ferias/');
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    salario: '4.200,00',
    dias: '30',
    abonoDias: '0',
    adiantar13: '1',
    dependentes: '0',
    ano: '2026',
  });
  assert.equal(p.texto('#copiar-link'), 'Link copiado ✓');
  mock.timers.tick(4000);
  assert.equal(p.texto('#copiar-link'), original);
});

test('copiar link sem área de transferência (ou negada): mostra o endereço para copiar à mão', async () => {
  for (const clipboard of [undefined, 'recusa']) {
    const p = await pagina('juros-compostos/', { clipboard });
    p.clica('#copiar-link');
    await new Promise(ok => setImmediate(ok));
    assert.match(
      p.texto('#copiar-link'),
      /^Copie: https:\/\/rcjrpaulo\.github\.io\/quanto-fica\/juros-compostos\/\?inicial=/
    );
    assert.ok(!p.texto('#copiar-link').includes('ano='), 'sem seletor de ano, o link não leva ano');
  }
});

test('limpar: apaga o que foi guardado desta calculadora e recarrega sem parâmetros', async () => {
  const p = await pagina('salario-liquido/', {
    busca: '?bruto=3000',
    salvo: { 'qf:salario-liquido': '{"bruto":"3000"}', 'qf:ferias': '{"dias":"20"}' },
  });
  p.clica('#limpar');
  assert.equal(p.window.localStorage.getItem('qf:salario-liquido'), null);
  assert.equal(p.window.localStorage.getItem('qf:ferias'), '{"dias":"20"}');
  assert.deepEqual(p.chamadas.assign, ['/quanto-fica/salario-liquido/']);
});

// ---------- busca da página inicial ----------

test('busca: ignora acentos e maiúsculas, esconde grupos vazios e avisa quando não acha', async () => {
  const p = await pagina('');
  const busca = texto => {
    p.$('[data-filtro]').value = texto;
    p.evento(p.$('[data-filtro]'), 'input');
    return p.$$('[data-busca]:not([hidden]) strong').map(e => e.textContent);
  };
  assert.ok(busca('RESCISAO').includes('Rescisão'));
  assert.ok(p.$$('[data-grupo]').some(g => g.hidden));
  assert.equal(p.$('#busca-vazia').hidden, true);
  assert.deepEqual(busca('ferias xyz'), []);
  assert.equal(p.$('#busca-vazia').hidden, false);
  assert.equal(busca('').length, 17);
  p.$('#busca-vazia').remove();
  assert.equal(busca('mei').length > 0, true);
});

// ---------- privacidade (LGPD) ----------

test('sem serviços configurados: nada de terceiros nem com aceite guardado', async () => {
  const p = await pagina('', { salvo: { [CHAVE]: escolha(true, true) } });
  assert.deepEqual(p.terceiros(), []);
  assert.equal(p.janela.dataLayer, undefined);
  assert.equal(p.$('#consentimento'), null);
});

test('primeira visita: o aviso aparece, nada vem marcado e nenhum terceiro carrega antes do aceite', async () => {
  const p = await privacidade();
  assert.equal(p.$('#consentimento').hidden, false);
  assert.ok(p.$$('[data-privacidade] input').every(c => !c.checked));
  assert.deepEqual(p.terceiros(), []);
  assert.equal(p.janela.gtag, undefined);
});

test('recusar: guarda a recusa, fecha o aviso e não carrega nada, nem na próxima visita', async () => {
  let p = await privacidade();
  p.clica('#consentimento [data-acao="recusar"]');
  assert.equal(p.$('#consentimento').hidden, true);
  assert.equal(p.texto('#consentimento [data-privacidade-status]'), 'Escolha guardada neste aparelho.');
  const salvo = p.window.localStorage.getItem(CHAVE);
  assert.equal(salvo, escolha(false, false));
  assert.deepEqual(p.terceiros(), []);
  p = await privacidade({ salvo: { [CHAVE]: salvo } });
  assert.equal(p.$('#consentimento').hidden, true);
  assert.deepEqual(p.terceiros(), []);
});

const consentimentos = p => p.janela.dataLayer.map(a => [...a]).filter(a => a[0] === 'consent');

test('salvar só estatísticas: carrega só o Analytics, com o resto negado no Consent Mode', async () => {
  const p = await privacidade();
  p.$('main [name="estatisticas"]').checked = true;
  p.clica('main [data-acao="salvar"]');
  assert.deepEqual(p.terceiros(), ['https://www.googletagmanager.com/gtag/js?id=G-TESTE00000']);
  const [padrao, atual] = consentimentos(p);
  assert.deepEqual(padrao, [
    'consent',
    'default',
    { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' },
  ]);
  assert.deepEqual(atual, [
    'consent',
    'update',
    { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' },
  ]);
  assert.ok(
    p.$$('[name="estatisticas"]').every(c => c.checked),
    'as duas caixas da página mostram a mesma escolha'
  );
  assert.ok(p.$$('[name="anuncios"]').every(c => !c.checked));
});

test('salvar só anúncios: carrega só o AdSense e pede um anúncio por espaço', async () => {
  const p = await pagina('salario-liquido/', { servicos: true, salvo: { [CHAVE]: escolha(true, false) } });
  assert.deepEqual(p.terceiros(), [
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-0000000000000000',
  ]);
  assert.equal(p.$('script[src*="adsbygoogle"]').getAttribute('crossorigin'), 'anonymous');
  assert.equal(p.janela.adsbygoogle.length, p.$$('ins.adsbygoogle').length);
  assert.ok(p.janela.adsbygoogle.length > 0);
  assert.equal(consentimentos(p)[1][2].analytics_storage, 'denied');
  assert.equal(consentimentos(p)[1][2].ad_storage, 'granted');
});

test('bloqueador de anúncios não derruba a página', async () => {
  const push = () => {
    throw new Error('bloqueado');
  };
  const p = await pagina('salario-liquido/', {
    servicos: true,
    salvo: { [CHAVE]: escolha(true, true) },
    janela: { adsbygoogle: { push }, dataLayer: [] },
  });
  assert.equal(p.texto('#resultado .res-valor'), 'R$ 4.498,49');
  assert.equal(p.terceiros().length, 2);
});

test('aceitar tudo carrega os dois serviços; revogar apaga os cookies do Google e recarrega', async () => {
  const p = await privacidade({ cookies: ['_ga=GA1.1; path=/', '__gads=x; path=/', 'meu=fica'] });
  p.clica('#consentimento [data-acao="aceitar"]');
  assert.equal(p.terceiros().length, 2);
  assert.equal(p.chamadas.reload, 0);
  p.clica('main [data-acao="recusar"]');
  assert.equal(p.chamadas.reload, 1);
  assert.equal(p.document.cookie, 'meu=fica');
  assert.equal(p.window.localStorage.getItem(CHAVE), escolha(false, false));
});

test('revogar só estatísticas também recarrega sem o serviço', async () => {
  const p = await privacidade({ salvo: { [CHAVE]: escolha(true, true) } });
  p.$('main [name="estatisticas"]').checked = false;
  p.clica('main [data-acao="salvar"]');
  assert.equal(p.chamadas.reload, 1);
  assert.equal(p.window.localStorage.getItem(CHAVE), escolha(true, false));
});

test('trocar recusa por aceite não precisa recarregar', async () => {
  const p = await privacidade({ salvo: { [CHAVE]: escolha(false, false) } });
  p.clica('main [data-acao="aceitar"]');
  assert.equal(p.chamadas.reload, 0);
  assert.equal(p.terceiros().length, 2);
});

test('armazenamento bloqueado: recusar depois de aceitar também desliga os serviços', async () => {
  const p = await privacidade({ local: armazenamentoBloqueado(), cookies: ['_ga=GA1.1; path=/'] });
  p.clica('#consentimento [data-acao="aceitar"]');
  assert.equal(p.terceiros().length, 2);
  p.clica('main [data-acao="recusar"]');
  assert.equal(p.chamadas.reload, 1, 'a página recarrega e, sem escolha guardada, volta sem terceiros');
  assert.equal(p.document.cookie, '');
});

test('site só com estatísticas: não há caixa de anúncios e aceitar não liga o AdSense', async () => {
  const antes = d => {
    d.documentElement.removeAttribute('data-ads');
    d.querySelectorAll('[name="anuncios"]').forEach(e => e.remove());
  };
  const p = await privacidade({ antes });
  p.clica('main [data-acao="aceitar"]');
  assert.deepEqual(p.terceiros(), ['https://www.googletagmanager.com/gtag/js?id=G-TESTE00000']);
  assert.equal(p.window.localStorage.getItem(CHAVE), escolha(false, true));
  p.clica('main [data-acao="salvar"]');
  assert.equal(p.window.localStorage.getItem(CHAVE), escolha(false, true));
});

test('site só com anúncios: salvar sem marcar não liga nada', async () => {
  const antes = d => {
    d.documentElement.removeAttribute('data-ga');
    d.querySelectorAll('[name="estatisticas"], #consentimento, [data-privacidade-status]').forEach(e => e.remove());
  };
  const p = await privacidade({ antes });
  p.clica('main [data-acao="salvar"]');
  assert.equal(p.window.localStorage.getItem(CHAVE), escolha(false, false));
  assert.deepEqual(p.terceiros(), []);
  p.clica('main [data-privacidade]'); // clique fora dos botões não decide nada
  assert.equal(p.window.localStorage.getItem(CHAVE), escolha(false, false));
});

test('identificador adulterado na página não carrega script', async () => {
  const antes = d => {
    d.documentElement.dataset.ads = 'ca-pub-1"><script>';
    d.documentElement.dataset.ga = 'x';
  };
  const p = await privacidade({ antes, salvo: { [CHAVE]: escolha(true, true) } });
  assert.deepEqual(p.terceiros(), []);
});

test('o formulário de privacidade não é enviado pela tecla Enter', async () => {
  const p = await privacidade();
  assert.equal(p.evento(p.$('main [data-privacidade]'), 'submit'), false);
});

// ---------- apagar meus dados ----------

test('apagar meus dados: remove só o que é do site e avisa', async () => {
  const p = await pagina('privacidade/', { salvo: { 'qf:ferias': '{}', 'qf:rescisao': '{}', 'outro:x': 'fica' } });
  p.window.sessionStorage.setItem('qf:temp', '1');
  p.clica('[data-apagar-dados]');
  assert.deepEqual(Object.keys(p.window.localStorage), ['outro:x']);
  assert.equal(p.window.sessionStorage.length, 0);
  assert.match(p.texto('[data-apagar-status]'), /foram apagados/);
  p.clica('[data-apagar-dados]');
  assert.match(p.texto('[data-apagar-status]'), /Não havia dados/);
  assert.equal(p.chamadas.reload, 0);
});

test('apagar meus dados com serviços: a escolha some e a pergunta volta; se estavam ligados, recarrega', async () => {
  let p = await privacidade({ salvo: { [CHAVE]: escolha(false, false) } });
  p.clica('[data-apagar-dados]');
  assert.equal(p.window.localStorage.getItem(CHAVE), null);
  assert.equal(p.$('#consentimento').hidden, false);
  p = await privacidade({ salvo: { [CHAVE]: escolha(true, false) }, cookies: ['_gid=1; path=/'] });
  p.clica('[data-apagar-dados]');
  assert.equal(p.chamadas.reload, 1);
  assert.equal(p.document.cookie, '');
  assert.ok(p.$$('[data-privacidade] input').every(c => !c.checked));
});

test('apagar meus dados com armazenamento bloqueado e sem área de aviso não quebra', async () => {
  const p = await privacidade({
    local: armazenamentoBloqueado(),
    antes: d => d.querySelectorAll('[data-apagar-status], #consentimento').forEach(e => e.remove()),
  });
  p.window.sessionStorage.setItem('qf:temp', '1');
  p.clica('[data-apagar-dados]');
  assert.equal(p.window.sessionStorage.length, 0, 'o que dá para apagar é apagado');
});

// ---------- enquadramento e início ----------

test('dentro de um quadro de outro site: esconde o conteúdo e tenta sair', async () => {
  const topo = {
    get location() {
      throw new Error('origem diferente');
    },
    set location(u) {
      topo.destino = u;
    },
  };
  const p = await pagina('salario-liquido/', { janela: { top: topo } });
  assert.equal(p.document.documentElement.hidden, true);
  assert.equal(topo.destino, ORIGEM + '/salario-liquido/');
});

test('dentro de um quadro que impede a saída: o conteúdo fica escondido', async () => {
  const topo = {
    get location() {
      return { origin: 'https://outro.exemplo' };
    },
    set location(u) {
      throw new Error('bloqueado: ' + u);
    },
  };
  const p = await pagina('salario-liquido/', { janela: { top: topo } });
  assert.equal(p.document.documentElement.hidden, true);
});

test('dentro de um quadro do próprio site: funciona normalmente', async () => {
  const p = await pagina('salario-liquido/', {
    janela: { top: { location: { origin: 'https://rcjrpaulo.github.io' } } },
  });
  assert.equal(p.document.documentElement.hidden, false);
  assert.equal(p.$('#resultado').dataset.pronto, '1');
});

test('script carregado antes do fim da página espera o DOMContentLoaded', async () => {
  const p = await pagina('salario-liquido/', { carregando: true });
  assert.equal(p.$('#resultado').dataset.pronto, undefined);
  p.evento(p.document, 'DOMContentLoaded');
  assert.equal(p.$('#resultado').dataset.pronto, '1');
});

test('importado fora do navegador (sem document), o arquivo não faz nada', async () => {
  const guardado = Object.getOwnPropertyDescriptor(globalThis, 'document');
  delete globalThis.document;
  const antes = globalThis.window;
  await assert.doesNotReject(import('../src/ui/app.js?sem-document'));
  assert.equal(globalThis.window, antes);
  if (guardado) Object.defineProperty(globalThis, 'document', guardado);
});
