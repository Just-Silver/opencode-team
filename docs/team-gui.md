<!-- 职责：Desktop GUI 入口与构建、会话绑定、状态共享、SDK 限制与人工验收；不写：安装教程、模型存储契约、发布流程。 -->

# Desktop GUI

Desktop 窗口用官方 `@opencode/plugin/gui` 注册 `Panel`、`Slot`、`MenuItem` 和 `Style`，不运行独立应用、
不启动本地网页或服务，也不在 Electron 主进程执行插件代码。`gui-experimental.tsx` 默认导出
`Plugin.define`；插件 ID 由宿主沿用 Server 插件 ID，GUI 不注册第二个 Server。

会话标题行的「团队管理」图标通过 `session.header` 提供，右侧标签栏的「+」菜单通过
`session.panel` 提供 Team。两处都使用同一标签键，已有标签会被选中，不会重复创建。
面板只列出当前会话已打开的 Team 标签，不主动打开或固定。
标签和宽度由宿主管理；初始宽度建议不限制用户拖动后的宽度。无 Desktop 命令、斜杠命令或快捷键，
不依赖其他插件；TUI `/team` 不变。

面板内容沿用 [TUI Dashboard](./team-tui.md) 的数据与语义：同一标签内左侧常驻 Agent 列表，
右侧在原位切换 Agent 详情与模型配置，不再整页替换。默认代理设置与 Agent 搜索固定在列表上方；
配置区顶部、候选卡片、搜索与 Provider 筛选固定，只有模型列表占满剩余空间并滚动。
容器变窄时上下排列，极矮时由面板整体滚动，保证按钮可达；正常尺寸不存在双重滚动。

模型配置使用显式的 Desktop 草稿：草稿按 Agent ID 绑定，基于完整有效模型目录解析，搜索与
Provider 筛选只改变可见列表，不覆盖候选或 Variant。主代理只读；不可用 Agent 只能清除旧覆盖；
目录失败时不能保存新模型但可清除；失效模型与已移除 Variant 都会明确提示，不静默改写。
收藏是乐观更新：点击立即切换星标并在后台保存，失败回滚并提示；当前列表不因收藏重排，
清空搜索、切换筛选或重新进入编辑器时才按最新收藏刷新。搜索行右侧的刷新按钮可随时按最新收藏
重建分组，有未刷新的收藏时图标高亮，搜索词与滚动位置保持不变。取消收藏会立即从收藏分组移除
并回到原 Provider 分组；收藏成功后状态行提示可切到「收藏」筛选查看。Provider 筛选的「全部」
使用非空值，收起状态始终显示标签。
Agent 详情中的权限摘要与 System Prompt 默认展开，仍可手动折叠。
存在未保存改动时切换 Agent、返回或取消，会打开面板内的离开确认（宿主按钮），提供「继续编辑」
「放弃更改」「保存并离开」；Esc 或点击遮罩等同继续编辑。只有服务端确认成功后「保存并离开」
才切换目标，失败时停留在原配置。
清除团队覆盖使用独立确认，不与未保存草稿合并成其他写入；确认失败在确认区内显示，
成功后保留当前编辑视图，存在未保存草稿时保留并提示，不随清除动作丢弃。

桌面渲染分别在 `gui/dashboard.tsx`（外壳、列表、详情、离开确认）、
`gui/model-picker.tsx`（模型配置）与 `gui/draft.ts`（草稿、筛选与离开判定），
不依赖 OpenTUI 组件。

## 会话与数据

- `gui/window.tsx` 从原生面板的会话读取 `location`；本机用 `ctx.client`，
  远程会话用公开的 `session.server.client`。目录、Provider 与团队 RPC 都访问会话所属服务端，
  不用本机策略替代远端策略。SDK 的目录与 RPC 查询只按 `directory` 定向，不按额外的 workspace ID
  区分同一路径。断线或服务端不兼容时不显示旧数据；重新连接后重新读取。
- `gui/data.ts` 通过官方客户端读取当前目录的 Agent、模型和 Provider，读不到 Agent 时停止；
  模型目录失败时仍可看详情和清除旧覆盖，不能保存新的模型。Provider 目录失败时提示并展示 Provider ID。
