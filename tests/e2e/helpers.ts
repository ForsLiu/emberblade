import { expect, type Page, type BrowserContext } from '@playwright/test';
import fs from 'node:fs';

declare global {
  interface Window {
    __game: any;
    __seen: any;
    __bot: any;
  }
}

export const SHOTS = 'test-results/shots';
fs.mkdirSync(SHOTS, { recursive: true });

export const VIEWPORTS = {
  desktop: { width: 1280, height: 720 },
  landscape: { width: 844, height: 390 },
  portrait: { width: 390, height: 844 },
} as const;

/**
 * The second and third run of a test that plays another branch, ending or choice each time: tag, screen, touch. On the
 * desktop too while the phones are paused (the project's owner, 2026-12-25; BACKLOG 233). The phones back: here
 * ['l', VIEWPORTS.landscape, true] and ['p', VIEWPORTS.portrait, true], and out with `grepInvert` in playwright.config.ts.
 */
type Screen = readonly [tag: string, vp: { readonly width: number; readonly height: number }, touch: boolean];
export const SECOND: Screen = ['d2', VIEWPORTS.desktop, false], THIRD: Screen = ['d3', VIEWPORTS.desktop, false];

/** Collects console errors and page errors; tests assert the list stays empty. */
export function collectErrors(page: Page, tag = ''): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${tag}console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`${tag}pageerror: ${e.message}`));
  return errors;
}

export async function newMobilePage(
  browser: import('@playwright/test').Browser,
  vp: { width: number; height: number },
): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  return { ctx, page };
}

/** Opens the game (`query` e.g. '?dev' for the dev tools) and waits until the title screen and the debug hook are ready. */
export async function openGame(page: Page, query = ''): Promise<void> {
  await page.goto('./' + query);
  await expect(page.locator('#ovTitle')).toHaveClass(/show/);
  await page.waitForFunction(() => !!window.__game);
}

/** BACKLOG 161: how many times faster the long runs' auto-fighter parts go. */
const FAST = 4;
/**
 * BACKLOG 161: from now on the auto-fighter's fights run FAST times the fixed steps per drawn frame (`__game.speed`; until a
 * reload). The game itself keeps to 1 whenever the auto-fighter is off or a panel is up, so real keys, touches and the
 * scenes walked by hand are never sped up; a check of something shown while it still fights drops to 1 first. The
 * one exception is which speech bubbles came up (fullrun2's recordLines): a bubble stays 1.8 s or more, a frame here is at most 0.33 s.
 */
export async function fastFights(page: Page): Promise<void> {
  await page.waitForFunction(() => !!window.__game); // just after a reload the title's HTML is there before the script has run (CI, PR 300)
  await page.evaluate((n) => { window.__game.speed(n); }, FAST);
}

/** Auto-fight bot from prototype/tests/test_game.py: keeps HP above 50%, walks to the nearest foe and attacks. */
export function startBot(page: Page): Promise<void> {
  return page.evaluate(() => {
    window.__seen = { phase2: false, interrupted: false, maxCombo: 0, rooms: 0, slam: false };
    window.__bot = setInterval(() => {
      const E = window.__game, h = E.hero, g = E.game;
      if (g.mode !== 'play' || !h) return;
      if (h.hp < h.maxHp * 0.5) h.hp = h.maxHp * 0.5;
      const b = g.boss;
      if (b) {
        if (b.phase === 2) window.__seen.phase2 = true;
        if (b.state === 'interrupted') window.__seen.interrupted = true;
      }
      window.__seen.rooms = Math.max(window.__seen.rooms, g.room + 1);
      window.__seen.maxCombo = Math.max(window.__seen.maxCombo, g.combo);
      // a training post or a story prop is not an enemy (logic/bot.ts skips them the same way, consts.inert)
      const alive = E.ents.filter((e: any) => !e.dead && e.state !== 'spawn' && e.kind !== 'dummy' && e.kind !== 'prop');
      if (!alive.length) {
        E.inp.held.atk = false;
        if (g.doorOpen && ['idle', 'walk', 'run'].includes(h.state)) h.x = 1040 - 50;
        return;
      }
      let t = alive[0];
      for (const e of alive) if (Math.abs(e.x - h.x) < Math.abs(t.x - h.x)) t = e;
      if (['idle', 'walk', 'run'].includes(h.state)) {
        const d = t.x >= h.x ? 1 : -1;
        h.x = t.x - 30 * d; h.y = t.y; h.face = d;
      }
      E.inp.held.atk = true;
      if (Math.random() < 0.15) { E.inp.buf = 'ASDF'[Math.floor(Math.random() * 4)]; E.inp.bufT = g.atime; }
    }, 50);
  });
}

