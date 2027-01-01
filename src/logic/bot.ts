// Auto-fight bot (from prototype/tests/test_game.py): walks up to the nearest foe, holds attack, sometimes casts a
// skill, and walks into the door once the room is clear. Runs inside the fixed step, so with a fixed seed it is replayable.
import { ROOM, inert } from './consts';
import { captiveWaits, greyStatues, propRules, propSpeaking } from './props';
import { shardRules } from './boons';
import { game, W } from './state';
import { inp, press, type Action } from './input';
import { random } from './rng';
import { wayOut } from './eyed';
import { breakAll, heavy, mustBreak, resetWalkBot, standsLong, walkStep } from './walkBot';
import { rideBot } from './mageBot';
import { throwsFirst } from './knifeBot';
import { breakable } from './combat';
import { bossOf } from './rooms';
import { branchPick, rangedPick, randomSkills, storePick } from './branchBot';
import { staffOnFloor, staffSpeaking } from './staff';
import { armPick, windRoll } from './gunBot';
import { botHolds } from './gatling';
import { guardBot } from './guardBot';
import { shieldman } from './shieldman';
import { heldBot, prayPick, revivePick } from './shieldBot';
import { stompPick } from './setMoves';
import { backPick } from './draw';
import { kidBot } from './shadeKid';
import { choiceBot, type LastEnding } from './choice';

export const bot = {
  on: false,
  /** Keep the hero's HP at 50% or more, like the prototype test bot. Turn off to measure real deaths. */
  guard: true,
  /** Chance per step to buffer a random skill. */
  skillRate: 0.05,
  /** 'fast': teleports next to the nearest foe and holds attack; 'walk': plays with real inputs only (logic/walkBot.ts, BACKLOG 23). */
  style: 'fast' as BotStyle,
  /** Knock grey statues lit after clearing a room (BACKLOG 26); false walks past them (to test that the story is optional). */
  story: true,
  /** Per pause of a boss (奥古斯丁's questions, BACKLOG 119): hold back through pause i or not; unset ones follow `story`. */
  asks: null as boolean[] | null,
  /** Shows the 影子孩子 three skills (BACKLOG 163); off, it walks past. */
  shade: false,
  /** The walking bot reacts to a boss like a person (BACKLOG 170, logic/reactBot.ts); only balance sims turn it on: 天洞, `shadow`, and `farm`'s second look at 满装王者. */
  react: false,
  /** Which of 天洞's three spots it strikes once they light up (BACKLOG 166b); null: it stops there. */
  ending: null as LastEnding | null,
};
/** The bot holds back through this boss's pause now. */
// once a strike in it has counted (`struck`), the bot steps back too: striking on would only carry the boss into its next
// pause with a long move still under way (奥古斯丁's questions one after another, BACKLOG 119)
export const holdsBack = (e: { pn?: number; struck?: boolean }): boolean => !!e.struck || (bot.asks?.[e.pn ?? 0] ?? bot.story);
export type BotStyle = 'fast' | 'walk';

