// How a boss drawn from its card (bosses.json `card`) ends (BACKLOG 28, SPEC M2 首领 打赢以后 / 重打). On a first clear a
// boss with `end: light` does not break apart: it kneels, the grey peels off at once and its lamp lights up (docs/ART.md
// 特效·点亮), it says its `endLines` (a 'hero' line over the hero), the star core scene runs (logic/absorb.ts), then it
// walks out of the room to the right. On a replay the boss is a star shade (docs/ART.md 星影): same moves, it shatters
// when it falls, says nothing, lights nobody and gives no star core. A boss with `end: yield` (BACKLOG 29, 巴克) is alive:
// on a first clear it kneels with its weapon dropped and its hands up and says its `endLines`, then gets up and runs out
// of the room to the right saying its `fleeLines` (a story exit, the one exception to PILLARS 怪物规则 1: it only happens
// at 0 HP); the star core waits on the floor until it is gone. A lit boss with a `dropLine` (BACKLOG 30, 哈罗德) leaves a
// blueprint on the floor as it is lit. A lit machine with a `pilot` (BACKLOG 33, 大工头) stays where it fell: the person in
// its cockpit (格林) climbs down, says the lines and walks out. None of this takes the controls away.
import { ROOM } from './consts';
import { game, W, save, sfx, writeSave } from './state';
import { coreSkill } from './chapter';
import { clamp, rnd } from './util';
import { burst, dissolve, dust } from './fx';
import { cutTalk, say, sayMore, speakerOf } from './bubbles';
import { moreLines } from './story';
import { recordLit } from './stats';
import { bossOf } from './rooms';
import { STATUE_GREY, captiveWaits, dropPlan, freeNext, spawnPerson } from './props';
import { seatData } from './seat';
import { endPause, stayStep } from './bossPause';
import { giveStaff, giveStep, staffScene } from './staff';
import { choiceStep, startChoice } from './choice';
import type { Mon } from './types';

/** Night ink and cold cyan shards, and the white-gold glint of the star core (docs/ART.md 星影). */
const SHARDS = ['#141a3a', '#0b0d18', '#5fd0e0'], GLINT = '#ffd36b';

/**
 * Share of a lit-up-able boss still grey (docs/ART.md 老霍克: the grey follows the HP left): all of it at full HP, a
 * quarter left when it falls (that drops off at once when it is lit), none once lit.
 */
export function greyShare(e: Mon): number {
  if (e.end === 'lit' || e.end === 'leave') return 0;
  return 0.25 + 0.75 * clamp(e.hp / (e.maxHp || 1), 0, 1);
}

/** A boss just fell: picks its end. A boss not yet drawn from its card keeps the old dissolve. */
export function bossFell(e: Mon): void {
  const B = bossOf(e);
  if (e.pz) { e.struck = true; endPause(e); } // fell during its pause: the last hit was a strike (BACKLOG 107)
  fizzle(e);
  if (game.dojo) { e.end = 'shatter'; shatter(e); return; } // put down in the 修炼场 (BACKLOG 55): no story, it breaks like a star shade
  if (B.freeOnFall && captiveWaits()) { cutTalk(() => true); while (freeNext(B.captives ?? [])); } // 玛格 (BACKLOG 231): never interrupted, his fall lets her go; her line at once (an entrance talk still going gives way: the camera looks at her only for a moment), then his
  if (!B.card) e.end = '';
  else if (e.shade) { e.end = 'shatter'; shatter(e); }
  else if (B.end === 'choice') startChoice(e); // 你的影子 (BACKLOG 166b): kneels; the hero's last blow is still to come (logic/choice.ts)
  else if (game.dungeon < save.cleared) e.end = '';
  else if (B.end === 'light') e.end = 'kneel';
  else if (B.end === 'staff') giveStaff(e); // 奥古斯丁 (BACKLOG 119): does not kneel; holds out the 摘星杖 (logic/staff.ts)
  // 雷纳德 (BACKLOG 107): kneels with his shield down and says his line; the core flies out of his lamp; then he stands and stays
  // 赛勒斯 (BACKLOG 109): sits down in his spilt sand and says his line, the hero answers; the core flies out of the broken engine; he stays sitting
  else if (B.sit) { e.end = 'sit'; e.st = 0; dust(e.x - e.face * 20, e.y, 10); sayAll(e, B.endLines); }
  else if (B.stay) { e.end = 'bow'; e.st = 0; dust(e.x + e.face * 20, e.y, 8); sayAll(e, B.endLines); }
  else { e.end = 'yield'; e.st = 0; dust(e.x + e.face * 30, e.y, 8); sayAll(e, B.endLines); if (B.rescues) rescue(B.rescues); }
}

