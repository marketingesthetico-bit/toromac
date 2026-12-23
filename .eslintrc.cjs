module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs', 'node_modules'],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
  settings: { react: { version: '18.3' } },
  plugins: ['react-refresh'],
  rules: {
    'react/prop-types': 'off',
    // React 18 no conoce fetchPriority: se usa el atributo HTML en minusculas.
    'react/no-unknown-property': ['error', { ignore: ['fetchpriority'] }],
    'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  },
  overrides: [
    // Modulos de hooks/bloques que exportan componente + helpers a proposito.
    {
      files: [
        'src/hooks/useAlternates.jsx',
        'src/components/marketing/ArticleBlocks.jsx',
        'src/pages/LegalPage.jsx',
        'src/entry-server.jsx',
        'src/shop/cart.jsx',
        'src/shop/data.jsx',
        'src/shop/components.jsx',
        'src/admin/*.jsx',
      ],
      rules: { 'react-refresh/only-export-components': 'off' },
    },
  ],
};
