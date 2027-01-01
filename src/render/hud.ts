// HUD drawn at screen resolution on top of the scaled pixel buffer: bars, gold, wave, combo, skill slots, numbers, banners.
import { rideSeat } from './mount';
import { wellHud } from '../logic/well';
import { keptNow } from '../logic/saintGear';
import { diffLabel } from '../logic/difficulty';
import { chainTail, isTied, tieChains } from './chainNum'; import { numShifts, overIcons } from './numSpread'; import { timesOf } from '../logic/numMerge';
import { critLabelDy, numLook, numLookOf, numRise, yields } from './numLook';
import { fill, fmt, TXT } from '../logic/text';
import { DARK_GOLD, TIER_COL, VH, type MobKind } from '../logic/consts'; import { game, W, save } from '../logic/state';
import { traits } from '../logic/heroClass';
import { clamp, fmtTime } from '../logic/util';
import { curEquip, weaponLv } from '../logic/gear';
import { bossOf, lastRoom, roomWaves, rooms } from '../logic/rooms';
import { ui } from '../ui/uiState';
import { cx, S, view } from './screen';
import { $ } from '../ui/dom';
import { learned, lvPass } from '../logic/absorb';
import { barNow } from '../logic/skillbar';
import { fillWords, onPad, slotWord } from '../logic/padKeys';
import type { SkillKey } from '../logic/data';
import type { Hero, Mon, Num } from '../logic/types';
import { yieldAlpha } from '../logic/dropShow';
import { heroLv, maxLv, need, skillLv } from '../logic/level';
import { heroName } from '../logic/story';
import { barName, branchData, branchName, skillSpec } from '../logic/branch';
import { cutFlash } from '../logic/boonGun';
import { drawCircleHud, drawPossessHud } from './rune';
import { castable } from '../logic/possess';
import { drawChainHud } from './saint';
import { chainStacks, heroWeapon, weaponSpec } from '../logic/saint';
import { drawBuffHud, drawFrenzyHud } from './blood';
import { frenzyStacks } from '../logic/frenzy';
import { circles } from '../logic/rune';
import { possessBuffs } from '../logic/possess';
import { drawTombHud } from './runeGear'; import { drawEyedHud } from './eyed';
import { nextSnap } from '../logic/nest'; import { awakeCell, drawAwakeHud } from './awake'; import { cutArrow } from './cutArrow';
import { heldSlots } from '../logic/pad';
import { cdText } from '../logic/skillKey';
import { choiceRects } from '../logic/padFade';
import { bannerMid, bossWords, comboBox, gearRowX, msgBox, msgMid, underLight, underWords, NUM_R, NUM_Y, WORD_R, WORD_SIZE, WORD_Y, type Box } from '../logic/hudDodge';
import { hpCost, mpCost } from '../logic/blood';
import { drawGearRow, gearRowInfo } from './gearHud';
import type { StatusId, StatusRef } from '../logic/statusInfo';
import { drawMagHud } from './gunner'; import { drawBeltHud, drawSmokeHud } from './knives'; import { drawDecoyArrow, drawImprintArrow, drawImprintHud, type Edge } from './imprint'; import { drawDecoyHud } from './shadeArts'; import { drawVialsHud } from './venomFx'; import { drawPreyHud, drawQuiverHud } from './huntFx'; import { drawFireHud } from './hunterArts';
import { drawGiftHud } from './gift'; import { drawHolyHud } from './holy'; import { drawHaloHud, drawWardHud } from './holyGround'; import { drawBoxHud } from './sins'; import { nightOn, wholeCd } from '../logic/night'; import { drawPetHud } from './pet'; import { drawCrystalHud, freeMark } from './mage'; import { sandRing, watchDial } from './chronoGear'; import { undoLeft } from '../logic/turnBack';
import { drawHeld, drawSpiritsHud } from './summonOutfit';
import { heldShare, mpCap } from '../logic/bond';
import { drawDyeHud } from './elementOutfit';
import { drawDriftHud, drawChronoHud } from './chronoOutfit';
import { bookRows } from './bookRows';
import { allBooks, ledgerNow } from '../logic/ledger'; import { stillNow } from '../logic/still';
import { flyLift } from '../logic/fx';
import { crystalFree } from '../logic/crystal';
import { keptForLoad } from '../logic/gunner';
import { quickFor as quickGun } from '../logic/chamber';
import { cycleFor } from '../logic/orbs';
import { dyeNow } from '../logic/reaction';
import { drawOrbsHud } from './orbs';
import { againShare } from '../logic/cannonGear'; import { callShare } from '../logic/knifeSets'; import { seamShare } from '../logic/setMoves';
import { drawHeatHud } from './heat';
import { ammoName } from '../logic/ammo';
import { drawMachinesHud } from './machines'; import { drawFace, FACE } from './faces';
import { drawLampRow } from './tide';
import { lampNow } from '../logic/tide';
import { drawBoonRow, drawShatterCell } from './boons';
import { boonMv } from '../logic/boonMoves';
import { floorLine } from './wellBG';
import { drawWellLine, type WellWord } from './digFx';

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
/** Outlined text at logical coordinates. */
export function T(txt: string, x: number, y: number, size: number, col: string, align?: CanvasTextAlign, weight?: number, edge = 'rgba(8,5,12,.92)'): void {
  const fs = Math.max(9, Math.round(size * S)); cx.font = (weight || 700) + ' ' + fs + 'px ' + FONT; cx.textAlign = align || 'left'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'; cx.lineWidth = Math.max(2, fs * 0.2); cx.strokeStyle = edge; cx.strokeText(txt, x * S, y * S); cx.fillStyle = col; cx.fillText(txt, x * S, y * S);
}
/** How wide T draws `txt` at `size`, logical px. */
export function textWidth(txt: string, size: number, weight = 700): number { cx.font = weight + ' ' + Math.max(9, Math.round(size * S)) + 'px ' + FONT; return cx.measureText(txt).width / S; }
/** Filled rectangle at logical coordinates. */
export function R(x: number, y: number, w: number, h: number, c: string): void { cx.fillStyle = c; cx.fillRect(x * S, y * S, w * S, h * S); }
/** Status `id` is drawn in this box (logical px): the mouse over it shows what it is (BACKLOG 236, logic/statusInfo.ts). */
export function mark(id: StatusId, x: number, y: number, w: number, h: number, who?: string): void {
  hudInfo.states.push({ id, ...(who ? { who } : {}), x: view.left + x * view.css, y: view.topPx + y * view.css, w: w * view.css, h: h * view.css });
}
function bar(x: number, y: number, w: number, h: number, k: number, c1: string, c2: string): void { R(x - 1, y - 1, w + 2, h + 2, '#0b0810'); R(x, y, w, h, '#2a2133'); const kk = clamp(k, 0, 1); R(x, y, w * kk, h, c1); R(x, y, w * kk, Math.max(1, h * 0.4), c2); }

