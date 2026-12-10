import fs from 'node:fs';
import { chromium, defineConfig, devices } from '@playwright/test';

// Two servers (Vercel override: `next start`, no wrangler):
//  - 8788: the production build (`npm run build` first), the one that ships.
//  - 8789: the test-only build with NEXT_PUBLIC_TEST_HOOKS=1 and a fake GA4 id (scripts/serve-test-build.mjs).
// Projects: `chromium` (WebGL through SwiftShader), `nowebgl` (WebGL disabled), `hooks` (test build).
export const PROD_URL = 'http://localhost:8788';
export const HOOKS_URL = 'http://localhost:8789';

// Playwright's bundled Chromium is used when it is installed; if its download is blocked (it was on the
// build machine: TLS interception of cdn.playwright.dev), the installed Google Chrome is used instead.
const hasBundledChromium = fs.existsSync(chromium.executablePath());
const channel = process.env.PW_CHANNEL || (hasBundledChromium ? undefined : 'chrome');

const webglArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 3,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: PROD_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      grepInvert: /@nowebgl|@hooks|@perf|@3dperf/, // (@hooks also matches @hooks3d)
      use: { ...devices['Desktop Chrome'], channel, launchOptions: { args: webglArgs } },
    },
    {
      name: 'nowebgl',
      grep: /@nowebgl/,
      use: { ...devices['Desktop Chrome'], channel, launchOptions: { args: ['--disable-webgl', '--disable-webgl2'] } },
    },
    {
      // Interaction-timing tests (INP proxy). Run with --workers=1 (see the test:e2e script) and without
      // the software-WebGL flags: those force GPU rasterisation through SwiftShader, which makes every
      // frame of a large page slow and says nothing about the site.
      name: 'perf',
      grep: /@perf/,
      use: { ...devices['Desktop Chrome'], channel },
    },
    {
      // Tests that need the 3D character and the CPU to themselves (serial). They use the machine's real
      // graphics hardware when the browser has it (the build machine: Intel integrated graphics via
      // Direct3D 11), which is what visitors have. Set PW_SOFTWARE_WEBGL=1 on a machine without a GPU.
      name: '3dperf',
      grep: /@3dperf/,
      use: { ...devices['Desktop Chrome'], channel, launchOptions: { args: process.env.PW_SOFTWARE_WEBGL === '1' ? webglArgs : [] } },
    },
    {
      // 3D test against the test-only build (state hook), serial like 3dperf.
      name: 'hooks3d',
      grep: /@hooks3d/,
      use: { ...devices['Desktop Chrome'], channel, baseURL: HOOKS_URL, launchOptions: { args: process.env.PW_SOFTWARE_WEBGL === '1' ? webglArgs : [] } },
    },
    {
      name: 'hooks',
      grep: /@hooks(?!3d)/,
      use: { ...devices['Desktop Chrome'], channel, baseURL: HOOKS_URL, launchOptions: { args: webglArgs } },
    },
  ],
  webServer: [
    {
      command: 'npm run start',
      url: PROD_URL,
      reuseExistingServer: true,
      timeout: 120_000,
      env: {
        EMAIL_PROVIDER: 'mock',
        TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
      },
    },
    {
      command: 'node scripts/serve-test-build.mjs',
      url: HOOKS_URL,
      reuseExistingServer: true,
      timeout: 600_000,
    },
  ],
});
