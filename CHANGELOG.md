<!-- 职责：用户可见版本变更历史；不写：完整实现、安装与发版流程。 -->

# Changelog

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [0.4.0] - 2026-12-30

### Added

- Orchestrator 会将相关补充并入当前任务，将独立新需求加入待办。普通提问不打断开发，明确切换任务时保存恢复位置。
- 在可写项目中，Orchestrator 按需维护 `docs/development.md` 和 `docs/decisions.md`，方便跨会话恢复进度、集中处理待决事项。局部受阻时继续其他可做的工作，完全受阻时等待用户决定。
- 进度与决策文件保留摘要，按需引用和读取详情，已完成任务和已落实决策的详细历史归档至 `docs/archive/`。

## [0.3.0] - 2026-12-19

### Changed

- 按 OpenCode Desktop (Rune) GUI 插件契约 1.22 重写 Desktop 界面：改用 `plugin.toml` + Psychoscript
  声明式 UI，通过宿主 `Sessions`/`Server` 服务读取会话目录、Agent/模型/Provider 目录与团队 RPC；
  `./gui-experimental` 直接指向 `plugin.toml`，不再发布旧 Electron `.cjs` bundle，Desktop GUI 无需构建。
  Server 与 TUI 入口、策略/RPC 行为保持不变。
- Desktop 模型收藏按钮改用空心/实心星图标区分收藏状态。

### Fixed

- 修复 Team 面板在发送/撤回消息、工具执行结束以及进入/退出子代理页面时闪烁或重复加载的问题。
- 修复 Team 面板输入框与消息输入框之间焦点无法切换、输入光标异常闪烁的问题。
- 修复 System Prompt 区域无法滚动的问题。
- 修复 Desktop 批量修改模型从「选择 Agent」返回时丢失模型、Variant 与目标选择的问题。
- 修复 Desktop 切换 Provider/「全部」筛选时未刷新收藏分组快照的问题。

## [0.2.12] - 2026-12-14

### Changed

- Orchestrator 按用户指定的语言展示验收与审查结论、风险等级和最终交付状态。未指定时跟随当前对话语言。
  各角色的原始结论、内部状态和交付判定规则保持不变。

## [0.2.11] - 2026-12-13

### Changed

- 更新 Orchestrator、QA 和 Reviewer 的提示词，要求交付时区分不适用和未执行的检查，保留原始验收与审查结论，
  说明遗留风险和是否需要用户批准。用户授权不能替代必要验证。
- Reviewer 参与生产代码修复后，须由未参与修复的独立 Reviewer 会话复审修复后的代码和差异。
  这些规则由提示词引导，插件权限和调度逻辑保持不变。

### Fixed

- 修复已有 OpenTUI 0.9 的项目安装插件时可能出现的 npm 依赖冲突。继续支持 0.8.4，插件不会额外安装 OpenTUI。

### Security

- 升级 OpenCode 和 OpenTUI 开发依赖，更新依赖树中的 `cross-spawn`、`glob` 和 `minimatch`。
  开发工具链仍有 `tar` 7 的高危告警。安装发布包不会引入这些开发依赖。

## [0.2.10] - 2026-12-07

### Changed

- Desktop Agent 列表把思考强度放在模型名同一行，Provider 独占一行，模型名过长时只省略模型名。

## [0.2.9] - 2026-12-04

### Added

- TUI 和 Desktop 支持批量修改子代理模型：选一次模型和思考强度，勾选多个子代理并确认后统一应用。
  批量模式复用现有模型列表和收藏，未勾选的代理不受影响。
- 新增 `npm run dev:cleanup`：开发结束后把全局配置改回 npm 包并删除插件缓存，
  避免宿主继续加载本地副本或旧缓存。

### Changed

- Desktop 批量确认页逐个纵向对照修改前后的模型和思考强度，长名称可换行。
- Desktop 统一在底部固定状态区显示操作通知，避免消息重复、挤动列表或遮挡控件。

## [0.2.8] - 2026-12-02

### Added

