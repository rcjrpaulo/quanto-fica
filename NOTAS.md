# Notas do projeto

Decisões, fontes e pendências. Conferido em 30/12/2026.

## Decisões

- **Site estático, sem backend, sem banco, sem login.** É também decisão de segurança: não há servidor para invadir, nem base de dados para vazar, nem porta aberta. Tudo roda no navegador.
- **Nenhuma dependência de produção.** As de desenvolvimento têm versão exata, com `package-lock.json`: testes (`c8`, `jsdom`), lint e formatação (ESLint, Prettier, Husky, lint-staged) e `puppeteer-core`, que usa o Chrome já instalado para o e2e e para gerar as imagens. Nada é baixado no navegador do visitante de fora do site.
- **Mesmos módulos em três lugares**: `src/calc` é usado no build (exemplos dos textos e páginas por valor), nos testes e no navegador. Um empacotador próprio (`scripts/_empacotador.js`) junta tudo em `assets/app.js`.
- **Nenhum número de lei no código**: tudo em `data/tabelas/<ano>.json`.
- **Endereços**: a página do ano vigente fica no endereço curto (`/salario-liquido/5000/`); o outro ano fica em `/salario-liquido/2027/5000/`. O endereço com o ano vigente (`/salario-liquido/2026/5000/`) é só um redirecionamento, fora do sitemap. Na virada do ano os dois trocam de lugar sozinhos (o build roda todo dia).
- **Páginas por valor**: 538 páginas de conteúdo no total. Salário líquido em 2026 e 2027 (salário mínimo, R$ 1.800 a R$ 15.000 de 100 em 100, até R$ 30.000 de 500 em 500), 13º e férias de 500 em 500, rescisão em grade de 9 salários x 5 tempos de casa.
- **Cenário das páginas de rescisão**: admissão em 1º de julho, saída em 30 de junho, um período de férias vencido, aviso indenizado. Está escrito em cada página.
- **Imagem de compartilhamento e ícones** são gerados por `npm run og` e ficam versionados em `src/assets/`. O build só copia (assim o CI não precisa de Chrome).
- **O e2e não roda no CI**, só localmente (`npm run e2e`). O CI roda `npm audit`, lint, formatação, testes com cobertura, build e `npm run check`.
- **Assinatura dos textos**: "Equipe Quanto Fica". Nenhuma pessoa real aparece como autora.
- **Actions presas ao commit da versão** (checkout v7.0.1, setup-node v7.2.0, configure-pages v6.0.0, upload-pages-artifact v5.0.1, deploy-pages v5.0.1), conferidas em 30/12/2026. O Dependabot propõe as atualizações.

## Segurança e LGPD

- **XSS**: só existe um ponto do script do navegador que escreve HTML (`pinta()` em `src/ui/formulario.js`), e ele recebe HTML montado a partir de números já validados. Tudo o que vem do endereço da página e do `localStorage` passa por `src/ui/seguro.js`: só entram campos declarados, números finitos e limitados, datas válidas e opções que existem na lista. Textos passam por um escapador único (`esc`). Há testes com entradas maliciosas (`test/seguranca.test.js`) e no navegador (`scripts/e2e.js`).
- **CSP** por `<meta>` em todas as páginas: `default-src 'self'`, script só de arquivo do próprio site, sem `unsafe-inline` e sem `unsafe-eval`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. Os domínios do Google só entram quando `adsenseClient` ou `ga4Id` estão preenchidos. Com AdSense ligado, o estilo precisa de `'unsafe-inline'` (o AdSense escreve estilos inline); script continua sem.
- **O `new Function` do build** avalia as expressões `{{ }}` dos arquivos de `conteudo/`. Isso só acontece no build, com conteúdo do próprio repositório. Não vai para o navegador (há teste garantindo que o `app.js` não tem `eval` nem `new Function`).
- **Apagar dados**: o botão remove só as chaves com prefixo `qf:`. No GitHub Pages de projeto, todos os sites do mesmo usuário dividem a mesma origem (`usuario.github.io`), então apagar tudo afetaria outros sites.
- **Consentimento**: guardado só no navegador (`qf:privacidade`). Sem escolha ou com recusa, nenhum script de terceiros é carregado.
- **Crianças e adolescentes**: o site não é dirigido a crianças e não pede dado de ninguém. Está na política.

### O que o GitHub Pages não permite

