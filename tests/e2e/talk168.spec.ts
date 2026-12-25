import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 168 (SPEC M6 9.): what 落星镇 remembers. Two saves set with `__game.flags` go in and out of town with real buttons:
// the master's word and 奥娜's on two stays, one `talk.*` a visit from the top of the table down, over the head of who says
// it. Then a save that has done nothing beyond what the road asks beats 你的影子 with 《斩影》 and reads its own words.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const FEW = { hock: true, mag: true, selene: true };
type Said = { key: string; who: string; text: string };
const town = (page: Page) => page.evaluate(() => window.__game.state().town as { guide: Said; talk: Said | null; people: { id: string; x: number }[]; guideX: number } | null);

async function open(page: Page, save: object): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, save);
  await openGame(page);
}
/** One stay in town: the guide line, then what comes up after it (null: nothing in `wait` ms), read off the state. */
async function stay(page: Page, tag: string, wait = 0): Promise<{ guide: string; talk: string | null }> {
  await expect.poll(async () => (await town(page))?.guide.key ?? null).not.toBeNull();
  const guide = (await town(page))!.guide.key; expect((await town(page))!.talk).toBeNull();
  if (wait) { await page.waitForTimeout(wait); expect((await town(page))!.talk).toBeNull(); return { guide, talk: null }; }
  await expect.poll(async () => (await town(page))?.talk?.key ?? null, { timeout: 8_000 }).not.toBeNull();
  const t = (await town(page))!, b = await page.evaluate(() => window.__game.state().bubble as (Said & { x: number; w: number }) | null);
  await page.screenshot({ path: `${SHOTS}/d_168_${tag}_${t.talk!.key.slice(5)}.png` });
  expect(t.people.map((p) => p.id), 'who says it stands in town').toContain(t.talk!.who);
  expect(b!.text).toBe(t.talk!.text);
  // whole in the clear, left of the panel (the speakers on the right stand under it)
  const panel = (await page.locator('#ovTown .panel').boundingBox())!; expect(b!.x).toBeGreaterThanOrEqual(0); expect(b!.x + b!.w).toBeLessThan(panel.x);
  await expect.poll(() => page.evaluate((k) => window.__game.stored().flags.seen.includes(k), t.talk!.key), 'read, so saved as said').toBe(true);
  return { guide, talk: t.talk!.key };
}
/** Out to the title and in again, both with real buttons: a new visit. */
async function away(page: Page): Promise<void> {
  await press(page, '#ovTown button[data-act="title"]', false); await expect(page.locator('#ovTitle')).toHaveClass(/show/);
  await press(page, '#tCont', false); await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

test('d: two saves come home, the town remembers each its own way', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  // one who has done it all: the king and everyone lit, the cage smashed, the invitation cut, sixty interrupts, 12 falls
  await open(page, { ...FIXTURE, branch: 'rune', forgotLog: Array(12).fill(1) });
  await page.evaluate(() => window.__game.flags({ invitation: 'cut', cage_broken: true, breaks: 60, seen: [] }));
  await press(page, '#tCont', false);
  const rich = []; for (let i = 0; i < 5; i++) { if (i) await away(page); rich.push(await stay(page, 'rich')); }
  expect(rich).toEqual([['master.rune', 'talk.kingLit'], ['town.shadow', 'talk.falls'], ['town.hole', 'talk.breaks'], ['town.hole', 'talk.cage'], ['town.hole', 'talk.invite']].map(([guide, talk]) => ({ guide, talk })));
  await away(page); expect(await stay(page, 'rich', 4500)).toEqual({ guide: 'town.hole', talk: null });

  // one who left four people behind (BACKLOG 231), the king dark and the cage standing
  await open(page, { ...FIXTURE, branch: 'saint', forgotLog: [], flags: { ...FIXTURE.flags, rescued: { ...FEW, harold: true } } });
  await page.evaluate(() => window.__game.flags({ cage_broken: false, invitation: 'kept', breaks: 3, seen: ['lake.shadow'] }));
  await press(page, '#tCont', false);
  const poor = []; for (let i = 0; i < 6; i++) { if (i) await away(page); poor.push(await stay(page, 'poor')); }
  expect(poor).toEqual(['brunoLeft', 'tillyLeft', 'lyraLeft', 'amyLeft', 'king', 'cageLeft'].map((k, i) => ({ guide: i ? 'town.hole' : 'master.saint', talk: `talk.${k}` })));
  expect(errors).toEqual([]); await ctx.close();
});

test('d: a save that did nothing on the side ends with 《斩影》, and its words are its own', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await open(page, { ...FIXTURE, branch: 'saint', forgotLog: [], flags: { ...FIXTURE.flags, rescued: FEW, shards: [] } });
  await page.evaluate(() => window.__game.flags({ cage_broken: false, invitation: 'kept', augustine_heard: 0, reynard_waited: false, breaks: 0, seen: ['lake.shadow', 'master.saint', 'talk.king', 'talk.brunoLeft', 'talk.tillyLeft', 'talk.lyraLeft', 'talk.amyLeft'] }));
  await press(page, '#tCont', false); await departTo(page, 10);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.room(2); G.auto(true, { ending: 'cut' }); });
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; if (!b || b.bid !== 'shadow' || b.state === 'spawn') return false; b.hp = Math.min(b.hp, 1); return true; }), { timeout: 10_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.state().choice?.phase), { timeout: 40_000 }).toBe('show');
  await page.evaluate(() => window.__game.auto(false));
  await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 15_000 });
  const read: string[] = [];
  for (let i = 0; i < 12 && (await page.evaluate(() => window.__game.state().scene)) === 'ovStory'; i++) { read.push(...(await page.locator('#sLine').innerText()).split('\n').filter(Boolean)); await page.screenshot({ path: `${SHOTS}/d_168_words${i + 1}.png` }); await page.waitForTimeout(450); await press(page, '#ovStory', false); }
  const cut = JSON.parse(fs.readFileSync('data/endings.json', 'utf8')).cut.pages.flat() as string[];
  expect(read).toEqual([...cut, '那一夜，落星镇亮起了三盏灯。', '凯瑟琳在院里，给你留了个剑架。', '你一次也没陨落，什么也没忘。', '你叫诺瓦。']);
  // home again: the world has turned back, and 皮普 says so
  await expect(page.locator('#ovResult')).toHaveClass(/show/); await press(page, '#rNext', false);
  await expect(page.locator('#ovCredits')).toHaveClass(/show/); await press(page, '#ovCredits button[data-act="title"]', false);
  await press(page, '#tCont', false); expect(await stay(page, 'over')).toEqual({ guide: 'town.over', talk: 'talk.moreEnd' });
  await away(page); expect(await stay(page, 'over', 4500)).toEqual({ guide: 'town.done', talk: null });
  expect(errors).toEqual([]); await ctx.close();
});
