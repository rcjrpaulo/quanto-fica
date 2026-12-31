# Arquitetura

O mesmo código de conta roda em três lugares: no build (páginas prontas), nos testes e no navegador. É isso que garante
que o número lido pelo Google é o número que a pessoa vê ao digitar.

## Camadas e sentido das dependências

```
data/tabelas ──┐
               ▼
src/calc  ◄── src/ui  ◄── src/site  ◄── scripts/build.js
(contas)     (navegador)  (geração)      conteudo/ entra aqui
```

A seta aponta para quem é importado. O contrário é barrado pelo ESLint (`no-restricted-imports`).

- **`src/calc/`**: recebe valores e a tabela do ano (`t`), devolve objeto com números. Sem data do sistema, sem HTML.
  Exemplo: `rescisao(e, t)` monta um contexto e soma verbas, descontos e FGTS em funções separadas.
- **`src/ui/render/`**: transforma o objeto da conta em HTML. `render.js` só reúne os arquivos da pasta.
- **`src/ui/calculadoras/`**: campos, `calcular` e `mostrar` de cada calculadora. A ordem no site está em `ORDEM`, em
  `calculadoras.js`.
- **`src/ui/formulario.js`, `privacidade.js`, `app.js`**: ligação com a página. `guardado.js` isola o localStorage.
- **`src/site/`**: `criaSite()` devolve o objeto `site` (configuração, endereços, moldura), que toda página recebe.
  `paginas/` tem as fixas; `programaticas/`, as geradas por valor.
- **`scripts/`**: tudo o que toca disco, rede ou Chrome.

## O empacotador

`scripts/_empacotador.js` junta os módulos de `src/calc` e `src/ui` num `app.js` com expressões regulares. É pequeno e
sem dependência, mas tem regras:

- `import { a } from '...'` e `export function|const` são as formas aceitas. `export default`, `import * as x`,
  `import '...'` e apelido (`a as b`) param o build: sumiriam do pacote e só quebrariam no navegador.
- Todos os módulos dividem um escopo: **nome de primeiro nível não se repete no pacote**, nem entre arquivos distantes.
- Arquivo novo entra em `MODULOS`, depois dos que ele importa.

`test/empacotador.test.js` confere a lista contra os imports e executa o arquivo juntado numa página.

## Onde colocar código novo

| Mudança | Lugar |
| --- | --- |
| Valor de lei | `data/tabelas/<ano>.json` |
| Regra de cálculo | `src/calc/` |
| Calculadora nova | conta em `src/calc/`, tela em `src/ui/render/`, campos em `src/ui/calculadoras/`, slug em `ORDEM`, texto em `conteudo/calculadoras/` |
| Página fixa nova | `src/site/paginas/` (ou só `conteudo/paginas/`, se for texto) |
| Página por valor | `src/site/programaticas/` |
| Regra sobre entrada externa | `src/ui/seguro.js` |

## Decisões

- **Sem framework e sem bundler**: as páginas precisam existir prontas em HTML e o script é pequeno. `NOTAS.md` detalha.
- **Cobertura com c8**: a cobertura nativa do `node:test` ainda é marcada como experimental no Node 22.
- **CSP por `<meta>`**: é menos do que um cabeçalho HTTP, mas é o que o GitHub Pages permite.

## Referências

- [Node.js 22: test runner](https://nodejs.org/docs/latest-v22.x/api/test.html)
- [ESLint: arquivos de configuração](https://eslint.org/docs/latest/use/configure/configuration-files)
- [MDN: módulos JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [web.dev: Core Web Vitals](https://web.dev/articles/vitals)
- [web.dev: CSP restrita](https://web.dev/articles/strict-csp)
- [web.dev: teste automático de acessibilidade](https://web.dev/learn/accessibility/test-automated)
- [GitHub: uso seguro do Actions](https://docs.github.com/en/actions/reference/security/secure-use)
- [Husky: como usar](https://typicode.github.io/husky/how-to.html)