- Não dá para definir cabeçalhos HTTP. Por isso a CSP vai por `<meta>`, e ficam sem efeito lá: `frame-ancestors` e `X-Frame-Options` (proteção contra o site ser aberto dentro de outro; há um bloqueio por script no `app.js` como paliativo), `Permissions-Policy`, `X-Content-Type-Options` e HSTS próprio (o `github.io` já força HTTPS).
- O arquivo `dist/_headers` é ignorado pelo GitHub Pages. Ele já está pronto para Cloudflare Pages ou Netlify.
- Em site de projeto, o `security.txt` fica em `/quanto-fica/.well-known/security.txt`, e não na raiz do domínio, que é onde a norma manda. Com domínio próprio ele vai para o lugar certo.
- A origem é compartilhada com outros projetos do mesmo usuário (`usuario.github.io`). Com domínio próprio o `localStorage` fica isolado.

## Fontes (consultadas em 30/12/2026)

- Salário mínimo 2026, R$ 1.621,00: Decreto 12.797, de 23/12/2025. https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/D12797.htm
- Salário mínimo 2027, R$ 1.743,00: Decreto 13.219, de 23/12/2026. https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13219.htm
- INSS e salário-família 2026: Portaria Interministerial MPS/MF 13, de 09/01/2026. https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal
- Tabela do IR na fonte: Receita Federal, tributação de 2026. https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026
- Redução do IR até R$ 5.000 e parcial até R$ 7.350: Lei 15.270, de 26/11/2025. https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15270.htm
- Seguro-desemprego 2026: Ministério do Trabalho e Emprego. https://www.gov.br/trabalho-e-emprego/pt-br/noticias-e-conteudo/2026/janeiro/mte-reajusta-valores-do-beneficio-seguro-desemprego
- FGTS e multa: Lei 8.036/1990 e CLT, art. 484-A. https://www.planalto.gov.br/ccivil_03/leis/l8036consol.htm
- Aviso prévio proporcional: Lei 12.506/2011. https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/lei/l12506.htm
- Jornada de 42 horas: Emenda Constitucional 141/2026 e Decreto 13.173, de 19/11/2026. https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13173.htm
- MEI 2026: Portal do Simples Nacional. https://www8.receita.fazenda.gov.br/simplesnacional/Noticias/NoticiaCompleta.aspx?id=c3b2044c-ff97-432a-b33c-ecf2a3df6dc3
- MEI 2027: Lei Complementar 238, de 21/10/2026. https://www.planalto.gov.br/ccivil_03/leis/lcp/Lcp238.htm
- Simples Nacional, Anexos III e V: Lei Complementar 123/2006. https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm
- Encargos do empregador: Lei 8.212/1991, art. 22. https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm

Cada seção de `data/tabelas/*.json` traz a sua fonte, que aparece nas páginas.

## Pendente ou incerto

- **2027 provisório**: as portarias do INSS, do seguro-desemprego e do salário-família de 2027 ainda não saíram. O site usa o salário mínimo novo na primeira faixa e no piso e repete o resto de 2026, com aviso na página. Atualizar em janeiro (ver README).
- **MEI 2027**: o DAS já reflete 5% do novo mínimo. A parcela de R$ 1,00 de CBS + IBS a partir de março de 2027 depende de confirmação do Comitê Gestor do Simples. O limite de R$ 110 mil (LC 238/2026) depende de previsão no orçamento. As duas ressalvas aparecem na página.
- **Redução do IR nas férias**: a Lei 15.270 fala em rendimento mensal e a Receita confirma a aplicação ao 13º. Aplicar a redução ao recibo de férias, tributado em separado, é interpretação nossa. Está dito na página de férias.
- **Valores que vieram de fonte secundária ou não foram reconferidos na fonte oficial**: limites anuais da redução do IR (`irrf.reducaoAnual`), isenção da PLR (`irrf.plr`), arredondamento do seguro-desemprego para cima, 6ª faixa do Simples em 2027 (Resoluções CGSN 196 e 199), reflexo de 1/6 no DSR (Portaria MTE 2.041/2026) e a liminar do STF sobre a jornada de 8h24 em 5 dias. Nenhum deles muda o salário líquido mensal.
- **Acordo (art. 484-A)**: a calculadora paga metade do aviso indenizado e projeta só essa metade no tempo de serviço. Há quem projete o aviso inteiro.
- **FGTS na rescisão**: quando o visitante não informa o saldo, o site estima (8% do salário atual por mês, com 13º, sem juros). É aproximação e está escrito.
- **CLT x PJ**: comparação simplificada (Simples Nacional, Anexos III e V com fator R, pró-labore, contador). As simplificações estão listadas na página.
- **`emailContato` está vazio.** Sem ele não há canal do controlador na Política de Privacidade nem `security.txt`. Preencher antes de ligar anúncios ou estatísticas (o build avisa).
- **AdSense com CSP restritiva** não foi testado com conta real, só com IDs fictícios e as requisições bloqueadas. Testar ao ligar.
- **Dois guias passam um pouco de 1.200 palavras** (CLT ou PJ e MEI).
