import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  {
    ignores: [
      '.next/**',
      '.next-test/**',
      'out/**',
      'node_modules/**',
      'reports/**',
      'public/**',
      'assets-source/**',
      'src/generated/**',
      'next-env.d.ts',
      'test-results/**',
      'playwright-report/**',
      '.lighthouseci/**',
    ],
  },
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
];

export default config;
