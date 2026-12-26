import fs from 'node:fs';
import { expect, type Browser, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// One action of the hero frame by frame in the 修炼场 (BACKLOG 238, 239): a picture of every second step from its first to its
// last, `<task>_<who>_<action>.png`. The game is held (`frozen`) and let go a step at a time, so no frame is missed.
type E = any;
export type Act = { name: string; n: number; has: string[]; keys?: (p: Page) => Promise<void>; up?: string; set?: Record<string, unknown>; /** Every so many steps a picture (2). */ every?: number };
export const tap = (k: string) => (p: Page): Promise<void> => p.keyboard.press(k), hold = (k: string) => (p: Page): Promise<void> => p.keyboard.down(k);

export async function strip(page: Page, who: string, a: Act, task = 238): Promise<void> {
  await page.evaluate(async (set) => {
    const G = window.__game, g = G.game, h = G.hero; g.frozen = true;
    Object.assign(h, { x: 240, y: 224, z: 0, vx: 0, vy: 0, vz: 0, face: 1, state: 'idle', move: null, mkey: null, st: 0, airAtk: false, backCd: 0, inv: 0, stun: 0, dead: false, hp: h.maxHp });
    g.stepN = 40; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); if (set) Object.assign(h, set);
  }, a.set);
  await a.keys?.(page);
  const out = await page.evaluate(async ({ n, every }) => {
    const G = window.__game, g = G.game, h = G.hero, step = async () => { g.stepN = 1; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); };
    const w = 144, tall = 116, up = 86, zoom = 2, cols = 10, shots = Math.ceil(n / every), view = document.querySelector('canvas')!, S = view.width / 480, top = view.height - 270 * S, seen: string[] = [];
    const c = document.createElement('canvas'); c.width = Math.min(cols, shots) * w * zoom; c.height = Math.ceil(shots / cols) * tall * zoom; const q = c.getContext('2d')!; q.imageSmoothingEnabled = false; q.fillStyle = '#ffffff'; q.font = '14px monospace';
    for (let i = 0; i < shots; i++) {
      await step(); await new Promise((r) => requestAnimationFrame(r)); const x = (i % cols) * w * zoom, y = Math.floor(i / cols) * tall * zoom, is = h.state === 'move' ? h.mkey : h.state;
      q.drawImage(view, (h.x - Math.round(g.camX) - 62) * S, (h.y - up - Math.round(h.z / 2)) * S + top, w * S, tall * S, x, y, w * zoom, tall * zoom); q.strokeRect(x, y, w * zoom, tall * zoom);
      q.fillText(`${is} ${(h.state === 'move' ? h.mt : h.st).toFixed(3)}`, x + 4, y + 14); seen.push(is); for (let j = 1; j < every; j++) await step();
    }
    g.frozen = false; return { url: c.toDataURL('image/png'), seen };
  }, { n: a.n, every: a.every ?? 2 });
  if (a.up) await page.keyboard.up(a.up);
  fs.writeFileSync(`${SHOTS}/${task}_${who}_${a.name}.png`, Buffer.from(out.url.split(',')[1], 'base64'));
  for (const s of a.has) expect(out.seen, `${who} ${a.name}`).toContain(s);
}
export async function yard(browser: Browser, query: string): Promise<{ page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page);
  await page.goto(`./?dev&dojo${query}`); await page.waitForFunction(() => !!window.__game?.hero); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents as E[]) if (e.kind === 'post') e.x = 420; }); return { page, errors };
}
