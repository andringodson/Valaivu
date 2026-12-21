import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4319'

export default defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } } },
  ],
  webServer: { command: 'npm run build && npx vite preview --host 127.0.0.1 --port 4319 --strictPort', url: baseURL, timeout: 120_000 },
})