const FREE = ['idle', 'walk', 'run'];
/** How far the fast bot stands off a boss holding out its hand (px). */
const HOLD_OFF = 200;
export function botStep(): void {
  const h = W.hero;
  propRules.count = !bot.on || bot.story; // a story-free bot never touches a statue, even by accident
  if (!bot.on || !h || h.dead) return;
  if (bot.guard && h.hp < h.maxHp * 0.5) h.hp = h.maxHp * 0.5;
  if (choiceBot(h, bot.ending, bot.style === 'fast')) return;
  // 雷纳德 holds out his hand (BACKLOG 107): the bot holds back (bot.story false: it strikes on); the fast bot steps
  // well away facing off, so a move still under way (a 拔刀术 charge lets go by itself) cannot reach him
  const held = W.ents.find((e) => e.kind === 'boss' && e.state === 'pause' && !e.dead && holdsBack(e));
  if (rideBot(h, null, !!held)) return; // 星灵 (BACKLOG 264)
  if (held) {
    inp.held.atk = false; inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
    if (bot.style === 'fast') { const d = held.x - HOLD_OFF >= 30 ? -1 : 1; h.x = held.x + d * HOLD_OFF; h.face = d; }
    else walkStep(h, true, bot.react);
    return;
  }
  if (bot.style === 'fast' && botHolds(h)) { inp.held.atk = false; inp.ax = 0; inp.ay = 0; inp.run = false; return; } // 加特林 (BACKLOG 214)
  // 拔刀术 charging (BACKLOG 87): 剑气斩 into the sheath whenever it is ready; the charge lets go by the aim (logic/draw.ts)
  if (h.state === 'charge') { heldBot(h); inp.held.atk = false; inp.ax = 0; inp.ay = 0; inp.run = false; const k = storePick(h) ?? armPick(h); if (k) press(k); return; }
  const rest = revivePick(h) ?? prayPick(h); if (rest) { inp.held.atk = false; inp.ax = 0; inp.ay = 0; inp.run = false; press(rest); return; } // 复苏 (BACKLOG 318), 祈祷 (321)
  if (bot.shade && kidBot(h, bot.style === 'fast')) return;
  if (bot.style === 'walk') { const pb = W.ents.find((e) => e.kind === 'boss' && e.state === 'pause' && !e.dead); walkStep(h, pb ? holdsBack(pb) : bot.story, bot.react); return; }
  const alive = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind)), free = FREE.includes(h.state);
  if (!alive.length) {
    // room clear: light the grey statues first (one attack press per hit, so each counts), then the door
    const st = bot.story ? greyStatues()[0] : undefined;
    if (st) { inp.held.atk = false; if (free) { const d = st.x >= h.x ? 1 : -1; h.x = st.x - 26 * d; h.y = st.y; h.face = d; press('atk'); } return; }
    inp.held.atk = false;
    if (propSpeaking()) return; // someone just lit is still speaking (the king, BACKLOG 111): listen first
    // 观星台 (BACKLOG 119): once 奥古斯丁 has said his line, onto the 摘星杖 he dropped
    const sf = staffOnFloor(); if (sf || staffSpeaking()) { inp.ax = 0; if (sf && free && !staffSpeaking()) { const d = sf.x >= h.x ? 1 : -1; if (Math.abs(sf.x - h.x) > 20) h.x = sf.x - 20 * d; h.y = sf.y; inp.ax = d; } return; } // it walks the last steps
    if (game.doorOpen && free) h.x = ROOM.w - 50;
    return;
  }
  if (standsLong() && alive.some((e) => e.kind === 'boss')) { inp.held.atk = false; inp.ax = 0; inp.run = false; inp.ay = wayOut(h, ROOM.top, ROOM.bot); return; } // out of the ring first (BACKLOG 312)
  if (shieldman() && guardBot(h, true)) { inp.held.atk = false; inp.ay = 0; return; } // 骑士 (BACKLOG 316)
  inp.ay = 0;
  let t = alive[0];
  for (const e of alive) if (Math.abs(e.x - h.x) < Math.abs(t.x - h.x)) t = e;
  if (free) {
    const d = t.x >= h.x ? 1 : -1; h.face = d;
    // a ranged branch skill from where the hero stands, in the target's row (剑圣, SPEC M3 10.), before closing in
    if (Math.abs(t.y - h.y) < 16) { const rk = rangedPick(h); if (rk) { press(rk); return; } }
    if (throwsFirst(h, t)) { inp.held.atk = true; return; } // 刺客 (BACKLOG 282)
    h.x = t.x - 30 * d; h.y = t.y;
  }
  inp.held.atk = true;
  // a wind-up worth interrupting (赛勒斯's 倒转, BACKLOG 109; also a `frees` one, 大工头's 冲压): a heavy hit first
  if (free && t.kind === 'boss' && breakable(t) && (mustBreak(t) || breakAll(t))) { heavy(h, h.face); return; } // 赛琳娜: every wind-up (BACKLOG 118)
  // with someone still bound, it keeps its interrupt for the wind-up that frees them (BACKLOG 111: interrupting 维克多's
  // 横斩 put the cooldown on, and 处刑斩 came while it ran): no hits into another breakable wind-up meanwhile (only for a
  // `frees` move as long as 处刑斩's, so 大工头's 冲压 and the chapter 1 balance stay as they were)
  if (t.kind === 'boss' && breakable(t) && !mustBreak(t) && captiveWaits() && Object.values(bossOf(t).attacks).some((A) => A.frees && A.safeBack)) { inp.held.atk = false; return; }
  // a branch skill by its branch's rules (SPEC M3 10.), otherwise now and then a random learned one (BACKLOG 24)
  const sp = stompPick(h) ?? backPick(h); if (sp) { press(sp as Action); return; } // 巡夜者 5 件's stomps (BACKLOG 131), 剑术院 5 件's cut back (BACKLOG 137)
  const wr = windRoll(h); if (wr) { inp.ax = wr; press('roll'); return; } // 发条师 (BACKLOG 208): past a 炮台 running down
  const bk = branchPick(h); if (bk) { press(bk); return; }
  if (random() < bot.skillRate) { const ks = randomSkills(); if (ks.length) press(ks[Math.floor(random() * ks.length)] as Action); }
}

export function setBot(on: boolean, style?: BotStyle): void {
  if (style) bot.style = style;
  bot.on = on; resetWalkBot(); propRules.count = !on || bot.story; shardRules.take = !on || bot.style === 'walk'; // 残光: the walking bot picks one (BACKLOG 157), the fast one leaves them alone
  if (!on) { inp.held.atk = false; inp.held.guard = false; inp.ax = 0; inp.ay = 0; inp.run = false; }
}
