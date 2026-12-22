// Title screen backdrop: the hero loops an attack string on a skeleton that never falls.
import { random } from './rng';
import { G } from './consts';
import { game, W } from './state';
import { addNum, burst, slashFx, updateNums, updateParts } from './fx';
import { makeHero, makeMon } from './combat';
import { demoDmg } from './damage';
import { wellEnded } from './wellEnd';

export function setupDemo(): void {
  if (game.well) wellEnded(game.well, 'quit'); // left from the pause menu (a run that ended home or in a fall keeps that, BACKLOG 149)
  game.diff = 'normal'; game.well = null; // the menus' backdrop is no dungeon run (BACKLOG 127), nor a run down 百星井 (BACKLOG 148)
  W.ents = []; W.projs = []; W.parts = []; W.items = []; W.nums = [];
  const hero = makeHero(); W.hero = hero; hero.x = 168; hero.y = 228;
  const a = makeMon('skeleton', 212, 226); a.state = 'hurt'; a.stun = 1e9; a.inv = 0; a.face = -1;
  const b = makeMon('slime', 272, 244); b.state = 'wind'; b.st = 0.2; b.inv = 0; b.face = -1;
  const c = makeMon('imp', 352, 212); c.state = 'throw'; c.st = 0.32; c.inv = 0; c.face = -1;
  const d = makeMon('slime', 96, 250); d.state = 'idle'; d.inv = 0; d.face = 1;
  W.ents = [a, b, c, d]; Object.assign(game, { camX: 0, boss: null, choice: null, focus: null, banner: null, msgs: [], combo: 0, shake: 0, freeze: 0, slow: 0, flashT: 0, cleared: false, doorOpen: false }); game.demo = { step: 0, hit: false };
}

const SEQ = ['atk1', 'atk2', 'atk3', 'rise'] as const;
export function titleTick(dt: number): void {
  const D = W.D, hero = W.hero!;
  const k = SEQ[game.demo.step % SEQ.length], mv = k === 'rise' ? D.skills.rise : D.moves[k];
  if (hero.mkey !== k) { hero.state = 'move'; hero.move = mv; hero.mkey = k; hero.mt = 0; game.demo.hit = false; }
  hero.mt += dt; hero.anim += dt;
  const h0 = mv.hits && mv.hits[0], sk = W.ents[0];
  if (h0 && !game.demo.hit && hero.mt >= h0.t) {
    game.demo.hit = true; slashFx(hero, k, h0); sk.flash = 0.1; burst(sk.x, sk.y, sk.z + 22, 7, '#ffd9a0', 90, 0.3, 2);
    const c = random() < 0.25; addNum(sk, demoDmg(h0.mult || 1, c), c ? 'crit' : 'dmg');
    if (k === 'rise') { sk.state = 'air'; sk.vz = 250; }
  }
  if (hero.mt >= mv.dur + 0.18) { game.demo.step++; hero.mkey = null; }
  for (const e of W.ents) { e.anim += dt; if (e.flash > 0) e.flash -= dt; }
  if (sk.state === 'air') { sk.vz -= G * dt; sk.z += sk.vz * dt; if (sk.z <= 0) { sk.z = 0; sk.vz = 0; sk.state = 'hurt'; } }
  updateParts(dt); updateNums(dt);
}
