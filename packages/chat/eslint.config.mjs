import eslint from '@eslint/js';
import prettier from 'eslint-plugin-prettier/recommended';
import sonarjs from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  sonarjs.configs.recommended,
  prettier,
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-imports': [
        'error',
        { patterns: ['@/*', '**/ayunis-core-frontend/**', '../*'] },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            ':matches(Identifier, JSXIdentifier)[name=/^(web|outlook|excel|powerpoint|office|visitor|embedded)$/i]',
          message:
            'Package code names no surface; a surface composes its own screen from the parts.',
        },
        {
          // Keep this case-sensitive: /i would make [A-Z] match lowercase.
          selector:
            ':matches(Identifier, JSXIdentifier)[name=/(^|[_$])(outlook|excel|power[Pp]oint|office|visitor|embedded)([_$]|[A-Z])|(Outlook|Excel|PowerPoint|Office|Visitor|Embedded)($|[_$]|[A-Z])|(^|[_$])(OUTLOOK|EXCEL|POWERPOINT|OFFICE|VISITOR|EMBEDDED)($|[_$])/]',
          message:
            'Package code names no surface; a surface composes its own screen from the parts.',
        },
        {
          selector:
            ':matches(Identifier, JSXIdentifier)[name=/(^|[_$])isWeb($|[_$])|(^|[_$])isWeb(Pane|Host|Chat|Surface|App|Client)($|[_$]|[A-Z])|(^|[_$])(web|word)(Pane|Host|Chat|Surface|App|Client)($|[_$]|[A-Z])|(Web|Word)(Pane|Host|Chat|Surface|App|Client)($|[_$]|[A-Z])|^(WEB|WORD)(_(PANE|HOST|CHAT|SURFACE|APP|CLIENT))?$/]',
          message:
            'Package code names no surface; a surface composes its own screen from the parts.',
        },
        {
          selector:
            'Literal[value=/^(web|outlook|excel|powerpoint|word|office|visitor|embedded)($|[ _.:-])/i]',
          message:
            'Package code names no surface; keep surface names in the surface.',
        },
        {
          selector:
            'TemplateElement[value.raw=/^(web|outlook|excel|powerpoint|word|office|visitor|embedded)($|[ _.:-])/i]',
          message:
            'Package code names no surface; keep surface names in the surface.',
        },
      ],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  // Relaxed rules for test files, as in the frontend.
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/unbound-method': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
);