/** Someone a yielding boss leaves behind (托比, BACKLOG 34) is rescued the moment it gives up, so leaving the room early loses nothing. */
function rescue(who: string): void { save.flags.rescued[who] = true; recordLit(who); writeSave(); }

/** Its kegs still in the air, its shock ring and a rolling cart go out with a puff of smoke: a fallen boss hurts no one (BACKLOG 29 试玩). */
function fizzle(e: Mon): void {
  const own = `${e.bid}.`;
  for (const p of W.projs) {
    if ((p.k === 'bomb' || p.k === 'ring' || p.k === 'cart') && p.tag?.startsWith(own)) {
      p.dead = true;
      if (p.k === 'bomb') W.parts.push({ t: 'smoke', x: p.x, y: p.y, z: p.z, vx: 0, vz: 20, life: 0.5, max: 0.5, size: 5, col: '#3b3340' });
    }
  }
}

/** Says lines in order, the old ones from this boss (an entrance line not yet over) giving way; each over its speaker (bubbles.speakerOf). */
function sayAll(e: Mon, keys: string[] | undefined): void {
  cutTalk((b) => b.ent === e);
  for (const k of keys ?? []) { const s = speakerOf(k, e); if (s) say(k, s); sayMore(k, e); }
}

/** A lit boss is still kneeling, or its lines (and the hero's reply) are still being said: the star core waits (logic/absorb.ts). */
export const bossSpeaking = (): boolean => W.ents.some((e) => e.kind === 'boss' && (e.end === 'kneel' || e.end === 'yield' || e.end === 'flee' || (e.end === 'lit' && game.talk.length > 0) || (e.end === 'bow' && (e.st < W.D.props.bossKneel || talking(e))) || (e.end === 'sit' && (e.st < W.D.props.bossKneel || game.talk.length > 0))));

/** One that gave up is still saying so: nobody leaves the last room over it (BACKLOG 271, `d8.yield`). The door itself opens as ever. */
export const yielding = (): boolean => W.ents.some((e) => e.kind === 'boss' && e.end === 'yield' && talking(e));
const talking = (e: Mon): boolean => game.talk.some((b) => b.ent === e);

/**
 * The door waits for a yielding boss's after-scene (BACKLOG 54, Q43: 托比's two lines were often lost in the result):
 * while a boss with `afterLines` is still in the room, someone still waits to say lines, or one of those lines is
 * queued or on screen.
 */
export function afterScene(): boolean {
  if (game.choice) return true; // 天洞 (BACKLOG 166b): no door out of it, the ending is struck here
  if (staffScene()) return true; // 观星台 (BACKLOG 119): no door until the staff is taken and the chapter ends
  // a lit boss that teaches this hero nothing (赛琳娜, BACKLOG 118; or no skill of this class, 201): no star core holds the room, so it waits for her lines and the hero's reply
  const lit = W.ents.find((e) => e.kind === 'boss' && !e.remove && coreSkill(bossOf(e), save.branch) === null && ['kneel', 'lit', 'leave'].includes(e.end));
  if (lit && (lit.end === 'kneel' || game.talk.some((b) => (bossOf(lit).endLines ?? []).some((k) => k === b.key || moreLines(k).includes(b.key))))) return true;
  const keys = new Set(Object.values(W.D.bosses).flatMap((B) => B.afterLines ?? []));
  if (!keys.size) return false;
  return game.talk.some((b) => keys.has(b.key))
    || W.ents.some((e) => !e.remove && (!!e.prop?.queue?.length || (e.kind === 'boss' && !!bossOf(e).afterLines && (e.end === 'yield' || e.end === 'flee'))));
}