/** Clicks (or taps) a real button, the way a player would. */
export async function press(page: Page, sel: string, tap: boolean): Promise<void> {
  if (tap) await page.tap(sel); else await page.click(sel);
}

/** In the equipment panel (BACKLOG 66): taps bag entry `i` to see it, then 穿上. */
export async function wearFromBag(page: Page, i: number, tap: boolean): Promise<void> {
  await press(page, `#eqBag button[data-bag="${i}"]`, tap);
  await press(page, '#eqWear', tap);
  await expect(page.locator(`#eqBag button[data-bag="${i}"]`)).toHaveClass(/worn/);
}

/**
 * In 落星镇: the real equipment panel puts on, per slot, the best piece the level allows (highest 档位, then grade, then
 * enhance level), if it beats the worn one. Returns the slots changed.
 */
export async function wearBest(page: Page, tap: boolean): Promise<string[]> {
  const picks: [string, number][] = await page.evaluate(() => {
    const G = window.__game, s = G.save, D = G.D, lv = G.state().lv;
    const key = (i: number) => { const b = s.bag[i], q = D.equipment[b.id]; return q.lv * 1000 + q.tier * 100 + b.lv; };
    const out: [string, number][] = [];
    for (const slot of Object.keys(s.worn)) {
      let best = s.worn[slot] as number, bk = best >= 0 ? key(best) : -1;
      s.bag.forEach((b: { id: number }, i: number) => { const q = D.equipment[b.id]; if (q.slot === slot && q.lv <= lv && key(i) > bk) { best = i; bk = key(i); } });
      if (best !== s.worn[slot]) out.push([slot, best]);
    }
    return out;
  });
  if (!picks.length) return [];
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await (tap ? page.tap('#ovTown button[data-act="equip"]') : page.click('#ovTown button[data-act="equip"]'));
  await expect(page.locator('#ovEquip')).toHaveClass(/show/);
  for (const [, i] of picks) await wearFromBag(page, i, tap);
  const worn = await page.evaluate(() => window.__game.state().worn);
  for (const [slot, i] of picks) expect(worn[slot], `${slot} worn`).toBe(i);
  await (tap ? page.tap('#ovEquip button[data-act="panelBack"]') : page.click('#ovEquip button[data-act="panelBack"]'));
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  return picks.map(([slot]) => slot);
}

/** From 落星镇: 出发 → picks dungeon `i` → waits for the fight to start. */
export async function departTo(page: Page, i = 0, tap = false): Promise<void> {
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await press(page, '#ovTown button[data-act="depart"]', tap);
  await expect(page.locator('#ovSelect')).toHaveClass(/show/);
  await press(page, `#dgList button[data-dg="${i}"]`, tap);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
}

/** From the title: 新游戏 → clicks through the opening lines → 落星镇 → 出发 → dungeon `i`. */
export async function enterDungeon(page: Page, i = 0, tap = false): Promise<void> {
  await press(page, '#ovTitle button[data-act="new"]', tap);
  await press(page, '#rsCards [data-new]', tap);
  await press(page, '#ovName button[data-act="nameOk"]', tap);
  await press(page, '#ovClass button[data-act="classOk"]', tap);
  await expect(page.locator('#ovStory')).toHaveClass(/show/);
  for (let n = 0; n < 3; n++) await press(page, '#ovStory', tap);
  await departTo(page, i, tap);
}

/**
 * Holds arrow keys until the hero stands within `tol` px of x and 3 px of depth y. The last 40 px go by fixed steps with the
 * key held (the game frozen between them): at a low frame rate a timed press covers a whole number of long frames, the same
 * distance each time, and can jump to and fro over the spot for good (CI, BACKLOG 171).
 */
