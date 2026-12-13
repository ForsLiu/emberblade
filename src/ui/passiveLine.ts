// The passives line of a branch (docs/STORY.md M3.6 拜师面板和转职界面, 技能栏和技能页): the 拜师 panel, 落星镇's 转职 and
// the skill page write 被动：{被动名}、{被动名}; ui/skillTip.ts shows each name's 被动的信息 (logic/passiveInfo.ts).
import { W } from '../logic/state';
import { TXT } from '../logic/text';
import type { BranchId } from '../logic/data';

/** 被动：{被动名}、{被动名} (docs/STORY.md M3.6 拜师面板), each name carrying `data-tip="pas:…"` for its 被动的信息. */
export function passiveLine(b: BranchId, tpl = TXT.pickPassives, key = 'passives'): HTMLElement {
  const line = document.createElement('span'), [pre, post = ''] = tpl.split(`{${key}}`);
  line.className = 'pasLine'; line.append(pre);
  (W.D.branches[b]?.passives ?? []).forEach((name, i) => {
    if (i) line.append('、');
    const n = document.createElement('span'); n.className = 'tipName'; n.dataset.tip = `pas:${b}:${name}`; n.textContent = name; line.append(n);
  });
  line.append(post); return line;
}
