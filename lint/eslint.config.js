// ESLint here checks only what Biome can't: the syntax of the doc comments, with the TSDoc rule, and a blank line before
// each doc comment, so it's plain which member a comment belongs to. `just eslint --fix` adds the lines. Biome does the
// rest of the linting. It runs from the root of the repo, so the paths are relative to that.
import stylistic from '@stylistic/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import tsdoc from 'eslint-plugin-tsdoc';

export default [
    {
        ignores: ['dist/', '**/node_modules/', 'test-results/', 'coverage/', 'demo/output/', 'screenshots/output/']
    },
    {
        files: ['**/*.ts'],
        languageOptions: {parser: tsParser},
        plugins: {tsdoc},
        rules: {'tsdoc/syntax': 'error'}
    },
    {
        files: ['**/*.ts'],
        languageOptions: {parser: tsParser},
        plugins: {'@stylistic': stylistic},
        rules: {
            '@stylistic/lines-around-comment': ['error', {
                beforeBlockComment: true,
                allowBlockStart: true,
                allowObjectStart: true,
                allowArrayStart: true,
                allowClassStart: true,
                allowInterfaceStart: true,
                allowTypeStart: true,
                allowEnumStart: true,
                allowModuleStart: true
            }]
        }
    }
];
