import {defineConfig} from '@playwright/test';
import {APP_URL, CSS_DATA, CSS_PORT, CSS_URL} from './e2e/lib/env';

export default defineConfig({
    testDir: 'e2e/tests',
    outputDir: 'test-results',
    workers: 1,
    reporter: 'list',
    timeout: 2 * 60 * 1000,
    use: {
        actionTimeout: 15000,
        navigationTimeout: 30000,
        headless: true,
        viewport: {width: 1280, height: 800},
        trace: 'retain-on-failure'
    },
    webServer: [
        {
            // A throwaway Solid server, on its own port so it can run beside `just css-up`, wiped on every run.
            command: `rm -rf ${CSS_DATA} && npx --yes @solid/community-server@7.2.0 ` +
                `--config @css:config/file.json --rootFilePath ${CSS_DATA} --port ${CSS_PORT}`,
            url: `${CSS_URL}/`,
            reuseExistingServer: false,
            timeout: 2 * 60 * 1000
        },
        {
            command: 'npm run dev',
            url: APP_URL,
            // The app holds no state between runs, so a `just dev` that's already running is fine to reuse.
            reuseExistingServer: true,
            timeout: 2 * 60 * 1000
        }
    ]
});
