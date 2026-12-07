按 `D:\game_work\game\PARALLEL.md` 在当前仓库实现核心模块，并在同一窗口收口。不要创建 Cocos 工程，不要提交 git，不要改契约、数据 json、简报和导入检查脚本。

先读这三份，再动手：

- `D:\game_work\game\PARALLEL.md`
- `D:\game_work\game\RULEMAP.md`
- `D:\game_work\game\scripts\core\contracts\index.ts`

然后在同一条回复里并行派出 10 个子代理，不要等一个完成再派下一个，也不要自己把这 10 个模块写完。每个子代理使用 Task 工具，各自只收到一份任务书的全文，外加这句约束：仓库是 `D:\game_work`；先把任务书里的测试原样写到指定路径，再实现到该测试通过；只能改任务书列出的文件；不要改 contracts、data json 和其他模块；完成后只运行任务书里的那一条测试命令。

十份任务书是：

- `D:\game_work\game\agent-tasks\content.md`
- `D:\game_work\game\agent-tasks\meta.md`
- `D:\game_work\game\agent-tasks\run.md`
- `D:\game_work\game\agent-tasks\board.md`
- `D:\game_work\game\agent-tasks\recruit.md`
- `D:\game_work\game\agent-tasks\formation.md`
- `D:\game_work\game\agent-tasks\battle.md`
- `D:\game_work\game\agent-tasks\synergy.md`
- `D:\game_work\game\agent-tasks\reward.md`
- `D:\game_work\game\agent-tasks\enemy.md`

子代理返回后，在 `D:\game_work\game` 运行 `npm test` 和 `npm run check-imports`。哪个模块失败，就只重派那个模块的子代理。不要跨目录手改。

十个模块都通过后，由你自己按 `PARALLEL.md` 的「统一」和 `agent-tasks/unify.md` 编写 `flow` 与 `bootstrap`。最后运行 `npm test`、`npm run check-imports` 和 `npm run typecheck`。三件都要通过。不要开始场景、画面和平台 SDK。