- 新增 `npm run dev:prepare`：把全局配置指向本仓库本地插件、按需重建 Desktop 产物并提示重启；
  冲突时明确报错，已就绪时不写盘，可重复执行。

### Fixed

- 模型配置的 Provider 筛选选中「全部」时，收起状态不再显示空白。
- 搜索模型时点击收藏不再清空搜索或重排列表：星标乐观更新，失败回滚；当前列表保持不动，
  清空搜索、切换筛选或重新进入时按最新收藏刷新。
- 取消收藏立即从 FAvorites 移除并回到原 Provider 分组，不会凭空消失；收藏成功后状态行提示可切到
  「收藏」筛选查看。
- 模型配置搜索行右侧新增刷新按钮，按最新收藏重建分组；有未刷新的收藏时图标高亮，
  搜索词与滚动位置保持不变。

## [0.2.7] - 2026-12-02

### Changed

- TUI Agent 行改为名称、供应商、模型各占一行（没有供应商时省略中间行，紧凑模式只保留名称行），
  供应商与模型不再共用一行；选中强调色线连续覆盖整块 Agent 行。
- Desktop Agent 详情的权限摘要与 System Prompt 改为默认展开，仍可手动折叠；折叠标题增加箭头指示。
- 窄宽度下 Desktop 的 Agent 列表改为按可用高度分配（`min(40%, 360px)`，最小 160px），
  不再固定 120px。

## [0.2.6] - 2026-12-02

### Changed

- 重构 Desktop Team 面板：Agent 列表常驻左侧，右侧原位切换详情与模型配置；配置区固定、
  只有模型列表滚动，窄宽上下排列，极矮时允许整体滚动。
- Desktop 模型选择改为按 Agent 绑定的显式草稿：搜索与 Provider 筛选只影响可见列表，
  不再自动改写候选；切换 Agent、返回或取消时通过面板内确认弹层处理未保存改动，
  「保存并离开」仅在服务端确认成功后切换目标。
- 明确阻止主代理与不可用 Agent 的模型写入；目录失败、失效模型与已移除 Variant 继续给出
  提示，清除团队覆盖使用独立确认；清除成功后保留编辑视图与未保存草稿。

## [0.2.5] - 2026-12-02

### Added

- 在 OpenCode Desktop 增加原生 Team 面板，可从会话标题行的团队图标或右侧「+」打开，
  可查看生效的 Agent 定义、管理模型与 Variant 覆盖，
  以及切换新会话的默认主代理。模型策略、默认主代理与模型收藏都与 TUI 共用。

### Changed

- 模型收藏并入团队策略 `team-policy` 的 `favorites`，TUI 与 Desktop 读写同一份；不再使用 TUI
  本地存储 `team-favorites`，旧收藏文件不会被读取。

## [0.2.5-beta.1] - 2026-12-02

### Changed

- 模型收藏并入团队策略 `team-policy` 的 `favorites`，TUI 与 Desktop 读写同一份；不再使用 TUI
  本地存储 `team-favorites`，旧收藏文件不会被读取。

## [0.2.5-beta.0] - 2026-12-02

### Added

- 在 OpenCode Desktop 增加原生 Team 面板，可从会话标题行的团队图标或右侧「+」打开，
  可查看生效的 Agent 定义、管理模型与 Variant 覆盖，
  以及切换新会话的默认主代理。模型策略与 TUI 共用，桌面收藏独立保存。

## [0.2.4] - 2026-11-18

### Added

- `/team` 面板新增「默认代理」开关：选中面板顶部的设置行后按 `空格`，可把 Orchestrator 设为
  新会话默认代理；开关与模型覆盖共用 `team-policy` 存储，用户 `default_agent` 配置优先。

### Changed

- 团队管理与模型配置界面统一为紧凑的 Terminal Dashboard 风格：Agent 行默认两行
  （名称 + 配置来源、Provider / Model / Variant），详情按身份、模型、职责、权限、Prompt 分层。