/** The line under the weapon's name: the floor, the room and the clock, the difficulty. */
const roomLine = (): string => (game.well ? wellHud(game.well) + ' ' : '') + fmt(TXT.hudRoom, { room: game.room + 1, rooms: rooms().length, time: fmtTime(game.stats.t) }) + (diffLabel() ? fill(TXT.hudDiff, { 难度: diffLabel() }) : '');
export function drawHUD(): void {
  const hero = W.hero, D = W.D; hudInfo.states = [];
  if (!hero) return;
  drawFace(cx, 'hero', 4 * S, 4 * S, FACE * S); // 对话头像 (BACKLOG 182)
  const nm = heroName(); T(nm, 30, 9, 6.5, '#efe6d8', 'left', 800);
  // Lv next to the name (BACKLOG 61), then the branch (BACKLOG 44; 剑士 before changing class)
  let nx = 30 + cx.measureText(nm).width / S + 4; const lvT = fill(TXT.level.lv, { 等级: heroLv() }); T(lvT, nx, 9, 5.5, STAR_GOLD, 'left', 800);
  nx += cx.measureText(lvT).width / S + 4; T(branchName(), nx, 9, 5, '#cbbfd6', 'left', 700);
  bar(30, 14, 112, 6, hero.hp / hero.maxHp, '#d83a3a', '#ff8a7a'); T(Math.ceil(hero.hp) + ' / ' + hero.maxHp, 145, 17, 5, '#ffd6d0', 'left', 700);
  bar(30, 22, 112, 3, hero.mp / hero.maxMp, '#3a6ad8', '#9cc2ff'); drawHeld(30, 22, 112, 3); if (heldShare()) mark('held', 142 - 112 * heldShare(), 22, 112 * heldShare(), 3); /* BACKLOG 272 */ T(Math.floor(hero.mp) + ' / ' + mpCap(hero), 145, 23.5, 5, '#cfe0ff', 'left', 700);
  expBar(30, 26.5, 112);
  if (branchData()?.core?.rage) mark('rage', 29, 13, 160, 8); // 血怒 goes by this bar: 血刃 has no mark of its own (docs/ART.md 分支的 HUD)
  hudInfo.bars = { x: view.left + 29 * view.css, y: view.topPx + 13 * view.css, w: 160 * view.css, h: 17 * view.css };
  // 灵阵师: one ring per circle on the ground (BACKLOG 47), ×N after six of them (BACKLOG 81)
  const rings = drawCircleHud(114, 33); if (rings.more) T(fmt(TXT.hudCount, { count: rings.more }), rings.x, 35, 5, '#bcd7ff', 'left', 800);
  if (circles.length && save.branch === 'rune') mark('circles', 110, 29.5, rings.x - 110 + (rings.more ? 12 : 3), 8);
  // 剑圣: one sword per 连斩心得 stack (BACKLOG 48), ×N after six of them (BACKLOG 81)
  const swords = drawChainHud(112, 35.5); if (swords.more) T(fmt(TXT.hudCount, { count: swords.more }), swords.x, 35.5, 5, '#fff6d8', 'left', 800);
  if (chainStacks()) mark('chain', 110, 30, swords.x - 110 + (swords.more ? 12 : 1), 9);
  // the weapon in hand, left of the swords (BACKLOG 92); 白冠 3 件 (BACKLOG 137, docs/ART.md): the one put away after it, a size smaller, fading
  const wp = heroWeapon(), kp = keptNow();
  if (wp) {
    let wx = 109;
    if (kp) { const kn = weaponSpec(kp.w)?.name ?? ''; cx.globalAlpha = clamp(kp.left / 1, 0.35, 1) * 0.8; T(kn, wx, 35.8, 4, '#cbbfd6', 'right', 700); cx.globalAlpha = 1; wx -= cx.measureText(kn).width / S + 2; }
    T(weaponSpec(wp)?.name ?? '', wx, 35.5, 5, '#fff6d8', 'right', 800); const wl = wx - cx.measureText(weaponSpec(wp)?.name ?? '').width / S - 1; mark('weapon', wl, 30, 109.5 - wl, 9);
  }
  // the hero's buffs (BACKLOG 88, docs/ART.md 主角身上的增益): right of the rings and swords
  // 暴走 first (BACKLOG 90), then 夺血's strength, then 降灵 (BACKLOG 91); each icon with its whole seconds after it
  let bx = Math.max(rings.x + (rings.more ? 14 : 0), swords.x + (swords.more ? 14 : 0)) + 6;
  // 枪手 (BACKLOG 202, docs/ART.md 弹巢): the ring of six, left of the buffs and of the gear row under them (it starts at 112)
  hudInfo.mag = drawMagHud(104, 36); if (hudInfo.mag) mark('mag', 98, 30, hudInfo.mag.n > 6 ? 25 : 12, 12);
  hudInfo.crystal = drawCrystalHud(104, 36); if (hudInfo.crystal) mark('crystal', 98, 29, 12, 13); // 魔法师 (BACKLOG 247, docs/ART.md 水晶): in the same place
  hudInfo.gift = nightOn() ? null /* no shield */ : drawGiftHud(104, 36); if (hudInfo.gift) mark('gift', 97.5, 29.5, 13, 13); const hy = hudInfo.holy = drawHolyHud(114, 30.5); if (hy) { mark('holy', 113, 27, hy.end - 113, 14.5); bx = Math.max(bx, hy.end + 8); } /* 圣骑士 (BACKLOG 321, docs/ART.md 圣能) */ const rb = hudInfo.box = drawBoxHud(114.5, 29); if (rb) { if (rb.left !== null) { const t = String(rb.left); T(t, rb.end + 1, 35.8, 5, '#efe6d8', 'left', 800); rb.end += 1 + cx.measureText(t).width / S; } /* 夜罚者: s yet */ mark('reliquary', 113, 27.5, rb.end - 112, 15.5); bx = Math.max(bx, rb.end + 8); } /* 惩戒骑士 (BACKLOG 322, docs/ART.md 罪匣) */ const dr = hudInfo.pet = drawPetHud(113.5, 29.5); if (dr) { mark('pet', 113, 29, 14, 14); bx = Math.max(bx, dr.end + 8); } /* 龙骑士 (BACKLOG 324, docs/ART.md 龙的小像) */ // 骑士 (BACKLOG 316, docs/ART.md 盾（M11，骑士）): there too
  const qv = drawQuiverHud(99.5, 36.5); hudInfo.belt = qv ?? drawBeltHud(99.5, 35.5); if (hudInfo.belt) { mark('knives', 97.5, 30, 18, 12); bx = Math.max(bx, 121); } const py = hudInfo.prey = drawPreyHud(122.5, 31); if (py) { let end = py.end; if (py.traps > py.shown) { const t = fmt(TXT.hudCount, { count: py.traps }); T(t, end, 35.5, 5, '#efe6d8', 'left', 800); end += cx.measureText(t).width / S + 1; } mark('prey', 121, 30, end - 121, 11); bx = Math.max(bx, end + 5); } const fh = drawFireHud(Math.max(bx, 122.5), 31); if (fh !== null) { mark('campfire', fh - 10, 30, 11, 11); bx = fh + 5; } /* 营火 (BACKLOG 296) */ /* 猎人 (BACKLOG 289, docs/ART.md 猎物和陷阱) */ /* 刺客 (BACKLOG 282, docs/ART.md 腰带): there too */ hudInfo.imprint = drawImprintHud(122.5, 35); if (hudInfo.imprint) { mark('imprint', 117, 29.5, 11, 11); bx = Math.max(bx, 134); const under = ui.touchMode ? null : barBox(); hudInfo.imprintAt = drawImprintArrow(game.camX + view.x0, view.w, view.top, under); hudInfo.decoyAt = drawDecoyArrow(game.camX + view.x0, view.w, view.top, under); } if (drawDecoyHud(135.5, 35)) { mark('decoy', 130, 29.5, 11, 11); bx = Math.max(bx, 147); } /* 影分身 (BACKLOG 294) */ hudInfo.vials = drawVialsHud(123, 30.5); if (hudInfo.vials) { mark('venom', 122, 29.5, hudInfo.vials.end - 122, 12); bx = Math.max(bx, hudInfo.vials.end + 7); } /* 毒牙 (BACKLOG 288, docs/ART.md 药瓶) */ // 影舞者 (BACKLOG 287, docs/ART.md 影印)
  const orbs = drawOrbsHud(116, 35.5, (t, x, y) => { T(t, x, y, 5, '#efe6d8', 'left', 800); return cx.measureText(t).width / S; }); /* 法球 (BACKLOG 262) in its place */ hudInfo.dye = orbs === null ? drawDyeHud(117, 35.5) : { mark: dyeNow()?.mark ?? null, end: orbs }; if (hudInfo.dye) { mark('dye', 112, 30, hudInfo.dye.end - 111, 10); bx = Math.max(bx, hudInfo.dye.end + 3); } // 元素师 (BACKLOG 252, docs/ART.md 飞弹的颜色)
  const ch = hudInfo.chrono = drawChronoHud(118, 35.5); if (ch) { const both = ch.book && ch.waits > 0; if (ch.waits) mark('past', 112, 30, both ? 6 : 12, 11); if (ch.book) mark('ledger', both ? 118 : 112, 30, both ? 6 : 12, 11); bx = Math.max(bx, ch.end + 5); } // 奇术师 (BACKLOG 254, docs/ART.md 旧我和账)
  const sh = hudInfo.spirits = drawSpiritsHud(113, 31); // 召唤师 (BACKLOG 253, docs/ART.md 精灵): how many past six
  if (sh) { let end = sh.end; if (sh.n > sh.shown) { const t = fmt(TXT.hudCount, { count: sh.n }); T(t, end + 0.5, 35.5, 5, '#efe6d8', 'left', 800); end += cx.measureText(t).width / S + 1; } mark('spirits', 112, 30, end - 112, 10); bx = Math.max(bx, end + 6); }
  // 双枪客 (BACKLOG 209, docs/ART.md 手里的子弹): the kind loaded, after the two rings
  hudInfo.ammo = ammoName(); if (hudInfo.ammo) { T(hudInfo.ammo, 126, 35.8, 5, '#efe6d8', 'left', 800); const w = cx.measureText(hudInfo.ammo).width / S; bx = Math.max(bx, 128 + w); mark('ammo', 125, 30, w + 2, 9); }
  // 重炮手 (BACKLOG 207, docs/ART.md 热量条): right of it, the buffs after it
  hudInfo.heat = drawHeatHud(113, 34); if (hudInfo.heat) { mark('heat', 112, 30, 36, 9); bx = Math.max(bx, 152); if (hudInfo.heat.locked || hudInfo.heat.red) T(hudInfo.heat.red ? TXT.hudRed : TXT.hudLocked, 130, 36, 4.5, hudInfo.heat.red ? '#fffbe8' : '#efe6d8', 'center', 800); }
  // 发条师 (BACKLOG 208, docs/ART.md 机械的小图标): there too, one for each machine out, past six their number
  const mh = hudInfo.machines = drawMachinesHud(112, 29.5); if (mh) { bx = Math.max(bx, mh.end + 2); let end = mh.end; if (mh.n > mh.shown) { const t = fmt(TXT.hudCount, { count: mh.n }); T(t, mh.end + 0.5, 34, 5, '#efe6d8', 'left', 800); bx += cx.measureText(t).width / S + 1; end = bx - 1; } mark('machines', 111, 29, end - 111, 10); }
  // the 觉醒 icon leftmost, a size bigger (BACKLOG 113)
  if (mh || hudInfo.dye || hudInfo.ammo.includes('+')) bx += 5; const aw = drawAwakeHud(bx + 1, 34); // (clear of the machines' row and its count, BACKLOG 219; of the two names, BACKLOG 220; of the orbs, 262)
  if (aw !== null) { const txt = String(aw); bx += 1; T(txt, bx + 6, 34.5, 5, '#efe6d8', 'left', 800); const w = 11 + cx.measureText(txt).width / S; mark('awake', bx - 5, 29, w, 10); bx += w + 3; }
  // 守墓人 5 件 (BACKLOG 136): one 降灵 icon a kind on
  const icons: [StatusId, (x: number, y: number) => number | null][] = [['ward', drawWardHud], ['halo', drawHaloHud] /* BACKLOG 330 */, ['smoke', drawSmokeHud], ['drift', drawDriftHud], ['frenzy', drawFrenzyHud], ['drain', drawBuffHud], ...possessBuffs().map((b): [StatusId, (x: number, y: number) => number | null] => [b.kind, (x, y) => drawPossessHud(x, y, b)])];
  for (const [id, icon] of icons) {
    const bs = icon(bx, 34), x0 = bx - 4.5; if (bs === null) continue;
    // 血誓部 3 件 (BACKLOG 135, docs/ART.md): 暴走's layers in small blood-red "×N" right of the maw, the seconds after it
    const n = icon === drawFrenzyHud ? frenzyStacks() : 0;
    if (n > 1) { const lt = fmt(TXT.hudCount, { count: n }); T(lt, bx + 5, 34.5, 4.5, '#e04a52', 'left', 800); bx += cx.measureText(lt).width / S + 1; }
    const txt = String(bs); T(txt, bx + 5, 34.5, 5, '#efe6d8', 'left', 800); bx += 9 + cx.measureText(txt).width / S + 3; mark(id, x0, 29.5, bx - 2 - x0, 9);
  }
  // 剑冢 3 件 (BACKLOG 136, docs/ART.md): a soul flame with its stacks in small ghost-blue "×N" (no seconds: they wait for a sword skill)
  const tn = drawTombHud(bx, 34); if (tn !== null) { const t = fmt(TXT.hudCount, { count: tn }); T(t, bx + 5, 34.5, 5, '#bcd7ff', 'left', 800); const w = cx.measureText(t).width / S; mark('tomb', bx - 4.5, 29.5, 10.5 + w, 9); bx += 12 + w; } /* 被看准 (BACKLOG 312, docs/ART.md), the last of them: */ const ey = drawEyedHud(bx + 1, 34); if (ey !== null) { T(ey, bx + 7, 34.5, 5, '#5fd0e0', 'left', 800); mark('eyed', bx - 4.5, 29, 13.5 + cx.measureText(ey).width / S, 10); }
  const eq = curEquip();
  // 天洞's light coming down on these rows: they step back (BACKLOG 183b); a portrait view has them on the strip over the picture
  const off = game.camX + view.x0, beam = view.top ? null : choiceRects()[0], roomT = roomLine(), named = '+' + weaponLv() + ' ' + eq.name;
  const back = underLight(beam ? { x0: beam.x0 - off, x1: beam.x1 - off } : null, 7 + Math.max(textWidth(named, 5.5, 800), textWidth(roomT, 5)));
  cx.globalAlpha = hudInfo.rows = back; T(fmt(TXT.hudGold, { gold: save.gold }), 7, 34, 5.5, '#ffd23f', 'left', 800);
  T(named, 7, 42, 5.5, TIER_COL[eq.tier] || '#ffffff', 'left', 800);
  // BACKLOG 141 (docs/ART.md 战斗里的装备一排): under the buffs, clear of the weapon's name on its left
  const wn = cx.measureText(named).width / S; let rn = 0;
  if (!game.gate && !game.dojo && !game.train && !game.yard && !game.lake) { T(roomT, 7, 50, 5, '#cbbfd6', 'left', 700); rn = cx.measureText(roomT).width / S; hudInfo.roomLine = { x: view.left + 7 * view.css, y: view.topPx + 47 * view.css, w: rn * view.css, h: 6 * view.css }; } // and of the room line under it (BACKLOG 160)
  cx.globalAlpha = 1;
  const row = (hudInfo.belt?.n ?? 0) > 6 ? 42 : (hudInfo.mag?.n ?? 0) > 6 ? 41 : 39; // clear of 双枪客's second 弹巢 (BACKLOG 224), of a 猎人's quiver (303)
  drawBoonRow(drawGearRow(gearRowX(wn, rn), row) + 2, row - 1); for (const c of gearRowInfo.cells) hudInfo.states.push({ id: W.D.sets[c.id]?.kind ?? 'epic', x: c.x, y: c.y, w: c.w, h: c.h }); // 残光's marks right of it (BACKLOG 152)
  hudInfo.wellLine = game.well ? drawWellLine(7, 58) : []; // 捞星: 夜雾 {秒} and the bag (BACKLOG 155); 探底: 最深 {层数} (156)
  let f = game.boss && !game.boss.remove ? game.boss : game.focus; if (f && (f.remove || f.end === 'lit' || f.end === 'leave' || f.end === 'choice')) f = null; // (你的影子 kneeling: nothing left to count, BACKLOG 166b)
  hudInfo.bossBar = null;
  if (f) {
    // portrait: the bar sits centred at the top of the world, under the hero panel strip
    const bw = 170, bx = view.top ? (view.w - bw) / 2 : 182, by = view.top + (view.top ? 4 : 8);
    hudInfo.bossBar = { x: view.left + (bx - 1) * view.css, y: view.topPx + (by - 1) * view.css, w: (bw + 2) * view.css, h: 9 * view.css };
    if (f.kind === 'boss') {
      const bars = Math.max(1, (bossOf(f).bars | 0) || 1), per = f.maxHp / bars, rem = Math.max(0, f.hp), layer = Math.max(0, Math.ceil(rem / per)), k = layer ? (rem - (layer - 1) * per) / per : 0;
      const cols = ['#4caf50', '#3a8dde', '#9b5de5', '#f0a030', '#d83a3a'], c = cols[(layer + cols.length - 1) % cols.length], under = layer > 1 ? cols[(layer + cols.length - 2) % cols.length] : '#2a2133';
      R(bx - 1, by - 1, bw + 2, 9, '#0b0810'); R(bx, by, bw, 7, under); R(bx, by, bw * k, 7, c); R(bx, by, bw * k, 2, 'rgba(255,255,255,.35)');
      T(fill(TXT.level.bar, { 等级: f.lv, 名字: bossOf(f).name }), bx + 3, by + 3.5, 5.5, '#ffffff', 'left', 800); T('×' + layer, bx + bw - 3, by + 3.5, 6, '#ffd23f', 'right', 900);
      drawLampRow(f, bx, by + 11); // 举灯的人 (BACKLOG 166)
    } else { bar(bx, by, bw, 6, f.hp / f.maxHp, '#d83a3a', '#ff8a7a'); T(f.kind === 'post' ? TXT.dojo.post : fill(TXT.level.bar, { 等级: f.lv, 名字: D.monsters[f.kind as MobKind].name }), bx + 3, by + 3, 5, '#ffffff', 'left', 800); }
  }
  const combo = game.combo > 1 && !(game.well && (game.well.sink > 0 || game.well.engulf > 0)); // put away while the cage sinks and the 夜雾's show plays (BACKLOG 159)
  hudInfo.combo = combo ? comboBox(view.w, view.top, game.combo) : null; // a speech bubble moves down off it (render/bubble.ts, BACKLOG 143)
  if (combo) { const p = 1 + game.comboPop * 0.4; T(String(game.combo), view.w - NUM_R, view.top + NUM_Y, 16 * p, '#ffd23f', 'right', 900); T(TXT.hudCombo, view.w - WORD_R, view.top + WORD_Y, WORD_SIZE, '#ffb347', 'right', 800); }
  if (ui.touchMode) hudInfo.keyRects = {};
  else {
    hudInfo.lvKeys = []; hudInfo.keys = {}; hudInfo.keyRects = {};
    drawSkillBar(hero);
    hudInfo.hint = game.stats.t < 25 && !lampNow(3); // gives its place up to whose lamp it is and their line (BACKLOG 166)
    if (hudInfo.hint) T(hudInfo.hintText = fillWords(onPad() ? TXT.pad.hud : TXT.hudKeys), 7, view.top + VH - 8, 5, 'rgba(239,230,216,.78)', 'left', 700); // bottom left, clear of the skill bar (BACKLOG 83)
  }
}

