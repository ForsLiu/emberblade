# 烬刃（工作名）— 给 Claude 的项目规则

2.5D 横版清版动作 + 刷装备的单机小游戏，手感参考 DNF。
设计以 `SPEC.md` 为准，设计原则以 `docs/PILLARS.md` 为准，路线以 `ROADMAP.md` 为准，任务顺序以 `BACKLOG.md` 为准。
**当前阶段：M1 骨架**——用最简单的方式，让整个游戏能从“新游戏”一路玩到“制作人员名单”。

## 每次会话怎么做
1. 先读：`PROGRESS.md` 最后一条 → `feedback/` 里还没处理的文件 → `QUESTIONS.md` 里新回答的问题 → `BACKLOG.md`。
2. 只做一件事：`feedback/` 里报的 bug 优先；否则做 `BACKLOG.md` 里位置最靠上、还没做的那一项。
3. 没有 `node_modules` 就先 `npm install`。
4. 做完必须：`npm run check` 和 `npm run e2e` 全部通过；在 `PROGRESS.md` 末尾追加一条；勾掉 BACKLOG 那一项；处理完的反馈文件移到 `feedback/done/`；开一个 PR。
5. 设计上拿不准：按最简单的做法先做，把问题和你的默认做法写进 `QUESTIONS.md`，不要停下来等回答。

由定时任务启动的运行，还要遵守下面的“自主模式”。

## 范围纪律（最重要）
- 只做当前任务和当前里程碑的范围。SPEC“现在不做”清单和 PILLARS“不学的”里的东西一律不做，哪怕很顺手。
- 能占位就占位：程序画的角色、简单面板界面、系统字体。美术一律用代码绘制，不找、不下载素材。
- 不为“以后可能用到”提前做抽象或通用系统。
- 不加新依赖，除非任务确实需要；加了要在 PR 里说明理由。
- `docs/PILLARS.md` 只有人能改；有不同意见写进 `DECISIONS.md`。

## 技术栈（固定，不要换）
TypeScript（strict）、Vite、Canvas 2D、Vitest、zod、Playwright、Node 22。不用游戏引擎，不用 UI 框架。

## 代码规矩
- 所有数值和内容放 `data/*.json`，用 zod 校验；代码里不写死数值。
- 战斗手感以 `prototype/index.html` 为准：移植或重构时，帧数据、判定框、顿帧、浮空和硬直的表现都不能变（BACKLOG 16 改 Boss 受击是有意的例外）。
- 固定步长 1/60 秒；逻辑和渲染分开；逻辑代码不碰 DOM，能在 Node 里直接测。
- 随机数统一走一个可设种子的模块（测试里固定种子）。
- 保留开发工具：调参面板（T）、判定框（H）、冻结逐帧（N），以及调试接口 `window.__game`（读状态、跳到指定场景或房间、加金币、让主角自动战斗、`stats()` 统计；小样里叫 `window.__ember`，BACKLOG 04 统一改名）。
- 电脑键盘和手机触屏（横屏、竖屏）都必须能玩。
- 界面文字用中文；代码里的名字和注释用英文。
- 单个代码文件超过约 400 行就拆（数据 JSON 和测试文件不算）。

## 测试
- `npm run check`：类型检查 + Vitest（数据校验、伤害计算、掉落、存档读写等纯逻辑），30 秒内跑完。
- `npm run e2e`：Playwright。核心是“自动通关”测试：新游戏 → 通关全部地下城 → 结局 → 制作人员名单 → 回标题，全程 0 个控制台错误；电脑 1280×720、手机横屏 844×390、手机竖屏 390×844 各跑一遍。可以用调试接口让主角自动战斗，但开门、进门、结算、穿装备、强化、解锁、结局这些流程必须点真实的界面按钮。
- 云端会话里 Playwright 用预装的 Chrome（环境变量 `CHROME_PATH`），不要下载浏览器；GitHub Actions 里用 Playwright 自带的 Chromium。
- 改了画面的任务：e2e 截图存到 `test-results/`，自己看过再交，PR 里说明看了哪些画面。
- 测试不稳定时先查测试本身（等待条件、随机种子、前置状态），不要靠加长等待时间掩盖。
- 不许为了通过而删测试、放宽断言、跳过用例；确实要改测试，在 PR 里写明理由。

