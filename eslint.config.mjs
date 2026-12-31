import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';

/** Pastas que uma camada não pode importar (o sentido das dependências está em docs/agents/architecture.md). */
const semImportar = (padroes, motivo) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: padroes, message: motivo }] }],
});

export default defineConfig([
  globalIgnores(['**/dist*/**', '**/coverage/**']),
  js.configs.recommended,
  {
    name: 'projeto/base',
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
    },
  },

  // Rodam no Node: geração do site, scripts e testes.
  {
    name: 'projeto/node',
    files: ['scripts/**', 'src/site/**', 'test/**', '*.mjs'],
    languageOptions: { globals: globals.node },
  },

  // Contas puras: rodam no build, nos testes e no navegador. Por isso não têm global de Node nem de navegador.
  {
    name: 'projeto/contas',
    files: ['src/calc/**'],
    rules: {
      'no-console': 'error',
      ...semImportar(['node:*', '**/ui/**', '**/site/**'], 'src/calc só pode importar de src/calc.'),
    },
  },

  // Vai para o navegador.
  {
    name: 'projeto/navegador',
    files: ['src/ui/**'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-console': 'error',
      ...semImportar(['node:*', '**/site/**'], 'src/ui vai para o navegador: só importa de src/calc e src/ui.'),
    },
  },

  // Teste é tabela de casos e laços aninhados: o que importa é cobrir tudo, não o tamanho.
  {
    name: 'projeto/testes',
    files: ['test/**'],
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off', 'max-depth': 'off', complexity: 'off' },
  },
  // Abrem o Chrome: parte do código roda dentro da página (aba.evaluate).
  {
    name: 'projeto/dentro-do-chrome',
    files: ['scripts/e2e/**', 'scripts/og.js', 'test/_dom.js'],
    languageOptions: { globals: globals.browser },
  },
  prettier,
]);
