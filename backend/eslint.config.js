const js = require('@eslint/js');
const globals = require('globals');

// Lenient start: only real bugs are errors (they fail CI).
// Cleanup rules are warnings so existing code doesn't block merges.
module.exports = [
  { ignores: ['node_modules/', 'uploads/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-empty': 'warn',
    },
  },
];