- 模型列表改为单行展示，完整引用移到右侧详情；右侧同时展示上下文、价格、Variant 与待保存状态，
  并用 `当前` / 待保存 / 选中指示条区分三种状态。
- 布局阈值改为按弹窗实际内容宽度计算，80 / 100 / 120 / 160 列终端都能稳定切换单栏或双栏；
  Variant 面板收窄，把宽度优先留给模型列表。
- 长模型名截断时保留首词与版本尾词；Provider 仅在剩余空间足够时出现在列表行内。
- 模型配置增加面板级焦点反馈：聚焦面板使用强调色圆角边框、`›` 标题与轻微背景提亮，
  失焦面板保留弱选中提示；底部当前面板的主操作加粗高亮。
- 模型配置右侧的模型信息、Variant 与待保存摘要改为整体滚动，低高度终端不再丢失内容。

## [0.2.3] - 2026-11-18

### Added

- `/team` 模型配置支持 `Ctrl+F` 收藏当前模型，收藏项置顶显示；收藏全局共享，存在 TUI 插件存储中，
  与 `/models` 的收藏互相独立。

### Fixed

- 打开 `/team` 模型配置时，已设置的模型及其 Provider 分组置顶、当前模型位于首行；
  不再依赖宿主延后一帧的定位滚动，首帧即可看到当前模型。

## [0.2.2] - 2026-11-18

### Fixed

- 修复从 npm 安装后 TUI 面板只渲染首帧、按键与搜索不再响应：发布预编译的 `dist/tui.js`，
  避开宿主对 `node_modules` 内 `.tsx` 不转换的限制。
- 并发保存不同 Agent 的模型覆盖不再互相覆盖；策略保存与旧版迁移的读改写串行执行。

### Changed

- 角色提示词改以 `plugin/opencode-team/prompts/*.md` 为唯一来源，构建生成 `prompts.generated.ts`。
- `@opentui/*` 与 `solid-js` 保持 optional peerDependencies，避免 npm 安装与宿主并存的运行时。
- `esbuild` 纳入开发依赖，CI 与发布统一使用 `npm run bundle:check`；registry 已存在同版本时发布
  工作流直接失败，不再跳过发布后仍产生成功结果。

## [0.2.2-beta.4] - 2026-11-18

### Fixed

- 并发保存不同 Agent 的模型覆盖不再互相覆盖：策略保存与旧版迁移的读改写按进程内队列串行执行。

## [0.2.2-beta.3] - 2026-11-18

### Changed

- 角色提示词改以 `plugin/opencode-team/prompts/*.md` 为唯一来源：Frontmatter 的 `description`
  作为 Agent 描述、正文作为 System Prompt，构建阶段生成 `prompts.generated.ts`；
  `npm run check:prompts`（CI 与 `prepack`）阻止生成物与 Markdown 漂移。提示词内容、
  Agent 职责、权限与模型策略未变。

## [0.2.2-beta.2] - 2026-11-18

### Fixed

- TUI 入口改为发布预编译的 `dist/tui.js`：npm 插件位于 `node_modules`，宿主不会转换该路径下的
  `.tsx`（anomalyco/opencode#39986），此前会出现面板首帧后不再重绘，或直接报找不到
  `@opentui/solid`。
- `@opentui/*` 与 `solid-js` 恢复为 optional peerDependencies，避免 npm 安装与宿主并存的第二套运行时。

## [0.2.2-beta.1] - 2026-11-18

### Changed

- 旧包 `@justsilver/opencode-subagent-model` 已在 npm 标记 deprecated（覆盖全部已发布版本），
  弃用提示指向 `@justsilver/opencode-team`；旧包保留可安装，不撤包。
- 修复从 npm 安装后面板无响应：`@opentui/*` 的 peer 范围从 `>=0.8.4` 收紧到 `>=0.8.4 <0.9.0`，
  避免 npm 装到与宿主不兼容的 `0.9.x`；这些 peer 继续保持必装，不能标记为 optional。

## [0.2.1] - 2026-11-18

### Changed