export async function walkTo(page: Page, x: number, y: number, tol = 6): Promise<void> {
  const fail = async (why: string): Promise<never> => { throw new Error(`could not reach ${x}, ${y} (${why}): ${await page.evaluate(() => { const G = window.__game, h = G.hero; return JSON.stringify([h?.x, h?.y, h?.state, G.game.mode]); })}`); };
  let stuck = 0, was = Infinity;
  for (let i = 0; i < 300; i++) {
    const [dx, dy, mode] = await page.evaluate(([tx, ty]) => { const h = window.__game.hero; return [tx - h.x, ty - h.y, window.__game.game.mode as string] as const; }, [x, y]);
    if (Math.abs(dx) <= tol && Math.abs(dy) <= 3) return;
    if (mode !== 'play') await fail('the game went on without the hero'); // a result came up on the way: nothing moves him any more
    const along = Math.abs(dx) > tol ? 'x' : 'y', d = along === 'x' ? dx : dy, k = along === 'x' ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    if (Math.abs(d) > 40) { await page.keyboard.down(k); await page.waitForTimeout(120); await page.keyboard.up(k); await page.waitForTimeout(30); continue; }
    // three goes in a row that bring him no nearer: something stands in the way
    const gap = Math.abs(dx) + Math.abs(dy); stuck = gap < was - 0.1 ? 0 : stuck + 1; was = Math.min(was, gap); if (stuck >= 3) await fail('stuck');
    if (await page.evaluate(() => { const g = window.__game.game, on = !!g.frozen; if (!on) { g.frozen = true; g.stepN = 0; } return on; })) await fail('the game was frozen already');
    try {
      await page.keyboard.down(k);
      // step by step in the page until there (or he comes no nearer: 90 frames, or play is over, when steps are no longer taken), then the key goes up
      await page.evaluate(([to, ax, near]) => new Promise<void>((done) => {
        const G = window.__game, g = G.game, off = () => (to as number) - G.hero[ax as string], side = Math.sign(off()); let n = 0;
        const look = () => {
          const left = off() * side;
          if (g.mode !== 'play') { g.stepN = 0; done(); } else if (g.stepN > 0) requestAnimationFrame(look); else if (left <= (near as number) || ++n > 90) done(); else { g.stepN = Math.max(1, Math.floor(left / 4)); requestAnimationFrame(look); }
        };
        look();
      }), along === 'x' ? [x, 'x', tol / 2] : [y, 'y', 1.5]);
    } finally { await page.keyboard.up(k); await page.evaluate(() => { window.__game.game.frozen = false; }); }
    await page.waitForTimeout(30);
  }
  await fail('300 goes');
}

/**
 * 镇门「请帖」 (BACKLOG 37/39): with the gate scene up, walks under the letter with real arrow keys and jumps (the real
 * touch button when `tap`, else the jump key) until the letter is kept; resolves once `invitation` is 'kept'.
 */
export async function keepInvitation(page: Page, tap: boolean): Promise<void> {
  await expect.poll(() => page.evaluate(() => !!window.__game.state().gate)).toBe(true);
  const letter = await page.evaluate(() => window.__game.state().gate.letter);
  await walkTo(page, letter.x, letter.y, 4);
  for (let i = 0; i < 4 && (await page.evaluate(() => window.__game.state().gate.choice)) === null; i++) {
    if (tap) await page.tap('.b[data-a="jump"]'); else await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => window.__game.hero.z), { timeout: 3000 }).toBe(0);
    await page.waitForTimeout(120);
  }
  await expect.poll(() => page.evaluate(() => window.__game.save.flags.invitation)).toBe('kept');
}

/**
 * 镇门「请帖」 (BACKLOG 37): with the gate scene up, walks to the banner pole with real arrow keys and cuts the letter
 * down with real attacks (X), one move at a time; resolves once `invitation` is 'cut'.
 */
