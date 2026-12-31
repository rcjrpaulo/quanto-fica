# Quanto Fica

[![Publicar](https://github.com/rcjrpaulo/quanto-fica/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/rcjrpaulo/quanto-fica/actions/workflows/deploy.yml)

**Acesse o site: [rcjrpaulo.github.io/quanto-fica](https://rcjrpaulo.github.io/quanto-fica/)**

Site de calculadoras trabalhistas e financeiras para o Brasil: salário líquido, rescisão, férias, 13º, hora extra, FGTS, seguro-desemprego, INSS, Imposto de Renda na fonte, CLT x PJ, MEI, juros compostos, financiamento (Price x SAC), reajuste e valor da hora.

O que ele tem de diferente: a conta aparece passo a passo (cada faixa do INSS e do IR), usa a tabela do ano certo, cita a fonte oficial, não pede cadastro e não envia nada do que você digita para lugar nenhum.

É um site 100% estático. Não tem servidor, banco de dados nem login.

## Destaques técnicos

- **Uma conta só, em três lugares**: os módulos de `src/calc/` geram as páginas no build, rodam nos testes e recalculam no navegador.
- **Regra separada do valor da lei**: cada ano é um arquivo de dados com a fonte oficial; o código não tem número de lei.
- **Mais de 500 páginas geradas** por script em Node, sem framework, com sitemap, dados estruturados e redirecionamentos na virada do ano.
- **Privacidade verificada por teste**: o teste no Chrome intercepta as requisições e falha se alguma sair do site.
- **Segurança**: Content-Security-Policy sem script inline, validação de tudo o que vem do endereço e do `localStorage`, Actions presas ao commit.
- **Testes** com valores calculados à mão e cobertura mínima de 99% exigida no CI.

**Stack:** JavaScript (módulos ES), Node 22, `node:test`, c8, jsdom, puppeteer-core, ESLint, Prettier, GitHub Actions e GitHub Pages.

## Exemplos

Toque em um print para abrir a página no site.

[![Página inicial](docs/prints/inicio.png)](https://rcjrpaulo.github.io/quanto-fica/)

| [Salário líquido, com a conta](https://rcjrpaulo.github.io/quanto-fica/salario-liquido/) | [Rescisão](https://rcjrpaulo.github.io/quanto-fica/rescisao/) | [Guia: como ler o holerite](https://rcjrpaulo.github.io/quanto-fica/guias/como-ler-o-holerite/) |
| :---: | :---: | :---: |
| <a href="https://rcjrpaulo.github.io/quanto-fica/salario-liquido/"><img src="docs/prints/salario-liquido.png" alt="Salário líquido, com a conta" height="360"></a> | <a href="https://rcjrpaulo.github.io/quanto-fica/rescisao/"><img src="docs/prints/rescisao.png" alt="Rescisão" height="360"></a> | <a href="https://rcjrpaulo.github.io/quanto-fica/guias/como-ler-o-holerite/"><img src="docs/prints/guia.png" alt="Guia: como ler o holerite" height="360"></a> |

## O que o build gera

- 17 calculadoras, cada uma em página própria, com explicação, exemplo resolvido e perguntas frequentes.
- Páginas por valor: "salário líquido de R$ X", "13º de quem ganha R$ X", "férias de quem ganha R$ X" e "rescisão de quem ganha R$ X com N anos de casa".
- 14 guias, página de tabelas do ano, Sobre, Contato, Política de Privacidade e Termos de Uso.
- `sitemap.xml`, `robots.txt`, `404.html`, `manifest.webmanifest`, ícones, imagem de compartilhamento, `_headers` e (com e-mail configurado) `.well-known/security.txt`.

Hoje são 538 páginas de conteúdo, mais os redirecionamentos dos endereços com o ano vigente.

## Como rodar

Precisa de Node 22 ou mais novo.

```bash
npm ci            # instala as dependências de desenvolvimento (testes, cobertura e imagens)
npm test          # testes unitários (contas feitas à mão, limites de faixa, segurança)
npm run coverage  # os mesmos testes, medindo a cobertura: falha abaixo de 99%
npm run build     # gera o site em dist/
npm run check     # confere links, SEO, CSP e que nada aponta para terceiros
npm run serve     # abre em http://localhost:8101/quanto-fica/
npm run e2e       # testa no Chrome de verdade (precisa do Google Chrome instalado)
npm run og        # regenera a imagem de compartilhamento e os ícones (só se mudar a marca)
```

Variáveis opcionais:

| Variável | Para que serve |
| --- | --- |
| `QF_HOJE=2027-01-02` | Simula a data no build. Útil para ver como o site fica depois da virada do ano. |
| `QF_CONFIG=arquivo.json` | Usa outro arquivo de configuração (o e2e usa para testar o aviso de privacidade). |
| `QF_DIST=dist-teste` | Gera em outra pasta (precisa começar com `dist`). |
| `CHROME_PATH=/caminho/do/chrome` | Onde está o Chrome, se não estiver no lugar padrão. |
| `PORTA=8101` | Porta do `npm run serve` e do e2e. |

## Desenvolvimento

```bash
npm run lint          # ESLint (lint:fix corrige o que der)
npm run format        # Prettier (format:check só confere)
```

O `npm ci` liga os hooks do Husky: mensagem em Conventional Commits, lint dos arquivos alterados no commit e lint com cobertura no push. As regras do projeto, para pessoas e para agentes de IA, estão no [AGENTS.md](AGENTS.md); as camadas e as decisões, em [docs/agents/architecture.md](docs/agents/architecture.md).

## Como publicar (GitHub Pages)

1. Crie o repositório `quanto-fica` no GitHub e envie a branch `main`.
2. Em **Settings → Pages**, escolha **Source: GitHub Actions**.
3. O workflow `.github/workflows/deploy.yml` roda os testes, gera o site e publica. Ele roda a cada push na `main`, pode ser disparado à mão e roda todo dia (a tabela vigente muda com a data).

O GitHub desliga workflows agendados depois de 60 dias sem atividade no repositório. Se isso acontecer, é só reativar na aba Actions.

## Configuração: `site.config.json`

| Campo | O que é |
| --- | --- |
| `nome` | Nome do site. |
| `baseUrl` | Endereço completo do site, sem barra no fim. Entra no canonical, no sitemap e nas imagens de compartilhamento. |
| `basePath` | Pasta em que o site fica. `/quanto-fica` no GitHub Pages de projeto; vazio (`""`) com domínio próprio. |
| `emailContato` | E-mail de contato. Aparece em Contato, na Política de Privacidade (canal do controlador, exigido pela LGPD) e no `security.txt`. **Preencha antes de ligar anúncios ou estatísticas**: o build avisa em destaque enquanto estiver vazio. |
| `adsenseClient` | ID do Google AdSense (`ca-pub-…`). Vazio = nenhum anúncio e nenhum espaço reservado. |
| `adsenseSlots` | Opcional. Números dos blocos de anúncio por posição: `{ "padrao": "123…", "resultado": "…", "guia": "…", "programatica": "…" }`. |
| `ga4Id` | ID do Google Analytics 4 (`G-…`). Vazio = nenhuma estatística. |
| `afiliados` | Links de afiliado. Formato abaixo. Vazio = nenhum. |
| `pixChave` | Chave Pix. Com ela aparece o bloco "Apoie o projeto". Vazio = não aparece. |

Tudo o que é de monetização vem desligado. O build valida esse arquivo e para com erro se algum valor tiver formato estranho.

### Anúncios e estatísticas

Ao preencher `adsenseClient` ou `ga4Id`:

- aparece o aviso de privacidade, com opções separadas (anúncios / estatísticas), nada pré-marcado e os botões "Recusar tudo" e "Aceitar tudo" com o mesmo destaque;
- o AdSense e o Analytics só são carregados depois do aceite (Google Consent Mode v2, tudo negado por padrão);
- o link "Preferências de privacidade" no rodapé deixa mudar ou revogar a escolha;
- os domínios do Google entram na Content-Security-Policy só nesse caso;
- a Política de Privacidade passa a descrever esses tratamentos automaticamente.

Antes de ligar em produção, teste com os IDs reais: o AdSense carrega scripts e quadros de vários domínios e pode precisar de ajuste na CSP (`src/site/seguranca.js`).

### Links de afiliado

```json
"afiliados": {
  "conta-digital": {
    "rotulo": "Nome do parceiro",
    "url": "https://exemplo.com.br/?ref=abc",
    "descricao": "Frase curta e verdadeira sobre a oferta.",
    "paginas": ["salario-liquido", "fgts"]
  }
}
```

Sem `paginas`, o link aparece em todas as calculadoras. Todo link sai identificado como "link de afiliado" e com `rel="sponsored nofollow noopener noreferrer"`. Só endereços `https://` são aceitos.

## Domínio próprio

1. Configure o domínio em **Settings → Pages** e crie o DNS que o GitHub indicar.
2. No `site.config.json`, troque `baseUrl` para `https://seudominio.com.br` e `basePath` para `""`.
3. Envie para a `main`. Com a publicação por GitHub Actions não é preciso arquivo `CNAME`: o domínio fica guardado na configuração do Pages.

Se um dia o site for para Cloudflare Pages ou Netlify, o arquivo `dist/_headers` já traz os cabeçalhos de segurança (CSP, HSTS, X-Frame-Options e outros). O GitHub Pages ignora esse arquivo.

## Manutenção: atualizar as tabelas todo janeiro

Toda regra com número de lei mora em **um arquivo por ano**: `data/tabelas/<ano>.json`. O código não tem valor de lei.

Em janeiro, quando saírem a portaria do INSS e a tabela do seguro-desemprego:

1. Abra `data/tabelas/2027.json`.
2. Atualize `inss.faixas` e `inss.teto` (portaria interministerial MPS/MF), `seguroDesemprego` (Ministério do Trabalho), `salarioFamilia` e, se mudar, `irrf` e `mei`.
3. Em cada seção atualizada, troque `"provisorio": true` por `false`, apague a `notaProvisorio` e ajuste a `fonte` (nome e URL oficial). Quando nenhuma seção for provisória, troque também o `provisorio` do topo.
4. Atualize `conferidoEm`.
5. Rode `npm test && npm run build && npm run check`. As contas de 2027 dos testes usam uma cópia congelada da tabela provisória (`test/fixtures/tabela-2027-provisoria.json`), então atualizar `data/tabelas/2027.json` não quebra teste; o que é conferido na tabela nova é a coerência entre as faixas.

Para abrir um ano novo, copie o arquivo do ano anterior para `data/tabelas/<ano novo>.json`, mude `ano`, marque como provisório o que ainda não saiu e atualize o salário mínimo. O site passa a usar a tabela do ano corrente sozinho (pela data do build, que roda todo dia) e o visitante pode trocar o ano em qualquer calculadora.

## Como o projeto é organizado

```
data/tabelas/        tabelas por ano (a única coisa a atualizar em janeiro)
src/calc/            contas puras, usadas no build, nos testes e no navegador
src/ui/              navegador: render/ (telas de resultado), calculadoras/ (campos), formulário, privacidade, validação
src/site/            gerador: layout, paginas/ (fixas), programaticas/ (por valor), segurança
src/css/             estilo
src/assets/          imagens geradas pelo npm run og
conteudo/            textos: calculadoras, guias e páginas institucionais
scripts/             build, empacotador, check, serve, e2e, og
test/                testes unitários
docs/agents/         arquitetura, testes e guias de trabalho
```

### Formato dos arquivos de conteúdo

Cada arquivo em `conteudo/` é HTML com um cabeçalho:

```html
---
titulo: Título da aba (único no site)
h1: Título da página
descricao: Descrição para o Google, até 160 caracteres
resumo: Frase de apresentação
relacionadas: salario-liquido, ferias
guias: como-ler-o-holerite
---
<h2>Como a conta é feita</h2>
<p>O INSS de {{ brl(5000) }} é {{ brl(inssEmpregado(5000, t).valor) }}.</p>

<section class="faq">
<h2>Perguntas frequentes</h2>
<h3>Pergunta?</h3>
<p>Resposta.</p>
</section>
```

- `{{ expressão }}` é calculada no build com os mesmos módulos das calculadoras, então os exemplos nunca ficam desatualizados. `{{! v.x = salarioLiquido({ bruto: 5000 }, t) }}` guarda um valor para usar depois.
- A seção `faq` vira os dados estruturados de perguntas frequentes.
- Guias usam também `ordem`, `publicado` e `atualizado` (datas `AAAA-MM-DD`).
- Uma calculadora nova precisa de: o texto em `conteudo/calculadoras/<slug>.html`, a conta em `src/calc/`, a tela em `src/ui/render/` e a definição dos campos em `src/ui/calculadoras/`, com o slug na lista `ORDEM` de `src/ui/calculadoras.js`.

## Segurança e privacidade (LGPD)

- Nada do que o visitante digita sai do navegador. Os valores ficam no `localStorage` do aparelho, com o prefixo `qf:`, e a página de privacidade tem o botão "Apagar meus dados deste aparelho".
- Com a configuração padrão, o site não faz nenhuma requisição a terceiros: sem fontes externas, sem scripts externos, sem pixels. O `npm run e2e` prova isso interceptando as requisições.
- Content-Security-Policy restritiva em todas as páginas (sem script inline), montada pelo build a partir do `site.config.json`.
- Tudo o que vem do endereço da página ou do `localStorage` passa por validação (`src/ui/seguro.js`) antes de ser usado; há testes com entradas maliciosas.
- Sem backend, sem banco, sem login: não há servidor para invadir nem base de dados para vazar.

Achou um problema de segurança? Use o contato da página `/contato/`.

## Aviso

As calculadoras são estimativas para conferência. Convenção coletiva, acordos e situações específicas mudam o resultado. O site não substitui contador, advogado ou o RH da empresa.
