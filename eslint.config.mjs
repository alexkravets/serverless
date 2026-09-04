import globals from 'globals';
import eslint from '@eslint/js';
import jsdoc from 'eslint-plugin-jsdoc';
import tseslint from 'typescript-eslint';
import stylistic from '@stylistic/eslint-plugin';
import perfectionist from 'eslint-plugin-perfectionist';

const DIRECTIVE_COMMENT_PATTERN = /^\s*(eslint|@ts-)/;

const noLineCommentsRule = {
  meta: {
    schema: [],
    type: 'layout',
    fixable: 'code',
    messages: {
      noLineComment: 'Use /* */ block comments instead of // line comments.',
    },
  },
  create(context) {
    const { sourceCode } = context;

    const checkProgram = () => {
      const comments = sourceCode.getAllComments();

      for (const comment of comments) {
        const isLineComment = comment.type === 'Line';
        const isDirective = DIRECTIVE_COMMENT_PATTERN.test(comment.value);
        const shouldReport = isLineComment && !isDirective;

        if (!shouldReport) {
          continue;
        }

        context.report({
          loc: comment.loc,
          messageId: 'noLineComment',
          fix: (fixer) => {
            const blockComment = `/* ${comment.value.trim()} */`;
            const replacement = fixer.replaceTextRange(comment.range, blockComment);

            return replacement;
          },
        });
      }
    };

    const listeners = {
      Program: checkProgram,
    };

    return listeners;
  },
};

const sundayPlugin = {
  rules: {
    'no-line-comments': noLineCommentsRule,
  },
};

export default tseslint.config(
  eslint.configs.recommended,
  tseslint.configs.recommended,
  jsdoc.configs['flat/recommended-typescript-error'],
  {
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      perfectionist,
      sunday: sundayPlugin,
      '@stylistic': stylistic,
    },
    rules: {
      'max-depth': ['error', 2],
      'no-else-return': 'error',
      'no-magic-numbers': 'off',
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
      'sunday/no-line-comments': 'error',
      'jsdoc/require-description': 'error',
      '@stylistic/multiline-ternary': ['error', 'always'],
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      'max-len': [
        'error',
        {
          code: 999,
          comments: 80,
        },
      ],
      '@stylistic/newline-per-chained-call': [
        'error',
        {
          ignoreChainWithDepth: 2,
        },
      ],
      '@stylistic/object-property-newline': [
        'error',
        {
          allowAllPropertiesOnSameLine: false,
        },
      ],
      'perfectionist/sort-objects': [
        'error',
        {
          order: 'asc',
          type: 'line-length',
        },
      ],
      'perfectionist/sort-interfaces': [
        'error',
        {
          order: 'asc',
          type: 'line-length',
        },
      ],
      'perfectionist/sort-object-types': [
        'error',
        {
          order: 'asc',
          type: 'line-length',
        },
      ],
      '@stylistic/padding-line-between-statements': [
        'error',
        {
          prev: '*',
          next: 'return',
          blankLine: 'always',
        },
      ],
      '@stylistic/operator-linebreak': [
        'error',
        'after',
        {
          overrides: {
            '?': 'before',
            ':': 'before',
          },
        },
      ],
      '@typescript-eslint/no-magic-numbers': [
        'error',
        {
          enforceConst: true,
          ignore: [0, 1, -1, '0n'],
          ignoreArrayIndexes: true,
        },
      ],
      'jsdoc/require-jsdoc': [
        'error',
        {
          checkConstructors: false,
          require: {
            ClassDeclaration: true,
            MethodDefinition: true,
            FunctionDeclaration: true,
          },
        },
      ],
      'perfectionist/sort-imports': [
        'error',
        {
          order: 'asc',
          newlinesBetween: 1,
          type: 'line-length',
          internalPattern: ['^@/.+'],
          groups: [
            ['builtin', 'external', 'type-builtin', 'type-external'],
            ['internal', 'type-internal'],
            [
              'parent',
              'sibling',
              'index',
              'type-parent',
              'type-sibling',
              'type-index',
            ],
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ReturnStatement > CallExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > MemberExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > ObjectExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > ArrayExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > BinaryExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > LogicalExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > ConditionalExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > TemplateLiteral',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > NewExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'ReturnStatement > AwaitExpression',
          message: 'Assign the value to a named variable and return the variable.',
        },
        {
          selector: 'IfStatement > CallExpression.test',
          message: 'Extract the condition into a named boolean variable.',
        },
        {
          selector: 'IfStatement > LogicalExpression.test',
          message: 'Extract the condition into a named boolean variable.',
        },
        {
          selector: 'IfStatement > BinaryExpression.test',
          message: 'Extract the condition into a named boolean variable.',
        },
        {
          selector: 'IfStatement > UnaryExpression.test > CallExpression',
          message: 'Extract the condition into a named boolean variable.',
        },
        {
          selector: 'ConditionalExpression > CallExpression.test',
          message: 'Extract the condition into a named boolean variable.',
        },
        {
          selector: 'ConditionalExpression > LogicalExpression.test',
          message: 'Extract the condition into a named boolean variable.',
        },
        {
          selector: 'ConditionalExpression > BinaryExpression.test',
          message: 'Extract the condition into a named boolean variable.',
        },
        {
          message: 'Destructure array items into named constants instead of index access.',
          selector: "MemberExpression[computed=true][property.type='Literal'][property.raw=/^[0-9]/]",
        },
      ],
    },
  },
  {
    files: ['bin/**/*.{js,ts}', 'src/**/*.{js,ts}'],
    rules: {
      'jsdoc/require-file-overview': 'error',
    },
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        {
          types: ['boolean'],
          selector: 'variable',
          format: ['PascalCase'],
          prefix: [
            'is',
            'has',
            'can',
            'did',
            'was',
            'are',
            'will',
            'does',
            'should',
            'matches',
          ],
        },
        {
          format: ['camelCase'],
          selector: 'memberLike',
          modifiers: ['private'],
          leadingUnderscore: 'require',
        },
      ],
    },
  },
  {
    files: ['**/*.js'],
    rules: {
      '@typescript-eslint/explicit-module-boundary-types': 'off',
    },
  },
  {
    files: ['bin/**/*.js'],
    rules: {
      /* NOTE: bin/sls.js is a plain CommonJS entry point run directly by */
      /* node before dist/ exists, so it must use require(). */
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: ['**/*.test.ts', 'eslint.config.mjs'],
    rules: {
      'jsdoc/require-jsdoc': 'off',
      'jsdoc/require-description': 'off',
      'jsdoc/require-file-overview': 'off',
      '@typescript-eslint/no-magic-numbers': 'off',
    },
  },
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
    ],
  },
);
