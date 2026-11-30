import path from 'node:path';
import {defineConfig} from '@playwright/test';
import {APP_URL} from '../e2e/lib/env';

/** The screenshots used on the satchel-blog site. Run them with `just screenshots`. */
export default defineConfig({
    testDir: '.',
    outputDir: path.join(import.meta.dirname, '..', 'test-results', 'screenshots'),
    workers: 1,
    reporter: 'list',
    use: {
        actionTimeout: 15000,
        navigationTimeout: 30000,
        headless: true,
        viewport: {width: 1280, height: 800},
        deviceScaleFactor: 2
    },
    webServer: {
        command: 'npm run dev',
        cwd: path.join(import.meta.dirname, '..'),
        url: APP_URL,
        // The app holds no state between runs, so a `just dev` that's already running is fine to reuse.
        reuseExistingServer: true,
        timeout: 2 * 60 * 1000
    }
});
