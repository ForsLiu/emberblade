// `npm run store`: builds the game, plays it into the scenes of the shop page and writes store/ (BACKLOG 197): screenshots,
// clips, key pictures, banners (198), 介绍.md and 清单.json. `npm run store -- harold K8` makes only those again.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { build, createServer, preview } from 'vite';
import { ART, BANNERS, CLIP, CLIPS, FILES, flaw, intro, MOST, PAINTED, SHOT, SHOTS, webmSize } from './rules.mjs';
import { Stage } from './stage.mjs';
import { SCENES } from './shots.mjs';
import { KEYS } from './art.mjs';
import { REELS } from './clips.mjs';

const only = process.argv.slice(2), want = (id) => !only.length || only.includes(id), OUT = 'store';
for (const id of only) if (!(id in SHOTS || id in CLIPS || id in ART || id in BANNERS)) throw new Error(`store: no picture ${id}`);
for (const d of ['shots', 'clips', 'art', 'banners']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
// `play`: whether anything wanted comes out of the game itself; K2, K3 and the banners are painted by a page of their own
const paint = [...PAINTED.map((id) => [id, 'art']), ...Object.keys(BANNERS).map((id) => [id, 'banners'])].filter(([id]) => want(id));
const play = !only.length || only.length > paint.length; if (play) await build({ logLevel: 'warn' });
const server = play ? await preview({ preview: { port: 4199 }, logLevel: 'warn' }) : null, url = server?.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_PATH ? ['--no-sandbox'] : [])], ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });

/** A page of its own for `scene`, checked before anything is taken from it. */
async function on(size, scene, take) {
  const page = await browser.newPage({ viewport: { width: size.w, height: size.h } }), wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  const s = new Stage(page, url); s.name = scene.name; s.cage = cage; try { await scene(s); await s.frame(); await s.check(); await take(s); } catch (e) { await page.screenshot({ path: `test-results/store-failed-${s.name}.png` }).catch(() => {}); throw e; }
  if (wrong.length) throw new Error(`store: ${wrong.join('; ')}`);
  await page.close();
}
/** K5's cage, a PNG data URL, once painted. */
let cage = null;
/** The pictures of scripts/store/paint/, from the sources, each handed to `keep`. */
async function painted(list, keep) {
  const dev = await createServer({ server: { port: 4198 }, logLevel: 'warn' }); await dev.listen();
  try {
    const page = await browser.newPage(), wrong = []; page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
    await page.goto(`${dev.resolvedUrls.local[0]}scripts/store/paint/page.html`); await page.waitForFunction(() => window.__paint);
    for (const [id, dir] of list) keep(await page.evaluate((k) => window.__paint(k), id), id, dir);
    if (wrong.length) throw new Error(`store: ${wrong.join('; ')}`);
  } finally { await dev.close(); }
}
/** `job` for each of `ids`, `n` at a time; all are tried, then the first failure is thrown. */
async function each(ids, n, job) {
  const left = [...ids], bad = []; await Promise.all(Array.from({ length: n }, async () => { for (let id; (id = left.shift());) await job(id).catch((e) => { console.error(`${id}: ${e.message}`); bad.push(e); }); }));
  if (bad.length) throw bad[0];
}
try {
  if (want('K5')) await painted([['cage']], (png) => { cage = png; });
  await each(Object.keys(SHOTS).filter(want), 3, async (id) => { await on(SHOT, SCENES[id], (s) => s.page.screenshot({ path: `${OUT}/shots/${id}.png` })); console.log(`shots/${id}.png`); });
  await each(Object.keys(ART).filter((id) => want(id) && !PAINTED.includes(id)), 3, async (id) => { await on(SHOT, KEYS[id], async (s) => fs.writeFileSync(`${OUT}/art/${id}.png`, await s.picture())); console.log(`art/${id}.png`); });
  await each(Object.keys(CLIPS).filter(want), 1, async (id) => { await on(CLIP, async (s) => { s.film = await REELS[id](s); }, (s) => fs.writeFileSync(`${OUT}/clips/${id}.webm`, s.film)); console.log(`clips/${id}.webm`); }); // (one at a time: they are filmed as fast as they are played)
  if (paint.length) await painted(paint, (png, id, dir) => { fs.writeFileSync(`${OUT}/${dir}/${id}.png`, Buffer.from(png.split(',')[1], 'base64')); console.log(`${dir}/${id}.png`); });
} finally { await browser.close(); if (server) await new Promise((done) => server.httpServer.close(done)); }

const files = FILES.map((f) => { const b = fs.readFileSync(path.join(OUT, f.file)), bad = flaw(f, b); if (bad) throw new Error(`store: ${bad}`); return { ...f, ...(f.file.endsWith('.webm') ? { secs: Math.round(webmSize(b).secs * 10) / 10 } : {}), size: b.length }; });
const all = files.reduce((n, f) => n + f.size, 0); if (all > MOST) throw new Error(`store: ${all} bytes in all, over ${MOST}`);
fs.writeFileSync(`${OUT}/介绍.md`, intro(fs.readFileSync('docs/STORY.md', 'utf8')));
fs.writeFileSync(`${OUT}/清单.json`, JSON.stringify(files.map(({ size, ...f }) => f), null, 2) + '\n');
console.log(`store: ${files.length} files, ${(all / 1024 / 1024).toFixed(1)} MB`);