/** Skill bar cells (docs/ART.md 技能栏): 20 px squares, Ctrl and Alt half as wide again, 2 px apart, 4 px off the bottom-right corner. */
const CELL = 20, WIDE = 30, GAP = 2, EDGE = 4;
const cellW = (i: number): number => (i >= 12 ? WIDE : CELL);

/** The desktop skill bar's left edge and top in view px (the 训练场's skill card keeps clear of it, M4). */
export function barBox(): { left: number; top: number } {
  const B = W.D.skillbar, rowW = (r: number[]) => r.reduce((w, i) => w + cellW(i), 0) + GAP * (r.length - 1);
  return { left: view.w - EDGE - Math.max(...B.rows.map(rowW)), top: view.top + VH - EDGE - CELL - (B.rows.length - 1) * (CELL + GAP) };
}

/**
 * The desktop skill bar (BACKLOG 83, docs/ART.md 技能栏): two rows of 7 at the bottom right (top Q W E R T Y Alt, bottom
 * A S D F G H Ctrl). A cell shows its key top left, the skill's bar name (`barName`: `abbr`, else the first two characters) in the middle, the cost
 * bottom left and the cooldown seconds bottom right under a night-blue cover; an empty cell is only a frame; below the
 * skill's level it is dimmed with Lv in the corner.
 */
