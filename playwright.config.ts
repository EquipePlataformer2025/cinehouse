import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';

const BRAVE_WIN_PATH = 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe';
const resolvedExecutable =
  process.env.PLAYWRIGHT_EXECUTABLE_PATH && fs.existsSync(process.env.PLAYWRIGHT_EXECUTABLE_PATH)
    ? process.env.PLAYWRIGHT_EXECUTABLE_PATH
    : fs.existsSync(BRAVE_WIN_PATH)
      ? BRAVE_WIN_PATH
      : undefined;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    headless: true,
    launchOptions: resolvedExecutable
      ? {
          executablePath: resolvedExecutable,
          args: ['--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage'],
        }
      : {
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: process.platform === 'win32' ? 'npm.cmd run preview' : 'npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
