# 坠星（代号 emberblade）

2.5D 横版清版动作 + 刷装备的单机小游戏。

- 设计：`SPEC.md`，设计原则：`docs/PILLARS.md`，路线：`ROADMAP.md`
- 世界观：docs/WORLD.md，剧情：docs/STORY.md，职业和装备：docs/CLASS.md，美术：docs/ART.md，养成和伤害：docs/GROWTH.md
- 任务：`BACKLOG.md`，进度：`PROGRESS.md`，取舍记录：`DECISIONS.md`
- 待回答的问题：`QUESTIONS.md`，试玩报告：`reports/`
- 给 AI 的规则：`CLAUDE.md`，子 agent：`.claude/agents/`
- 试玩反馈：`feedback/`

## 自动运行怎么控制

- **暂停**：在仓库根目录新建 `STOP.md`（内容随便写）；删掉就继续。
- **每个里程碑先给你看计划再继续**：新建 `GATE.md`；看完计划删掉它，下一次运行就会开工。
- **改方向**：在 `feedback/` 里新建一个 `.md`，用中文写想法；AI 下一次运行先处理它。
- **某个 PR 不要自动合并**：把它的标题改成以 `[HOLD]` 开头。
- **看进度**：GitHub 的 Pull requests 页面（`[WIP]` 是正在做的）、`PROGRESS.md`、`reports/`。
- **人工验收不挡路**：每个里程碑做完会自动往下走，网页版随时能玩；想在某个里程碑结束时先停下来自己玩一遍，就提前建 `GATE.md`。
- 在手机上用 GitHub 网页或 App 就能新建、删除这些文件。

## 定时任务的提示词

    你是“烬刃”项目的自动开发者，这次运行没有人在线。严格按仓库根目录 CLAUDE.md 的「自主模式」一节工作：先检查 STOP.md、DONE.md 和未合并的 PR；然后按 BACKLOG.md 从上往下做任务，测试全部通过、reviewer 审查通过后按规定开 PR（CI 通过后会自动合并）；当前里程碑做完就按「里程碑切换」规划下一阶段。拿不准的设计问题按最简单的默认做法继续，并写进 QUESTIONS.md。不要使用 fable 模型。

## 网页版

https://forsliu.github.io/emberblade/ （每次 PR 自动合并后由 `pages.yml` 重新部署）

## 运行

需要 Node 22。

    npm install
    npm run dev      # 开发服务器，浏览器打开 http://localhost:5173
    npm run build    # 打包到 dist/（相对路径，可以直接放到 GitHub Pages 子路径）
    npm run check    # 类型检查 + 单元测试（Vitest），两样同时跑，30 秒以内
    npm run check:draw   # 画像素的单元测试（tests/draw/：人物、场景、头像、图标、商店图）；CI 每个 PR 都跑，改了 src/render/ 或素材脚本的 PR 本机也跑一遍
    npm run check:sim   # 整场打斗的模拟（tests/sim/，约 2 分 30 秒，慢的机器 6 到 7 分钟，上限按平常的机器算 4 分钟）；CI 每个 PR 都跑，切成四份放在四片里（`-- --shard=1/4` 只跑第一份），改了 src/logic/ 或 data/ 的 PR 本机也跑一遍
    node scripts/icon.mjs   # 改了图标的点阵以后，重新画出 public/icons/ 里的 PNG
    npm run e2e      # 浏览器自动测试（Playwright，会先自动打包并启动预览服务器）；整套约 106 分钟，平时只跑和改动有关的文件（`npm run e2e -- tests/e2e/save.spec.ts`），整套由 CI 分片跑
    npm run e2e:shard -- 1   # 只跑九片里的一片（分组在 tests/e2e/shards.json，新的 *.spec.ts 要加进其中一片；CI 九片并行）
    npm run balance:same     # 剑士、枪手、魔法师、刺客和存下的基准比：重跑两条平衡命令，和 tests/fixtures/base-swordsman/、base-gunner/、base-mage/、base-assassin/ 逐行比（一个职业两三分钟，慢的机器十分钟）；`-- --cls gunner` 只比一个；改了 src/logic/ 或 data/ 的 PR 跑一遍
    npm run balance:ch1     # 枪手的第一章：和剑士各打种子 1–20，三派拜师后再打两座、下巡井，对照 SPEC“M8 验收·平衡·第一章”逐条查（四核约 2 分半）；`-- --seeds 1,2,3 --no-well` 快看一眼；`-- --cls mage` 量魔法师（SPEC“M9 验收”），`-- --cls assassin` 量刺客（SPEC“M10 验收”），`-- --cls knight` 量骑士（SPEC“M11 验收”），`--alone` 不跑剑士
    npm run dojo -- --cls gunner   # 修炼场里的出招机器人；--cls 选职业（不写就是剑士），`npm run balance -- playthrough --cls gunner` 也认
    npm run whole    # 发布前跑：剑士从新游戏、从 M1 旧存档，枪手、魔法师、刺客从新游戏，各打到结局一遍（约 27 分钟；不在 e2e 和 CI 里）

