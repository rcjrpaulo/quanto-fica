import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';

/** Folders that a layer may not import (the direction of the dependencies is described in docs/agents/architecture.md). */
const forbidImports = (patterns, reason) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: patterns, message: reason }] }],
});

export default defineConfig([
  globalIgnores(['**/dist*/**', '**/coverage/**']),
  js.configs.recommended,
  {
    name: 'project/base',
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

  // Run on Node: site generation, scripts and tests.
  {
    name: 'project/node',
    files: ['scripts/**', 'src/site/**', 'test/**', '*.mjs'],
    languageOptions: { globals: globals.node },
  },

  // Pure calculations: they run in the build, in the tests and in the browser. That is why they have neither Node nor browser globals.
  {
    name: 'project/calculations',
    files: ['src/calc/**'],
    rules: {
      'no-console': 'error',
      ...forbidImports(['node:*', '**/ui/**', '**/site/**'], 'src/calc may only import from src/calc.'),
    },
  },

  // Ships to the browser.
  {
    name: 'project/browser',
    files: ['src/ui/**'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-console': 'error',
      ...forbidImports(
        ['node:*', '**/site/**'],
        'src/ui ships to the browser: it only imports from src/calc and src/ui.'
      ),
    },
  },

  // Tests are tables of cases and nested loops: what matters is covering everything, not the size.
  {
    name: 'project/tests',
    files: ['test/**'],
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off', 'max-depth': 'off', complexity: 'off' },
  },
  // They open Chrome: part of the code runs inside the page (tab.evaluate).
  {
    name: 'project/inside-chrome',
    files: ['scripts/e2e/**', 'scripts/og.js', 'test/_dom.js'],
    languageOptions: { globals: globals.browser },
  },
  prettier,
]);
