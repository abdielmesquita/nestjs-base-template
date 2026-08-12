// @ts-check
import eslint from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs', 'dist/**', '.claude/**'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // An unhandled rejection terminates the process on Node >= 15, so this
      // is a defect class, not a style smell. no-unsafe-argument stays a
      // warning on purpose: it flags typing slack, and no-explicit-any is
      // already off above.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-unsafe-argument': 'warn'
    },
  },
  // --- Hexagonal boundaries -------------------------------------------------
  // Dependencies point inward only: infrastructure -> application -> domain.
  // See .claude/skills/nestjs-ddd-hexagonal/references/01-architecture.md
  //
  // main.ts, *.module.ts and everything under infrastructure/ fall outside the
  // `files` globs below, so they stay unrestricted without an override block.
  {
    files: ['src/**/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@nestjs/*',
                '@prisma/*',
                'class-validator',
                'class-transformer',
                'fastify',
                'axios',
              ],
              message: 'Framework is forbidden in domain/.',
            },
            {
              group: ['**/application/**', '**/infrastructure/**'],
              message: 'domain cannot import application or infrastructure.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@nestjs/*',
                '@prisma/*',
                'class-validator',
                'class-transformer',
                'fastify',
                'axios',
              ],
              message: 'Framework is forbidden in application/.',
            },
            {
              group: ['**/infrastructure/**'],
              message: 'application cannot import infrastructure.',
            },
          ],
        },
      ],
    },
  },
);