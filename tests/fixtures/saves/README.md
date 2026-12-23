# 各里程碑的真存档

`tests/sim/saves189.test.ts`、`tests/e2e/saves189.spec.ts` 用。每份的 `commit` 是写下它的那一版，`how` 是怎么玩出来的，`storage` 是那时浏览器里存的原文，一个字不改。

- 做法：`git worktree` 检出那个提交，打包，用它自己的通关测试（电脑屏幕那一条）从头跑到尾（M4 以后的几份，那时的测试是从 `tests/fixtures/` 里的章节存档接着打的），在关页面之前把 `localStorage` 抄下来。
- 以后改存档格式：`src/logic/saveVersion.ts` 加一步，这里加一份改之前的程序存下来的存档。已有的不重新生成。