function drawSkillBar(hero: Hero): void {
  const B = W.D.skillbar, bar = barNow(), rowW = (r: number[]) => r.reduce((w, i) => w + cellW(i), 0) + GAP * (r.length - 1);
  B.rows.forEach((row, ri) => {
    let x = view.w - EDGE - rowW(row);
    const y = view.top + VH - EDGE - CELL - (B.rows.length - 1 - ri) * (CELL + GAP);
    for (const i of row) { const lit = heldSlots.now?.includes(i); cx.globalAlpha = heldSlots.now && !lit ? 0.5 : 1; skillCell(hero, i, bar[i] ?? null, x, y, !!lit); x += cellW(i) + GAP; }
  });
  cx.globalAlpha = 1;
}

function skillCell(hero: Hero, i: number, k: SkillKey | null, x: number, y: number, lit = false): void {
  const w = cellW(i), sk = k && learned(k) ? skillSpec(k) : undefined, label = hudInfo.slotKeys[i] = slotWord(i);
  R(x, y, w, CELL, lit ? LIT_BG : 'rgba(14,16,36,.86)');
  if (!k || !sk) { frame(x, y, w, lit ? IVORY : '#3a3344', lit); return; }
  // 降灵 with no circle out (BACKLOG 91) is dimmed like a skill short of MP
  // 觉醒技 in its state (BACKLOG 113): the branch colour for the frame; until released the press is the 解放 (no cost, no
  // cooldown: playtest 113), so none is shown; dimmed once released
  const aw = awakeCell(k), unl = !!aw && !aw.dim;
  const mp = mpCost(k), low = !lvPass(k), idle = traits().idleGrey && !unl && !low && hero.mp >= mp && !castable(k), /* MP enough, nothing to use it on now (齐射 with no machine out, BACKLOG 227): greyed, not red; the 剑士's as they were */ lack = !unl && (low || (hero.mp < mp && !undoLeft(k) && !callShare(k) && !seamShare(k)) || !castable(k)), ag = againShare(k) || callShare(k) || seamShare(k) /* 巡夜者 5 件 (BACKLOG 291) */ || undoLeft(k) /* 怀表 3 件 (BACKLOG 268) */ || (sk.halt && !stillNow() ? 1 - (ledgerNow()?.k ?? 1) : 0) /* 时停 again settles (BACKLOG 254) */, cd = aw || ag ? 0 : hero.cds[k] || 0; // 血星 (BACKLOG 114): paid in HP in its state
  hudInfo.keyRects[k] = { x: view.left + x * view.css, y: view.topPx + y * view.css, w: w * view.css, h: CELL * view.css }; // the skill info's hover (BACKLOG 77)
  const quick = !cd && quickFor(k) /* a cell still cooling lights when it is ready (BACKLOG 273) */, kept = keptForLoad(k) || (!cd && k === 'detonate' && nextSnap() !== null) /* 瘟疫之潮 is over: this one now (BACKLOG 298) */; // 快枪 waiting for the 装弹 (BACKLOG 213)
  frame(x, y, w, aw ? aw.col : lit || kept || ag || quick ? IVORY : low ? '#3a3344' : idle ? '#4a4a5a' : lack ? '#7a3030' : boonMv.shatter > 0 ? '#e8c872' : '#8a7444', lit || kept || ag > 0 || quick); if (quick) cutArrow(x + w, y + CELL); if (ag) R(x + 1, y + CELL - 2, (w - 2) * ag, 1.2, STAR_GOLD); /* 炮匠's second shell (BACKLOG 221): how long yet */ // 碎星 (BACKLOG 153): the frames light starlight gold for its seconds
  T(label, x + 1.5, y + 3.5, Math.min(3.8, 3.8 * (w - 3) / textWidth(label, 3.8, 900)), lit ? IVORY : low ? '#8f8296' : '#ffb347', 'left', 900);
  T(barName(k), x + w / 2, y + 10, 5.5, lack ? '#8f8296' : '#efe6d8', 'center', 800);
  if (low) { T(fill(TXT.level.lv, { 等级: skillLv(k) }), x + w - 1.5, y + 17, 3.8, '#8f8296', 'right', 800); hudInfo.lvKeys.push(k); return; }
  // the cost bottom left: MP in blue; a skill paid in HP shows the HP it takes in red instead of MP 0, both when it takes both (BACKLOG 76)
  const hp = aw ? 0 : hpCost(hero, k), mpT = aw || ag ? '' : mp || !hp ? String(mp) : '', hpT = hp ? String(hp) : '';
  if (mpT) T(mpT, x + 1.5, y + 17, 3.8, idle ? '#6a7490' : lack ? '#ff7a7a' : '#8ab4ff', 'left', 800);
  if (hpT) T(hpT, mpT ? x + 1.5 + mpT.length * 2.4 + 1.5 : x + 1.5, y + 17, 3.8, HP_RED, 'left', 800);
  const cdT = aw ? aw.left : cdText(cd); hudInfo.keys[k] = { mp: mpT, hp: hpT, hpCol: hpT ? HP_RED : '', cd: cdT };
  // the cooldown: a night-blue cover from the top, the seconds small in the bottom-right corner, clear of the name (Q62)
  if (cd > 0) { const fr = clamp(cd / wholeCd(k, sk.cd), 0, 1); R(x, y, w, CELL * fr, 'rgba(20,30,70,.62)'); drawShatterCell(x, y, w, CELL * fr); T(cdT, x + w - 1.5, y + 17, 4.5, '#ffffff', 'right', 900); }
  else if (aw) T(cdT, x + w - 1.5, y + 17, 4.5, '#ffffff', 'right', 900); // in its state: the seconds left, no cover (BACKLOG 113)
  if (!cd) sandRing(k, x, y, w, CELL); if (crystalFree(k)) freeMark(x + w - 4, y + 4); // 水晶 full: this one is on it (BACKLOG 247)
  if (aw?.dim) R(x, y, w, CELL, 'rgba(8,6,16,.55)');
  const cut = cutFlash(k); if (cut) { cx.globalAlpha *= cut; R(x, y, w, CELL, 'rgba(232,164,104,.55)'); frame(x, y, w, '#fff6d8', true); cx.globalAlpha = lit || !heldSlots.now ? 1 : 0.5; } // 备件 (BACKLOG 227)
}
/** The group of slots held on the gamepad (docs/ART.md 按住 RB、RT、LB、LT). */
/** On the short cooldown if used now: 双弹舱's after a 换弹, 元素轮转's of another colour (BACKLOG 262). */
const quickFor = (k: string): boolean => quickGun(k) || cycleFor(k);
const IVORY = '#efe6d8', LIT_BG = '#2b3258';
const frame = (x: number, y: number, w: number, col: string, thick = false): void => { cx.strokeStyle = col; cx.lineWidth = Math.max(1, S * 0.5) * (thick ? 2 : 1); cx.strokeRect(x * S, y * S, w * S, CELL * S); };

