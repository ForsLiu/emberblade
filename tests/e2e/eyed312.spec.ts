import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 312: 被看准 by real keys, before 老霍克. Standing still: the ring in the floor, the mark on the HUD and what it says; to and fro inside it, still marked; out of it, gone. A 刺客 with
// his 飞刀 thrown who only holds 普攻 darts all over the room with the ring still at his feet.
type E = any;
const BLADE = (cls: string): number => JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === cls).weapon as number;
const eyed = (page: Page): Promise<{ now: { x: number; y: number; up: number } | null }> => page.evaluate(() => (window.__game as E).eyed);
/** 老霍克's room as a Lv 20 `cls`, never falling; he does nothing, over by the door. */
async function room(page: Page, cls: string): Promise<void> {
  await page.goto('./?dev&d=0'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(([c, w]) => { const G = window.__game as E; G.save.cls = c; G.save.bag[0].id = w; G.save.lv = 20; G.room(G.D.dungeons[0].rooms.length - 1); G.game.god = true; }, [cls, BLADE(cls)] as const);
  await expect.poll(() => page.evaluate(() => { const b = (window.__game as E).game.boss; return !!b && b.state !== 'spawn'; })).toBe(true);
  await page.evaluate(() => { const G = window.__game as E; for (const e of G.ents) if (e.kind !== 'boss') e.remove = true; G.eyedHold = setInterval(() => { const b = G.game.boss; if (b) Object.assign(b, { x: 700, y: 222, cd: 9, hp: b.maxHp }); }, 5); Object.assign(G.hero, { x: 430, y: 224, face: 1 }); });
}
const marked = (page: Page, up: number): Promise<void> => expect.poll(async () => (await eyed(page)).now?.up ?? 0, { timeout: 20_000 }).toBeGreaterThan(up);

test('d: standing still before a boss: the ring, the mark and what it says; in the ring no way out of it, out of it gone', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await room(page, 'swordsman');
  expect((await eyed(page)).now).toBeNull(); await marked(page, 0.05); await page.screenshot({ path: `${SHOTS}/312_d_first.png` }); await marked(page, 0.8); await page.screenshot({ path: `${SHOTS}/312_d_ring.png` });
  const m = await page.evaluate(() => (window.__game as E).hudStates.find((s: E) => s.id === 'eyed')); expect(m).toBeTruthy(); await page.mouse.move(m.x + m.w / 2, m.y + m.h / 2);
  for (const w of ['被看准', '你站着没动，首领看准你了。', '走出脚边那一圈，或者跳、翻滚，就甩开了。']) await expect(page.locator('#skillTip')).toContainText(w); await expect(page.locator('#skillTip'), 'he has not learned 格挡 yet').not.toContainText('完美格挡'); await page.screenshot({ path: `${SHOTS}/312_d_tip.png` });
  const at = (await eyed(page)).now!; for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowRight']) { await page.keyboard.down(k); await page.waitForTimeout(120); await page.keyboard.up(k); await page.waitForTimeout(350); }
  const still = (await eyed(page)).now!; expect(still.up).toBeGreaterThan(at.up); expect([still.x, still.y]).toEqual([expect.closeTo(at.x, 0), expect.closeTo(at.y, 0)]);
  await page.keyboard.down('ArrowRight'); await expect.poll(async () => (await eyed(page)).now, { intervals: [20] }).toBeNull(); await page.evaluate(() => { (window.__game as E).game.frozen = true; }); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(80); await page.screenshot({ path: `${SHOTS}/312_d_broke.png` });
  expect(await page.evaluate(() => (window.__game as E).statusesOn().some((s: E) => s.id === 'eyed'))).toBe(false); expect(errors).toEqual([]); await ctx.close();
});

test('d: a 刺客 with his 飞刀 thrown, 普攻 held and no way key: he darts along, the ring at his feet', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await room(page, 'assassin'); expect(await page.evaluate(() => (window.__game as E).statusesOn().some((q: E) => q.id === 'knives')), 'he is a 刺客, knives in his belt').toBe(true); const x0 = await page.evaluate(() => (window.__game as E).hero.x as number);
  await page.keyboard.down('KeyX'); await marked(page, 0.5); await expect.poll(() => page.evaluate((x) => Math.abs((window.__game as E).hero.x - x), x0), { timeout: 20_000 }).toBeGreaterThan(80);
  await page.evaluate(() => { (window.__game as E).game.frozen = true; }); await page.waitForTimeout(80); const q = await page.evaluate(() => { const G = window.__game as E, h = G.hero; return { off: Math.abs(h.x - G.eyed.now.x), up: G.eyed.now.up }; }); await page.screenshot({ path: `${SHOTS}/312_d_dart.png` }); await page.keyboard.up('KeyX');
  expect(q.off).toBeLessThan(1); expect(q.up).toBeGreaterThan(0.5); expect(errors).toEqual([]); await ctx.close();
});

test('d: the help page says it', async ({ page }) => { await page.goto('./'); await page.click('#ovTitle button[data-act="help"]'); await expect(page.locator('#ovHelp')).toContainText('别在首领面前站着不动。站久了，下一下更疼。'); await page.screenshot({ path: `${SHOTS}/312_d_help.png` }); });
