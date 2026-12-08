import sys, time, json
from playwright.sync_api import sync_playwright

URL = 'file:///home/claude/game/index.html'
OUT = '/home/claude/sa/shots'
import os
os.makedirs(OUT, exist_ok=True)

BOT = r"""
(() => {
  window.__seen = {phase2:false, groggy:false, maxCombo:0, waves:0, slam:false};
  window.__bot = setInterval(() => {
    const E = window.__ember, h = E.hero, g = E.game; if (g.mode !== 'play' || !h) return;
    if (h.hp < h.maxHp * 0.5) h.hp = h.maxHp * 0.5;
    const b = g.boss; if (b) { if (b.phase === 2) __seen.phase2 = true; if (b.state === 'groggy') __seen.groggy = true; }
    __seen.waves = Math.max(__seen.waves, g.wave + 1); __seen.maxCombo = Math.max(__seen.maxCombo, g.combo);
    const alive = E.ents.filter(e => !e.dead && e.state !== 'spawn');
    if (!alive.length) { E.inp.held.atk = false; if (g.doorOpen && ['idle','walk','run'].includes(h.state)) h.x = 1040 - 50; return; }
    let t = alive[0]; for (const e of alive) if (Math.abs(e.x - h.x) < Math.abs(t.x - h.x)) t = e;
    if (['idle','walk','run'].includes(h.state)) { const d = t.x >= h.x ? 1 : -1; h.x = t.x - 30 * d; h.y = t.y; h.face = d; }
    E.inp.held.atk = true;
    if (Math.random() < 0.15) { E.inp.buf = 'ASDF'[Math.floor(Math.random() * 4)]; E.inp.bufT = g.atime; }
  }, 50);
})()
"""