export async function cutInvitation(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => !!window.__game.state().gate)).toBe(true);
  const pole = await page.evaluate(() => window.__game.state().gate.pole);
  for (let i = 0; i < 300; i++) {
    const [dx, dy] = await page.evaluate(([tx, ty]) => { const h = window.__game.hero; return [tx - h.x, ty - h.y]; }, [pole.x - 30, pole.y]);
    if (Math.abs(dx) <= 6 && Math.abs(dy) <= 3) break;
    const k = Math.abs(dx) > 6 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    await page.keyboard.down(k); await page.waitForTimeout(Math.abs(dx) > 40 ? 120 : 25); await page.keyboard.up(k);
    await page.waitForTimeout(30);
  }
  // under CI load a short key press can fall between two frames (BACKLOG 116 / 117 CI: the portrait run's cut went
  // missing): every swing first makes sure the hero faces the pole (a real key held until it does), and the swings go
  // on until the letter is down
  for (let i = 0; i < 20 && (await page.evaluate(() => window.__game.state().gate.choice)) === null; i++) {
    for (let j = 0; j < 10 && (await page.evaluate(() => window.__game.hero.face)) !== 1; j++) { await page.keyboard.down('ArrowRight'); await page.waitForTimeout(40); await page.keyboard.up('ArrowRight'); }
    await page.keyboard.down('KeyX'); await page.waitForTimeout(40); await page.keyboard.up('KeyX');
    await expect.poll(() => page.evaluate(() => window.__game.hero.state), { timeout: 3000 }).not.toBe('move');
    await page.waitForTimeout(120);
  }
  await expect.poll(() => page.evaluate(() => window.__game.save.flags.invitation)).toBe('cut');
}

const trainSt = (page: Page) => page.evaluate(() => window.__game.state().train);

/**
 * Presses skill `id` where it sits on the skill bar now (BACKLOG 83: `__game.bar()`): its key, or its touch button when
 * `tap` (the touch buttons carry the id they show in `data-k`).
 */
export async function pressSkill(page: Page, id: string, tap: boolean): Promise<void> {
  const code = await page.evaluate((k) => { const G = window.__game, i = G.bar().indexOf(k); return i < 0 ? null : G.D.skillbar.keys[i][0] as string; }, id);
  expect(code, `${id} on the skill bar`).not.toBeNull();
  if (!tap) { await page.keyboard.press(code!); return; }
  // two pages of touch keys (BACKLOG 84): 翻页 first when the skill is on the other one
  if (!(await page.locator(`.b[data-k="${id}"]`).count())) await page.locator('#bFlip').tap();
  await page.locator(`.b[data-k="${id}"]`).tap();
}
/** The first branch skill on the skill bar now, or null. */
export const branchOnBar = (page: Page): Promise<string | null> => page.evaluate(() => { const G = window.__game; return G.bar().find((k: string | null) => !!k && G.D.skills[k].school !== 'common') ?? null; });
/** The skill a master lends on the skill bar now (near a master in the 训练场, SPEC M3.6 5.), or null. */
export const lentOnBar = (page: Page): Promise<string | null> => page.evaluate(() => { const G = window.__game; return G.bar().find((k: string | null) => !!k && 'master' in G.D.skills[k].from) ?? null; });

/**
 * 训练场 (BACKLOG 49b; BACKLOG 89): real arrow keys walk up to 乌尔夫, 莫甘 and 凯瑟琳 in turn and the skill that master
 * lends (put on the bar for a while), pressed for real (the touch button when `tap`); resolves once all three said why they came.
 */
export async function tryMasters(page: Page, tap: boolean): Promise<void> {
  await expect.poll(async () => !!(await trainSt(page))).toBe(true);
  for (const who of ['ulf', 'morgan', 'katherine']) {
    const t = await trainSt(page), m = t.masters.find((x: { who: string }) => x.who === who), post = t.posts.find((p: { x: number }) => p.x > m.x);
    await walkTo(page, m.x + 10, post.y);
    await expect.poll(async () => (await trainSt(page)).near).toBe(who);
    await page.evaluate(() => { window.__game.hero.face = 1; });
    // 莫甘's 降灵 (BACKLOG 91) takes a circle in: a real 冰魂阵 first (learned at Lv6, on the bar)
    if (who === 'morgan') {
      await pressSkill(page, 'iceCircle', tap);
      await expect.poll(() => page.evaluate(() => window.__game.state().circles.length)).toBeGreaterThan(0);
      await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBeNull();
    }
    await pressSkill(page, (await lentOnBar(page))!, tap);
    await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen), { timeout: 10_000 }).toContain(`m3.${who}.why`);
  }
}

