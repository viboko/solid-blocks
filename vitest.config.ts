import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

// Unit tests live beside the code they test, as `*.test.ts`. The end-to-end tests in e2e/ are Playwright's.
export default defineConfig({
    resolve: {
        alias: {
            // The editor's bundle needs a real browser, and building it takes minutes, so the unit tests use a
            // stand-in. The end-to-end tests use the real one.
            '@scratch/scratch-gui/standalone': fileURLToPath(new URL('test/fake-scratch-gui.ts', import.meta.url))
        }
    },
    test: {
        include: ['src/**/*.test.ts'],
        environment: 'jsdom',
        coverage: {
            include: ['src/**/*.ts'],
            exclude: ['src/**/*.test.ts'],
            reporter: ['text-summary', 'html', 'lcovonly']
        }
    }
});
