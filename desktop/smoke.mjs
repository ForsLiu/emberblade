// Plays the Windows build the way a player would (SPEC M7 验收·电脑版): node smoke.mjs [path of the installed 坠星.exe]
// Without a path it runs main.js with the Electron in node_modules (Linux: under xvfb-run). It must start without saves.
import { _electron } from '@playwright/test'; // the root's: the browser tests already bring it
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), packed = process.argv[2];
const extra = process.platform === 'linux' ? ['--no-sandbox'] : [];
const exe = packed ? path.resolve(packed) : createRequire(import.meta.url)('electron');
const args = packed ? extra : [here, ...extra];
const shots = path.join(here, 'out', 'shots');
mkdirSync(shots, { recursive: true });

const errors = [], done = (what) => console.log(`ok  ${what}`);
const within = (ms, what, p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${what}: not in ${ms / 1000} s`)), ms); })]).finally(() => clearTimeout(t)); };

async function start(more = []) {
  const app = await _electron.launch({ executablePath: exe, args: [...args, ...more], timeout: 60_000 });
  const page = await app.firstWindow();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', () => {}); // the shell answers “leave the page?” itself; Playwright must not try to as well
  page.setDefaultTimeout(15_000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.waitForFunction(() => window.__game && document.querySelector('#ovTitle')?.classList.contains('show'));
  // what went wrong while the page loaded, before the listeners above
  errors.push(...(await page.consoleMessages()).filter((m) => m.type() === 'error').map((m) => m.text()), ...(await page.pageErrors()).map((e) => e.message));
  return { app, page };
}
const on = (page, id) => page.waitForFunction((i) => document.getElementById(i).classList.contains('show'), id);
const act = (page, ov, a) => page.click(`#${ov} [data-act="${a}"]`);
const mode = (page, m) => page.waitForFunction((w) => window.__game.game.mode === w, m);
const hero = (page) => page.evaluate(() => { const s = window.__game.save; return { name: s.name, lv: s.lv, exp: s.exp, gold: s.gold, bag: s.bag.length }; });

// 1. the window
const netLog = path.join(here, 'out', 'net-log.json');
let { app, page } = await start([`--log-net-log=${netLog}`]);
assert.equal(await page.title(), '坠星');
const w = await app.evaluate(({ app: a, BrowserWindow, Menu }) => { const [b] = BrowserWindow.getAllWindows(); return { title: b.getTitle(), bar: b.isMenuBarVisible(), menu: Menu.getApplicationMenu(), name: a.getName(), data: a.getPath('userData'), packed: a.isPackaged }; });
assert.equal(w.title, '坠星'); assert.equal(w.name, '坠星'); assert.equal(path.basename(w.data), '坠星'); assert.equal(w.packed, !!packed);
assert.equal(w.menu, null); if (process.platform === 'win32') assert.equal(w.bar, false);
assert.deepEqual(await page.evaluate(() => [typeof window.require, typeof window.process, typeof window.module]), ['undefined', 'undefined', 'undefined']);
assert.equal(await page.isVisible('#tCont'), false, 'there are saves already');
assert.match(await page.innerText('#ovTitle'), /整个游戏都在这台电脑上运行，不连接任何服务器。/);
assert.doesNotMatch(await page.innerText('#ovTitle'), /浏览器/);
await page.screenshot({ path: path.join(shots, 'title.png') });
done(`window, no menu, no Node in the page; saves in ${w.data}`);

// 2. a second copy gives way to the first
const second = spawn(exe, args, { stdio: 'ignore' });
await within(20_000, 'the second copy closes', new Promise((r) => second.on('exit', r)));
assert.equal(app.windows().length, 1);
done('only one copy');

// 3. a new character by the real buttons, the first room of 黑泥洼 by the auto-fighter, 落星镇
await act(page, 'ovTitle', 'new'); await on(page, 'ovRoster'); await page.click('#rsCards [data-new]');
await on(page, 'ovName'); await page.fill('#nmInput', '试跑'); await act(page, 'ovName', 'nameOk');
await on(page, 'ovClass'); await act(page, 'ovClass', 'classOk');
for (let i = 0; i < 20 && !(await page.evaluate(() => document.getElementById('ovTown').classList.contains('show'))); i++) { await page.click('#ovStory').catch(() => {}); await page.waitForTimeout(100); }
await on(page, 'ovTown'); await act(page, 'ovTown', 'depart'); await on(page, 'ovSelect'); await page.click('#dgList button[data-dg="0"]'); await mode(page, 'play');
await page.evaluate(() => window.__game.auto(true));
await page.waitForFunction(() => window.__game.game.room >= 1, null, { timeout: 120_000 });
await page.evaluate(() => window.__game.auto(false));
await page.screenshot({ path: path.join(shots, 'room.png') });
// the browser's own shortcuts are skill keys here
await app.evaluate(({ BrowserWindow }) => { const p = BrowserWindow.getAllWindows()[0].webContents; for (const keyCode of ['W', 'R']) for (const type of ['keyDown', 'keyUp']) p.sendInputEvent({ type, keyCode, modifiers: ['control'] }); });
await page.waitForTimeout(500);
assert.equal(await page.evaluate(() => window.__game.game.room), 1, 'Ctrl+W, Ctrl+R leave the fight alone');
await page.keyboard.press('Escape'); await on(page, 'ovPause'); await act(page, 'ovPause', 'title'); await on(page, 'ovTitle');
await act(page, 'ovTitle', 'cont'); await on(page, 'ovTown');
const was = await hero(page);
assert.equal(was.name, '试跑'); assert.ok(was.exp > 0 || was.lv > 1, 'the room gave experience');
await page.screenshot({ path: path.join(shots, 'town.png') });
done(`a character, one room, back in 落星镇: ${JSON.stringify(was)}`);

// 4. 退出游戏, open again: the same character
await act(page, 'ovTown', 'title'); await on(page, 'ovTitle');
let gone = app.waitForEvent('close'); await act(page, 'ovTitle', 'quitGame').catch(() => {}); await within(15_000, '退出游戏 closes it', gone);
const log = readFileSync(netLog, 'utf8'), asked = [...new Set(log.match(/"url":"(?:https?|wss?):[^"]*/g) ?? [])];
assert.match(log, /"constants"/); assert.deepEqual(asked, [], 'it asked the network for something');
done('nothing asked of the network');
({ app, page } = await start());
await act(page, 'ovTitle', 'cont'); await on(page, 'ovTown');
assert.deepEqual(await hero(page), was);
done('opened again: the same character');

