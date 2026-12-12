// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    rules: {
      // Reanimated shared values (.value) are designed to be mutated in event handlers
      'react-hooks/immutability': 'off',
      // Disallow hardcoded hex colors outside theme/token/illustration allowlist
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
          message:
            'Hardcoded hex color literals are forbidden. Use theme.colors.* or themeTokens.colors.* tokens.',
        },
      ],
    },
  },
  {
    files: [
      'constants/**',
      'utils/color.ts',
      'components/setup/PokemonWelcome.tsx',
      'components/SetupTimeSteps.tsx',
      '__tests__/**',
      '*.test.ts',
      '*.test.tsx',
    ],
    rules: {
      'no-restricted-syntax': 'off',
    },
  },
  {
    ignores: [
      'android/**',
      'node_modules/**',
      '.expo/**',
      'dist/**',
      'coverage/**',
      // Node.js CI/build tooling scripts run in Node environment, separate from React/Expo client runtime
      'scripts/**',
      '.agents/**',
    ],
  },
]);