/**
 * 训练场 before 拜师 can happen (BACKLOG 89): the board by the door is up; real arrow keys walk into the door and it leads
 * straight back to 落星镇 (no 拜师 panel). `shot`: screenshot name prefix.
 */
export async function leaveTrain(page: Page, shot = ''): Promise<void> {
  await expect.poll(async () => !!(await trainSt(page))).toBe(true);
  expect((await trainSt(page)).sign).toBe(true);
  if (shot) {
    await walkTo(page, 900, 222);
    await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/${shot}_train_sign.png` });
  }
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 30_000 });
  await page.keyboard.up('ArrowRight');
  await expect(page.locator('#ovPick')).not.toHaveClass(/show/);
  expect(await page.evaluate(() => window.__game.save.branch)).toBeNull();
}

/**
 * 训练场 (BACKLOG 49b): real arrow keys walk into the door, the 拜师 panel opens; the real buttons pick `branch` and confirm;
 * after the change of outfit real arrow keys walk into the door again: back to 落星镇, or on to the gate scene after
 * 黄铜大厅's first clear (`then` 'gate', BACKLOG 89). `shot`: screenshot name prefix.
 */
/** `beforeLeave` runs after the change of outfit, before walking out of the door (the gate starts a new run's stats, M4). */
export async function pickMaster(page: Page, branch: 'blood' | 'rune' | 'saint' | 'cannon' | 'clock' | 'pistol' | 'element' | 'summon' | 'chrono' | 'raven' | 'venom' | 'hunter' | 'paladin' | 'judge' | 'dragon', tap: boolean, shot = '', then: 'town' | 'gate' = 'town', beforeLeave?: () => Promise<void>): Promise<void> {
  const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
  await expect.poll(async () => !!(await trainSt(page))).toBe(true);
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 30_000 });
  await page.keyboard.up('ArrowRight');
  if (shot) await page.screenshot({ path: `${SHOTS}/${shot}_pick_panel.png` });
  await press(`#pkCards button[data-pick="${branch}"]`);
  await expect(page.locator('#ovPickOk')).toHaveClass(/show/);
  await expect(page.locator('#pkText')).toHaveText(await page.evaluate(() => document.body.classList.contains('test')) ? '测试阶段：随时可以在落星镇的「转职」里换。' : '转职以后不能再换。'); // BACKLOG 79: the test stage's line
  await expect(page.locator('#pkYes')).toHaveText('就这样'); await expect(page.locator('#pkNo')).toHaveText('再想想');
  await press('#pkYes');
  await expect(page.locator('#ovPickOk')).not.toHaveClass(/show/);
  await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe(branch);
  if (shot) { await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}/${shot}_pick_change.png` }); }
  await expect.poll(async () => (await trainSt(page)).lock, { timeout: 5_000 }).toBe(0);
  if (shot) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/${shot}_pick_after.png` }); }
  if (beforeLeave) await beforeLeave();
  await page.keyboard.down('ArrowRight');
  if (then === 'town') await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 30_000 });
  else await expect.poll(() => page.evaluate(() => !!window.__game.state().gate), { timeout: 30_000 }).toBe(true);
  await page.keyboard.up('ArrowRight');
}

/** Counts pixels in the strip right under the boss bar, where the old yellow 破韧 bar used to be (bar rect from __game.bossBar, CSS px). */
export function yellowUnderBossBar(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, c = cv.getContext('2d')!, r = cv.getBoundingClientRect(), k = cv.width / r.width;
    const bar = window.__game.bossBar, u = window.__game.view.css; if (!bar) return -1;
    const d = c.getImageData(Math.round((bar.x - r.left + u) * k), Math.round((bar.y - r.top + bar.h + u) * k), Math.round((bar.w - 2 * u) * k), Math.round(4 * u * k)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 190 && d[i + 2] < 90) n++;
    return n;
  });
}
