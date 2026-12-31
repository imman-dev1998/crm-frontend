import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const root = resolve('dist/crm-frontend/browser');
const routes = ['pipeline', 'overview', 'leads', 'contacts', 'activities', 'sales-teams', 'reports', 'inbox', 'settings'];
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
const headerLines = (await readFile(resolve(root, '_headers'), 'utf8')).trim().split(/\r?\n/);
assert.equal(headerLines.shift(), '/*', 'Expected one global static-asset header rule');
const headers = Object.fromEntries(
  headerLines.filter((line) => line.trim()).map((line) => {
    const separator = line.indexOf(':');
    assert(separator > 0, 'Invalid _headers entry');
    return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
  }),
);
const csp = headers['Content-Security-Policy'];
assert(csp?.includes("script-src 'self';"), 'Scripts must be restricted to the same origin');
assert(!/script-src[^;]*(unsafe-inline|unsafe-eval)/.test(csp));
assert.equal(headers['X-Content-Type-Options'], 'nosniff');

// Local-only simulation of static asset delivery. This is not a deployment or a hosting-layer audit.
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end();
      return;
    }
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    let file = resolve(root, '.' + pathname);
    const inside = relative(root, file);
    if (inside.startsWith('..') || isAbsolute(inside) || pathname === '/_headers') {
      res.writeHead(404);
      res.end();
      return;
    }
    const found = await stat(file).catch(() => null);
    if (!found?.isFile()) {
      const navigation = req.headers['sec-fetch-mode'] === 'navigate' ||
        String(req.headers.accept).includes('text/html');
      if (!navigation) {
        res.writeHead(404);
        res.end();
        return;
      }
      file = resolve(root, 'index.html');
    }
    const body = await readFile(file);
    res.writeHead(200, {
      ...headers,
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(500);
    res.end();
  }
});

let browser;
try {
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  context.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin) {
      external.push(request.url());
    }
  });
  await context.route('**/*', (route) =>
    /^https?:/.test(route.request().url()) && new URL(route.request().url()).origin !== origin
      ? route.abort()
      : route.continue(),
  );
  await page.goto(origin + '/');
  await page.waitForURL(origin + '/overview');
  for (const path of routes) {
    const response = await page.goto(origin + '/' + path);
    assert.equal(response.status(), 200, 'Route must serve the SPA: ' + path);
    assert.equal(response.headers()['content-security-policy'], csp);
    await page.locator('a[href="/' + path + '"][aria-current="page"]').first().waitFor({ state: 'visible' });
    await page.reload();
    await page.locator('a[href="/' + path + '"][aria-current="page"]').first().waitFor({ state: 'visible' });
  }
  await page.goto(origin + '/pipeline');
  await page.getByRole('heading', { name: 'Sales pipeline' }).waitFor();
  await page.getByRole('button', { name: 'New opportunity' }).click();
  await page.getByRole('dialog', { name: 'New opportunity' }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'New opportunity' }).waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Demo sign-in' }).click();
  await page.getByRole('heading', { name: 'Demo sign-in' }).waitFor();
  await page.getByRole('button', { name: 'Continue without signing in' }).click();
  await page.waitForURL(origin + '/pipeline');
  const missing = await context.request.get(origin + '/missing-test-asset.js');
  assert.equal(missing.status(), 404, 'Missing non-navigation assets must not return index.html');
  assert.equal(external.length, 0, 'Unexpected external browser requests: ' + external.join(', '));
  assert.equal(errors.length, 0, 'Browser or CSP errors: ' + errors.join('\n'));
  console.log('PASS: 9 routes + reload, production UI interaction, demo sign-in, local CSP, 404 asset, no external requests or browser errors.');
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
