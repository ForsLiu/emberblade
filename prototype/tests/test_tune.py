import os, json
from playwright.sync_api import sync_playwright

URL = 'file:///home/claude/game/index.html'
OUT = '/home/claude/sa/shots'
os.makedirs(OUT, exist_ok=True)
errors = []
fails = []

def check(cond, msg):
    print(('OK   ' if cond else 'FAIL ') + msg)
    if not cond:
        fails.append(msg)

def hook(pg):
    pg.on('console', lambda m: errors.append('console:' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append('pageerror:' + str(e)))

SET_SLIDER = r"""
([sel, label, val]) => {
  const rows = [...document.querySelectorAll(sel + ' .tr')];
  const r = rows.find(x => x.querySelector('span') && x.querySelector('span').textContent === label);
  if (!r) return null;
  const i = r.querySelector('input');
  i.value = String(val); i.dispatchEvent(new Event('input', {bubbles: true}));
  return r.querySelector('output').textContent;
}
"""

NEAR = r"""
(() => { const E = __ember, h = E.hero; const alive = E.ents.filter(e => !e.dead);
  if (!alive.length) return false; let t = alive[0];
  for (const e of alive) if (Math.abs(e.x - h.x) < Math.abs(t.x - h.x)) t = e;
  const d = t.x >= h.x ? 1 : -1; h.x = t.x - 26 * d; h.y = t.y; h.face = d; return true; })()
"""

def desktop(p):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg = ctx.new_page(); hook(pg)
    pg.goto(URL); pg.wait_for_timeout(1000)
    pg.click('text=开始战斗'); pg.wait_for_timeout(1200)

    w0 = pg.evaluate("stage.getBoundingClientRect().width")
    pg.keyboard.press('t'); pg.wait_for_timeout(150)
    st = pg.evaluate("""({hidden: document.getElementById('tune').hidden, w: stage.getBoundingClientRect().width,
        tools: document.getElementById('tools').getBoundingClientRect().right,
        hero: document.querySelectorAll('#tHero .tr').length, mv: document.querySelectorAll('#tMoveRows .tr').length,
        mon: document.querySelectorAll('#tMonRows .tr').length, on: document.getElementById('bTune').classList.contains('on')})""")
    print('panel:', st, 'stage before', w0)
    check(not st['hidden'] and st['on'], 'T opens panel and highlights tool button')
    check(w0 == 1280 and st['w'] == 920, 'stage shrinks from 1280 to 920 so panel does not cover it')
    check(st['tools'] <= 920, 'tool buttons move left of the panel')
    check(st['hero'] >= 10 and st['mv'] >= 8 and st['mon'] >= 3, 'hero / move / monster rows built')

    # slider -> data, live
    out = pg.evaluate(SET_SLIDER, ['#tHero', '基础攻击', 200])
    check(out == '200' and pg.evaluate('__ember.D.hero.atk') == 200, 'hero atk slider writes data live')
    pg.evaluate(SET_SLIDER, ['#tHero', '生命上限', 3000])
    check(pg.evaluate('__ember.hero.maxHp') == 3000, 'hero hp slider updates live max HP')

    # real mouse drag on a slider, then keyboard goes back to the game
    box = pg.evaluate("""(() => { const r = [...document.querySelectorAll('#tHero .tr')].find(x => x.querySelector('span').textContent === '走速');
        const b = r.querySelector('input').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })()""")
    pg.mouse.move(box[0] + box[2] * 0.5, box[1] + box[3] / 2); pg.mouse.down()
    pg.mouse.move(box[0] + box[2] * 0.8, box[1] + box[3] / 2, steps=5); pg.mouse.up()
    walk = pg.evaluate('__ember.D.hero.walk'); ae = pg.evaluate('document.activeElement.tagName')
    check(walk > 120 and ae == 'BODY', f'mouse drag changes walk speed ({walk}) and returns focus ({ae})')
    x0 = pg.evaluate('__ember.hero.x'); pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(300); pg.keyboard.up('ArrowLeft')
    check(pg.evaluate('__ember.hero.x') < x0 - 5, 'arrow keys move hero after slider drag')

    # keyboard on a focused slider: adjusts slider, Esc gives keys back
    pg.evaluate("[...document.querySelectorAll('#tHero .tr')].find(x => x.querySelector('span').textContent === '基础攻击').querySelector('input').focus()")
    x0 = pg.evaluate('__ember.hero.x'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(100)
    check(pg.evaluate('__ember.D.hero.atk') == 201 and abs(pg.evaluate('__ember.hero.x') - x0) < 1, 'arrow on focused slider adjusts value, hero stays')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(50)
    check(pg.evaluate('document.activeElement.tagName') == 'BODY' and pg.evaluate("document.querySelectorAll('.ov.show').length") == 0, 'Esc on slider only blurs (no pause)')

    # move selector
    pg.select_option('#tMove', 'D'); pg.wait_for_timeout(50)
    subs = pg.evaluate("[...document.querySelectorAll('#tMoveRows .ts')].map(x => x.textContent)")
    check('多段判定' in subs, f'D rows show multi-hit section {subs}')
    pg.evaluate(SET_SLIDER, ['#tMoveRows', '多段间隔', 0.2])
    check(abs(pg.evaluate('__ember.D.skills.D.multi.every') - 0.2) < 1e-9, 'multi interval slider writes data')
    pg.select_option('#tMove', 'S'); pg.wait_for_timeout(50)
    subs = pg.evaluate("[...document.querySelectorAll('#tMoveRows .ts')].map(x => x.textContent)")
    check('落地冲击' in subs and '剑气 / 冲击波' in subs, f'S rows show slam and nested wave {subs}')
    check(pg.evaluate("document.querySelector('#tMoveRows .tc input') !== null"), 'armor checkbox present for S')

    # monster selector, live atk
    pg.select_option('#tMon', 'slime'); pg.wait_for_timeout(50)
    pg.evaluate(SET_SLIDER, ['#tMonRows', '攻击', 10])
    r = pg.evaluate("(() => { const s = __ember.ents.filter(e => e.kind === 'slime'); return [s.length, s.every(e => e.atk === 10)]; })()")
    check(r[0] > 0 and r[1], f'monster atk applies to live slimes {r}')
    pg.evaluate(SET_SLIDER, ['#tMonRows', '移动速度', 100])
    check(pg.evaluate('__ember.D.monsters.slime.speed') == 100, 'monster speed slider')

    # hitboxes, slow-mo, freeze, step
    pg.keyboard.press('h'); pg.wait_for_timeout(50)
    check(pg.evaluate('__ember.game.showBoxes') and pg.evaluate("document.getElementById('tBoxes').checked"), 'H toggles boxes and syncs checkbox')
    pg.click('label:has(#tFree)'); pg.click('label:has(#tFollow)'); pg.click('label:has(#tSlow)')
    check(pg.evaluate('__ember.game.slowmo && __ember.game.freeSkills && __ember.game.followMove'), 'slow / free / follow checkboxes set flags')
    check(pg.evaluate('document.activeElement.tagName') == 'BODY', 'checkbox click gives keys back')
    pg.evaluate(NEAR); pg.keyboard.press('x'); pg.wait_for_timeout(420)
    nb = pg.evaluate('__ember.dbg.boxes.length')
    check(nb > 0, f'attack recorded debug boxes ({nb})')
    check(pg.evaluate("document.getElementById('tMove').value") == 'atk1', 'follow switches selector to atk1')
    pg.wait_for_timeout(700)
    pg.evaluate(NEAR); pg.keyboard.press('d'); pg.wait_for_timeout(900)
    pg.click('label:has(#tFreeze)'); pg.wait_for_timeout(100)
    t0 = pg.evaluate('[__ember.game.atime, __ember.hero.mt]'); pg.wait_for_timeout(300)
    t1 = pg.evaluate('[__ember.game.atime, __ember.hero.mt]')
    check(t0 == t1, f'freeze stops time {t0} {t1}')
    check(pg.evaluate("document.getElementById('tMove').value") == 'D', 'follow switches selector to D')
    pg.screenshot(path=f'{OUT}/t_frozen.png')
    pg.click('#tStep'); pg.wait_for_timeout(120)
    t2 = pg.evaluate('[__ember.game.atime, __ember.hero.mt, __ember.game.freeze]')
    print('step:', t1, '->', t2)
    check(abs((t2[1] - t1[1]) - 0.25 / 60) < 1e-6 or (t2[1] == t1[1] and t2[2] < t1[2] if len(t1) > 2 else False), f'one step at slow-mo = 1/240 s ({t2[1] - t1[1]})')
    check(abs((t2[0] - t1[0]) - (t2[1] - t1[1])) < 1e-6, 'animation clock steps with the move clock')
    m0 = pg.evaluate('__ember.hero.mt'); pg.keyboard.press('n'); pg.wait_for_timeout(100)
    m1 = pg.evaluate('__ember.hero.mt')
    check(pg.evaluate('__ember.game.frozen') and abs((m1 - m0) - 0.25 / 60) < 1e-6, f'N key steps one frame ({m1 - m0})')
    pg.click('label:has(#tFreeze)'); pg.click('label:has(#tSlow)'); pg.wait_for_timeout(100)

    # god mode
    pg.click('label:has(#tGod)')
    pg.evaluate("__ember.hitTarget({team:1, atk:999999}, __ember.hero, {mult:1, knock:10, stun:0.1}, __ember.hero.x - 10)")
    pg.wait_for_timeout(100)
    check(not pg.evaluate('__ember.hero.dead') and pg.evaluate('__ember.hero.hp') == pg.evaluate('__ember.hero.maxHp'), 'god mode survives a lethal hit')
    pg.click('label:has(#tGod)')
    pg.evaluate('__ember.hero.mp = 0; __ember.hero.cds.A = 5'); pg.wait_for_timeout(80)
    check(pg.evaluate('__ember.hero.mp === __ember.hero.maxMp && __ember.hero.cds.A === 0'), 'free skills refill MP and cooldowns')

    # save / copy / reset
    pg.click('#tSave'); pg.wait_for_timeout(50)
    saved = pg.evaluate("localStorage.getItem('ember-trial-data')")
    check(saved is not None and json.loads(saved)['hero']['atk'] == 201, 'save writes tuned data')
    pg.click('#tCopy'); pg.wait_for_timeout(200)
    print('copy msg:', pg.inner_text('#tMsg'))
    pg.click('#tReset'); pg.wait_for_timeout(50)
    check(pg.evaluate('__ember.D.hero.atk') == 60 and pg.evaluate("localStorage.getItem('ember-trial-data')") is None, 'reset restores defaults and clears save')
    out = pg.evaluate("[...document.querySelectorAll('#tHero .tr')].find(x => x.querySelector('span').textContent === '基础攻击').querySelector('output').textContent")
    check(out == '60', 'reset rebuilds sliders')

    # pause overlay with panel open stays clear of the panel
    pg.keyboard.press('p'); pg.wait_for_timeout(150)
    ov = pg.evaluate("document.getElementById('ovPause').getBoundingClientRect().right")
    check(ov <= 920, f'pause overlay stops at the panel edge ({ov})')
    pg.screenshot(path=f'{OUT}/t_paused.png')
    # editor replaces data -> panel rebuilt
    pg.click('#ovPause >> text=修改数据'); pg.wait_for_timeout(200)
    d = json.loads(pg.input_value('#edText')); d['hero']['hp'] = 4321
    pg.fill('#edText', json.dumps(d, ensure_ascii=False))
    pg.click('text=应用并重新开始'); pg.wait_for_timeout(400)
    out = pg.evaluate("[...document.querySelectorAll('#tHero .tr')].find(x => x.querySelector('span').textContent === '生命上限').querySelector('output').textContent")
    check(out == '4321', f'editor apply rebuilds panel ({out})')

    # close via the x button
    pg.click('#tune .xb'); pg.wait_for_timeout(150)
    check(pg.evaluate("document.getElementById('tune').hidden") and pg.evaluate("stage.getBoundingClientRect().width") == 1280, 'x closes panel and restores stage')
    pg.evaluate("localStorage.clear()")
    b.close()

def mobile(p, w, h, tag):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); hook(pg)
    pg.goto(URL); pg.wait_for_timeout(1000)
    pg.tap('text=开始战斗'); pg.wait_for_timeout(600)
    sw = pg.evaluate("stage.getBoundingClientRect().width")
    pg.tap('#bTune'); pg.wait_for_timeout(200)
    r = pg.evaluate("""(() => { const t = document.getElementById('tune').getBoundingClientRect();
        return {hidden: document.getElementById('tune').hidden, x: t.x, y: t.y, w: t.width, h: t.height,
          pad: getComputedStyle(document.getElementById('pad')).display, stage: stage.getBoundingClientRect().width,
          stageB: stage.getBoundingClientRect().bottom, tools: document.getElementById('tools').getBoundingClientRect().right}; })()""")
    print(tag, r)
    check(not r['hidden'] and r['pad'] == 'none' and r['stage'] == sw, f'{tag}: panel opens over stage, pad hidden')
    if h > w:
        check(0 <= r['y'] - r['stageB'] <= 20 and r['w'] == w, f'{tag}: portrait panel is a bottom sheet under the stage')
    else:
        check(r['w'] == 340, f'{tag}: landscape drawer width 340')
        check(r['tools'] <= r['x'], f'{tag}: tool buttons sit left of the drawer')
    pg.tap('label:has(#tBoxes)'); pg.wait_for_timeout(80)
    check(pg.evaluate('__ember.game.showBoxes'), f'{tag}: tap checkbox turns on boxes')
    pg.screenshot(path=f'{OUT}/t_{tag}.png')
    pg.tap('#tune .xb'); pg.wait_for_timeout(150)
    check(pg.evaluate("getComputedStyle(document.getElementById('pad')).display") != 'none', f'{tag}: closing panel brings pad back')
    pg.tap('.b[data-a="atk"]'); pg.wait_for_timeout(250)
    b.close()

with sync_playwright() as p:
    desktop(p)
    mobile(p, 844, 390, 'land')
    mobile(p, 390, 844, 'port')

print('ERRORS:', len(errors))
for e in errors[:20]:
    print(' ', e)
print('FAILS:', len(fails))
for f in fails:
    print(' ', f)