// 5. 导出存档 through the shell's own download, 导入存档 of that file: the same character once more, beside the first
await act(page, 'ovTown', 'title'); await act(page, 'ovTitle', 'new'); await on(page, 'ovRoster');
const file = path.join(here, 'out', 'zhuixing-save.json'); rmSync(file, { force: true });
const saved = app.evaluate(({ session }, to) => new Promise((r) => { session.defaultSession.once('will-download', (_e, item) => { const name = item.getFilename(); item.setSavePath(to); item.once('done', (_d, state) => r(`${name} ${state}`)); }); }), file);
await page.waitForTimeout(300); // the shell listens now
await act(page, 'ovRoster', 'saveOut');
assert.equal(await within(15_000, 'the file is saved', saved), 'zhuixing-save.json completed');
await page.setInputFiles('#rsFile', file); await page.waitForFunction(() => document.getElementById('rsFull').textContent === '导入了一个角色。');
assert.equal(await page.locator('#rsCards [data-slot]').count(), 2);
await page.screenshot({ path: path.join(shots, 'import.png') });
await page.click('#rsCards [data-slot="1"]'); await on(page, 'ovTown');
assert.deepEqual(await hero(page), was);
done('exported, imported: the same character twice');

// 6. a made-up gamepad moves the focus
await page.evaluate(() => {
  const pad = { id: 'made up', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), timestamp: 0 };
  window.__pad = pad; navigator.getGamepads = () => [pad];
});
const press = async (b) => { for (const v of [true, false]) { await page.evaluate(([i, p]) => Object.assign(window.__pad.buttons[i], { pressed: p, value: p ? 1 : 0 }), [b, v]); await page.waitForTimeout(120); } };
const focus = () => page.evaluate(() => { const f = document.querySelector('.padfocus'); return f && (f.id || f.dataset.act || f.textContent); });
await press(13); const first = await focus(); let moved = false;
for (const b of [15, 13, 14, 12]) { await press(b); if ((await focus()) !== first) { moved = true; break; } }
assert.ok(first && moved, 'the gamepad moves the focus');
done('gamepad');

// 7. the window's own close button, in the middle of a fight
await act(page, 'ovTown', 'depart'); await on(page, 'ovSelect'); await page.click('#dgList button[data-dg="0"]'); await mode(page, 'play');
await page.mouse.click(300, 300); // the page only asks before leaving once it was touched
gone = app.waitForEvent('close');
await app.evaluate(({ BrowserWindow }) => { setTimeout(() => BrowserWindow.getAllWindows()[0].close(), 50); });
await within(15_000, 'closing in a fight', gone);
done('closed in a fight');

// 8. other addresses stay shut (last, in a window of its own: Playwright waits for ever for the refused page)
({ app, page } = await start());
const before = page.url();
await page.evaluate(() => { window.open('https://example.com/'); location.href = 'https://example.com/'; });
await page.waitForTimeout(500);
assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((b) => b.webContents.getURL()).join()), before);
await app.close();
done('no other address opens');

assert.deepEqual(errors, [], 'console errors');
done('0 console errors');