- `/team` 从两级选择菜单升级为 Agent Team Dashboard：左侧 Agent 列表、右侧详情面板、
  底部快捷键栏，统一展示 Orchestrator 与所有可见子代理。
- 详情展示角色说明、模型来源、Variant、权限摘要与只读 System Prompt，提示词直接完整显示。
- Dashboard 搜索框改为常驻、默认聚焦，直接输入即过滤；移除 `/`、`Ctrl+F` 搜索模式与顶部/底部
  搜索提示，单字母快捷键不再触发命令，恢复原生改为 `Ctrl+R`。
- 模型配置改为 Dashboard 内的自定义 JSX 视图：按 Provider 分组展示模型，支持直接输入搜索、
  `←`/`→` 与 `Tab` 区域切换、动态 Variant；有 Variant 时先选思考等级再按 `Enter` 保存，
  保存后停留在配置页。
- 模型目录加载失败或为空时，打开模型配置前会重新同步一次；保存仍由服务端校验。
- 模型与变体保存继续复用 `setAgentModel` RPC、存储与错误处理；清除团队覆盖后回到 Agent 配置
  或 OpenCode 原生选择。
- 精简 Dashboard 左侧重复角色信息，详情区优先展示当前模型与来源。
- 面板明确区分原生、继承、自定义模型状态；主代理模型仍只读展示，不写团队覆盖。
- QA / Reviewer 增加 `subagent * deny`，成为不再派生下级子代理的叶子子代理；`question` 拒绝保持不变。
- 统一 Dashboard 与模型配置的配色：只使用宿主主题 token；所有可选列表统一为抬升表面 +
  强调色左指示条的选中样式，不再使用整行主操作色填充；状态色按原生/继承、自定义、拒绝、
  询问、允许固定语义。
- 强化模型配置的 Provider 分组：主题强调色标题、过滤后模型数量、组间低对比度分隔线与缩进层级，
  搜索时保留分组结构并隐藏空分组。
- 精简 Dashboard 列表与权限区：仅自定义模型显示第二行模型信息，允许规则改为中性色，
  当前模型卡片使用强调色左边条。
- 界面快捷键提示统一为大写 `ESC`。
- `/team` 打开期间的成功、错误、警告与普通提示改为 Modal 内状态栏，不再使用可能被宿主
  弹窗层遮挡的 Toast；错误常驻并支持换行展示，普通状态自动收起。
- 清除团队模型覆盖前在 Modal 内显示确认条，`Enter` 确认、`ESC` 取消，不打开第二个宿主弹窗。
- Dashboard 左侧 Agent 的模型行与模型配置中的完整引用行改为按词换行，长 Provider 与模型名
  不再被截断省略。

### Added

- 模型配置搜索框与 OpenCode `/model` 一致默认聚焦，直接输入即过滤，保留 Backspace、Delete、
  粘贴与宿主输入法编辑；`j`/`k`/`r`/`/` 作为普通字符输入，恢复原生改为 `Ctrl+R`，`ESC` 返回。
- 模型列表按 `Enter` 时若模型提供 Variant，先切换到思考等级面板，确认等级后再保存；
  保存或恢复成功后停留在当前配置页，不自动跳回 Dashboard。
- 新增 `←`/`→` 区域切换；无 Variant 时自动停留在模型列表，搜索后选中项落到可见模型。
- 异步保存/恢复完成后才更新反馈；关闭 Modal 后丢弃对已销毁组件的状态写入。
- 详情、Agent 列表、模型列表与 Variant 面板显示常驻主题滚动条，避免内容可滚动却无从发现。
- 支持键盘导航、内容滚动、Agent 搜索与窗口尺寸变化；窄终端自动切换单栏，低高度使用紧凑行。
- System Prompt 缺失时明确说明宿主未提供，不生成或伪造提示词；权限摘要按最后命中规则计算，
  并明确不是权限沙箱。

### Removed

- 移除 Dashboard 的 `/ 搜索` 入口提示与 `P` 完整提示词页；搜索框和完整提示词都在原视图内直接使用。

