import { defineConfig } from '@playwright/test'
const port = Number(process.env.EXPLORER_TEST_PORT ?? 5187)
export default defineConfig({
  testDir: './tests',
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:' + port,
    browserName: 'chromium',
    launchOptions: { args: ['--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM_PATH },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm preview --host 127.0.0.1 --port ' + port + ' --strictPort',
    port,
    reuseExistingServer: false,
  },
})