- `view/team-data.ts` 与 `view/model.ts` 统一两端的 Agent 分组、来源、模型/Variant 选择及 Prompt、
  权限摘要。Prompt 只取生效的 `AgentInfo.system`，缺失时明示，不从插件提示词文件补造。
  没有独立模型的主代理显示原生会话选择，不把其他会话或主代理的模型标成该 Agent 的实际模型。
- `view/team-policy.ts` 共用 RPC 回执与错误处理。以 `getTeamPolicy` 读取唯一策略，以
  `setAgentModel` 保存模型或清除（`model: null`），以 `setModelFavorite` 切换收藏，新值由 Server
  复核。未确认的回执不显示成功。
  存储、执行、冲突与旧版迁移契约见[策略](./team-policy.md)。Desktop 在连接同一服务端时与 TUI
  共用策略，不广播本地 UI 状态；重新打开 Team 标签或手动刷新可读到写入结果。
- 切换会话、目录、连接或客户端变化时重新绑定数据。读取通过 `createLatest` 隔离刷新前后的请求。
  关闭 Team 标签或数据作用域会取消等待并拒绝应用旧回执。
  已经抵达 Server 的写入不保证可以撤回，重新打开时以服务端策略为准。
- 收藏也走团队策略：`getTeamPolicy` 带回 `favorites`，`setModelFavorite` 保存或取消基础模型引用。
  Desktop 不保留本地收藏副本，TUI 与 Desktop 连接同一服务端时看到同一份收藏；仍不读写
  OpenCode 自带的模型收藏。

默认主代理复用 Server `getTeamPolicy`/`setDefaultAgent`，不改配置文件或已有会话。开关表示已保存
的偏好，用户配置的 `default_agent` 和会话显式选择仍优先。Desktop 2.4.3 的新会话编辑器在
开启「显示 Agent」时使用宿主 Agent 目录的默认顺序；关闭它的编辑器会按宿主自身逻辑选择
Build，GUI SDK 没有公开接口改写这个选择，插件不修改桌面设置。宿主缺少 Agent 注册能力或当前
目录没有可用的 Orchestrator 时，Desktop 展示限制而非允许开启。宿主不能重载定义时，保留 Server
返回的「已保存、重启后生效」提示；其他已运行 location 同步的时机见[策略](./team-policy.md)。

## 构建与加载

按 [OpenCode 官方 GUI 文档](https://opencode.ai/docs/build/plugins/gui)，使用
`@opencode/plugin/gui/vite` 的 `gui()` 预设编译 Solid DOM 为单文件 CommonJS。宿主提供 GUI SDK、
Solid 与 Effect 等共享模块，由预设设为 external；不安装第二套运行时。开发时按 `@opencode/plugin`
2.4.3 的类型与构建接口验证；GUI SDK 为实验性，较旧宿主的加载与 API 兼容性不保证。

npm `./gui-experimental` 解析到 `dist/gui-experimental.cjs`；本地目录按 SDK 回退规则读取插件
目录根的 `gui-experimental.cjs`。两份文件由同一次构建生成，发布只随包收录 `dist/` 下的 GUI。
本地路径与命令见[贡献指南](../CONTRIBUTING.md#本地调试)。

Desktop 只从自身后台服务端已加载的插件发现 GUI。若该服务端插件加载失败导致 GUI 本身未载入，
请在宿主「设置 → 扩展 → 插件」检查状态；若 GUI 已加载但会话服务端缺少 RPC，面板会明确报错。

## 人工验收

在 Desktop 中从标题行图标和右侧「+」打开同一个 Team，确认与其他标签切换、重复打开、
关闭后重开及原生宽度拖动。
切换深／浅配色并拖动面板宽度，核对两种页面布局、文本换行和滚动。在切换会话、关闭重开标签及
断线重连时，确认未残留上一次的详情与回执。验证模型搜索、收藏、Variant 保存与确认清除，
再通过 TUI 核对覆盖。开关默认代理后创建新会话，验证用户 `default_agent` 优先、已有会话不变。
重点检查 340 / 560 / 740 / 1100 px 附近宽度与可用高度：正常高度下切换候选模型时模型列表起点
不动，极矮时所有按钮可达；有草稿时切换 Agent / 返回 / 取消会打开三种操作的确认对话框，
「保存并离开」只有成功回执后才切换。自动检查不启动真实客户端。