## [0.2.0] - 2026-11-17

### Changed

- 项目与 npm 包更名为 `opencode-team` / `@justsilver/opencode-team`，插件 ID、RPC ID 与
  命令入口统一为 `opencode-team`。
- 全局子代理模型策略改为按 Agent ID 精确匹配；未配置的 Agent 继续使用 OpenCode 原生选择，
  主代理模型始终由 OpenCode 选择。
- `/subagent-model` 整合为 `/team`：先选 Agent，再选模型与变体；每个 Agent 都可单独恢复原生选择。

### Added

- 使用官方 `ctx.agent.transform` 动态注册 Orchestrator Primary Agent，并新增 QA、Reviewer 子代理；
  复用内置 `general`、`explore`，安装后无需手工创建 Agent 文件。
- 插件只给 QA / Reviewer 注入 `question * deny`，子代理不得直接向用户提问：
  - Orchestrator 不追加权限规则，保留向用户提问能力。
  - QA / Reviewer 除 `question` 外，其余权限继承 OpenCode 默认与用户配置。
  - General、Explore 保持内置定义，插件不修改。
  - 用户配置在插件之后合并，可覆盖 `question` 拒绝或收紧其他权限。
- 用正式角色提示词替换占位：Orchestrator 负责任务编排、委派与交付；QA 负责独立验收设计与执行；
  Reviewer 负责独立审查并输出证据化结论。
- 职责边界改由 System Prompt 约束：Orchestrator 优先编排、简单任务可直接执行并协调并发写入
  与共享文件冲突；QA 独立设计、编写及执行验收测试且不迎合实现修改标准；Reviewer 默认只审查报告，
  确需直接修复时区分审查结果与后续修改。
- 保留现有客观验证机制；子代理自我声明不视为测试通过。权限测试覆盖无规则注入、用户配置覆盖、
  `edit/write/patch` 共用动作、会话权限、saved rules 与子会话场景。
- 旧版插件同时加载时检测冲突并停止覆盖，避免两份策略互相覆盖。
- 旧版插件仍加载时通过其 RPC 导入原全局模型到当前所有子代理，并记录一次性迁移标记；
  迁移完成后提示移除旧插件并重启。

### Migration

- 先安装新包并保留旧包加载，打开一次 `/team` 完成旧全局模型导入，再移除旧包并完全重启。
- 旧包已移除时不再读取其独立存储命名空间；需要在 `/team` 重新选择 Agent 模型。
- 旧包 `@justsilver/opencode-subagent-model` 的 npm 弃用在新包安装验证后执行，步骤见 [README](README.md#从旧版插件迁移)。

## [0.1.2] - 2026-11-11

### Changed

- 弹窗标题改为两行：第一行说明这是全局的当前选择，第二行单独显示当前模型与变体，
  不再把信息挤在一行里。

## [0.1.1] - 2026-11-10

### Fixed

- 选择弹窗标题不再重复显示同一模型（可读名称与 `provider/model#variant` 同时出现），
  模型不可用时才回显原引用。
- 选择弹窗加宽，标题与「名称 — 完整引用」不再挤成多行。

## [0.1.0] - 2026-11-10

### Added

- 独立插件：`/subagent-model` 全局模型与变体选择、持久策略、执行前强制覆盖。
- 工具成功返回末尾告知本次强制模型，保留前台/后台、并发与失败边界。
- server / TUI / RPC 三入口与 npm 包形态，无运行时依赖。

### Migration

- 从 providers 迁移时不自动继承旧设置：先停用旧覆盖，再在本插件重新选择一次模型，
  见[独立迁移计划](docs/extraction-plan.md)。

## [0.1.0-beta.0] - 2026-11-10

### Added

- 从 providers 中独立出 `/subagent-model`：全局模型与变体选择、持久策略、执行前强制覆盖。
- 工具成功返回末尾告知本次强制模型，保留前台/后台、并发与失败边界。
- 独立 server / TUI / RPC 入口与 npm 包形态，无运行时依赖。
