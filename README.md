<!-- 职责：使用者的项目介绍、特性、安装、快速开始与日常使用、迁移、常见问题；不写：Agent 规则、权限与策略实现、故障成因、开发与发版流程。 -->

# opencode-team

给 OpenCode V2 提供零配置的多 Agent 团队：Orchestrator、QA、Reviewer 开箱即用，
并可按 Agent 单独指定子代理模型与变体。可选择当前目录可用的任意聊天模型，不依赖供应商插件。

## 特性

- **零配置团队**：安装即获得 Orchestrator 主代理与 QA、Reviewer 子代理，复用内置 `general`、`explore`。
- **按 Agent 覆盖模型**：只影响指定的子代理，其余 Agent 继续使用 OpenCode 原生选择。
- **可视化管理**：TUI `/team` 与 OpenCode Desktop (Rune) 原生 Team 面板都能查看角色、模型来源与完整
  System Prompt，并配置模型与变体。
- **随时可逆**：清除团队覆盖后回到 Agent 配置或 OpenCode 原生选择。
- **失败可见**：模型不可用或读取失败都明确报错，不静默回退。

## 安装

```bash
opencode plugin add @justsilver/opencode-team
```

预发布版用 `@justsilver/opencode-team@next`。安装后**完全退出并重新启动** OpenCode。

也可以从本地源码目录加载：在 `plugins` 里写插件目录的绝对路径，例如
`{ "package": "<仓库>/plugin/opencode-team" }`；两种方式同一个插件 ID，不要同时启用。
本地目录直接加载 Server、TUI 与 Desktop GUI 源码；Desktop 的 Rune GUI 无需构建，见[本地调试](CONTRIBUTING.md#本地调试)。

## 快速开始

**Desktop**：在支持 Rune GUI 插件契约（1.22）的 OpenCode Desktop 中，首次加载第三方插件时按提示启用
（会列出 `server-rpc` 能力）；之后打开项目会话，点击会话标题行的团队图标（悬停显示「团队管理」），
或从右侧 **「+」→「Team」** 打开同一个面板。
Team 与其他面板并列，可拖动宿主分隔线调整宽度，
也可从标签栏关闭后再次打开。Desktop 不提供插件命令或快捷键入口。
选择子代理，在「模型配置」区域搜索 Provider 或模型，选取模型和 Variant，再保存。
需要撤销时，确认清除团队覆盖即可恢复 Agent 配置或 OpenCode 原生选择。

**TUI**：

1. 安装并完全重启 OpenCode。
2. 输入 `/` 选择 `/team`，或在命令面板搜索「Agent 团队与模型」。
3. 用方向键选一个子代理（如 QA），按 `Enter` 打开模型配置。
4. 选择模型；如果该模型有变体，先按 `Enter` 选思考等级，再按 `Enter` 保存。单栏布局下第一次
   `Enter` 先打开右侧详情，再按 `Enter` 保存。
5. 之后 Orchestrator 派发子代理时，被配置的 Agent 会自动使用团队模型。

**一次配置多个子代理**：在 Desktop 点击「批量修改模型」，或在 TUI `/team` 按 `Ctrl+B`。
用现有的模型列表（含收藏）选择模型和思考强度，再勾选目标子代理、预览并确认。
只更新勾选项，主代理不参与。

## 团队 Agent

| Agent | 类型 | 职责 |
|---|---|---|
| `Orchestrator` | 主代理 | 优先编排，简单任务可直接执行，协调子代理并完成最终交付 |
| `QA` | 子代理 | 独立设计、编写并执行验收测试；不迎合实现修改验收标准 |
| `Reviewer` | 子代理 | 默认只审查和报告；必要时做针对性验证，不替代 QA 验收 |
| `General` | 内置子代理 | 通用多步任务，由 Orchestrator 复用 |
| `Explore` | 内置子代理 | 代码库探索 |

Orchestrator 不会自动成为默认主代理；用 OpenCode 的 Agent 切换选择它，或设置
`default_agent: "orchestrator"`。QA 与 Reviewer 是叶子子代理，不能提问也不能再派发子代理；
其余权限继承 OpenCode 默认值与你的配置，需要硬限制时请配置对应 Agent 权限。

角色职责与提示词边界见[团队 Agent](docs/team-agents.md)。

## TUI 团队面板

- 搜索框常驻聚焦，直接输入即过滤；方向键选择，`Enter` 打开模型配置，`Ctrl+R` 清除团队覆盖，
  `ESC` 返回或关闭。
- 模型配置按 Provider 分组，`←`/`→` 与 `Tab` 切换区域和变体，`Enter` 保存，`Ctrl+R` 恢复原生。
- 模型列表按 `Ctrl+F` 收藏当前模型，收藏项置顶显示；收藏与 Desktop 共用，与 `/models` 的收藏互相独立。
- 面板顶部「默认代理」设置行选中后按 `空格` 切换：开启后新会话默认使用 Orchestrator；
  用户配置的 `default_agent` 仍优先。
- 主代理模型只读，由 OpenCode 会话选择。
- 窄终端自动切换为单栏布局。

界面细节与键盘契约见 [TUI Dashboard](docs/team-tui.md)。

## Desktop Team 面板

- Agent 列表、详情和模型配置沿用 TUI 的界面流程。在同一 Team 标签内切换，详情展示宿主提供的
  完整 Prompt 与权限规则摘要。
- 主代理模型只读；已保存但在当前目录不可用的 Agent 只能清除旧覆盖。
- Desktop 和 TUI 连接同一服务端时，模型覆盖、默认主代理偏好与模型收藏共享、重启保留。
  两者都不读写 OpenCode 自带的模型收藏。
- 可以设置新会话优先使用 Orchestrator；已有会话不变，用户的 `default_agent` 配置依然优先。
  Desktop 关闭「显示 Agent」时使用宿主自己的选择，插件不强制替换。

见 [Desktop GUI 架构](docs/team-gui.md)。

## 从旧版插件迁移

旧包 `@justsilver/opencode-subagent-model` 使用独立存储命名空间，需要旧插件仍在加载时完成交接：

1. 保留旧包配置，安装 `@justsilver/opencode-team` 并完全重启。
2. 打开一次团队管理（TUI `/team` 或 Desktop 的团队图标），按提示完成旧全局模型导入；
   失败时确认旧插件已加载后重试。
3. 移除旧包配置，完全重启。
4. 打开团队面板，按需调整模型或恢复原生选择。

旧包全部版本已在 npm 标记 deprecated，安装时会提示迁移；旧包保留可安装、不撤包。

## 常见问题

| 现象 | 处理 |
|---|---|
| 找不到 `/team` | 确认插件已加载，且安装后完全重启过 OpenCode |
| Desktop 的「+」里找不到 Team | 打开项目会话并展开右侧区域，在「设置 → 扩展 → 插件」检查加载状态与信任授权；本地目录先运行 `npm run dev:prepare`，并完全重启客户端 |
| 提示旧插件冲突 | 先按迁移步骤打开团队面板完成导入，再移除旧包并重启 |
| 提示团队 Agent 注册失败 | 按面板中的具体错误排查；旧宿主可升级 OpenCode |
| 提示功能不可用 | 当前宿主缺少工具钩子，或钩子注册失败；不会假装保存成功 |
| 命令或配置重复 | 检查是否同时启用了旧包、本地目录和 npm 两份 |

开发与发布见 [CONTRIBUTING.md](CONTRIBUTING.md)，设计契约见[策略](docs/team-policy.md)与
[团队 Agent](docs/team-agents.md)。
