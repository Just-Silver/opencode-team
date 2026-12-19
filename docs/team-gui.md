<!-- 职责：Desktop GUI（OpenCode Desktop / Rune 插件契约 1.22）入口、数据绑定、状态共享、界面结构与人工验收；不写：安装教程、模型存储契约、发布流程。 -->

# Desktop GUI

Desktop 界面按 [Rune 桌面 GUI 插件契约](./rune-desktop-gui-plugin.md)（契约 `1.22`）实现，`plugin.toml` +
Psychoscript 源码直接加载，不需要构建产物、Solid 运行时或 Electron 主进程。插件目录为
`plugin/opencode-team/gui/`：`plugin.toml` 声明 ID `opencode-team`、`entry = "init.ts"` 与唯一特权能力
`server-rpc`；其余模块为纯 TypeScript 的模型/草稿/策略/界面代码。没有 `app` 半部、`[[stores]]`、Desktop
命令、斜杠命令或快捷键，也不依赖其他插件。

入口 `init.ts` 用 `plugin.defineWindow` 注册：

- 会话侧栏面板 `team`（标题 `Team`，宽 740，`launcher: false`，移动窄屏入口 `mobile kind: menu`）。
- `session.header` 槽位中的「团队管理」图标按钮与 `session.panel` 菜单项，二者都通过
  `Layout.OpenPanel("team", { sessionId })` 打开同一个标签；已存在时复用选中，不重复创建。
- 自定义图标 `icons/team.svg`；面板、按钮和菜单均使用语义颜色 token，不注入 CSS。

面板只展示当前路由会话的数据；关闭标签时销毁该窗口的数据控制器并丢弃未完成回执；重新打开或手动刷新
重新读取。TUI `/team` 与 Server 策略逻辑不变。

## 界面与交互

界面由 `gui/dashboard.ts` 使用 `ui.*` 声明式节点和 `view.Memo` 渲染，状态变化通过
`ctx.CreateSignal()` 触发重绘；输入框使用 `ctx.CreateEditor()`，文本与编辑状态由宿主保存。布局沿用
TUI 的数据与语义：同一标签内左侧常驻 Agent 列表，右侧在原位切换 Agent 详情、模型配置与批量流程，
不再整页替换。列表行依次为 Agent 名称、模型名与思考强度、Provider；模型名过长时省略，思考强度保持可见。
默认代理设置与 Agent 搜索固定在列表上方；配置区顶部、候选卡片、搜索与 Provider 筛选固定，模型列表占满
剩余空间并滚动。面板宽度小于 620 点改为上下排列；可用高度小于 640 点时允许整体滚动并限制模型/目标
列表高度，保证按钮可达；正常尺寸不存在外层滚动。

- 默认代理开关：复用 Server `getTeamPolicy`/`setDefaultAgent`，不改配置文件或已有会话。宿主缺少
  Agent 注册能力或当前目录没有可用 Orchestrator 时展示「开关不可用」，不修改默认代理；宿主不能重载
  Agent 定义时保留 Server 返回的「已保存、重启后生效」提示。
- Agent 详情：完整 System Prompt 来自当前服务端生效的 `AgentInfo.system`，缺失时明示，不从插件提示词
  文件补造；权限摘要默认展开，也可折叠，并注明是规则摘要而非权限沙箱。
- 模型配置使用显式 Desktop 草稿（`gui/draft.ts`）：草稿按 Agent ID 绑定，基于完整有效模型目录解析，
  搜索与 Provider 筛选只改变可见列表，不覆盖候选或 Variant。主代理只读；不可用 Agent 只能清除旧覆盖；
  模型目录失败时不能保存新模型但可清除；失效模型与已移除 Variant 都明确提示，不静默改写。
- 收藏是乐观更新：点击立即切换星标并在后台保存，失败回滚并提示；当前列表不因收藏重排，清空搜索、
  切换筛选或重新进入编辑器时才按最新收藏刷新。搜索行右侧的刷新按钮可按最新收藏重建分组，有未刷新的
  收藏时图标高亮。
- 清除团队覆盖使用独立确认，不与未保存草稿合并或丢弃草稿；失败不关闭确认区。存在未保存改动时切换
  Agent、返回或取消会显示面板内离开确认（「继续编辑」「放弃更改」「保存并离开」，Esc/遮罩继续编辑）；
  「保存并离开」只在服务端确认成功后切换。
- 批量修改模型复用单代理模型列表、搜索、Provider 筛选、思考强度与收藏；默认不预选，可搜索/全选当前
  列表，筛选不丢选择；确认页按子代理对照「当前模型 ↓ 新模型」，失败保留确认页、草稿与目标供重试。
- 操作通知固定在面板底部状态区，有无消息高度不变；短提示自动消失，错误保留至下一次操作或刷新。
- 面板根节点处理 Esc：优先关闭离开确认，其次取消清除确认，再次按确认 → 目标 → 模型逐级退出批量流程。
  搜索框内的 Esc 清空搜索词。

## 会话与数据

Rune 窗口半部没有 `@opencode/client` 的 `MountedSession`/`ctx.client`，改为使用宿主服务：

