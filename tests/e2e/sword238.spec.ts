import { test, expect, type Page } from '@playwright/test';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 238: every action of the 剑士 frame by frame in the 修炼场: a picture of every second step from its first to its
// last (`238_<who>_<action>.png`), the 枪手's 普攻 done the same way to lay beside them. By real keys but for being struck;
// the game is held (`frozen`) and let go a step at a time (`stepN`, what Shift+N does), so no frame is missed. The pictures
// are for people; what the poses must keep to is tests/draw/sword238.test.ts.
const dashTap = async (p: Page): Promise<void> => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); };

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