def run_desktop(p, errors):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('console', lambda m: errors.append('console:' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append('pageerror:' + str(e)))
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{OUT}/d_title.png')
    pg.click('text=开始战斗'); pg.wait_for_timeout(400)
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(700); pg.keyboard.up('ArrowRight')
    for k in ['x', 'x', 'x']:
        pg.keyboard.press(k); pg.wait_for_timeout(180)
    pg.keyboard.press('ArrowRight'); pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(200)  # double-tap run
    st = pg.evaluate('window.__ember.hero.state'); print('after double tap state:', st)
    pg.keyboard.up('ArrowRight')
    for k in ['a', 'f', 'd']:
        pg.keyboard.press(k); pg.wait_for_timeout(500)
    pg.keyboard.press('c'); pg.wait_for_timeout(120); pg.keyboard.press('x'); pg.wait_for_timeout(500)
    pg.keyboard.press('s'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/d_fight.png')
    info = pg.evaluate('({mode:__ember.game.mode, wave:__ember.game.wave, ents:__ember.ents.length, mp:Math.round(__ember.hero.mp), cds:__ember.hero.cds, hp:__ember.hero.hp})')
    print('manual phase:', info)
    # bot play-through
    pg.evaluate('__ember.D.hero.atk = 420')
    pg.evaluate(BOT)
    t0 = time.time(); shot_boss = False
    while time.time() - t0 < 150:
        s = pg.evaluate('({mode:__ember.game.mode, wave:__ember.game.wave, cleared:__ember.game.cleared, boss: !!__ember.game.boss, bhp: __ember.game.boss ? Math.round(__ember.game.boss.hp) : null, bstate: __ember.game.boss ? __ember.game.boss.state : null})')
        if s['boss'] and not shot_boss and s['bhp'] and s['bhp'] < 4500:
            pg.screenshot(path=f'{OUT}/d_boss.png'); shot_boss = True
        if s['mode'] == 'result':
            break
        pg.wait_for_timeout(500)
    print('bot end state:', s, 'secs', round(time.time() - t0, 1))
    print('seen:', pg.evaluate('window.__seen'))
    pg.evaluate('clearInterval(window.__bot)')
    pg.wait_for_timeout(500)
    pg.screenshot(path=f'{OUT}/d_result.png')
    print('rank:', pg.inner_text('#rRank'), '| stats:', pg.inner_text('#rStats').replace('\n', ' '))
    pg.evaluate('__ember.save.gold = 6000; document.getElementById("bForge").disabled = false')  # result screen rendered with the run's own gold
    pg.evaluate("document.getElementById('fMsg').textContent=''")
    for i in range(6):
        pg.evaluate('(()=>{})()')
        pg.click('#bForge'); pg.wait_for_timeout(120)
        print('forge', i, '->', pg.inner_text('#fMsg'), '|', pg.inner_text('#fInfo'))
    # game over path
    pg.click('text=再来一次'); pg.wait_for_timeout(600)
    pg.evaluate("__ember.hitTarget({team:1, atk:999999}, __ember.hero, {mult:1, knock:100, lift:200, stun:1}, __ember.hero.x - 10)")
    pg.wait_for_timeout(2600)
    print('after kill mode:', pg.evaluate('__ember.game.mode'), '| over text:', pg.inner_text('#oMeta'))
    pg.screenshot(path=f'{OUT}/d_over.png')
    # editor
    pg.click('#ovOver >> text=返回标题'); pg.wait_for_timeout(400)
    pg.click('#ovTitle >> text=修改数据'); pg.wait_for_timeout(300)
    txt = pg.input_value('#edText'); d = json.loads(txt); d['hero']['hp'] = 4321
    pg.fill('#edText', json.dumps(d, ensure_ascii=False, indent=1))
    pg.click('text=应用并重新开始'); pg.wait_for_timeout(500)
    print('after edit maxHp:', pg.evaluate('__ember.hero.maxHp'), 'mode', pg.evaluate('__ember.game.mode'))
    # bad JSON
    pg.keyboard.press('p'); pg.wait_for_timeout(200)
    pg.click('#ovPause >> text=修改数据'); pg.wait_for_timeout(200)
    pg.fill('#edText', '{"waves": [[["dragon", 2]]]}')
    pg.click('text=应用并重新开始'); pg.wait_for_timeout(200)
    print('bad data msg:', pg.inner_text('#edErr'))
    pg.click('#ovEdit >> text=恢复默认'); pg.wait_for_timeout(100)
    pg.click('#ovEdit >> text=关闭'); pg.wait_for_timeout(100)
    print('after close overlay visible:', pg.evaluate("[...document.querySelectorAll('.ov.show')].map(o=>o.id)"))
    b.close()

def run_mobile(p, errors, w, h, tag):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(tag + ' console:' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(tag + ' pageerror:' + str(e)))
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{OUT}/{tag}_title.png')
    pg.tap('text=开始战斗'); pg.wait_for_timeout(500)
    print(tag, 'body classes:', pg.evaluate('document.body.className'), '| pad display:', pg.evaluate("getComputedStyle(document.getElementById('pad')).display"))
    for i in range(4):
        pg.tap('.b[data-a="atk"]'); pg.wait_for_timeout(150)
    pg.tap('.b[data-a="F"]'); pg.wait_for_timeout(400)
    # joystick drag
    box = pg.evaluate("(()=>{const r=document.getElementById('joy').getBoundingClientRect(); return [r.left+r.width*0.4, r.top+r.height*0.6]})()")
    cdp = ctx.new_cdp_session(pg)
    x0, y0 = box
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for i in range(1, 8):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + i * 9, 'y': y0}]})
        pg.wait_for_timeout(40)
    pg.wait_for_timeout(500)
    st = pg.evaluate('({state:__ember.hero.state, x:Math.round(__ember.hero.x), joy:__ember.inp.joy.active})')
    pg.screenshot(path=f'{OUT}/{tag}_play.png')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(200)
    print(tag, 'during joystick:', st, '| after release joy active:', pg.evaluate('__ember.inp.joy.active'), '| cd F:', pg.evaluate("document.querySelector('.b[data-k=F]').style.getPropertyValue('--cd')"))
    b.close()

errors = []
with sync_playwright() as p:
    run_desktop(p, errors)
    run_mobile(p, errors, 844, 390, 'm_land')
    run_mobile(p, errors, 390, 844, 'm_port')
print('ERRORS:', len(errors))
for e in errors[:30]:
    print('  ', e)
