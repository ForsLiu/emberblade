import { expect, type Page } from '@playwright/test';
import { pressSkill, SHOTS, walkTo } from './helpers';

// The 镜湖 by hand (BACKLOG 113, SPEC M4 验收 “镜湖”): real arrow keys walk up to 奥娜, the real attack key (or the attack
// touch key) strikes her, the hero steps back; the game is frozen and stepped one frame at a time (the N key's stepper)
// while her light comes, and the real 格挡 key (or a finger on its touch key) goes down when it is within 28 px: a
// 完美格挡; then the 觉醒技's real key (or touch key) is pressed: the awakening scene. Then real arrow keys walk out on the
// right back to 落星镇. Used by lake.spec.ts (screenshots `{tag}_113_*`) and fullrun2.spec.ts.

const lake = (page: Page) => page.evaluate(() => window.__game.state().lake as { phase: string; light: number; wind: number; orb: { x: number } | null; ona: { x: number; y: number }; exit: number; key: string | null } | null);
const step = async (page: Page, n = 1): Promise<void> => {
  for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
};
async function stepUntil(page: Page, what: string, fn: () => Promise<boolean>, max = 900): Promise<void> {
  for (let n = 0; n < max; n++) { if (await fn()) return; await step(page); }
  throw new Error(`${what}: not within ${max} frames`);
}
/** The centre of the touch key for skill `k` (turning to its page first). */
async function touchKey(page: Page, k: string): Promise<{ x: number; y: number }> {
  if (!(await page.locator(`.b[data-k="${k}"]`).count())) await page.locator('#bFlip').tap();
  const b = (await page.locator(`.b[data-k="${k}"]`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Plays the 镜湖 from its first frame to 落星镇; `shots` takes the screenshots under `{tag}_113_*`. */
export async function lakeByHand(page: Page, tag: string, tap: boolean, shots = true): Promise<void> {
  await expect.poll(async () => (await lake(page))?.phase).toBe('fight');
  const L0 = (await lake(page))!, o = L0.ona;
  // 格挡 is learned on entering and is on the bar
  expect(await page.evaluate(() => window.__game.bar().includes('guard'))).toBe(true);
  const code = await page.evaluate(() => { const G = window.__game, i = G.bar().indexOf('guard'); return G.D.skillbar.keys[i][0] as string; });
  const cdp = tap ? await page.context().newCDPSession(page) : null;
  for (let tries = 0; tries < 6 && (await lake(page))!.phase === 'fight'; tries++) {
    // walk up to her and strike once
    await walkTo(page, o.x - 26, o.y, 4);
    await page.evaluate(() => { window.__game.hero.face = 1; });
    if (tap) await page.locator('.b[data-a="atk"]').tap(); else await page.keyboard.press('KeyX');
    // the moment she takes the light in, the game is frozen and stepped one frame at a time from here on
    await page.waitForFunction(() => {
      const l = window.__game.state().lake; if (!l || !(l.light > 0 || l.wind >= 0 || l.orb)) return false;
      window.__game.game.frozen = true; return true;
    }, undefined, { polling: 'raf', timeout: 5000 });
    if (shots && tries === 0) await page.screenshot({ path: `${SHOTS}/${tag}_113_ona_block.png` });
    // step back with the real arrow key held, frame by frame, while she winds up
    await page.keyboard.down('ArrowLeft');
    await stepUntil(page, 'stepped back', async () => page.evaluate((x) => window.__game.hero.x <= x || !!window.__game.state().lake?.orb, o.x - 90), 120);
    await page.keyboard.up('ArrowLeft'); await step(page);
    await page.evaluate(() => { window.__game.hero.face = 1; });
    const key = tap ? { ...(await touchKey(page, 'guard')), id: 0 } : null;
    await stepUntil(page, 'her light comes', async () => { const l = (await lake(page))!; const hx: number = await page.evaluate(() => window.__game.hero.x); return !!l.orb && Math.abs(l.orb.x - hx) <= 60; });
    if (shots && tries === 0) await page.screenshot({ path: `${SHOTS}/${tag}_113_light.png` });
    await stepUntil(page, 'her light within 28 px', async () => { const l = (await lake(page))!; const hx: number = await page.evaluate(() => window.__game.hero.x); return !l.orb || Math.abs(l.orb.x - hx) <= 28; });
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [key!] }); else await page.keyboard.down(code);
    await stepUntil(page, 'caught or landed', async () => { const l = (await lake(page))!; return !l.orb || l.phase !== 'fight'; }, 120);
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.keyboard.up(code);
    await step(page, 4);
    if ((await lake(page))!.phase !== 'fight') break;
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await page.waitForFunction(() => (window.__game.hero.cds.guard ?? 0) <= 0 && ['idle', 'walk'].includes(window.__game.hero.state));
  }
  const L1 = (await lake(page))!;
  expect(L1.phase, 'a 完美格挡 caught her light').toBe('taught');
  expect(await page.evaluate(() => window.__game.stats().guard.perfect)).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => window.__game.save.flags.awakened)).toBe(false);
  const k = L1.key!; expect(await page.evaluate((id) => window.__game.bar().includes(id), k)).toBe(true);
  if (shots) await page.screenshot({ path: `${SHOTS}/${tag}_113_perfect.png` });
  // the 觉醒技 by its real key (touch key): the scene, no control for lake.show s
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await pressSkill(page, k, tap);
  await expect.poll(async () => (await lake(page))!.phase, { timeout: 5000 }).toBe('show');
  expect(await page.evaluate(() => window.__game.save.flags.awakened)).toBe(true);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await stepUntil(page, 'the scene half way', async () => page.evaluate(() => (window.__game.state().lake?.show ?? 0) >= 1.4), 200);
  if (shots) await page.screenshot({ path: `${SHOTS}/${tag}_113_awake.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(async () => (await lake(page))!.phase, { timeout: 10_000 }).toBe('done');
  expect(await page.evaluate(() => window.__game.state().awake?.id)).toBe(k);
  if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${tag}_113_hud.png` }); }
  // out on the right with real arrow keys
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 30_000 });
  await page.keyboard.up('ArrowRight');
}
