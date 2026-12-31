# Conteúdo e tabelas

## Tabelas (`data/tabelas/<ano>.json`)

- Cada seção tem `fonte` com nome e endereço oficial `https://`. O build recusa outro protocolo.
- `provisorio: true` com `notaProvisorio` faz as páginas mostrarem o aviso. Só vira `false` com a norma publicada.
- O passo a passo de janeiro está no `README.md`. Depois dele: `npm test && npm run build && npm run check`.

## Textos (`conteudo/`)

- Cabeçalho `chave: valor` entre linhas `---`; corpo em HTML. Campos e exemplo no `README.md`.
- Número de exemplo é expressão, nunca digitado: `{{ brl(inssEmpregado(5000, t).valor) }}`. Assim ele muda com a tabela.
- As funções disponíveis são as de `src/calc/index.js` e `src/ui/render.js`, mais `t`, `T(ano)`, `link()` e `site`.
  Renomear uma delas quebra textos: procure em `conteudo/` antes.
- Título e descrição são únicos no site, e a descrição tem até 160 caracteres. `npm run check` confere.
- Página de texto com menos de 250 palavras gera aviso no build.
- Os guias são assinados por "Equipe Quanto Fica". Não invente autor, depoimento ou estatística.