- `Sessions.Get(sessionId, server?)` 提供会话的 `directory` 与 `serverId`；`RoutedChanged`/`Changed`
  跟踪会话、目录或服务端变化，变化时销毁旧控制器并重新绑定。两个信号的运行时载荷只是会话摘要，
  消息/工具更新时也会触发且不含 `serverId`（类型声明虽写作 `Session`）；服务端身份必须以
  `Sessions.Get` 为准，否则每次消息或工具结束都会被误判为切换服务端而重建面板。子代理页面沿用根
  会话的侧栏标签，但宿主仍把路由中的子代理会话传给面板；同一服务端与目录下的会话切换复用现有控制器
  （只更新 `sessionId`），不重新读取或重建界面，避免进入/退出子代理界面时闪烁。面板 `onFocus`
  在首次打开或重新打开时建立控制器并读取数据；`onClose` 释放控制器。
- 读取团队策略与写入都通过 `Server.RpcAsync("opencode-team", method, input, scope)`，`scope` 为
  `{ server, directory }`（只传非空字段）。RPC 返回体的 `{ output }` 是策略摘要；方法不存在等错误
  明确提示「团队 RPC 未注册，请确认当前服务端已加载 opencode-team Server 插件」。请求的 `input` 直接
  作为方法入参，不再包一层 `{ input }`。
- 目录数据通过 `Server.RequestAsync("GET", "/api/agent" | "/api/model" | "/api/provider", undefined, scope)`
  读取 `{ data }` 信封；只保留聊天模型（未声明 `type` 按 `chat` 处理），并兼容模型条目的
  `modelID` 字段回退。Agent 列表读取失败时阻止面板并报错；模型目录失败时仍可查看详情和清除旧覆盖，
  Provider 目录失败时显示 Provider ID。
- 读取按 `attempt` 代数隔离：切换会话/目录/服务器、刷新、断线或关闭后，过期响应不会覆盖新状态。
  `Server.Connected` 断开时清空旧数据并给出重连提示，恢复连接后重新读取。

`gui/policy.ts` 与 `gui/data.ts` 负责上述 RPC/HTTP 适配；`gui/model.ts`、`gui/draft.ts`、`gui/batch.ts`
保存与 TUI 一致的 Agent 分组、来源、模型/Variant 选择、权限摘要与离开判定（位于 GUI 目录内，满足宿主
只能加载插件目录内模块的限制）。保存、清除、默认代理、收藏和批量写入仍由 Server 复核，未确认的回执
不显示成功；Desktop 与 TUI 连接同一服务端时共用策略和收藏，不保留本地副本，也不读写 OpenCode 自带
模型收藏。

## 打包、类型与加载

- `package.json` 的 `exports["./gui-experimental"]` 直接指向 `./plugin/opencode-team/gui/plugin.toml`；
  `files` 收录 `plugin/opencode-team/gui`。npm 插件由宿主 `GET /api/plugin` 与 `GET /api/plugin/gui`
  发现清单目录，再按契约加载源码；不再发布 `dist/gui-experimental.cjs`，也不存在旧 Electron bundle
  与两种宿主并存模式。
- 本地目录调试仍指向 `<仓库>/plugin/opencode-team`。该目录的 `package.json` 用 exports 把 `.`/`./server`
  指向 `index.ts`、`./tui` 指向 `tui.ts`、`./rpc` 指向 `rpc.ts`、`./gui-experimental` 指向
  `./gui/plugin.toml`，因此本地加载 Server/TUI 源码，同时把 GUI 清单解析到 `gui/` 目录。
- GUI 目录的 `tsconfig.json` 继承 `@opencode/plugin/gui-experimental/tsconfig.json`（contract 类型的
  全局声明与 `@opencode/plugin`、`@opencode/ui` 路径）；根目录 `tsconfig.json` 排除该目录。类型检查为
  `npm run typecheck`（根检查 + GUI 检查）。
- `npm run check:gui`（`scripts/check-gui-plugin.mjs`）校验导出目标、`plugin.toml` 字段/版本/能力、
  入口文件、文件扩展名与大小限制，以及本地目录 package.json 的 GUI 导出；`npm run bundle:check` 与
  `prepack` 都会执行它。没有单独的 GUI 构建步骤。

## 信任与人工验收

作为第三方包插件，OpenCode Desktop 首次运行前会按清单文件 SHA-256 询问是否启用并列出 `server-rpc`
能力；信任记录随文件内容变化失效。若插件未加载，请在宿主「设置 → 扩展 → 插件」检查状态或使用
`opencode-desktop --plugin-index`；若 GUI 已加载但会话服务端缺少 RPC，面板会明确报错。

在最新版 OpenCode Desktop 中人工验收：从标题行图标和右侧「+」打开同一个 Team，确认与其他标签切换、
重复打开、关闭后重开及原生宽度拖动。切换深／浅配色并拖动面板宽度，核对窄于 620 点后的上下布局、
文本换行与滚动。在跨目录/服务端切换会话、关闭重开标签及断线重连时，确认未残留上一次的详情与回执；同一服务端与目录
的父子会话切换复用现有状态且不闪烁。验证模型搜索、
收藏、Variant 保存与确认清除，再通过 TUI 核对覆盖。批量配置时，检查收藏筛选与原编辑器一致、跨搜索
保留勾选、返回不保存且确认后只更新目标代理。开关默认代理后创建新会话，验证用户 `default_agent` 优先、
已有会话不变。连续执行保存、清除、切换默认代理与收藏，确认消息出现和消失时搜索框、滚动位置和按钮
不移动，操作失败后仍能直接重试。重点检查 340 / 560 / 740 / 1100 px 附近宽度与可用高度：正常高度下
切换候选模型时模型列表起点不动，极矮时按钮可达；有草稿时切换 Agent、返回或取消会打开离开确认，
「保存并离开」只有成功回执后才切换。自动检查不启动真实客户端。真实桌面交互与视觉状态由用户验收。