/** HP costs on the skill keys (BACKLOG 76); the touch buttons use the same red in index.html. */
const HP_RED = '#ff5a5a';
/** Star gold: the hero's colour (docs/ART.md 经验条, 升级). */
const STAR_GOLD = '#ffd36b';
/**
 * The EXP bar (BACKLOG 61, docs/ART.md 经验条): 2 px under the HP and MP bars, deep indigo, filled in star gold; it flashes
 * once when it fills (a level up); at the level cap it shows full.
 */
function expBar(x: number, y: number, w: number): void {
  const lv = heroLv(), k = lv >= maxLv() ? 1 : clamp(save.exp / need(lv), 0, 1);
  if (lv !== hudInfo.expLv) { if (hudInfo.expLv) hudInfo.expFlash = game.time; hudInfo.expLv = lv; }
  const fl = clamp(1 - (game.time - hudInfo.expFlash) / 0.4, 0, 1);
  R(x - 0.5, y - 0.5, w + 1, 3, '#0b0810'); R(x, y, w, 2, '#232a4a'); R(x, y, w * k, 2, STAR_GOLD);
  if (fl > 0) { cx.globalAlpha = fl; R(x, y, w, 2, '#fff6d8'); cx.globalAlpha = 1; }
  hudInfo.exp = k;
}

