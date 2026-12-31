# Quanto Fica: guia para agentes

Site estático de calculadoras trabalhistas e financeiras (salário líquido, rescisão, férias, 13º, MEI…). O build em
Node gera todo o HTML; no navegador, um único `app.js` recalcula ao vivo. Não há servidor, banco nem login. Está no ar
em https://rcjrpaulo.github.io/quanto-fica/.

O que se vende aqui é confiança na conta. Um centavo errado, uma tabela do ano errado ou um dado que sai do aparelho
são os piores defeitos possíveis.

## O que ler

| Arquivo | Quando ler |
| --- | --- |
| `docs/agents/architecture.md` | Antes de criar ou mover código, ou mexer no empacotador |
| `docs/agents/testing.md` | Antes de escrever ou mudar teste |
| `docs/agents/content.md` | Antes de mexer em `conteudo/` ou `data/tabelas/` |
| `docs/agents/skills/*.md` | Procedimentos de planejar, implementar, revisar, testar e simplificar (`/plan`, `/implement`…) |
| `README.md` | Configuração do site, publicação e a atualização das tabelas em janeiro |
| `NOTAS.md` | Fontes oficiais de cada regra, decisões e o que ainda é provisório |

## Restrições absolutas

1. **Número de lei só em `data/tabelas/<ano>.json`**, com a `fonte` oficial. Nunca em `src/`.
2. **`src/calc/` é puro**: não importa `node:`, `src/ui` nem `src/site`, e não usa global de navegador (o ESLint barra).
3. **Nada do que a pessoa digita sai do aparelho.** Nenhum `fetch`, pixel ou recurso de terceiros com a configuração
   padrão. AdSense e GA4 só carregam com ID configurado e depois do aceite (`src/ui/privacidade.js`).
4. **Entrada externa passa por `src/ui/seguro.js`** (endereço da página e localStorage) antes de qualquer uso.
5. **Só `pinta()`, em `src/ui/formulario.js`, escreve HTML na página**, e só com HTML vindo de `src/ui/render/`. Texto
   que não é nosso passa por `esc()`. Sem `eval`, script inline ou estilo inline: a CSP bloqueia.
6. **Chave de localStorage começa com `qf:`** (a origem `github.io` é dividida com outros projetos) e o formato gravado
   não muda sem tratar o que já está salvo.
7. **URL publicada não muda.** São mais de 500 páginas indexadas; endereço que sai precisa de redirecionamento.
8. **Nenhuma dependência de produção.** Ferramenta nova entra em `devDependencies`, com versão exata.

## Stack

Node 22, módulos ES, JavaScript sem framework. Testes com `node:test`, cobertura com c8, telas com jsdom, ponta a ponta
com puppeteer-core e o Chrome instalado. ESLint (flat config), Prettier, Husky e lint-staged.

## Estrutura

```
data/tabelas/       valores de lei, um arquivo por ano
conteudo/           textos (HTML com cabeçalho e expressões {{ }})
src/calc/           contas puras
src/ui/             navegador: render/ (resultado em HTML), calculadoras/ (campos), formulario, privacidade, seguro
src/site/           geração: layout, blocos, paginas/ (fixas), programaticas/ (uma por valor)
scripts/            build, _empacotador, check, serve, og, e2e
test/               testes, apoio (_dom, _site, _tabelas) e fixtures
```

## Comandos

```bash
npm run lint          # ESLint
npm run format:check  # Prettier
npm test              # todos os testes
npm run coverage      # testes com cobertura mínima de 99%
npm run build         # gera dist/ (QF_HOJE=AAAA-MM-DD fixa a data)
npm run check         # links, SEO e CSP do dist/
npm run e2e           # Chrome de verdade; não roda no CI
```

## Lint, formatação e hooks

- Limites: 400 linhas por arquivo, 80 por função, complexidade 15. Hoje nenhum arquivo de `src/` tem exceção.
- O Prettier não toca em `conteudo/`, `data/`, `test/fixtures/`, Markdown nem HTML (`.prettierignore`).
- `commit-msg` exige Conventional Commits; `pre-commit` arruma só os arquivos alterados; `pre-push` roda lint e cobertura.

## Git e publicação

- Branch a partir da `main` e PR; o `ci.yml` confere. Push na `main` publica no GitHub Pages (`deploy.yml`).
- O deploy também roda todo dia: o conteúdo muda com a data (tabela vigente, jornada, virada do ano).
- Mensagens em português, explicando o porquê. `git config blame.ignoreRevsFile .git-blame-ignore-revs` tira do blame o
  commit de formatação.

## Segurança

- A CSP sai de `src/site/seguranca.js`, por `<meta>`, porque o GitHub Pages não aceita cabeçalhos próprios.
- `site.config.json` é validado no build. Ele é público: não guarde segredo nele.
- `avalia()` executa as expressões de `conteudo/` com `new Function`, só no build. Nunca leve isso ao navegador.
- O deploy para se o `npm audit` achar falha alta, menos na publicação agendada, onde é só aviso. Actions ficam presas ao SHA do commit.

## Definition of Done

- [ ] `npm run lint`, `format:check`, `coverage`, `build` e `check` passam
- [ ] Conta nova ou alterada tem teste com valor **calculado à mão** e fonte em `NOTAS.md` ou na tabela
- [ ] Mexeu em `src/ui/`, no empacotador ou na CSP: `npm run e2e` passa
- [ ] Refatoração: `dist/` igual ao de antes com o mesmo `QF_HOJE`, menos o hash de `app.js` e `site.css`
- [ ] `README.md`, `NOTAS.md` e `docs/agents/` continuam verdadeiros
