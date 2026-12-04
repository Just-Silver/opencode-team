<!-- 职责：记录批量修改子代理模型的设计与实施步骤；不写：后续维护的当前契约。 -->

# 批量修改子代理模型实施计划

> 执行方式：先验证服务端契约，再接入两端现有模型选择界面，最后独立验收。未经授权不提交。

**目标：** 在 Desktop 与 TUI 的团队面板内选择一次模型和思考强度，应用到多个子代理。

**设计：** 保留两端单代理模型选择器及其布局、搜索、分组/筛选、收藏和强度选择。批量模式仅将保存动作换成「选择子代理」，再经独立预览确认写入。不采用原型里简化重画的模型列表，也不循环调用单代理保存，以免部分成功。

**技术栈：** TypeScript、Solid/OpenTUI、Desktop GUI SDK、Node 内置测试。

## 约束

- 仅允许当前团队视图中可配置的子代理，不默认勾选，不更改未选项。不增加批量清除。
- 确认前可返回；选择和预览阶段不写模型策略，收藏仍用现有共享路径。
- 模型不提供强度时只应用基础引用；支持强度时复用现有 Variant 选择。
- 失败时保留待提交配置及明确反馈；未知代理、主代理和不可用模型不得造成部分写入。
- 不启动真实 OpenCode 做自动冒烟。

## 实施与验证

- [x] `rpc.ts`、`policy.ts`、`view/team-policy.ts`：增加 `setAgentModels({ agentIDs, model })`、`teamPolicy.saveBatch(agents, model)`；验证目标与完整回执，保存复用同一写入队列和 storage。用 `tests/team-policy.test.ts` 验证只更新目标、非法目标整批拒绝及保留收藏/默认代理；用共享客户端用例验证部分回执不能报成功。
- [x] `view/batch-model.ts`：提供 `batchTargets`、`toggleBatchTarget`、`toggleVisibleBatchTargets` 和 `canApplyBatch`；用 `tests/team-view.test.ts` 验证未知/只读项与过滤不丢选择、不接受已失效选择。
- [x] `gui/dashboard.tsx`、`gui/model-picker.tsx`、`gui/window.tsx`：复用 Desktop 模型编辑器与草稿，新增批量步骤与会话作用域内的确认回执。
- [x] `view/dashboard.tsx`、`view/model-config.tsx`、`view/configure.tsx`：复用 TUI 模型编辑器、布局和收藏键；增加批量目标步骤和键盘操作。
- [x] 同步 README 与三个职责文档，运行仓库验证命令，并独立审查回执、并发、草稿与键盘边界。
- [x] 用户确认完成真实客户端验收。
