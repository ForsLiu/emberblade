# 各里程碑的真存档

`tests/sim/saves189.test.ts`、`tests/e2e/saves189.spec.ts` 用。每份的 `commit` 是写下它的那一版，`how` 是怎么玩出来的，`storage` 是那时浏览器里存的原文，一个字不改。

- 做法：`git worktree` 检出那个提交，打包，用它自己的通关测试（电脑屏幕那一条）从头跑到尾（M4 以后的几份，那时的测试是从 `tests/fixtures/` 里的章节存档接着打的），在关页面之前把 `localStorage` 抄下来。
- 以后改存档格式：`src/logic/saveVersion.ts` 加一步，这里加一份改之前的程序存下来的存档。已有的不重新生成。
- `v1`、`v2`、`v3`：存档版本 1、2、3 的程序存的（`v3` 就是发出去的 v1.0.0）。只盖版本号、补学技能的轻的几档不各加一份（SPEC M8“5.”）。
- `ids.json`：每一版存档认得的编号——装备名（按 `equipment.json` 的顺序）、技能、分支、能建角色的职业。往 `data/` 里加了新装备、新技能、新分支、新职业，就在 `saveVersion.ts` 加一档，这里照当时的 `data/` 加一段；已经合并的那几段一个字不改（`tests/unit/ids203.test.ts` 守着：和当前版本不一样、旧下标动了都会报）。
