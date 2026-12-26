import fs from 'node:fs';
import { test, expect, type Browser, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 238: every action of the 剑士 frame by frame in the 修炼场: a picture of every second step from its first to its
// last (`238_<who>_<action>.png`), the 枪手's 普攻 done the same way to lay beside them. By real keys but for being struck;
// the game is held (`frozen`) and let go a step at a time (`stepN`, what Shift+N does), so no frame is missed. The pictures
// are for people; what the poses must keep to is tests/draw/sword238.test.ts.
type E = any;
type Act = { name: string; n: number; has: string[]; keys?: (p: Page) => Promise<void>; up?: string; set?: Record<string, unknown> };
const tap = (k: string) => (p: Page): Promise<void> => p.keyboard.press(k), hold = (k: string) => (p: Page): Promise<void> => p.keyboard.down(k);
const dashTap = async (p: Page): Promise<void> => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); };

async function strip(page: Page, who: string, a: Act): Promise<void> {
  await page.evaluate(async (set) => {
    const G = window.__game, g = G.game, h = G.hero; g.frozen = true;
    Object.assign(h, { x: 240, y: 224, z: 0, vx: 0, vy: 0, vz: 0, face: 1, state: 'idle', move: null, mkey: null, st: 0, airAtk: false, backCd: 0, inv: 0, stun: 0, dead: false, hp: h.maxHp });
    g.stepN = 40; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); if (set) Object.assign(h, set);
  }, a.set);
  await a.keys?.(page);
  const out = await page.evaluate(async ({ n }) => {
    const G = window.__game, g = G.game, h = G.hero, step = async () => { g.stepN = 1; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); };
    const w = 144, tall = 116, up = 86, zoom = 2, cols = 10, shots = Math.ceil(n / 2), view = document.querySelector('canvas')!, S = view.width / 480, top = view.height - 270 * S, seen: string[] = [];
    const c = document.createElement('canvas'); c.width = Math.min(cols, shots) * w * zoom; c.height = Math.ceil(shots / cols) * tall * zoom; const q = c.getContext('2d')!; q.imageSmoothingEnabled = false; q.fillStyle = '#ffffff'; q.font = '14px monospace';
    for (let i = 0; i < shots; i++) {
      await step(); await new Promise((r) => requestAnimationFrame(r)); const x = (i % cols) * w * zoom, y = Math.floor(i / cols) * tall * zoom, is = h.state === 'move' ? h.mkey : h.state;
      q.drawImage(view, (h.x - Math.round(g.camX) - 62) * S, (h.y - up - Math.round(h.z / 2)) * S + top, w * S, tall * S, x, y, w * zoom, tall * zoom); q.strokeRect(x, y, w * zoom, tall * zoom);
      q.fillText(`${is} ${(h.state === 'move' ? h.mt : h.st).toFixed(3)}`, x + 4, y + 14); seen.push(is); await step();
    }
    g.frozen = false; return { url: c.toDataURL('image/png'), seen };
  }, { n: a.n });
  if (a.up) await page.keyboard.up(a.up);
  fs.writeFileSync(`${SHOTS}/238_${who}_${a.name}.png`, Buffer.from(out.url.split(',')[1], 'base64'));
  for (const s of a.has) expect(out.seen, `${who} ${a.name}`).toContain(s);
}
async function yard(browser: Browser, query: string): Promise<{ page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page);
  await page.goto(`./?dev&dojo${query}`); await page.waitForFunction(() => !!window.__game?.hero); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents as E[]) if (e.kind === 'post') e.x = 420; }); return { page, errors };
}
const CHAIN: Act = { name: 'chain', n: 78, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' };
const BLOWS: Act[] = [CHAIN,
  { name: 'dash', n: 40, has: ['run', 'dash'], keys: async (p) => { await dashTap(p); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 12; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.press('KeyX'); }, up: 'ArrowRight' },
  { name: 'air', n: 60, has: ['air', 'jump'], keys: async (p) => { await p.keyboard.press('Space'); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 5; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.press('KeyX'); } }];
const MOVES: Act[] = [
  { name: 'idle', n: 60, has: ['idle'] }, { name: 'walk', n: 40, has: ['walk'], keys: hold('ArrowRight'), up: 'ArrowRight' }, { name: 'run', n: 40, has: ['run'], keys: dashTap, up: 'ArrowRight' },
  { name: 'jump', n: 56, has: ['jump', 'idle'], keys: tap('Space') }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }, { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') },
  { name: 'hurt', n: 28, has: ['hurt', 'idle'], set: { state: 'hurt', st: 0, stun: 0.35, vx: -60 } }, { name: 'thrown', n: 120, has: ['air', 'down', 'getup', 'idle'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } },
];
test('d: the 剑士 frame by frame: what is no blow', async ({ browser }) => { const { page, errors } = await yard(browser, ''); for (const a of MOVES) await strip(page, 'sword', a); expect(errors).toEqual([]); await page.context().close(); });
test("d: the 剑士's blows frame by frame, before and after each 转职; the 枪手's beside them", async ({ browser }) => {
  const { page, errors } = await yard(browser, '');
  for (const b of [null, 'blood', 'rune', 'saint'] as const) { await page.evaluate((id) => { window.__game.branch(id); }, b); for (const a of b ? [CHAIN] : BLOWS) await strip(page, b ?? 'sword', a); }
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); // a class is never changed in the middle of a blow
  await page.evaluate(() => { const G = window.__game; G.branch(null); G.cls('gunner'); }); await strip(page, 'gunner', CHAIN);
  expect(errors).toEqual([]); await page.context().close();
});
