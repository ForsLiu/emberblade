// BACKLOG 192 (SPEC M7 验收·图标): the built page under GitHub Pages' sub-path finds its icons and its manifest.
import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';

const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };

test('under /emberblade/: the icons load, the browser reads the manifest without a complaint', async ({ page }) => {
  const missing: string[] = [], errors: string[] = [];
  const server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://x').pathname, name = path.slice('/emberblade/'.length) || 'index.html';
    void (path.startsWith('/emberblade/') ? readFile(`dist/${name}`) : Promise.reject(new Error('outside'))).then(
      (b) => { res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()!] ?? 'application/octet-stream' }).end(b); },
      () => { missing.push(path); res.writeHead(404).end(); });
  });
  await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
  try {
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
    const root = `http://127.0.0.1:${(server.address() as AddressInfo).port}/emberblade/`;
    await page.goto(root); await expect(page.locator('#loading')).toBeHidden();
    const links = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((els) => els.map((e) => ({ href: (e as HTMLLinkElement).href, sizes: e.getAttribute('sizes') })));
    expect(links.map((l) => l.sizes)).toEqual(['32x32', '64x64', '192x192', '180x180']);
    const cdp = await page.context().newCDPSession(page), got = await cdp.send('Page.getAppManifest');
    expect(got.url).toBe(`${root}manifest.webmanifest`); expect(got.errors).toEqual([]);
    const m = JSON.parse(got.data!) as { name: string; icons: { src: string; sizes: string }[] }; expect(m.name).toBe(await page.title());
    for (const i of [...links, ...m.icons.map((x) => ({ href: new URL(x.src, got.url).href, sizes: x.sizes }))]) {
      expect(i.href.startsWith(root), i.href).toBe(true);
      expect(await page.evaluate(async (src) => { const im = new Image(); im.src = src; await im.decode(); return `${im.naturalWidth}x${im.naturalHeight}`; }, i.href)).toBe(i.sizes);
    }
    expect(missing).toEqual([]); expect(errors).toEqual([]);
  } finally { server.closeAllConnections(); server.close(); }
});