/** Over whoever is in a book, its sum so far, larger the more there is, up to half as large again (BACKLOG 254, docs/ART.md 时停). */
function drawBooks(): void {
  const l = allBooks().filter((b) => b.sum > 0).map((b) => {
    const k = 1 + 0.5 * clamp(b.sum / Math.max(1, b.m.kind === 'post' || b.m.kind === 'boss' ? b.m.maxHp * 0.1 : b.m.maxHp), 0, 1), v = String(Math.round(b.sum));
    return { b, t: TXT.hudBook + ' ' + v, size: 8 * k * (game.atime - b.at < 0.08 ? 1.2 : 1), w: 8 * k * (1.4 + v.length * 0.62), x: clamp(b.m.x - game.camX - view.x0, 24, view.w - 24), y: view.top + b.m.y - b.m.z - flyLift(b.m) - b.m.h - 14 };
  }), h = W.hero, ys = bookRows(l, h && !h.dead ? { x: h.x - game.camX - view.x0, y: view.top + h.y - h.z } : null);
  l.forEach(({ b, t, size, w, x }, i) => { T(t, x, ys[i], size, '#cdb5ff', 'center', 900, '#231540'); if (Number.isFinite(b.of)) watchDial(x - w / 2 - 5, ys[i], 1 - b.left / b.of); }); // 怀表 2 件 (BACKLOG 268)
}
export function drawNums(): void {
  drawBooks(); tieChains(W.nums);
  const moved = numShifts(); // side by side they would read as one (BACKLOG 249b)
  // merged numbers (BACKLOG 126) last, over the single hits that pop around them
  for (const n of [...W.nums.filter((x) => (x.n ?? 1) < 2), ...W.nums.filter((x) => (x.n ?? 1) >= 2)]) {
    if (isTied(n) || (n.kind === 'brk' && (n.ref as Mon | undefined)?.kind === 'boss' && (n.ref as Mon).dead) /* felled meanwhile: "被击败" has that place (BACKLOG 313b) */) continue; // drawn with the number it belongs to (BACKLOG 306b)
    // colour, size, mark, outline and how long it lasts by kind: one function (render/numLook.ts, BACKLOG 68, 69)
    const L = numLookOf(n), life = L.life ?? 0.95, a = (1 - clamp((n.t - (life - 0.4)) / 0.4, 0, 1)) * yieldOf(n); if (a <= 0) continue;
    // it pops when it comes up, and again each time a hit merges into it (BACKLOG 126)
    const size = L.size * (n.t - (n.pop ?? 0) < 0.08 ? 1.35 : 1), yy = view.top + n.y - n.z - (n.ref === W.hero && W.hero ? rideSeat(W.hero) || 0 : 0) - 8 - numRise(n) - overIcons(n) - (moved.get(n)?.up ?? 0), x0 = n.x - game.camX - view.x0 + (L.dx ?? 0) + (moved.get(n)?.side ?? 0);
    const half = n.kind === 'copy' ? n.v.length * L.size / 2 + 4 : 0, xx = half ? clamp(x0, half, view.w - half) : x0; // 你的影子's skill name stays on screen when it is off it (playtest 165)
    cx.globalAlpha = yields(n) || n.kind === 'hurt' || n.kind === 'cost' ? a * underWords(yy, size, view.top) : a; // the boss's big words (BACKLOG 182)
    if (L.shade) T(n.v, xx + 1, yy + 1, size, L.shade, 'center', 900, 'rgba(0,0,0,0)');
    T(n.v, xx, yy, size, n.col ?? L.col, 'center', 900, L.edge);
    // 合并的数字 (BACKLOG 126, docs/ART.md): "×{次数}" right of it, one size smaller, the same colour
    const times = timesOf(n) ? fill(TXT.hudTimes, { 次数: n.n! }) : chainTail(n); if (times) { const w = cx.measureText(n.v).width / S; T(times, xx + w / 2 + 1, yy + 1, size * 0.75, timesOf(n) ? n.col ?? L.col : numLook('chain').col, 'left', 900, L.edge); }
    if (L.mark === 'diamond') { const w = cx.measureText(n.v).width / S; diamond(xx - w / 2 - 4, yy); } if (L.mark === 'links') { const w = cx.measureText(n.v).width / S; for (const [o, c] of [[0.8, '#0b0d18'], [0, L.col]] as const) for (const u of [-8, -5]) { R(xx - w / 2 + u - o, yy - 1.5 - o, 4 + 2 * o, 3 + 2 * o, c); if (!o) R(xx - w / 2 + u + 1, yy - 0.5, 2, 1, '#0b0d18'); } }
    if (L.gash) { const w = cx.measureText(n.v).width / S; gashMark(xx - w / 2 - 2, yy, L.gash); } else if (n.back) { const w = cx.measureText(n.v).width / S; gashMark(xx - w / 2 - 4, yy, 7, '#d79ac8'); } // 背刺 (BACKLOG 287) // 破绽's 重创 (BACKLOG 145)
    if (n.kind === 'crit' && n.t < 0.5) T(TXT.hudCrit, xx, yy + critLabelDy(n, size), 6, '#ffd9a0', 'center', 800);
  }
  cx.globalAlpha = 1;
}

