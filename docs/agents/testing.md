# Testes

| Nível | Onde | O que prova |
| --- | --- | --- |
| Conta | `salario`, `rescisao`, `outras`, `calculo-ramos`, `util` | valores feitos à mão e limites de cada faixa |
| Tela em texto | `telas.test.js` | o HTML do resultado diz a coisa certa |
| Página | `app.test.js`, com `_dom.js` | formulário, localStorage, link, consentimento no jsdom |
| Pacote | `empacotador.test.js` | o `app.js` juntado está completo e roda |
| Site gerado | `geracao.test.js`, com `_site.js` | build e check como na linha de comando |
| Segurança | `seguranca.test.js` | entradas maliciosas, CSP e configuração |
| Ponta a ponta | `npm run e2e` | Chrome real: mesmo número do módulo, zero requisição a terceiros, CSP ativa |

```bash
npm test                              # tudo
node --test test/rescisao.test.js     # um arquivo
npm run coverage                      # relatório em coverage/index.html
```

## Convenções

- `test()` direto, sem `describe`. O nome diz a regra e o caso: "acordo do art. 484-A: metade do aviso, multa de 20%".
- **O valor esperado é calculado à mão** e o comentário mostra a conta. Copiar a saída do código oficializa o erro.
- Regra com limite é testada no limite e um centavo depois (`parcelaSeguro(2222.17)` e `parcelaSeguro(2222.18)`).
- Contas de 2027 usam `t27`, a cópia congelada de `test/fixtures/`, e não `data/tabelas/2027.json`, que muda em janeiro.
- Cada arquivo de teste roda num processo. Teste que grava em disco usa `geraSite('<nome>')` e apaga com `apaga()`.
- O jsdom não navega nem copia: `_dom.js` troca `location` e `clipboard` por dublês que registram as chamadas.

## Cobertura

Mínimo de 99% em linhas, funções, comandos e ramos (`.c8rc.json`), contando arquivo que nenhum teste carrega. Ficam de
fora o e2e, o servidor local e a geração de imagens; a regra do servidor tem teste próprio em `servidor.test.js`.

Cobertura mostra o que rodou, não o que foi conferido. Ao mudar uma regra, estrague-a de propósito e veja um teste cair.