/** One step of a fallen boss; `make` builds a bare 'prop' entity (combat.makeMon, passed in to keep imports one-way). */
export function updateFallen(e: Mon, dt: number, make: (x: number, y: number) => Mon): void {
  const P = W.D.props;
  e.vx *= 0.9; e.vy = 0;
  switch (e.end) {
    case 'kneel': if (e.z <= 0 && e.st >= P.bossKneel) light(e, make); return;
    case 'lit':
      // a machine whose pilot climbed out stays where it fell (BACKLOG 33)
      if (bossOf(e).pilot) return;
      // it gets up once its lines are said and the star core is in the hero
      if (e.st >= P.light && !game.absorb && !game.talk.some((b) => b.ent === e)) { e.end = 'leave'; e.st = 0; e.face = bossOf(e).leave ?? 1; }
      return;
    case 'leave': e.x += e.face * P.walk * dt; if (e.x > ROOM.w + e.w || e.x < -e.w) e.remove = true; return; // 赛琳娜 walks out left (BACKLOG 118)
    // a yielding boss gets up once its lines are said and runs right, out of the room; it is gone once off screen and done talking
    case 'yield': if (e.z <= 0 && e.st >= P.yieldKneel && !talking(e)) { e.end = 'flee'; e.st = 0; e.face = 1; sayAll(e, bossOf(e).fleeLines); } return;
    case 'flee': e.x += P.flee * dt; if (e.x > ROOM.w + e.w && !talking(e)) { e.remove = true; leftBehind(e, make); } return;
    // a staying boss (BACKLOG 107) gets up once its lines are said and the star core is in the hero, then stands there
    case 'bow': if (e.z <= 0 && e.st >= P.yieldKneel && !talking(e) && !game.absorb) { e.end = 'stay'; e.st = 0; } return;
    case 'sit': { const h = W.hero; if (h) e.face = h.x >= e.x ? 1 : -1; return; } // sits where he fell, never gets up (BACKLOG 109)
    case 'stay': { const h = W.hero; if (h) e.face = h.x >= e.x ? 1 : -1; stayStep(e); return; }
    case 'give': case 'gave': giveStep(e, make); return; // 奥古斯丁 (BACKLOG 119): holds the staff out, it drops, he stands
    case 'choice': choiceStep(dt); return; // 你的影子 (BACKLOG 166b): kneels until it is over
    case 'shatter': if (e.st >= P.shatter) e.remove = true; return;
    default: if (e.z <= 0 && e.st > 1.8) { dissolve(e); e.remove = true; }
  }
}

/** The grey falls off, the lamp lights (white-gold sparks, grey flakes), the person is rescued and saved at once, the lines queue; a blueprint drops. */
function light(e: Mon, make: (x: number, y: number) => Mon): void {
  const B = bossOf(e), z = e.h * 0.55;
  e.end = 'lit'; e.st = 0;
  burst(e.x, e.y, z, 22, '#fff6d8', 150, 0.55, 3); burst(e.x, e.y, z, 12, '#ffd36b', 110, 0.5, 2);
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: 240, life: 0.4, max: 0.4, col: '#fff6d8' });
  for (let i = 0; i < 22; i++) W.parts.push({ t: 'dust', x: e.x + rnd(-e.w / 2, e.w / 2), y: e.y, z: rnd(4, e.h), vx: rnd(-50, 50), vz: rnd(20, 90), life: 0.8, max: 0.8, size: rnd(1, 3), col: STATUE_GREY, g: 300 });
  sfx('clear');
  if (B.rescues) { save.flags.rescued[B.rescues] = true; recordLit(B.rescues); writeSave(); }
  // the lit pilot (格林) climbs down from the cockpit and says the lines that are theirs
  if (B.pilot && B.rescues) spawnPerson(make, B.rescues, e.x + e.face * W.D.props.cockpit[0], e.y, e.h * W.D.props.cockpit[1]);
  sayAll(e, B.endLines);
  // on the floor on his right, on the hero's way to the door (playtest 30: behind him it was easy to miss), clear of the door
  if (B.dropLine) dropPlan(make, clamp(e.x + e.w, 30, ROOM.w - 90), e.y, B.dropLine);
}

/** Once a yielding boss is gone, the person it `rescues` steps out from behind the table and says its `afterLines` (托比, BACKLOG 34). */
function leftBehind(e: Mon, make: (x: number, y: number) => Mon): void {
  const B = bossOf(e), s = seatData(), P = W.D.props;
  if (!B.rescues || !B.afterLines || !P.people[B.rescues]) return;
  // out from behind the table at the point nearest the hero (playtest 34: at a fixed spot he was often off screen);
  // his lines wait until he is near the hero (logic/props.ts)
  const x0 = s?.x ?? ROOM.w / 2, h = W.hero, x = clamp(h ? h.x + P.behind[0] : x0 + P.behind[0], x0 + P.table[0] + 10, x0 + P.table[1] - 10);
  const p = spawnPerson(make, B.rescues, x, P.behind[1], 0);
  p.prop!.queue = [...B.afterLines];
}

/** The shade breaks into ink and cyan shards; a white-gold glint shows through and fades. */
function shatter(e: Mon): void {
  for (let i = 0; i < 26; i++) W.parts.push({ t: 'spark', x: e.x + rnd(-e.w / 2, e.w / 2), y: e.y, z: rnd(4, e.h), vx: rnd(-90, 90), vz: rnd(30, 160), life: 0.7, max: 0.7, size: rnd(2, 4), col: SHARDS[i % 3], g: 420 });
  burst(e.x, e.y, e.h * 0.6, 8, GLINT, 60, 0.5, 2);
  dust(e.x, e.y, 10); sfx('brk');
}