/**
 * The slanted white-gold gash left of a 重创's number (docs/ART.md 伤害数字 重创), `len` px long, its top right end at the
 * number's left edge `x` (logical px) and a little above its middle `y`: a 2 px stroke in 星光白金 over a dark edge.
 */
function gashMark(x: number, y: number, len: number, col = '#fff6d8'): void {
  const d = len / Math.SQRT2, x0 = x - d, y0 = y + d / 2, x1 = x, y1 = y - d / 2;
  cx.lineCap = 'round';
  for (const [w, c] of [[3.2, 'rgba(8,5,12,.92)'], [1.6, col]] as const) { cx.lineWidth = w * S; cx.strokeStyle = c; cx.beginPath(); cx.moveTo(x0 * S, y0 * S); cx.lineTo(x1 * S, y1 * S); cx.stroke(); }
}

/** SPEC M5.5 1b: the numbers that yield (render/numLook.ts) step back while a 史诗's slow-down runs (logic/dropShow.ts yieldAlpha); the rest as they are. */
const yieldOf = (n: Num): number => (yields(n) ? yieldAlpha() : 1);

/** The 5×5 starlight-gold diamond (3×3 was a plus: +69 read as a heal, BACKLOG 229) left of a 百分比掉血 number (docs/ART.md), centred on (x, y). */
function diamond(x: number, y: number): void { for (let i = -2; i <= 2; i++) { const w = 5 - 2 * Math.abs(i); R(x - w / 2, y + i - 0.5, w, 1, STAR_GOLD); } }

export function drawBanner(): void {
  hudInfo.banner = null;
  if (game.banner) {
    // a quarter of the way down the scene in every view, clear of "打断！" on the boss (BACKLOG 143, logic/hudDodge.ts)
    const b = game.banner, a = b.t < 0.2 ? b.t / 0.2 : b.t > 1.7 ? 1 - (b.t - 1.7) / 0.5 : 1, sc = b.t < 0.2 ? 1.3 - b.t * 1.5 : 1, by = bannerMid(view.top);
    cx.globalAlpha = clamp(a, 0, 1) * yieldAlpha(); T(b.text, view.w / 2, by, 16 * sc, '#ffdcae', 'center', 900); if (floorLine(b.text)) R(view.w / 2 - 36, by + 8, 72, 0.6, '#5fd0e0'); cx.globalAlpha = 1; // steps back for a 史诗 (SPEC M5.5 1b)
    hudInfo.banner = { y: view.topPx + (by - 11) * view.css, h: 22 * view.css };
  }
  if (bossWords()) { hudInfo.msgLow = null; return; } // the pickup lines wait for the boss's words to go (BACKLOG 182)
  const n = game.msgs.length, my = msgMid(view.top); hudInfo.msgLow = n ? view.topPx + (my + (n - 1) * 11 + 4) * view.css : null;
  game.msgs.forEach((m, i) => { cx.globalAlpha = clamp(m.t > 2.6 ? 1 - (m.t - 2.6) / 0.6 : 1, 0, 1); T(m.text, view.w / 2, my + i * 11, 7, m.col, 'center', 800); });
  cx.globalAlpha = 1;
  // the hint shows only when the door takes the hero: not while a star core is still to be absorbed (logic/flow.ts)
  // not in a room with no waves (审判庭地牢's 礼拜堂, BACKLOG 111: nothing on screen hints at anything there)
  if (game.doorOpen && game.mode === 'play' && !game.absorb && !game.lake && roomWaves().length) { cx.globalAlpha = 0.55 + 0.45 * Math.sin(game.time * 5); T(lastRoom() ? TXT.hudDoor : TXT.hudDoorNext, view.w - 110, view.top + 150, 8, '#ffdcae', 'center', 800); cx.globalAlpha = 1; }
}

/** The pickup lines as drawn, logical px; null with none up or while the boss's big words are. */
export function msgRect(): Box | null {
  const m = bossWords() ? [] : game.msgs; return m.length ? msgBox(view.w, view.top, m.length, Math.max(...m.map((x) => textWidth(x.text, 7, 800)))) : null;
}
/** A box in CSS px as one in logical px of the screen canvas. */
export const toView = (b: Box): Box => ({ x: (b.x - view.left) / view.css, y: (b.y - view.topPx) / view.css, w: b.w / view.css, h: b.h / view.css });

