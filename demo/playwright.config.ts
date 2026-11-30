import path from 'node:path';
import {defineConfig} from '@playwright/test';
import {APP_URL} from '../e2e/lib/env';
import {CSS_DATA, CSS_URL, OUTPUT_DIR, ROOT} from './env';

/**
 * The narrated demo recordings, one in each folder here. Run them with `just demo`, which prepares each one's narration
 * first, and records one demo at a time, each against a fresh Solid server.
 */
export default defineConfig({
    testDir: '.',
    testIgnore: 'output/**',
    outputDir: path.join(OUTPUT_DIR, 'test-results'),
    workers: 1,
    reporter: 'list',
    timeout: 5 * 60 * 1000,
    use: {
        actionTimeout: 15000,
        navigationTimeout: 30000,
        headless: true
    },
    webServer: [
        {
            // `just css-up` on its usual port, so the video shows the same server as using the app by hand, but with
            // its own data, wiped on every run so the demo can sign up afresh.
            command: `rm -rf ${CSS_DATA} && just css-up ${CSS_DATA}`,
            cwd: ROOT,
            url: `${CSS_URL}/`,
            reuseExistingServer: false,
            timeout: 2 * 60 * 1000
        },
        {
            command: 'npm run dev',
            cwd: ROOT,
            url: APP_URL,
            // The app holds no state between runs, so a `just dev` that's already running is fine to reuse.
            reuseExistingServer: true,
            timeout: 2 * 60 * 1000
        }
    ]
});