## 子 agent 分工
- `reviewer`（审查）：每个 PR 提交前必须调用，“不通过”就改到通过。
- `playtester`（试玩）：任务涉及手感、画面、Boss、掉落、数值时调用，每个里程碑结束时也调用；报告写进 `reports/`，链接放进 PR。
- `designer`（策划）：里程碑切换时规划下一阶段；内容设计类任务（技能、Boss、装备、套装、地下城）先让它出方案再实现。
- 调用时按难度传 effort：设计、架构、战斗手感用 `xhigh`；一般开发 `high`；跑测试、整理数据 `medium`。不使用 fable 模型。

## 自主模式（由定时任务启动的运行）
这类运行没有人回答问题：自己做决定，把理由记进文件。

### 开工前
1. 仓库根目录有 `STOP.md` 或 `DONE.md`：什么都不做，直接结束。
2. 查看未合并的 PR（命令见最后一节）：
   - 标题以 `[WIP]` 开头、90 分钟内更新过：另一个运行正在做，直接结束。
   - 标题以 `[WIP]` 开头、超过 90 分钟没更新：接手这个分支，把那个任务做完。
   - 标题以 `[HOLD]` 开头：跳过，不碰。
   - 其他 `claude/` 开头的 PR：CI 失败就修好再推；和 master 冲突就 rebase 后推；CI 还在跑就等它（最多 20 分钟）。
3. 有 `GATE.md`，而且当前里程碑的任务已经全部完成：只写下一个里程碑的计划（见“里程碑切换”），不开始新任务。

### 做一个任务
1. 从最新的 master 建分支 `claude/编号-英文短名`；第一个提交只把 BACKLOG 里这一项改成 `[~]`；推送后开 PR，标题 `[WIP] 编号 标题`。这个 PR 就是“我在做”的标记。
2. 按“每次会话怎么做”“测试”“子 agent 分工”完成任务。做的过程中大约每 30 分钟推送一次进度提交，让 PR 的更新时间保持新鲜，免得被别的运行当成没人管而接手。
3. 全部做完后：先把 PR 标题里的 `[WIP]` 去掉，再推送最后一个提交。CI 全绿后，GitHub 会自动合并并部署网页版。
4. 等合并（最多 20 分钟）：合并了就从新的 master 接着做下一个任务。一次运行最多做 3 个任务；上下文明显变长就收工。
5. 同一个任务连续 3 次运行都没做成：PR 标题改成以 `[HOLD]` 开头；BACKLOG 里改成 `[!]` 并写原因；问题写进 `QUESTIONS.md`；跳到下一项。

### 里程碑切换
当前里程碑的任务全部完成、SPEC 里该里程碑的验收全部通过时：
1. 调用 playtester 写里程碑报告 `reports/里程碑名.md`。
2. 调用 designer，按 `ROADMAP.md` 和 `docs/PILLARS.md` 规划下一个里程碑：`SPEC.md` 追加一节，`BACKLOG.md` 追加任务，`DECISIONS.md` 记录取舍；同时把本文件开头的“当前阶段”改掉。
3. 把这些作为一个普通任务提 PR（同样会自动合并）。
4. `ROADMAP.md` 的最后一个里程碑完成后，写 `DONE.md`（做了什么、怎么玩、已知问题），之后的运行都会直接结束。

### 不能做的
- 不直接推送到 master；合并只由 CI 完成。可以改 CI 的测试步骤，但不能改自动合并的条件。
- 不换技术栈，不引入需要付费或注册账号的服务。
- Steam、商店、付款这类需要人的账号的事：写进 `QUESTIONS.md`，留给人。

### GitHub 命令
云端会话只能用 REST 接口，`gh pr`、`gh issue` 用不了，统一用 `gh api`：
- 列出未合并 PR：`gh api "repos/ForsLiu/emberblade/pulls?state=open" --jq '.[] | [.number, .title, .head.ref, .updated_at] | @tsv'`
- 开 PR：`gh api -X POST repos/ForsLiu/emberblade/pulls -f title="[WIP] 07 多房间地下城" -f head=claude/07-rooms -f base=master -f body="做什么、怎么验证"`
- 改标题：`gh api -X PATCH repos/ForsLiu/emberblade/pulls/PR编号 -f title="07 多房间地下城"`
- 查 CI：`gh api repos/ForsLiu/emberblade/commits/提交号/check-runs --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'`
- 查是否已合并：`gh api repos/ForsLiu/emberblade/pulls/PR编号 --jq .merged`

## PR 和记录
- 一个任务一个 PR，标题写清楚做了什么。
- PR 描述写四项：改了什么 / 怎么验证的 / 玩家能看到的变化 / 已知问题。
- `PROGRESS.md` 每次追加一条，格式见该文件开头。