/** Last boss pointer drawn (view coordinates, dir 'l' | 'r' | 'd'), for tests; null when none. */
export const hudInfo = {
  /** The 枪手's 弹巢 as last drawn: dots lit of how many; null for other classes (BACKLOG 202). */
  /** the three candles as last drawn (BACKLOG 321) */ holy: null as { n: number; end: number } | null, /** the 罪匣 (BACKLOG 322) */ box: null as ReturnType<typeof drawBoxHud>, /** 火花 (BACKLOG 324) */ pet: null as ReturnType<typeof drawPetHud>, mag: null as { lit: number; n: number } | null, /** the 骑士's small shield as last drawn (BACKLOG 316) */ gift: null as { tier: number; left: number } | null, /** the belt as last drawn (BACKLOG 282) */ belt: null as { left: number; n: number; stuck: number } | null, /** the 影印 as last drawn, and at which edge its arrow is (BACKLOG 287) */ imprint: null as { left: number } | null, imprintAt: null as Edge | null, /** the 影分身's (BACKLOG 305) */ decoyAt: null as Edge | null, /** antlers and traps as last drawn (BACKLOG 289) */ prey: null as { prey: boolean; traps: number; shown: number; end: number } | null, /** the vials as last drawn (BACKLOG 288) */ vials: null as { lit: number; line: boolean; end: number } | null, /** 水晶 as last drawn (BACKLOG 247) */ crystal: null as { lit: number; n: number; full: boolean } | null, /** what an 元素师's 飞弹 carry, as last drawn (BACKLOG 252) */ dye: null as { mark: 'fire' | 'ice' | 'thunder' | null; end: number } | null, /** the 精灵 of a 召唤师 as last drawn (BACKLOG 253) */ spirits: null as { n: number; shown: number; end: number } | null, /** 奇术师's clock as last drawn (BACKLOG 254) */ chrono: null as { waits: number; book: boolean; end: number } | null, /** 双枪客's kind of bullet as last written (BACKLOG 209) */ ammo: '',
  /** 重炮手's heat bar as last drawn: how full (0–1), locked; null for others (BACKLOG 207). */
  heat: null as { k: number; locked: boolean; red: boolean } | null,
  /** 发条师's row of machines as last drawn: how many are out, how many it shows one by one, how many of those run low; null with none (BACKLOG 208). */
  machines: null as { n: number; shown: number; low: number; end: number } | null,
  /** How much of the gold, weapon and room lines shows (BACKLOG 183b: 天洞's light over them). */
  rows: 1,
  /** The keyboard hint along the bottom left is up. */
  hint: false,
  /** BACKLOG 236: each status of the hero's as last drawn, its box in CSS px (the info shows while the mouse is over one). */
  states: [] as (StatusRef & Box)[],
  /** The status whose info is up (ui/skillTip.ts): a line under it (BACKLOG 272). */ read: null as StatusRef | null,
  bossArrow: null as { x: number; y: number; dir: 'l' | 'r' | 'd' } | null,
  /** Where the pickup lines end, CSS px; null with none up (BACKLOG 166b). */
  msgLow: null as number | null,
  /** The top bar (boss or focused monster) in CSS px, null when none was drawn. */
  bossBar: null as { x: number; y: number; w: number; h: number } | null,
  /** BACKLOG 141: the hero's HP, MP and EXP bars with their numbers, in CSS px (the gear row keeps clear of them). */
  bars: null as { x: number; y: number; w: number; h: number } | null,
  /** BACKLOG 143: the combo count's box in logical px of the screen canvas (logic/hudDodge.ts comboBox), null when not shown. */
  combo: null as Box | null,
  /** BACKLOG 160: the room line under the weapon's name, in CSS px (the gear row keeps clear of it). */
  roomLine: null as { x: number; y: number; w: number; h: number } | null,
  /** BACKLOG 161b: the words of the line under the room line down 捞星 or 探底 (夜雾, 袋子, 最深): text, size and left edge in logical px, colour. */
  wellLine: [] as WellWord[],
  /** BACKLOG 160: 残光's card in logical px of the screen canvas, null when none is up. */
  card: null as Box | null,
  /** The banner text's band (top and height in CSS px, full width), null when none was drawn. */
  banner: null as { y: number; h: number } | null,
  /** BACKLOG 61: the EXP bar's fill (0–1), the level it last showed and when it last filled up; the skill keys greyed for their level. */
  exp: 0, expLv: 0, expFlash: -9, lvKeys: [] as string[],
  /** BACKLOG 76: what each desktop skill key last showed (MP cost, HP cost and its colour, cooldown), '' when nothing. */
  /** BACKLOG 174: the key names as last written: the hint line, the 14 slots, the 换剑 panel's cells. */
  hintText: '', slotKeys: [] as string[], pickKeys: {} as Record<string, string>,
  keys: {} as Record<string, { mp: string; hp: string; hpCol: string; cd: string }>,
  /** BACKLOG 77: each desktop skill key's box in CSS px (the skill info shows while the mouse is over one). */
  keyRects: {} as Record<string, { x: number; y: number; w: number; h: number }>,
};
/**
 * Touch layouts: when the boss is off the view or its body centre is behind the touch buttons, a small dark gold
 * arrow on the view edge (or just above the buttons) points at it.
 */
export function drawBossArrow(): void {
  hudInfo.bossArrow = null;
  const b = game.boss;
  if (!ui.touchMode || game.mode !== 'play' || !b || b.remove || b.dead) return;
  const bx = b.x - game.camX - view.x0, by = view.top + b.y - b.z - b.h / 2;
  let a: { x: number; y: number; dir: 'l' | 'r' | 'd' } | null = null;
  // more than half the body out of view counts as off screen
  if (bx < 0 || bx > view.w) a = { x: bx < 0 ? 4 : view.w - 4, y: clamp(by, view.top + 24, view.top + VH - 12), dir: bx < 0 ? 'l' : 'r' };
  else {
    const r = $('btns').getBoundingClientRect();
    if (r.width > 0) {
      const lx = (r.left - view.left) / view.css, ly = (r.top - view.topPx) / view.css, lw = r.width / view.css, lh = r.height / view.css;
      if (bx >= lx && bx <= lx + lw && by >= ly && by <= ly + lh) a = { x: clamp(bx, 8, view.w - 8), y: Math.max(view.top + 12, ly - 4), dir: 'd' };
    }
  }
  if (!a) return;
  hudInfo.bossArrow = a;
  const s = 8, p = [[0, 0], [-s * 1.4, -s], [-s * 1.4, s]], ang = a.dir === 'l' ? Math.PI : a.dir === 'd' ? Math.PI / 2 : 0;
  cx.globalAlpha = 0.75 + 0.25 * Math.sin(game.atime * 8);
  cx.beginPath();
  p.forEach(([px, py], i) => { const x = (a!.x + px * Math.cos(ang) - py * Math.sin(ang)) * S, y = (a!.y + px * Math.sin(ang) + py * Math.cos(ang)) * S; if (i) cx.lineTo(x, y); else cx.moveTo(x, y); });
  cx.closePath(); cx.lineJoin = 'round'; cx.lineWidth = Math.max(2, S * 0.8); cx.strokeStyle = 'rgba(8,5,12,.92)'; cx.stroke(); cx.fillStyle = DARK_GOLD; cx.fill();
  cx.globalAlpha = 1;
}
