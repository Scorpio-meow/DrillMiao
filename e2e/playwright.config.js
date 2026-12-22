import { defineConfig, devices } from '@playwright/test';
const PORT = 41730;
const WORKERS = 2;
const TEST_TIMEOUT_MS = 60_000;
const ACTION_TIMEOUT_MS = 10_000;
const baseURL = `http://127.0.0.1:${PORT}/`;
export default defineConfig({
    testMatch: '*.e2e.js',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    workers: WORKERS,
    timeout: TEST_TIMEOUT_MS,
    reporter: 'list',
    use: { baseURL, locale: 'zh-TW', timezoneId: 'Asia/Taipei', trace: 'retain-on-failure', actionTimeout: ACTION_TIMEOUT_MS },
    webServer: { command: 'bun server.js', url: baseURL, env: { PORT: String(PORT) }, reuseExistingServer: false },
    projects: [
        { name: 'chromium', use: devices['Desktop Chrome'] },
        { name: 'firefox', use: devices['Desktop Firefox'] },
        { name: 'webkit', use: devices['Desktop Safari'] }
    ]
});
