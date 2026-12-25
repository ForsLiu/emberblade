// Puts the real game into a scene for the shop's pictures: a save in the browser, a dungeon's room, monsters stood where they
// look good, then real keys, the game frozen and let on a step at a time (the N key's stepper) up to the moment wanted.
import fs from 'node:fs';
import { allow, allowScene } from './rules.mjs';

const SAVE = JSON.parse(fs.readFileSync(new URL('../../tests/fixtures/ch3start.json', import.meta.url), 'utf8'));
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** Run in the page: what is on screen now, for `allowScene`. */
export const SCENE = () => { const G = window.__game, g = G.game; return { play: g.mode !== 'title', dungeon: g.dungeon, boss: g.boss?.bid ?? null, ending: g.skyEnd ?? (g.choice ? 'choice' : null), dev: document.body.classList.contains('dev') || g.showBoxes || !!g.dojo }; };

export class Stage {
  constructor(page, url) { this.page = page; this.url = url; }
  run(fn, arg) { return this.page.evaluate(fn, arg); }

  /** Opens the game on the save of somebody back from 观星台, changed by `save`. */
  async open(save = {}) {
    await this.page.goto(this.url);
    await this.run((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...SAVE, gold: 6380, ...save, flags: { ...SAVE.flags, ...save.flags } });
    await this.page.goto(`${this.url}?seed=197`);
    await this.page.waitForFunction(() => window.__game && !document.getElementById('loading') && document.getElementById('ovTitle').classList.contains('show'));
  }
  async town() { await this.page.click('#tCont'); await this.page.waitForFunction(() => window.__game.state().scene === 'ovTown'); }
  /** Into wave `wave` of room `room` of dungeon `dungeon`: everyone there has come in, then the game holds still. */
  async enter(dungeon, room = 0, wave = 0) {
    allow({ dungeon });
    await this.run(([d, r, w]) => { const G = window.__game; G.game.frozen = false; G.goto('play', d); if (r) G.room(r); if (w) G.wave(w); G.game.god = true; }, [dungeon, room, wave]);
    await this.page.waitForFunction(() => { const G = window.__game; return G.game.time > 0.5 && G.ents.some((e) => e.kind !== 'prop') && G.ents.every((e) => e.kind === 'prop' || (e.state !== 'spawn' && !(e.kind === 'boss' && e.z))) && (G.game.frozen = true); }, undefined, { timeout: 15_000 });
    await this.quiet();
  }
  /** No talk, banner or line of news left over from coming in. */
  quiet() { return this.run(() => { const g = window.__game.game; g.talk.length = 0; g.banner = null; g.msgs.length = 0; }); }
  /** Lets the frozen game on by `n` steps. */
  async step(n = 1) { await this.run((k) => { window.__game.game.stepN = k; }, n); await this.page.waitForFunction(() => window.__game.game.stepN === 0, undefined, { polling: 'raf' }); }
  /** Lets it on step by step until `cond` (run in the page, given the game and `arg`) holds. */
  async until(what, cond, arg = null, max = 900) {
    const n = await this.run(([src, a, most]) => new Promise((done) => {
      const G = window.__game, f = new Function(`return (${src})`)(); let k = 0;
      const look = () => { if (G.game.stepN > 0) return requestAnimationFrame(look); if (f(G, a)) return done(k); if (k++ >= most) return done(-1); G.game.stepN = 1; requestAnimationFrame(look); };
      look();
    }), [cond.toString(), arg, max]);
    if (n < 0) throw new Error(`store: ${what}: not within ${max} steps`);
    return n;
  }
  /** The hero turned to the boss, `dx` from it, and the boss waiting: in a clip, the next blow lands. */
  face(dx = 40) { return this.run((d) => { const G = window.__game, b = G.game.boss, h = G.hero; b.cd = 9; h.face = b.x >= h.x ? 1 : -1; if (Math.abs(b.x - h.x) > d) h.x = b.x - h.face * d; }, dx); }
  /** The camera at `x`, for the picture only: the next step takes it back to the hero. */
  look(x) { return this.run((c) => { window.__game.game.camX = c; }, x); }
  free() { return this.until('the hero is free', (G) => !G.hero.mkey); }
  /** Past the white flash of a hit: the pictures want the foe, not a white shape. */
  dim() { return this.until('the flash is over', (G) => G.ents.every((e) => !(e.flash > 0.06))); }
  async key(code, hold = 0) { await this.page.keyboard.down(code); if (hold) await this.step(hold); await this.page.keyboard.up(code); }
  /** Presses skill `id` by its own key on the bar. */
  async skill(id) {
    const code = await this.run((k) => { const G = window.__game, i = G.bar().indexOf(k); return i < 0 ? null : G.D.skillbar.keys[i][0]; }, id);
    if (!code) throw new Error(`store: ${id} is not on the bar`);
    await this.page.keyboard.press(code);
  }
  /** The hero at (x, y) facing `face`; the monsters of the room from him at `at` ([dx, dy] each), the rest gone; `hp` × theirs. */
  place({ x, y = 222, face = 1, at = [], hp = 1, cam = null }) {
    return this.run((p) => {
      const G = window.__game, h = G.hero, foes = G.ents.filter((e) => e.kind !== 'prop' && e.kind !== 'boss');
      Object.assign(h, { x: p.x, y: p.y, z: 0, vx: 0, vy: 0, face: p.face, hp: h.maxHp, mp: h.maxMp });
      foes.forEach((e, i) => { if (!p.at[i]) { e.remove = true; return; } Object.assign(e, { x: p.x + p.at[i][0], y: p.y + p.at[i][1], vx: 0, vy: 0, face: -Math.sign(p.at[i][0]) || 1, cd: 9 }); e.maxHp *= p.hp; e.hp = e.maxHp; });
      if (p.cam !== null) G.game.camX = p.cam;
      return foes.length;
    }, { x, y, face, at, hp, cam });
  }
  /** The boss at `x`, about to begin move `mv`; the hero `dx` from him, facing him. */
  boss({ x, y = 222, face = -1, mv = null, dx, cam }) {
    return this.run((p) => {
      const G = window.__game, b = G.game.boss, h = G.hero;
      Object.assign(b, { x: p.x, y: p.y, z: 0, vx: 0, vy: 0, face: p.face, cdir: p.face, cd: 99, brkCd: 0 }); if (p.mv) Object.assign(b, { state: 'wind', st: 0, mv: p.mv, hitDone: false, jumped: false, mk: [] });
      Object.assign(h, { x: p.x + p.dx, y: p.y, z: 0, vx: 0, vy: 0, face: -Math.sign(p.dx), hp: h.maxHp, mp: h.maxMp }); G.game.camX = p.cam;
      for (const e of G.ents) if (e !== b && e.kind !== 'prop') e.remove = true;
    }, { x, y, face, mv, dx, cam });
  }
  /** Throws if what is on screen gives the end away: every picture is checked as it is taken, a clip in every frame filmed (`film`). */
  async check() { allowScene(await this.run(SCENE)); }
  /** The picture alone, no HUD, four times as big: the signs of a fight (状态描边, the ailments' icons, a shake) left out too. */
  async picture() {
    await this.run(() => { const G = window.__game; G.dbg.noOutline = true; G.game.shake = 0; for (const e of G.ents) { e.fx = {}; e.flash = 0; } }); await this.frame();
    const url = await this.run(async () => {
      const im = new Image(); im.src = window.__game.picture(); await im.decode();
      const c = document.createElement('canvas'); c.width = im.width * 4; c.height = im.height * 4; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png');
    });
    return Buffer.from(url.split(',')[1], 'base64');
  }
  /** The hero laid over the picture again, `share` of the way: out from under what is drawn over him (`light`: puts it out for one picture) or laid behind him (`behind`, a PNG, over everything but him). What `picture()` gives next. */
  async bring({ share = 1, light = null, behind = null }) {
    await this.run(() => { const G = window.__game; G.dbg.noOutline = true; G.game.shake = 0; for (const e of [G.hero, ...G.ents]) { e.fx = {}; e.flash = 0; } }); await this.frame();
    const take = () => this.run(() => window.__game.picture()), lit = await take(); if (light) await this.run(light); await this.frame();
    const him = await take(); await this.run(() => { window.__game.dbg.noHero = true; }); await this.frame(); const none = await take();
    await this.run(async ([urls, q, over]) => {
      const load = async (u) => { const im = new Image(); im.src = u; await im.decode(); return im; }, c = document.createElement('canvas'); c.width = 480; c.height = 270; const x = c.getContext('2d', { willReadFrequently: true });
      const data = []; for (const u of urls) { x.drawImage(await load(u), 0, 0); data.push(x.getImageData(0, 0, 480, 270)); }
      x.putImageData(data[0], 0, 0); if (over) x.drawImage(await load(over), 0, 0); const o = x.getImageData(0, 0, 480, 270), [, him, none] = data;
      for (let i = 0; i < o.data.length; i += 4) if ([0, 1, 2].some((k) => him.data[i + k] !== none.data[i + k])) for (let k = 0; k < 3; k++) o.data[i + k] = Math.round(o.data[i + k] * (1 - q) + him.data[i + k] * q);
      x.putImageData(o, 0, 0); const url = c.toDataURL('image/png'); window.__game.picture = () => url;
    }, [[lit, him, none], share, behind]);
  }
  /** Films what the player sees (the browser's own recorder): `film.on()`, `film.off()` between takes, `film.end()` → the file. */
  film() {
    return this.run((src) => {
      const kind = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((k) => MediaRecorder.isTypeSupported(k)), bits = [];
      const r = new MediaRecorder(document.getElementById('cv').captureStream(60), { mimeType: kind, videoBitsPerSecond: 2_800_000 }); r.ondataavailable = (e) => bits.push(e.data);
      const look = new Function(`return (${src})`)(), seen = new Set(), watch = () => { if (r.state === 'recording') seen.add(JSON.stringify(look())); requestAnimationFrame(watch); }; watch();
      window.__film = { r, bits, seen };
    }, SCENE.toString()).then(() => ({
      on: () => this.run(() => { const { r } = window.__film; if (r.state === 'inactive') r.start(); else r.resume(); }),
      off: () => this.run(() => window.__film.r.pause()),
      end: async () => { for (const s of await this.run(() => [...window.__film.seen])) allowScene(JSON.parse(s)); return Buffer.from(await this.run(() => new Promise((done) => { const { r, bits } = window.__film; r.onstop = () => { const f = new FileReader(); f.onload = () => done(f.result.split(',')[1]); f.readAsDataURL(new Blob(bits)); }; r.stop(); })), 'base64'); },
    }));
  }
  /** Lets the game run on by itself, or holds it. */
  hold(on = true) { return this.run((v) => { window.__game.game.frozen = v; }, on); }
  /** Waits in play, not a step at a time, until `cond` holds. */
  when(cond, arg = null) { return this.page.waitForFunction(`(${cond})(window.__game, ${JSON.stringify(arg)})`, undefined, { polling: 'raf', timeout: 15_000 }); }
  /** A drawn frame of the game as it stands now. */
  frame() { return this.run(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))); }
}