第一次在自己电脑上跑 e2e 前，先装浏览器：`npx playwright install chromium`。
设置了环境变量 `CHROME_PATH` 时，e2e 改用这个 Chrome（云端会话就是这样）。
e2e 的截图在 `test-results/shots/`。

网址加 `?dev` 打开测试用的东西：随时转职，修炼场里的放怪、主角、装备和导出，标题上的“修炼场”和“修改数据”，调参面板（Shift+T）、判定框（Shift+H）、冻结逐帧（N）。不带 `?dev` 就是玩家玩的样子。

## 电脑版（Windows）

下载：https://github.com/ForsLiu/emberblade/releases/download/windows/zhuixing-setup.exe （永远是最新的一份；校验值和说明在 [windows 这个发布页](https://github.com/ForsLiu/emberblade/releases/tag/windows)，每个版本号另存一份 `v{版本号}`）

- 双击安装，不要管理员权限。没有数字签名，Windows 可能弹“Windows 已保护你的电脑”：点“更多信息”，再点“仍要运行”。
- 存档在 `%APPDATA%/坠星`，和网页版是分开的；卸载不会删存档。

每次 PR 合并后由 `pages.yml` 叫起 `desktop.yml`，试跑通过才发布。

`desktop/` 是 Electron 壳子，套的就是网页版那份 `dist/`；它有自己的 `package.json` 和锁文件，根目录的 `npm install` 不下载 Electron。`.github/workflows/desktop.yml` 在 Windows 上打包、静默安装、真玩一间、卸载，改到 `desktop/` 的 PR 也跑一遍，安装包在那次运行的附件里，不发布。本机（Linux）试跑：

    npm run build
    cd desktop && npm install && npx install-electron
    LC_ALL=C.UTF-8 XDG_CONFIG_HOME=$(mktemp -d) xvfb-run -a node smoke.mjs   # 要从没有存档开始；没有 UTF-8 语言设置时中文文件夹建不出来，存不了档

`desktop/main.js` 里的应用名、应用编号和页面地址（`zhuixing://game`）不能再改：存档跟着它们走。

## 代码结构

- `index.html`：页面结构和样式，入口脚本 `src/main.ts`。
- `data/*.json`：“修改数据”和调参面板能改的游戏数据（主角、招式、技能、怪物、波次、掉落、装备、强化），每个顶层键一个文件，打包时静态引入。格式由 `src/logic/schema.ts` 的 zod 定义，出错时给出带路径的中文提示：自带数据有错时页面只显示错误列表、不开始游戏；浏览器里保存的修改数据有错时弹出提示并改用默认数据。
- `src/logic/`：纯逻辑，不碰 DOM，能在 Node 里直接跑和测（数据格式和校验、状态、输入状态、战斗判定、主角、怪物 AI、飞行物、掉落和强化、流程、固定步长 `tick`）。和浏览器的联系只走 `state.ts` 里的 `hooks`（音效、存档、结算/失败界面、调参面板跟随出招）。
- `src/render/`：Canvas 绘制（布局缩放、背景、角色、HUD、判定框）。
- `src/logic/rng.ts`：所有随机数的来源。游戏流（暴击、掉落、怪物 AI、自动战斗）每局开始时重新播种，固定种子就能完全重放一局；画面和音效用另一条流，不影响逻辑。
- `src/debugApi.ts`：调试接口 `window.__game`（见下）。
- `src/ui/`：菜单和数据编辑器、调参面板、键盘/摇杆/触屏按键、本地存储、数据出错提示。`src/audio.ts` 是合成音效。

## 调试接口 `window.__game`

网址加 `?seed=123` 让每局都用这个种子。在浏览器控制台里：

    __game.state()              // 当前状态的快照（模式、波次、主角、怪物、金币、种子）
    __game.goto('title')        // 跳到标题；'play' 开一局新的
    __game.wave(2)              // 跳到第 3 波（从 0 数）；超过最后一波就直接开门
    __game.addGold(1000)
    __game.auto(true)           // 自动战斗；auto(true, { guard: false }) 不保血，用来统计真实死亡
    __game.speed(4)             // 自动战斗时每画一帧多走几倍的固定步长（1 到 6），逻辑逐步相同；其他时候都是 1
    __game.res(true)            // 画布现在最多几倍清晰、会不会自动降（自动化浏览器里默认不降，true 打开）
    __game.errors()             // 这个浏览器里最近 10 条错误（时间、版本、场景、第几座第几间、文字、调用栈、连着几次）；存在 localStorage 的 ember-trial-errors
    __game.fault(3)             // 测试用：接下来 3 帧各抛一次错
    __game.seed(42)             // 之后每局都用种子 42；seed(null) 恢复随机
    __game.stats()              // 本局统计：用时、受到伤害、死亡（陨落）、点亮人数（M2 前恒为 0）、每招使用次数和伤害占比、最长连击、Boss 被打断次数、掉落品级

## 小样

`prototype/index.html` 双击就能在浏览器里玩。
