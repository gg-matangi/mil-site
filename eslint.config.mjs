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
      // Images are optimised at build time by scripts/optimize-images.mjs and rendered as <picture>
      // (plan/02 Images row); next/image is not used.
      '@next/next/no-img-element': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
];

export default config;
