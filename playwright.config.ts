import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:5187',
    browserName: 'chromium',
    launchOptions: { args: ['--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM_PATH },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm preview --host 127.0.0.1 --port 5187 --strictPort',
    port: 5187,
    reuseExistingServer: false,
  },
})
