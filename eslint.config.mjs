import { configs, plugins } from 'eslint-config-airbnb-extended';
import prettier from 'eslint-config-prettier/flat';

const noComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: { found: 'Say it in the code, not in a comment.' },
  },
  create: ({ sourceCode, report }) => ({
    Program() {
      sourceCode.getAllComments().forEach(({ loc }) => report({ loc, messageId: 'found' }));
    },
  }),
};

export default [
  { ignores: ['dist/', 'docs/', 'test-results/', '.wrangler/', '.claude/'] },
  { linterOptions: { noInlineConfig: true } },
  plugins.stylistic,
  plugins.importX,
  plugins.react,
  plugins.reactA11y,
  plugins.reactHooks,
  plugins.typescriptEslint,
  ...configs.base.recommended,
  ...configs.base.typescript,
  ...configs.react.recommended,
  ...configs.react.typescript,
  prettier,
  {
    plugins: { local: { rules: { 'no-comments': noComments } } },
    rules: {
      'local/no-comments': 'error',
      'import-x/extensions': 'off',
      'import-x/no-mutable-exports': 'off',
      'import-x/prefer-default-export': 'off',
      '@typescript-eslint/no-use-before-define': ['error', { functions: false, variables: false }],
      'jsx-a11y/no-interactive-element-to-noninteractive-role': ['error', { canvas: ['img'] }],
      'no-bitwise': 'off',
      'no-continue': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-param-reassign': ['error', { props: false }],
      'no-plusplus': 'off',
      'no-restricted-syntax': ['error', 'LabeledStatement', 'WithStatement'],
      'no-void': ['error', { allowAsStatement: true }],
      'react/no-array-index-key': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/require-default-props': 'off',
    },
  },
  { files: ['src/scene/**'], rules: { 'react/no-unknown-property': 'off' } },
  { files: ['tests/**'], rules: { 'no-await-in-loop': 'off', 'no-console': 'off' } },
];
