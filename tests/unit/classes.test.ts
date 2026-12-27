// BACKLOG 43: the 新游戏 class panel — only open classes can be confirmed, the save keeps the class, old saves get 剑士.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { canPick, CLASSES, classIssues, fixCls } from '../../src/logic/classes';
import { TXT } from '../../src/logic/text';

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); });

describe('classes.json', () => {
  it('is valid: five classes in the STORY order, 剑士 and 枪手 open to everybody (BACKLOG 213)', () => {
    expect(classIssues(CLASSES)).toEqual([]);
    expect(CLASSES.map((c) => c.id)).toEqual(['swordsman', 'gunner', 'mage', 'assassin', 'knight']);
    expect(CLASSES.map((c) => c.open)).toEqual([true, true, 'dev', false, false]);
  });
  it('names, lines and panel words are word for word from docs/STORY.md M3 用的文案·新游戏选职业', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8');
    const sec = story.slice(story.indexOf('### 新游戏选职业'), story.indexOf('### 落星镇指路（M3 新增和改动）'));
    for (const c of CLASSES) expect(sec, c.id).toContain(`- ${c.name} / ${c.line}`);
    expect(sec).toContain('- 面板标题：' + TXT.classTitle);
    expect(sec).toContain('- 没开放的卡上写：' + TXT.classLocked);
    expect(sec).toContain('- 按钮：' + TXT.classOk);
  });
  it('rejects broken files: duplicate ids, nothing open, missing fields', () => {
    expect(classIssues([...CLASSES, CLASSES[0]]).length).toBeGreaterThan(0);
    expect(classIssues(CLASSES.map((c) => ({ ...c, open: false }))).length).toBeGreaterThan(0);
    expect(classIssues([{ id: 'x', name: '剑士', open: true }])[0]).toMatch(/^classes\.0\.line/);
    expect(classIssues(null).length).toBeGreaterThan(0);
  });
});

describe('canPick', () => {
  it('only open classes can be confirmed', () => {
    for (const id of ['swordsman', 'gunner']) expect(canPick(id), id).toBe(true);
    const shut = CLASSES.map((c) => (c.id === 'gunner' ? { ...c, open: 'dev' as const } : c)); expect([canPick('gunner', false, shut), canPick('gunner', true, shut)]).toEqual([false, true]); // one only ?dev opens
    for (const id of ['mage', 'assassin', 'knight']) expect(canPick(id), id).toBe(false);
    for (const id of ['swordsman', 'gunner']) expect(canPick(id, true), id).toBe(true); // ?dev
    expect(canPick('mage', true)).toBe(true); // to everybody with BACKLOG 258
    for (const id of ['assassin', 'knight', 'nobody']) expect(canPick(id, true), id).toBe(false);
    expect(canPick('nobody')).toBe(false);
    expect(canPick('')).toBe(false);
  });
});

describe('save.cls', () => {
  it('a new save is 剑士 and keeps it through fixSave', () => {
    expect(newSave().cls).toBe('swordsman');
    fixSave(); expect(save.cls).toBe('swordsman');
  });
  it('an old save without cls reads back as swordsman', () => {
    const old = JSON.parse(JSON.stringify(newSave())) as Record<string, unknown>; delete old.cls;
    Object.assign(save, newSave()); delete (save as { cls?: string }).cls; Object.assign(save, old);
    fixSave(); expect(save.cls).toBe('swordsman');
  });
  it('a known class stays; junk becomes the first open class', () => {
    expect(fixCls('gunner')).toBe('gunner');
    expect(fixCls('nobody')).toBe('swordsman');
    expect(fixCls(3)).toBe('swordsman');
    expect(fixCls(undefined, [{ id: 'a', name: 'A', line: '-', open: false }, { id: 'b', name: 'B', line: '-', open: true }])).toBe('b');
  });
});
