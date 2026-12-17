import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

export async function launchContext({ port, baseUrl, defaultBaseUrl }) {
  const out = process.env.QA_OUT || '';
  if (out) fs.mkdirSync(out, { recursive: true });
  const shot = async (page, name) => {
    if (out) await page.screenshot({ path: path.join(out, name) });
  };

  let server;
  let resolvedBase = baseUrl || process.env.BASE_URL;
  if (!resolvedBase) {
    const { createServer } = await import('vite');
    server = await createServer({
      root: process.cwd(),
      logLevel: 'error',
      server: { host: '127.0.0.1', port, strictPort: true },
    });
    await server.listen();
    resolvedBase = `http://127.0.0.1:${port}/`;
  }
  if (!resolvedBase) resolvedBase = defaultBaseUrl;

  const candidates = [
    process.env.BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].filter(Boolean);
  const executablePath = candidates.find((candidate) => fs.existsSync(candidate));
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  const isKnownWarning = (text) =>
    text.startsWith('Warning: [antd:') ||
    text.startsWith('Warning: [rc-') ||
    text.includes('findDOMNode is deprecated') ||
    text.includes('is deprecated in StrictMode') ||
    text.includes('`key` is not a prop') ||
    text.startsWith('[Vue warn]');
  page.on('console', (message) => {
    if (message.type() === 'error') {
      const text = message.text();
      if (!isKnownWarning(text)) {
        errors.push(text);
        console.log('CONSOLE_ERROR:', text.split('\n')[0].slice(0, 180));
      }
    }
  });
  page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message}`));

  const failures = [];
  const check = (condition, label) => {
    console.log(`${condition ? 'PASS' : 'FAIL'} ${label}`);
    if (!condition) failures.push(label);
  };

  return {
    page,
    browser,
    server,
    baseUrl: resolvedBase,
    errors,
    failures,
    check,
    shot,
    async finish(label) {
      check(errors.length === 0, '无 console/page error');
      await browser.close();
      if (server) await server.close();
      if (failures.length) {
        console.error(`\n${label} e2e failed: ${failures.length}`);
        for (const failure of failures) console.error(` - ${failure}`);
        process.exitCode = 1;
      } else {
        console.log(`\nAll PageRuntime ${label} e2e checks passed.`);
      }
    },
  };
}
