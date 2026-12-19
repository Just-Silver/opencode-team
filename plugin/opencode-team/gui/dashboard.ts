import ui from "@opencode/ui"

import { batchTargets, canApplyBatch } from "./batch.ts"
import {
  activeIDFor,
  canSaveDraftFor,
  configAgentFor,
  groupsFor,
  visibleRowsFor,
} from "./derive.ts"
import {
  batchDraftReady,
  batchModelRef,
  draftDirty,
  draftNeedsVariantChoice,
  currentModelOf,
  currentVariantRemoved,
  emptyBatchDraft,
  filterModelGroups,
  modelFilterFromValue,
  modelFilterValue,
  providerFilterOptions,
  type BatchModelDraft,
  type LeaveRequest,
  type LeaveTarget,
  type ModelFilter,
} from "./draft.ts"
import {
  describeModel,
  effectTone,
  formatContextWindow,
  formatModelPrice,
  modelGroups,
  modelRefOf,
  parseModelRef,
  providerLabel,
  resolveModel,
  roleLabel,
  variantsFor,
  type DashboardAgent,
  type DashboardGroup,
  type ModelInfo,
  type PermissionEffect,
  type Tone as ModelTone,
} from "./model.ts"
import { errorMessage } from "./policy.ts"
import type { ControllerState, OperationFeedback } from "./state.ts"

export interface DashboardActions {
  refresh(): void
  selectAgent(id: string): void
  openModel(agent: DashboardAgent): void
  requestClear(agent: DashboardAgent): void
  cancelClear(): void
  confirmClear(): void
  requestLeave(target: LeaveTarget): void
  stayEditing(): void
  discardChanges(): void
  saveAndLeave(): void
  saveDraft(): void
  requestBatch(): void
  closeBatch(): void
  backToBatchModel(): void
  goBatchTargets(): void
  goBatchConfirm(): void
  toggleBatch(id: string): void
  toggleBatchVisible(): void
  pruneBatchSelection(): void
  applyBatch(): void
  selectModel(ref: string, batch: boolean): void
  selectVariant(variant: string | undefined, batch: boolean): void
  setEditorFilter(filter: ModelFilter): void
  refreshFavoriteGroups(announce: boolean): void
  toggleFavorite(ref: string, favorite: boolean): void
  setDefaultAgent(enabled: boolean): void
  setDetailOpen(section: "permissions" | "prompt", open: boolean): void
  escape(): void
}

export interface DashboardEditors {
  readonly agent: Editor
  readonly model: Editor
  readonly target: Editor
}

export interface RenderEnv {
  readonly actions: DashboardActions
  readonly editors: DashboardEditors
}

function toneColor(tone: ModelTone): Color {
  if (tone === "success") return "status-success"
  if (tone === "warning") return "status-warning"
  if (tone === "error") return "status-danger"
  if (tone === "accent" || tone === "info") return "text-interactive"
  return "text-base"
}

function badgeVariant(tone: ModelTone): "neutral" | "accent" | "subtle" | "warning" | "danger" | "success" {
  if (tone === "success") return "success"
  if (tone === "warning") return "warning"
  if (tone === "error") return "danger"
  if (tone === "accent") return "accent"
  if (tone === "info") return "accent"
  return "neutral"
}

function effectLabel(effect: PermissionEffect): string {
  if (effect === "allow") return "允许"
  if (effect === "deny") return "拒绝"
  return "询问"
}

function clearTargetLabel(agent: DashboardAgent): string {
  if (!agent.known) return "原生 / Agent 配置（Agent 重新可用时生效）"
  if (agent.mode === "primary") return "OpenCode 会话选择（原生）"
  return agent.hostModel === undefined
    ? "原生继承：继承调用方模型"
    : `Agent 配置的 ${agent.hostModel}`
}

function restoreMessage(agent: DashboardAgent): string {
  if (!agent.known) {
    return `${agent.name} 已不在当前团队视图中。清除旧覆盖后该行不再显示；如果 Agent 重新可用，将按宿主配置展示。`
  }
  if (agent.mode === "primary") {
    return `清除 ${agent.name} 的团队模型覆盖后，主代理模型仍由 OpenCode 会话选择；团队策略只覆盖子代理。`
  }
  return `清除 ${agent.name} 的团队模型覆盖后，将回到${clearTargetLabel(agent)}。团队覆盖优先于 Agent 配置。`
}

function banner(
  key: string,
  tone: "info" | "warning" | "error",
  title: string,
  body: UiNode[],
): UiNode {
  const fill = tone === "error" ? "status-danger-bg" : tone === "warning" ? "status-warning-bg" : "status-info-bg"
  const border = tone === "error" ? "status-danger" : tone === "warning" ? "status-warning" : "status-info"
  return ui.col(
    {
      key,
      w: "full",
      fill,
      border,
      radius: 4,
      pad: 8,
      gap: 4,
      role: tone === "error" ? "alert" : "status",
    },
    [
      ui.text(title, { size: 13, weight: "semibold", color: "text-strong" }),
      ...body,
    ],
  )
}

function loadingView(text: string): UiNode {
  return ui.row(
    { key: "team-loading", w: "full", grow: 1, gap: 8, align: "center", justify: "center", pad: 24 },
    [ui.loader({ key: "team-loading-spinner" }), ui.text(text, { size: 13, color: "text-weak" })],
  )
}

function emptyMessage(text: string): UiNode {
  return ui.text(text, { key: "team-empty", size: 13, color: "text-weak", wrap: true, py: 12 })
}

function statusBar(feedback: OperationFeedback | undefined): UiNode {
  const color = feedback === undefined ? "text-weak" : toneColor(feedback.tone)
  const marker = feedback === undefined
    ? ""
    : feedback.tone === "success"
      ? "✓"
      : feedback.tone === "info"
        ? "·"
        : "!"
  return ui.frame(
    {
      key: "operation-status",
      w: "full",
      h: 36,
      direction: "row",
      border: "border-weak",
      borderSides: [1, 0, 0, 0],
      pad: 0,
    },
    [
      ui.col({ key: "operation-status-scroll", w: "full", h: "full", scrollY: true, px: 12, py: 6, gap: 0 }, [
        feedback === undefined
          ? null
          : ui.row({ key: "operation-feedback", w: "full", gap: 6, align: "start" }, [
              ui.text(marker, { key: "operation-marker", size: 12, weight: "bold", color }),
              ui.text(feedback.message, { key: "operation-text", size: 12, color, wrap: true }),
            ]),
      ]),
    ],
  )
}

function renderDefaultRow(view: View, ctrl: ControllerState, env: RenderEnv): UiNode {
  const data = ctrl.data!
  const available = data.agentsSupported && data.agents.some((agent) =>
    agent.id === "orchestrator" && agent.hidden !== true && agent.mode !== "subagent"
  )
  const meta = available
    ? data.defaultAgent
      ? "新会话默认使用 Orchestrator"
      : "新会话默认代理跟随 OpenCode 配置"
    : "当前不可用，不会修改默认代理"
  return ui.row(
    {
      key: "default-agent-row",
      w: "full",
      fill: "surface-1",
      border: "border-weak",
      radius: 4,
      pad: 8,
      gap: 8,
      align: "center",
      wrap: true,
    },
    [
      ui.col({ key: "default-agent-text", grow: 1, minW: 160, gap: 2 }, [
        ui.row({ key: "default-agent-line", gap: 6, align: "center", wrap: true }, [
          ui.text("默认代理", { key: "default-agent-label", size: 13, weight: "medium", color: "text-strong" }),
          ui.text("Orchestrator", { key: "default-agent-target", size: 13, color: "text-base" }),
        ]),
        ui.text(meta, {
          key: "default-agent-meta",
          size: 12,
          color: available ? "text-weak" : "status-warning",
          wrap: true,
        }),
      ]),
      available
        ? ui.switch({
            key: "default-agent-switch",
            checked: data.defaultAgent,
            disabled: ctrl.busy || ctrl.saving,
            label: "新会话默认使用 Orchestrator",
            onChange: view.Handler((event) => {
              env.actions.setDefaultAgent(event.checked === true)
            }),
          })
        : ui.badge({ key: "default-agent-unavailable", text: "开关不可用", variant: "warning" }),
    ],
  )
}

function renderAgentList(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  groups: readonly DashboardGroup[],
  selectedID: string,
  height: number | undefined,
): UiNode {
  const locked = ctrl.batchStep !== undefined
  const disabled = ctrl.busy || ctrl.saving || locked
  const children: UiNode[] = []
  if (groups.length === 0) {
    children.push(emptyMessage("没有匹配的 Agent。"))
  } else {
    for (const group of groups) {
      children.push(
        ui.col({ key: `agent-group-${group.key}`, w: "full", gap: 2 }, [
          ui.row(
            { key: `agent-group-head-${group.key}`, w: "full", justify: "between", align: "center", px: 6, pt: 8, pb: 2 },
            [
              ui.text(group.title, {
                key: `agent-group-title-${group.key}`,
                size: 11,
                weight: "medium",
                color: group.key === "unavailable" ? "status-warning" : "text-weak",
                truncate: true,
                shrink: true,
                grow: 1,
              }),
              ui.text(String(group.count), { key: `agent-group-count-${group.key}`, size: 11, color: "text-weak" }),
            ],
          ),
          ...group.agents.map((agent) => {
            const selected = agent.id === selectedID
            return ui.col(
              {
                key: `agent-row-${agent.id}`,
                w: "full",
                role: "button",
                label: `${agent.name}，${agent.modelLabel}`,
                focusable: true,
                disabled,
                hover: "surface-hover",
                press: "surface-press",
                fill: selected ? "surface-selected" : undefined,
                radius: 4,
                px: 6,
                py: 4,
                gap: 1,
                onPress: view.Handler(() => {
                  if (!disabled) env.actions.selectAgent(agent.id)
                }),
              },
              [
                ui.row({ key: `agent-line-${agent.id}`, w: "full", gap: 4, align: "center" }, [
                  ui.text(agent.name, {
                    key: `agent-name-${agent.id}`,
                    size: 13,
                    weight: "medium",
                    color: "text-strong",
                    truncate: true,
                    shrink: true,
                    grow: 1,
                  }),
                  agent.source === "team"
                    ? ui.box({ key: `agent-team-dot-${agent.id}`, w: 6, h: 6, radius: 3, fill: "accent" })
                    : null,
                ]),
                ui.row({ key: `agent-model-line-${agent.id}`, w: "full", gap: 3, align: "center" }, [
                  ui.text(agent.modelParts.model, {
                    key: `agent-model-${agent.id}`,
                    size: 12,
                    color: "text-base",
                    truncate: true,
                    shrink: true,
                    grow: 1,
                    help: agent.modelLabel,
                  }),
                  agent.modelParts.variant === undefined
                    ? null
                    : ui.text(`· ${agent.modelParts.variant}`, {
                        key: `agent-variant-${agent.id}`,
                        size: 12,
                        color: "text-weak",
                        noWrap: true,
                      }),
                ]),
                agent.modelParts.provider === undefined
                  ? null
                  : ui.text(agent.modelParts.provider, {
                      key: `agent-provider-${agent.id}`,
                      size: 11,
                      color: "text-weak",
                      truncate: true,
                    }),
              ],
            )
          }),
        ]),
      )
    }
  }
  return ui.col(
    {
      key: "agent-list",
      w: "full",
      ...(height === undefined ? { grow: 1, minH: 0 } : { h: height }),
      fill: "bg-weak",
      gap: 0,
    },
    [
      ui.col({ key: "agent-list-scroll", w: "full", grow: 1, minH: 0, scrollY: true, pad: 4, gap: 2 }, children),
    ],
  )
}

interface BrowserOptions {
  readonly batch: boolean
  readonly current?: string
  readonly chosenRef: string
  readonly dirty: boolean
  readonly modelError?: string
  readonly disabled: boolean
}

function renderModelBrowser(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  options: BrowserOptions,
  short: boolean,
): UiNode[] {
  const data = ctrl.data!
  const models = data.models
  const providers = data.providers
  const query = env.editors.model.Text()
  const liveFavorites = data.favorites
  const snapshot = ctrl.favoritesSnapshot
  const favoriteSet = new Set(liveFavorites)
  const snapshotSet = new Set(snapshot)
  const favoritesChanged =
    favoriteSet.size !== snapshotSet.size || [...favoriteSet].some((ref) => !snapshotSet.has(ref))

  const isFavorite = (ref: string): boolean =>
    Object.prototype.hasOwnProperty.call(ctrl.optimistic, ref) ? ctrl.optimistic[ref] === true : liveFavorites.includes(ref)

  let groupedFavorites: readonly string[]
  if (ctrl.editorFilter.kind === "favorites") {
    const next = new Set(liveFavorites)
    for (const [ref, value] of Object.entries(ctrl.optimistic)) {
      if (value) next.add(ref)
      else next.delete(ref)
    }
    groupedFavorites = [...next]
  } else {
    groupedFavorites = snapshot
  }

  const groups = modelGroups(models, providers, query, groupedFavorites, options.current)
  const visibleGroups = filterModelGroups(groups, ctrl.editorFilter)

  const renderGroups = visibleGroups
    .map((group) =>
      group.favoriteGroup === true
        ? { ...group, models: group.models.filter((model) => isFavorite(modelRefOf(model))) }
        : group,
    )
    .filter((group) => group.models.length > 0)
  const restored = new Map<string, ModelInfo[]>()
  for (const group of visibleGroups) {
    if (group.favoriteGroup !== true) continue
    for (const model of group.models) {
      if (isFavorite(modelRefOf(model))) continue
      const list = restored.get(model.providerID) ?? []
      list.push(model)
      restored.set(model.providerID, list)
    }
  }
  for (const [providerID, restoredModels] of restored) {
    const index = renderGroups.findIndex((group) => group.providerID === providerID)
    if (index >= 0) {
      renderGroups[index] = {
        ...renderGroups[index]!,
        models: [...renderGroups[index]!.models, ...restoredModels],
      }
    } else {
      renderGroups.push({
        providerID,
        providerName: providerLabel(providers, providerID),
        models: restoredModels,
      })
    }
  }
  const visibleCount = renderGroups.reduce((total, group) => total + group.models.length, 0)
  const filters = [
    { value: modelFilterValue({ kind: "all" }), label: "全部" },
    { value: "__favorites__", label: "收藏" },
    ...providerFilterOptions(models, providers),
  ]

  const nodes: UiNode[] = []
  if (options.modelError !== undefined) {
    nodes.push(
      banner("model-error-banner", "warning", "模型目录不可用", [
        ui.text(options.modelError, { key: "model-error-text", size: 12, color: "text-base", wrap: true }),
        ui.text(
          options.batch
            ? "无法选择模型并批量应用，请重新读取模型目录。"
            : "模型名称回退为原始引用；无法保存新模型，但仍然可以清除团队覆盖。",
          { key: "model-error-hint", size: 12, color: "text-weak", wrap: true },
        ),
        ui.button({
          key: "model-error-refresh",
          text: "重新读取模型目录",
          size: "small",
          variant: "neutral",
          disabled: ctrl.loading || ctrl.busy,
          loading: ctrl.loading,
          onPress: view.Handler(() => env.actions.refresh()),
        }),
      ]),
    )
  }
  if (models.length === 0 && options.modelError === undefined) {
    nodes.push(
      banner("model-empty-banner", "warning", "没有可用模型", [
        ui.text(
          options.batch
            ? "模型目录为空，无法批量应用，请重新读取模型目录。"
            : "模型目录为空，无法选择模型；仍然可以清除团队覆盖。",
          { key: "model-empty-text", size: 12, color: "text-base", wrap: true },
        ),
        ui.button({
          key: "model-empty-refresh",
          text: "重新读取模型目录",
          size: "small",
          variant: "neutral",
          disabled: ctrl.loading || ctrl.busy,
          loading: ctrl.loading,
          onPress: view.Handler(() => env.actions.refresh()),
        }),
      ]),
    )
  }

  nodes.push(
    ui.row({ key: "model-filter-row", w: "full", gap: 6, align: "center", wrap: true }, [
      ui.field({
        key: "model-search",
        editor: env.editors.model,
        grow: 1,
        minW: 160,
        placeholder: "模型 / Provider / ID…",
        icon: "magnifying-glass",
        clearable: query !== "",
        label: "搜索模型",
        disabled: options.disabled,
        keys: ["Escape"],
      }),
      ui.select({
        key: "provider-filter",
        label: "Provider",
        value: modelFilterValue(ctrl.editorFilter),
        options: filters,
        w: 150,
        disabled: options.disabled,
        onChange: view.Handler((event) => {
          const value = event.value
          if (value === undefined || value === modelFilterValue(ctrl.editorFilter)) return
          env.actions.setEditorFilter(modelFilterFromValue(value))
        }),
      }),
      ui.iconButton({
        key: "refresh-favorites",
        icon: "refresh",
        label: "刷新收藏分组",
        help: favoritesChanged ? "有新收藏，刷新分组" : "刷新收藏分组",
        variant: "ghost",
        size: "small",
        color: favoritesChanged ? "status-warning" : undefined,
        disabled: options.disabled,
        onPress: view.Handler(() => env.actions.refreshFavoriteGroups(true)),
      }),
    ]),
  )

  const listChildren: UiNode[] = []
  if (renderGroups.length === 0) {
    const message = query.trim() === ""
      ? ctrl.editorFilter.kind === "favorites"
        ? "还没有收藏的模型。"
        : "模型目录为空，无法选择模型。"
      : "没有匹配的模型。"
    listChildren.push(emptyMessage(message))
  } else {
    for (const group of renderGroups) {
      listChildren.push(
        ui.col({ key: `model-group-${group.providerID}`, w: "full", gap: 1 }, [
          ui.row(
            { key: `model-group-head-${group.providerID}`, w: "full", justify: "between", align: "center", px: 6, pt: 6, pb: 2 },
            [
              ui.text(
                group.favoriteGroup === true ? "FAVORITES" : group.providerName.toUpperCase(),
                {
                  key: `model-group-title-${group.providerID}`,
                  size: 11,
                  weight: "medium",
                  color: group.favoriteGroup === true ? "text-interactive" : "text-weak",
                  truncate: true,
                  shrink: true,
                  grow: 1,
                },
              ),
              ui.text(String(group.models.length), {
                key: `model-group-count-${group.providerID}`,
                size: 11,
                color: "text-weak",
              }),
            ],
          ),
          ...group.models.map((model) => {
            const ref = modelRefOf(model)
            const chosen = ref === options.chosenRef
            const isCurrent = options.current !== undefined && ref === options.current
            const favorite = isFavorite(ref)
            return ui.row(
              {
                key: `model-row-${ref}`,
                w: "full",
                gap: 2,
                align: "center",
                radius: 4,
                fill: chosen ? "surface-selected" : undefined,
                hover: "surface-hover",
              },
              [
                ui.row(
                  {
                    key: `model-pick-${ref}`,
                    grow: 1,
                    minW: 0,
                    gap: 4,
                    align: "center",
                    role: "button",
                    label: `${model.name || model.id}${isCurrent ? "，当前" : ""}`,
                    focusable: true,
                    disabled: options.disabled,
                    px: 6,
                    py: 5,
                    onPress: view.Handler(() => {
                      if (!options.disabled) env.actions.selectModel(ref, options.batch)
                    }),
                  },
                  [
                    ui.text(model.name || model.id, {
                      key: `model-name-${ref}`,
                      size: 13,
                      color: "text-strong",
                      truncate: true,
                      shrink: true,
                      grow: 1,
                      help: model.name || model.id,
                    }),
                    group.favoriteGroup === true
                      ? ui.text(providerLabel(providers, model.providerID), {
                          key: `model-provider-${ref}`,
                          size: 11,
                          color: "text-weak",
                          truncate: true,
                          maxW: 110,
                        })
                      : null,
                    isCurrent
                      ? ui.badge({ key: `model-current-${ref}`, text: "当前", variant: "accent" })
                      : null,
                    chosen && options.dirty && !isCurrent
                      ? ui.badge({ key: `model-pending-${ref}`, text: "待保存", variant: "warning" })
                      : null,
                  ],
                ),
                ui.iconButton({
                  key: `model-favorite-${ref}`,
                  icon: favorite ? "star-filled" : "star",
                  size: "small",
                  variant: "ghost",
                  color: favorite ? "status-warning" : "icon-weak",
                  pressed: favorite,
                  label: favorite ? "取消收藏" : "添加收藏",
                  help: favorite ? "取消收藏" : "添加收藏",
                  disabled: options.disabled,
                  onPress: view.Handler(() => {
                    if (!options.disabled) env.actions.toggleFavorite(ref, !favorite)
                  }),
                }),
              ],
            )
          }),
        ]),
      )
    }
  }

  nodes.push(
    ui.col(
      {
        key: "model-list",
        w: "full",
        grow: short ? undefined : 1,
        minH: short ? undefined : 0,
        ...(short ? { maxH: 260 } : {}),
        fill: "bg-base",
        border: "border-weak",
        radius: 4,
        pad: 4,
        gap: 2,
        scrollY: true,
      },
      listChildren,
    ),
  )

  nodes.push(
    ui.row({ key: "model-count-row", w: "full", gap: 4, align: "center" }, [
      ctrl.loading
        ? ui.loader({ key: "model-count-loader" })
        : null,
      ui.text(
        ctrl.loading ? "正在刷新…" : `${visibleCount} / ${models.length} 个模型`,
        { key: "model-count-text", size: 12, color: "text-weak" },
      ),
    ]),
  )
  return nodes
}

function candidateMeta(model: ModelInfo | undefined): string {
  if (model === undefined) return "上下文与价格：未提供"
  const context = formatContextWindow(model.limit?.context ?? 0)
  const price = formatModelPrice(model)
  return `上下文 ${context}${price === undefined ? "" : ` · ${price}`}`
}

function candidateName(model: ModelInfo | undefined, baseRef: string): string {
  if (model !== undefined) return model.name || model.id
  return baseRef === "" ? "请选择模型" : baseRef
}

function candidateId(model: ModelInfo | undefined, baseRef: string): string {
  if (model !== undefined) return modelRefOf(model)
  return baseRef === "" ? "—" : `${baseRef}（目录不可用）`
}

function renderVariantButtons(
  view: View,
  env: RenderEnv,
  draft: { readonly variant?: string },
  variants: readonly string[],
  selectedModel: ModelInfo | undefined,
  disabled: boolean,
): UiNode {
  if (selectedModel === undefined) {
    return ui.text("请先选择模型", { key: "variant-pick-model", size: 12, color: "text-weak" })
  }
  if (variants.length === 0) {
    return ui.text("此模型没有可用的 Variant", { key: "variant-none", size: 12, color: "text-weak" })
  }
  const buttons: UiNode[] = [
    ui.button({
      key: "variant-default",
      text: "默认",
      size: "small",
      variant: draft.variant === undefined ? "contrast" : "neutral",
      pressed: draft.variant === undefined,
      disabled,
      onPress: view.Handler(() => {
        if (!disabled) env.actions.selectVariant(undefined, false)
      }),
    }),
  ]
  for (const id of variants) {
    buttons.push(
      ui.button({
        key: `variant-${id}`,
        text: id,
        size: "small",
        variant: draft.variant === id ? "contrast" : "neutral",
        pressed: draft.variant === id,
        disabled,
        onPress: view.Handler(() => {
          if (!disabled) env.actions.selectVariant(id, false)
        }),
      }),
    )
  }
  return ui.row({ key: "variant-list", grow: 1, minW: 0, gap: 4, align: "center", scrollX: true }, buttons)
}

function renderBatchVariantButtons(
  view: View,
  env: RenderEnv,
  draft: { readonly variant?: string },
  variants: readonly string[],
  selectedModel: ModelInfo | undefined,
  disabled: boolean,
): UiNode {
  if (selectedModel === undefined) {
    return ui.text("请先选择模型", { key: "batch-variant-pick-model", size: 12, color: "text-weak" })
  }
  if (variants.length === 0) {
    return ui.text("此模型没有可用的 Variant", { key: "batch-variant-none", size: 12, color: "text-weak" })
  }
  const buttons: UiNode[] = [
    ui.button({
      key: "batch-variant-default",
      text: "默认",
      size: "small",
      variant: draft.variant === undefined ? "contrast" : "neutral",
      pressed: draft.variant === undefined,
      disabled,
      onPress: view.Handler(() => {
        if (!disabled) env.actions.selectVariant(undefined, true)
      }),
    }),
  ]
  for (const id of variants) {
    buttons.push(
      ui.button({
        key: `batch-variant-${id}`,
        text: id,
        size: "small",
        variant: draft.variant === id ? "contrast" : "neutral",
        pressed: draft.variant === id,
        disabled,
        onPress: view.Handler(() => {
          if (!disabled) env.actions.selectVariant(id, true)
        }),
      }),
    )
  }
  return ui.row({ key: "batch-variant-list", grow: 1, minW: 0, gap: 4, align: "center", scrollX: true }, buttons)
}

function renderModelEditor(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  agent: DashboardAgent,
  short: boolean,
): UiNode {
  const data = ctrl.data!
  const draft = ctrl.draft!
  const models = data.models
  const current = currentModelOf(agent)
  const currentModel = current.base === undefined ? undefined : resolveModel(models, current.base)
  const selectedModel = draft.baseRef === "" ? undefined : resolveModel(models, draft.baseRef)
  const variants = variantsFor(selectedModel)
  const dirty = draftDirty(draft, agent)
  const needsVariant = draftNeedsVariantChoice(draft, agent, models, data.modelError)
  const variantRemoved = currentVariantRemoved(agent, models, data.modelError)
  const currentMissing = current.base !== undefined && currentModel === undefined && data.modelError === undefined
  const confirmingClear = ctrl.pendingClearID === agent.id
  const busy = ctrl.busy || ctrl.saving
  const disabled = busy || confirmingClear
  const status = !agent.known
    ? "当前 Agent 不可用，只能清除覆盖"
    : data.modelError !== undefined
      ? "模型目录不可用，无法保存"
      : needsVariant
        ? "当前 Variant 不可用，请明确选择"
        : draft.baseRef === ""
          ? "请明确选择一个模型后再保存"
          : dirty
            ? "待保存更改"
            : currentMissing
              ? "当前模型不在目录"
              : "与当前配置一致"
  const candidate = candidateName(selectedModel, draft.baseRef)
  const candidateRef = candidateId(selectedModel, draft.baseRef)
  const meta = candidateMeta(selectedModel)

  const body: UiNode[] = []
  if (!agent.known) {
    body.push(ui.text("该 Agent 已不在团队视图中，只能清除旧覆盖；模型目录不可用时也仍然可以清除。", {
      key: "editor-unknown",
      role: "status",
      size: 12,
      color: "status-warning",
      wrap: true,
    }))
  }
  if (currentMissing) {
    body.push(ui.text(
      "当前生效模型不在目录中；详情保留实际引用，不会自动换成别的模型。请选择模型后保存，或清除团队覆盖。",
      { key: "editor-missing", role: "status", size: 12, color: "status-warning", wrap: true },
    ))
  }
  if (variantRemoved) {
    body.push(ui.text(
      `当前生效 Variant「${current.variant}」已从模型目录移除；详情保留实际引用，不会静默改为默认。`,
      { key: "editor-variant-removed", role: "status", size: 12, color: "status-warning", wrap: true },
    ))
  }

  if (confirmingClear) {
    body.push(
      ui.col(
        {
          key: "editor-clear-confirm",
          w: "full",
          fill: "status-danger-bg",
          border: "status-danger",
          radius: 4,
          pad: 10,
          gap: 8,
          role: "group",
          label: "确认清除团队覆盖",
        },
        [
          ui.text(restoreMessage(agent), { key: "editor-clear-message", size: 12, color: "text-strong", wrap: true }),
          ui.row({ key: "editor-clear-actions", w: "full", gap: 6, wrap: true }, [
            ui.button({
              key: "editor-clear-confirm-button",
              text: "确认清除",
              size: "small",
              variant: "danger",
              disabled: busy,
              loading: busy,
              onPress: view.Handler(() => env.actions.confirmClear()),
            }),
            ui.button({
              key: "editor-clear-cancel",
              text: "取消",
              size: "small",
              variant: "neutral",
              disabled: busy,
              onPress: view.Handler(() => env.actions.cancelClear()),
            }),
          ]),
        ],
      ),
    )
  } else {
    body.push(
      ui.col(
        { key: "editor-candidate", w: "full", fill: "surface-1", border: "border-weak", radius: 4, pad: 10, gap: 4 },
        [
          ui.col({ key: "candidate-effective", w: "full", gap: 1 }, [
            ui.text("当前生效", { key: "candidate-effective-label", size: 11, color: "text-weak" }),
            ui.text(agent.modelLabel, {
              key: "candidate-effective-value",
              size: 12,
              color: "text-base",
              truncate: true,
              help: agent.modelLabel,
            }),
          ]),
          ui.text("候选模型", { key: "candidate-label", size: 11, color: "text-weak" }),
          ui.text(candidate, {
            key: "candidate-name",
            size: 14,
            weight: "semibold",
            color: "text-strong",
            truncate: true,
            help: candidate,
          }),
          ui.text(candidateRef, {
            key: "candidate-id",
            size: 11,
            mono: true,
            color: "text-weak",
            truncate: true,
            help: candidateRef,
          }),
          ui.text(meta, {
            key: "candidate-meta",
            size: 11,
            color: "text-weak",
            truncate: true,
            help: meta,
          }),
          ui.row({ key: "candidate-variant-line", w: "full", minH: 32, gap: 8, align: "center" }, [
            ui.text("Variant", { key: "candidate-variant-label", size: 12, color: "text-weak", noWrap: true }),
            renderVariantButtons(view, env, draft, variants, selectedModel, disabled),
          ]),
          ui.row({ key: "candidate-status-row", w: "full", gap: 8, align: "center", wrap: true }, [
            ui.text(status, {
              key: "candidate-status",
              size: 12,
              color: dirty ? "status-warning" : "text-weak",
              wrap: true,
              grow: 1,
            }),
            ui.row({ key: "candidate-actions", gap: 4, align: "center", wrap: true }, [
              agent.canRestore
                ? ui.button({
                    key: "editor-clear",
                    text: "清除团队覆盖",
                    size: "small",
                    variant: "ghost-muted",
                    disabled,
                    onPress: view.Handler(() => env.actions.requestClear(agent)),
                  })
                : null,
              ui.button({
                key: "editor-cancel",
                text: "取消",
                size: "small",
                variant: "neutral",
                disabled: busy,
                onPress: view.Handler(() => env.actions.requestLeave({ kind: "back" })),
              }),
              ui.button({
                key: "editor-save",
                text: "保存模型",
                size: "small",
                variant: "contrast",
                disabled: disabled || !canSaveDraftFor(ctrl),
                loading: ctrl.saving,
                onPress: view.Handler(() => env.actions.saveDraft()),
              }),
            ]),
          ]),
        ],
      ),
    )
  }

  return ui.col({ key: "team-editor", w: "full", ...(short ? {} : { h: "full", minH: 0 }), gap: 8 }, [
    ui.row({ key: "editor-head", w: "full", gap: 6, align: "center" }, [
      ui.iconButton({
        key: "editor-back",
        icon: "arrow-left",
        label: "返回",
        variant: "ghost",
        size: "small",
        disabled: busy,
        onPress: view.Handler(() => env.actions.requestLeave({ kind: "back" })),
      }),
      ui.text(`${agent.name} / 模型配置`, {
        key: "editor-title",
        size: 14,
        weight: "semibold",
        color: "text-strong",
        truncate: true,
        shrink: true,
        grow: 1,
        help: `${agent.name} / 模型配置`,
      }),
    ]),
    ...body,
    ...renderModelBrowser(view, ctrl, env, {
      batch: false,
      ...(current.base === undefined ? {} : { current: current.base }),
      chosenRef: draft.baseRef,
      dirty,
      ...(data.modelError === undefined ? {} : { modelError: data.modelError }),
      disabled,
    }, short),
  ])
}

function renderBatchModelPicker(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  short: boolean,
): UiNode {
  const data = ctrl.data!
  const draft: BatchModelDraft = ctrl.batchDraft ?? emptyBatchDraft()
  const models = data.models
  const selectedModel = draft.baseRef === "" ? undefined : resolveModel(models, draft.baseRef)
  const variants = variantsFor(selectedModel)
  const variantInvalid = draft.variant !== undefined &&
    selectedModel !== undefined &&
    !variants.includes(draft.variant)
  const busy = ctrl.busy || ctrl.saving
  const rows = visibleRowsFor(ctrl, "")
  const canContinue = batchTargets(rows).length > 0 &&
    batchDraftReady(draft, models, data.modelError)
  const candidate = candidateName(selectedModel, draft.baseRef)
  const candidateRef = candidateId(selectedModel, draft.baseRef)
  const meta = candidateMeta(selectedModel)
  const status = data.modelError !== undefined
    ? "模型目录不可用，无法继续"
    : draft.baseRef === ""
      ? "请选择模型"
      : selectedModel === undefined
        ? "所选模型已不在目录中，请重新选择"
        : variantInvalid
          ? "所选 Variant 已不在目录中，请重新选择"
          : "下一步选择要应用此模型的子代理"
  return ui.col({ key: "team-batch-picker", w: "full", ...(short ? {} : { h: "full", minH: 0 }), gap: 8 }, [
    ui.row({ key: "batch-picker-head", w: "full", gap: 6, align: "center" }, [
      ui.iconButton({
        key: "batch-picker-back",
        icon: "arrow-left",
        label: "取消批量修改",
        variant: "ghost",
        size: "small",
        disabled: busy,
        onPress: view.Handler(() => env.actions.closeBatch()),
      }),
      ui.text("批量修改模型 / 选择模型", {
        key: "batch-picker-title",
        size: 14,
        weight: "semibold",
        color: "text-strong",
        truncate: true,
        shrink: true,
        grow: 1,
      }),
    ]),
    ui.text("先确定一次模型和 Variant，再选择要应用的目标子代理。", {
      key: "batch-picker-note",
      size: 12,
      color: "text-weak",
      wrap: true,
    }),
    ui.col(
      { key: "batch-candidate", w: "full", fill: "surface-1", border: "border-weak", radius: 4, pad: 10, gap: 4 },
      [
        ui.col({ key: "batch-candidate-effective", w: "full", gap: 1 }, [
          ui.text("批量应用", { key: "batch-candidate-label", size: 11, color: "text-weak" }),
          ui.text("选中目标后统一写入团队覆盖", { key: "batch-candidate-hint", size: 12, color: "text-base", wrap: true }),
        ]),
        ui.text("候选模型", { key: "batch-candidate-model-label", size: 11, color: "text-weak" }),
        ui.text(candidate, {
          key: "batch-candidate-name",
          size: 14,
          weight: "semibold",
          color: "text-strong",
          truncate: true,
          help: candidate,
        }),
        ui.text(candidateRef, {
          key: "batch-candidate-id",
          size: 11,
          mono: true,
          color: "text-weak",
          truncate: true,
          help: candidateRef,
        }),
        ui.text(meta, {
          key: "batch-candidate-meta",
          size: 11,
          color: "text-weak",
          truncate: true,
          help: meta,
        }),
        ui.row({ key: "batch-candidate-variant-line", w: "full", minH: 32, gap: 8, align: "center" }, [
          ui.text("Variant", { key: "batch-variant-label", size: 12, color: "text-weak", noWrap: true }),
          renderBatchVariantButtons(view, env, draft, variants, selectedModel, busy),
        ]),
        ui.row({ key: "batch-candidate-status-row", w: "full", gap: 8, align: "center", wrap: true }, [
          ui.text(status, {
            key: "batch-candidate-status",
            size: 12,
            color: variantInvalid ? "status-warning" : "text-weak",
            wrap: true,
            grow: 1,
          }),
          ui.row({ key: "batch-candidate-actions", gap: 4, align: "center", wrap: true }, [
            ui.button({
              key: "batch-cancel",
              text: "取消",
              size: "small",
              variant: "neutral",
              disabled: busy,
              onPress: view.Handler(() => env.actions.closeBatch()),
            }),
            ui.button({
              key: "batch-next-targets",
              text: "下一步：选择 Agent",
              size: "small",
              variant: "contrast",
              disabled: busy || !canContinue,
              onPress: view.Handler(() => env.actions.goBatchTargets()),
            }),
          ]),
        ]),
      ],
    ),
    ...renderModelBrowser(view, ctrl, env, {
      batch: true,
      chosenRef: draft.baseRef,
      dirty: false,
      ...(data.modelError === undefined ? {} : { modelError: data.modelError }),
      disabled: busy,
    }, short),
  ])
}

function renderBatchTargets(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  short: boolean,
): UiNode {
  const data = ctrl.data!
  const busy = ctrl.busy || ctrl.saving
  const rows = visibleRowsFor(ctrl, "")
  const allTargets = batchTargets(rows)
  const query = env.editors.target.Text()
  const visibleTargets = batchTargets(rows, query)
  const selected = new Set(ctrl.batchSelected)
  const expired = ctrl.batchSelected.some((id) => !allTargets.some((agent) => agent.id === id))
  const canNext = canApplyBatch(rows, selected) && batchDraftReady(
    ctrl.batchDraft ?? emptyBatchDraft(),
    data.models,
    data.modelError,
  )
  const modelUnavailable = !batchDraftReady(ctrl.batchDraft ?? emptyBatchDraft(), data.models, data.modelError)
  const allVisibleSelected = visibleTargets.length > 0 &&
    visibleTargets.every((agent) => selected.has(agent.id))
  const listChildren: UiNode[] = []
  if (visibleTargets.length === 0) {
    listChildren.push(emptyMessage(query.trim() === "" ? "没有可批量配置的子代理。" : "没有匹配的子代理。"))
  } else {
    for (const agent of visibleTargets) {
      const checked = selected.has(agent.id)
      listChildren.push(
        ui.row(
          {
            key: `batch-target-${agent.id}`,
            w: "full",
            role: "checkbox",
            label: `${agent.name}，当前模型 ${agent.modelLabel}`,
            focusable: true,
            disabled: busy,
            fill: checked ? "surface-selected" : undefined,
            hover: "surface-hover",
            radius: 4,
            px: 6,
            py: 4,
            gap: 8,
            align: "start",
            onPress: view.Handler(() => {
              if (!busy) env.actions.toggleBatch(agent.id)
            }),
          },
          [
            ui.box(
              {
                key: `batch-check-${agent.id}`,
                w: 18,
                h: 18,
                radius: 3,
                border: checked ? "border-focus" : "border-base",
                fill: checked ? "accent-subtle" : "bg-base",
                center: true,
                mt: 1,
              },
              [ui.text(checked ? "✓" : "", { key: `batch-check-mark-${agent.id}`, size: 11, color: "text-interactive" })],
            ),
            ui.col({ key: `batch-target-text-${agent.id}`, grow: 1, minW: 0, gap: 1 }, [
              ui.row({ key: `batch-target-line-${agent.id}`, w: "full", gap: 4, align: "center" }, [
                ui.text(agent.name, {
                  key: `batch-target-name-${agent.id}`,
                  size: 13,
                  weight: "medium",
                  color: "text-strong",
                  truncate: true,
                  shrink: true,
                  grow: 1,
                }),
                agent.source === "team"
                  ? ui.box({ key: `batch-target-dot-${agent.id}`, w: 6, h: 6, radius: 3, fill: "accent" })
                  : null,
                ui.text(agent.modelParts.model, {
                  key: `batch-target-model-${agent.id}`,
                  size: 12,
                  color: "text-base",
                  truncate: true,
                  maxW: 160,
                  help: agent.modelLabel,
                }),
              ]),
              ui.text(`当前模型：${agent.modelLabel}`, {
                key: `batch-target-meta-${agent.id}`,
                size: 11,
                color: "text-weak",
                truncate: true,
                help: agent.modelLabel,
              }),
            ]),
          ],
        ),
      )
    }
  }
  const nodes: UiNode[] = [
    ui.row({ key: "batch-targets-head", w: "full", gap: 6, align: "center" }, [
      ui.iconButton({
        key: "batch-targets-back",
        icon: "arrow-left",
        label: "返回选择模型",
        variant: "ghost",
        size: "small",
        disabled: busy,
        onPress: view.Handler(() => env.actions.backToBatchModel()),
      }),
      ui.text("批量修改模型 / 选择 Agent", {
        key: "batch-targets-title",
        size: 14,
        weight: "semibold",
        color: "text-strong",
        truncate: true,
        shrink: true,
        grow: 1,
      }),
    ]),
    ui.row({ key: "batch-targets-toolbar", w: "full", gap: 6, align: "center", wrap: true }, [
      ui.field({
        key: "batch-target-search",
        editor: env.editors.target,
        grow: 1,
        minW: 160,
        placeholder: "Agent 名称 / 角色 / 模型…",
        icon: "magnifying-glass",
        clearable: query !== "",
        label: "搜索目标子代理",
        disabled: busy,
        keys: ["Escape"],
      }),
      ui.button({
        key: "batch-select-visible",
        text: allVisibleSelected ? "取消全选当前列表" : "全选当前列表",
        size: "small",
        variant: "neutral",
        disabled: busy || visibleTargets.length === 0,
        onPress: view.Handler(() => env.actions.toggleBatchVisible()),
      }),
    ]),
    ui.text("默认不勾选任何子代理；只修改勾选项的团队模型，其他 Agent 与未选项保持不变。", {
      key: "batch-targets-note",
      size: 12,
      color: "text-weak",
      wrap: true,
    }),
  ]
  if (expired) {
    nodes.push(
      ui.row(
        {
          key: "batch-expired",
          w: "full",
          fill: "status-warning-bg",
          border: "status-warning",
          radius: 4,
          pad: 6,
          gap: 6,
          align: "center",
          wrap: true,
          role: "alert",
        },
        [
          ui.text("部分已选 Agent 已不在当前团队视图中，请取消勾选或返回重新选择。", {
            key: "batch-expired-text",
            size: 12,
            color: "status-warning",
            wrap: true,
            grow: 1,
          }),
          ui.button({
            key: "batch-prune",
            text: "清除失效选择",
            size: "small",
            variant: "neutral",
            disabled: busy,
            onPress: view.Handler(() => env.actions.pruneBatchSelection()),
          }),
        ],
      ),
    )
  }
  if (modelUnavailable) {
    nodes.push(ui.text("所选模型或 Variant 已不可用，请返回重新选择。", {
      key: "batch-model-unavailable",
      role: "alert",
      size: 12,
      color: "status-warning",
      wrap: true,
    }))
  }
  nodes.push(
    ui.col(
      {
        key: "batch-targets-list",
        w: "full",
        grow: short ? undefined : 1,
        minH: short ? undefined : 0,
        ...(short ? { maxH: 260 } : {}),
        fill: "bg-base",
        border: "border-weak",
        radius: 4,
        pad: 4,
        gap: 2,
        scrollY: true,
      },
      listChildren,
    ),
  )
  nodes.push(
    ui.row(
      { key: "batch-targets-footer", w: "full", gap: 8, align: "center", justify: "between", wrap: true },
      [
        ui.text(
          `已选 ${ctrl.batchSelected.length} 个 · 当前列表 ${visibleTargets.length} / 共 ${allTargets.length} 个`,
          { key: "batch-targets-count", role: "status", size: 12, color: "text-weak", wrap: true, grow: 1 },
        ),
        ui.row({ key: "batch-targets-actions", gap: 4, align: "center", wrap: true }, [
          ui.button({
            key: "batch-targets-cancel",
            text: "取消",
            size: "small",
            variant: "neutral",
            disabled: busy,
            onPress: view.Handler(() => env.actions.closeBatch()),
          }),
          ui.button({
            key: "batch-targets-next",
            text: "下一步：确认",
            size: "small",
            variant: "contrast",
            disabled: busy || !canNext,
            onPress: view.Handler(() => env.actions.goBatchConfirm()),
          }),
        ]),
      ],
    ),
  )
  return ui.col({ key: "team-batch-targets", w: "full", ...(short ? {} : { h: "full", minH: 0 }), gap: 8 }, nodes)
}

function renderBatchConfirm(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  short: boolean,
): UiNode {
  const data = ctrl.data!
  const busy = ctrl.busy || ctrl.saving
  const rows = visibleRowsFor(ctrl, "")
  const allTargets = batchTargets(rows)
  const chosenSet = new Set(ctrl.batchSelected)
  const chosen = allTargets.filter((agent) => chosenSet.has(agent.id))
  const expired = ctrl.batchSelected.some((id) => !allTargets.some((agent) => agent.id === id))
  const draft = ctrl.batchDraft ?? emptyBatchDraft()
  const ref = batchModelRef(draft) ?? ""
  const modelReady = batchDraftReady(draft, data.models, data.modelError)
  const canApply = canApplyBatch(rows, chosenSet) && modelReady
  const modelLabel = ref === ""
    ? ""
    : describeModel(ref, "subagent", data.models, data.providers).label
  const listChildren: UiNode[] = []
  if (chosen.length === 0) {
    listChildren.push(emptyMessage("没有可应用的目标子代理。"))
  } else {
    for (const agent of chosen) {
      listChildren.push(
        ui.col(
          { key: `batch-confirm-${agent.id}`, w: "full", gap: 2, pad: 6, border: "border-weak", radius: 4 },
          [
            ui.text(agent.name, { key: `batch-confirm-name-${agent.id}`, size: 13, weight: "medium", color: "text-strong", wrap: true }),
            ui.text(agent.modelLabel, {
              key: `batch-confirm-current-${agent.id}`,
              size: 12,
              color: "text-weak",
              wrap: true,
              help: agent.modelLabel,
            }),
            ui.text("↓", { key: `batch-confirm-arrow-${agent.id}`, size: 12, color: "text-weak" }),
            ui.text(modelLabel === "" ? ref : modelLabel, {
              key: `batch-confirm-next-${agent.id}`,
              size: 12,
              color: "text-interactive",
              wrap: true,
            }),
          ],
        ),
      )
    }
  }
  const nodes: UiNode[] = [
    ui.row({ key: "batch-confirm-head", w: "full", gap: 6, align: "center" }, [
      ui.iconButton({
        key: "batch-confirm-back",
        icon: "arrow-left",
        label: "返回选择 Agent",
        variant: "ghost",
        size: "small",
        disabled: busy,
        onPress: view.Handler(() => env.actions.goBatchTargets()),
      }),
      ui.text("批量修改模型 / 确认", {
        key: "batch-confirm-title",
        size: 14,
        weight: "semibold",
        color: "text-strong",
        truncate: true,
        shrink: true,
        grow: 1,
      }),
    ]),
    ui.col(
      { key: "batch-confirm-summary", w: "full", fill: "surface-1", border: "border-weak", radius: 4, pad: 10, gap: 3 },
      [
        ui.text("将应用", { key: "batch-confirm-summary-label", size: 11, color: "text-weak" }),
        ui.text(modelLabel === "" ? ref : modelLabel, {
          key: "batch-confirm-summary-name",
          size: 14,
          weight: "semibold",
          color: "text-strong",
          truncate: true,
          help: modelLabel,
        }),
        ui.text(ref, { key: "batch-confirm-summary-ref", size: 11, mono: true, color: "text-weak", wrap: true }),
        ui.text("仅覆盖所选子代理的模型与 Variant；不改动其他团队设置，也不清除未选 Agent 的覆盖。", {
          key: "batch-confirm-summary-note",
          size: 12,
          color: "text-weak",
          wrap: true,
        }),
      ],
    ),
  ]
  if (expired) {
    nodes.push(ui.text("部分已选 Agent 已不在当前团队视图中，请返回重新选择。", {
      key: "batch-confirm-expired",
      role: "alert",
      size: 12,
      color: "status-warning",
      wrap: true,
    }))
  }
  if (!modelReady) {
    nodes.push(ui.text("所选模型或 Variant 已不可用，请返回重新选择。", {
      key: "batch-confirm-model-unavailable",
      role: "alert",
      size: 12,
      color: "status-warning",
      wrap: true,
    }))
  }
  nodes.push(
    ui.col(
      {
        key: "batch-confirm-list",
        w: "full",
        grow: short ? undefined : 1,
        minH: short ? undefined : 0,
        ...(short ? { maxH: 260 } : {}),
        fill: "bg-base",
        border: "border-weak",
        radius: 4,
        pad: 4,
        gap: 2,
        scrollY: true,
      },
      listChildren,
    ),
  )
  nodes.push(
    ui.row(
      { key: "batch-confirm-footer", w: "full", gap: 8, align: "center", justify: "between", wrap: true },
      [
        ui.text(`已选 ${ctrl.batchSelected.length} 个 · 将写入团队覆盖`, {
          key: "batch-confirm-count",
          role: "status",
          size: 12,
          color: "text-weak",
          wrap: true,
          grow: 1,
        }),
        ui.row({ key: "batch-confirm-actions", gap: 4, align: "center", wrap: true }, [
          ui.button({
            key: "batch-confirm-cancel",
            text: "取消",
            size: "small",
            variant: "neutral",
            disabled: busy,
            onPress: view.Handler(() => env.actions.closeBatch()),
          }),
          ui.button({
            key: "batch-confirm-apply",
            text: "确认应用",
            size: "small",
            variant: "contrast",
            disabled: busy || !canApply,
            loading: ctrl.saving,
            onPress: view.Handler(() => env.actions.applyBatch()),
          }),
        ]),
      ],
    ),
  )
  return ui.col({ key: "team-batch-confirm", w: "full", ...(short ? {} : { h: "full", minH: 0 }), gap: 8 }, nodes)
}

function staleVariantOf(agent: DashboardAgent, models: readonly ModelInfo[]): string | undefined {
  if (agent.effectiveModel === undefined) return undefined
  const parsed = parseModelRef(agent.effectiveModel)
  if (parsed === undefined || parsed.variant === undefined) return undefined
  const model = resolveModel(models, `${parsed.providerID}/${parsed.id}`)
  if (model === undefined) return undefined
  return variantsFor(model).includes(parsed.variant) ? undefined : parsed.variant
}

function missingModelOf(agent: DashboardAgent, models: readonly ModelInfo[]): boolean {
  if (agent.effectiveModel === undefined) return false
  const parsed = parseModelRef(agent.effectiveModel)
  if (parsed === undefined) return false
  return resolveModel(models, `${parsed.providerID}/${parsed.id}`) === undefined
}

function renderAgentDetail(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  agent: DashboardAgent,
): UiNode {
  const data = ctrl.data!
  const models = data.models
  const staleVariant = data.modelError === undefined ? staleVariantOf(agent, models) : undefined
  const missingModel = data.modelError === undefined && missingModelOf(agent, models)
  const confirmingClear = ctrl.pendingClearID === agent.id
  const busy = ctrl.busy || ctrl.saving
  const permissions = agent.permissions
  const nodes: UiNode[] = [
    ui.row({ key: "detail-head", w: "full", gap: 8, align: "start", justify: "between", wrap: true }, [
      ui.col({ key: "detail-head-text", gap: 1, minW: 0, grow: 1 }, [
        ui.text(agent.name, {
          key: "detail-title",
          role: "heading",
          size: 16,
          weight: "bold",
          color: "text-strong",
          wrap: true,
        }),
        ui.text(`${agent.id} · ${agent.known ? roleLabel(agent.mode) : "当前不可见"}`, {
          key: "detail-subtitle",
          size: 12,
          mono: true,
          color: "text-weak",
          wrap: true,
        }),
      ]),
      ui.badge({
        key: "detail-badge",
        text: agent.known ? agent.configBadge : "旧覆盖",
        variant: agent.known ? badgeVariant(agent.configTone) : "warning",
      }),
    ]),
  ]
  if (!agent.known) {
    nodes.push(ui.text("该 Agent 已不在团队视图中，只能清除旧覆盖；模型目录不可用时也仍然可以清除。", {
      key: "detail-unknown",
      role: "status",
      size: 12,
      color: "status-warning",
      wrap: true,
    }))
  }
  const modelNotes: UiNode[] = [
    ui.text(agent.modelLabel, {
      key: "detail-model-label",
      size: 14,
      weight: "medium",
      color: "text-strong",
      wrap: true,
      help: agent.modelLabel,
    }),
    ui.text(`来源：${agent.sourceLabel} · 变体：${agent.variantLabel}`, {
      key: "detail-model-source",
      size: 12,
      color: "text-weak",
      wrap: true,
    }),
  ]
  if (agent.modelRefLabel !== undefined) {
    modelNotes.push(ui.text(agent.modelRefLabel, {
      key: "detail-model-ref",
      size: 11,
      mono: true,
      color: "text-weak",
      wrap: true,
      help: agent.modelRefLabel,
    }))
  }
  if (agent.source === "team" && agent.known) {
    modelNotes.push(ui.text(
      `团队覆盖优先于 Agent 配置${agent.hostModel === undefined ? "" : `（${agent.hostModel}）`}；清除后回到 Agent 配置或原生状态。`,
      { key: "detail-model-priority", size: 12, color: "text-weak", wrap: true },
    ))
  }
  if (agent.mode === "primary") {
    modelNotes.push(ui.text("主代理模型由 OpenCode 会话选择，团队策略只覆盖子代理；此处只读。", {
      key: "detail-model-primary",
      size: 12,
      color: "text-weak",
      wrap: true,
    }))
  }
  if (agent.mode === "primary" && agent.canRestore) {
    modelNotes.push(ui.text("该 Agent 存在团队覆盖；主代理在 Desktop 中只读，可在 TUI 的 /team 面板中清除。", {
      key: "detail-model-primary-clear",
      size: 12,
      color: "text-weak",
      wrap: true,
    }))
  }
  if (missingModel) {
    modelNotes.push(ui.text("模型目录中没有当前生效模型；详情保留原始引用，可在模型配置中选择新模型，或清除团队覆盖。", {
      key: "detail-model-missing",
      role: "status",
      size: 12,
      color: "status-warning",
      wrap: true,
    }))
  }
  if (staleVariant !== undefined) {
    modelNotes.push(ui.text(
      `当前生效 Variant「${staleVariant}」已不在模型目录中。请重新配置并明确选择 Variant 后再保存，避免静默改为默认。`,
      { key: "detail-model-stale-variant", role: "status", size: 12, color: "status-warning", wrap: true },
    ))
  }
  const modelActions: UiNode[] = []
  if (agent.canConfigure) {
    modelActions.push(ui.button({
      key: "detail-configure",
      text: "配置模型",
      size: "small",
      variant: "contrast",
      disabled: busy || confirmingClear,
      onPress: view.Handler(() => env.actions.openModel(agent)),
    }))
  }
  if (agent.canRestore && agent.mode !== "primary") {
    modelActions.push(ui.button({
      key: "detail-restore",
      text: "恢复原生",
      size: "small",
      variant: "ghost-muted",
      disabled: busy || confirmingClear,
      onPress: view.Handler(() => env.actions.requestClear(agent)),
    }))
  }
  modelNotes.push(ui.row({ key: "detail-model-actions", w: "full", gap: 6, align: "center", wrap: true }, modelActions))
  if (confirmingClear) {
    modelNotes.push(
      ui.col(
        {
          key: "detail-clear-confirm",
          w: "full",
          fill: "status-danger-bg",
          border: "status-danger",
          radius: 4,
          pad: 8,
          gap: 6,
          role: "alert",
        },
        [
          ui.text(restoreMessage(agent), { key: "detail-clear-message", size: 12, color: "text-strong", wrap: true }),
          ui.row({ key: "detail-clear-actions", gap: 6, wrap: true }, [
            ui.button({
              key: "detail-clear-confirm",
              text: "确认清除",
              size: "small",
              variant: "danger",
              disabled: busy,
              loading: busy,
              onPress: view.Handler(() => env.actions.confirmClear()),
            }),
            ui.button({
              key: "detail-clear-cancel",
              text: "取消",
              size: "small",
              variant: "neutral",
              disabled: busy,
              onPress: view.Handler(() => env.actions.cancelClear()),
            }),
          ]),
        ],
      ),
    )
  }
  nodes.push(ui.col({
    key: "detail-model-card",
    w: "full",
    fill: "surface-1",
    border: "border-weak",
    radius: 4,
    pad: 10,
    gap: 3,
  }, modelNotes))
  nodes.push(ui.col({ key: "detail-role", w: "full", gap: 3 }, [
    ui.text("角色职责", { key: "detail-role-title", size: 14, weight: "medium", color: "text-strong" }),
    ui.text(agent.description ?? "宿主未提供角色说明。", {
      key: "detail-role-text",
      size: 13,
      color: "text-weak",
      wrap: true,
    }),
  ]))

  const permissionSummary: UiNode[] = [
    ui.rich(
      [
        { text: "允许 ", color: "text-weak" },
        { text: permissions.allow, color: toneColor(effectTone("allow")) },
        { text: " · 询问 ", color: "text-weak" },
        { text: permissions.ask, color: toneColor(effectTone("ask")) },
        { text: " · 拒绝 ", color: "text-weak" },
        { text: permissions.deny, color: toneColor(effectTone("deny")) },
        { text: `（共 ${permissions.total} 条生效规则）`, color: "text-weak" },
      ],
      { key: "detail-permission-summary", size: 12 },
    ),
    ui.text(
      `默认规则：${
        permissions.defaultEffect === undefined
          ? "未设置（宿主按 ask 处理）"
          : `*/* ${effectLabel(permissions.defaultEffect)}`
      }`,
      { key: "detail-permission-default", size: 12, color: "text-weak", wrap: true },
    ),
  ]
  for (const rule of permissions.highlights) {
    permissionSummary.push(ui.row({ key: `permission-${rule.effect}-${rule.action}-${rule.resource}`, gap: 6, align: "center", wrap: true }, [
      ui.text(effectLabel(rule.effect), {
        key: `permission-effect-${rule.action}-${rule.resource}`,
        size: 12,
        weight: "medium",
        color: toneColor(effectTone(rule.effect)),
        noWrap: true,
      }),
      ui.text(`${rule.action} ${rule.resource}`, {
        key: `permission-rule-${rule.action}-${rule.resource}`,
        size: 12,
        mono: true,
        color: "text-base",
        wrap: true,
      }),
    ]))
  }
  permissionSummary.push(ui.text("规则效果摘要，不是权限沙箱；Shell 仍可能写文件。需要硬限制时请配置 Agent 权限。", {
    key: "detail-permission-note",
    size: 12,
    color: "text-weak",
    wrap: true,
  }))
  nodes.push(
    ui.collapsible(
      {
        key: "detail-permissions",
        title: "权限摘要",
        open: ctrl.detailOpen.permissions,
        badge: `允许 ${permissions.allow} · 询问 ${permissions.ask} · 拒绝 ${permissions.deny}`,
        size: "small",
        onToggle: view.Handler((event) => {
          env.actions.setDetailOpen("permissions", event.open === true)
        }),
      },
      [ui.col({ key: "detail-permissions-body", w: "full", gap: 4, pb: 6 }, permissionSummary)],
    ),
  )

  const promptBody: UiNode = agent.prompt.available
    ? ui.col(
        {
          key: "detail-prompt-box",
          w: "full",
          maxH: 320,
          scrollY: true,
          fill: "bg-weak",
          border: "border-weak",
          radius: 4,
          pad: 8,
          gap: 0,
        },
        [
          ui.text(agent.prompt.text ?? "", {
            key: "detail-prompt-text",
            size: 12,
            mono: true,
            color: "text-base",
            selectable: true,
            wrap: true,
            label: `${agent.name} 的 System Prompt`,
          }),
        ],
      )
    : ui.text(agent.prompt.reason ?? "宿主未为该 Agent 提供独立 System Prompt。", {
        key: "detail-prompt-unavailable",
        role: "status",
        size: 12,
        color: "status-warning",
        wrap: true,
      })
  nodes.push(
    ui.collapsible(
      {
        key: "detail-prompt",
        title: "System Prompt",
        open: ctrl.detailOpen.prompt,
        badge: "只读",
        size: "small",
        onToggle: view.Handler((event) => {
          env.actions.setDetailOpen("prompt", event.open === true)
        }),
      },
      [ui.col({ key: "detail-prompt-body", w: "full", pb: 6 }, [promptBody])],
    ),
  )
  return ui.col({ key: "agent-detail", w: "full", gap: 8 }, nodes)
}

function leaveTargetLabel(request: LeaveRequest, rows: readonly DashboardAgent[]): string {
  const target = request.target
  if (target.kind === "back") return "确定退出模型配置？"
  if (target.kind === "batch") return "是否进入批量修改模型？"
  const name = rows.find((agent) => agent.id === target.id)?.name ?? target.id
  return `是否切换到 ${name}？`
}

function renderLeaveModal(
  view: View,
  ctrl: ControllerState,
  env: RenderEnv,
  rows: readonly DashboardAgent[],
): UiNode {
  const request = ctrl.leave!
  const from = rows.find((agent) => agent.id === request.from)
  return ui.box(
    { key: "leave-overlay", pin: { left: 0, top: 0, right: 0, bottom: 0 }, raise: true },
    [
      ui.box({
        key: "leave-backdrop",
        pin: { left: 0, top: 0, right: 0, bottom: 0 },
        fill: "bg-base",
        opacity: 0.82,
        onPress: view.Handler(() => env.actions.stayEditing()),
      }),
      ui.box(
        { key: "leave-center", pin: { left: 0, top: 0, right: 0, bottom: 0 }, center: true, pad: 16, raise: true },
        [
          ui.frame(
            {
              key: "leave-panel",
              direction: "col",
              w: "full",
              maxW: 420,
              fill: "surface-1",
              border: "border-weak",
              radius: 8,
              pad: 16,
              gap: 10,
              scrollY: true,
              raise: true,
              role: "region",
              label: "未保存的模型配置",
            },
            [
              ui.text("未保存的模型配置", {
                key: "leave-title",
                role: "heading",
                size: 16,
                weight: "bold",
                color: "text-strong",
              }),
              ctrl.leaveAnnouncement === ""
                ? null
                : ui.text(ctrl.leaveAnnouncement, {
                    key: "leave-announcement",
                    role: "alert",
                    size: 12,
                    color: "status-warning",
                    wrap: true,
                  }),
              ui.text(
                `${from?.name ?? request.from} 有未保存的模型配置。${leaveTargetLabel(request, rows)}`,
                { key: "leave-message", size: 13, color: "text-weak", wrap: true },
              ),
              ui.row({ key: "leave-actions", w: "full", gap: 8, justify: "end", wrap: true }, [
                ui.button({
                  key: "leave-stay",
                  text: "继续编辑",
                  size: "small",
                  variant: "neutral",
                  autofocus: true,
                  onPress: view.Handler(() => env.actions.stayEditing()),
                }),
                ui.button({
                  key: "leave-discard",
                  text: "放弃更改",
                  size: "small",
                  variant: "danger",
                  disabled: ctrl.saving,
                  onPress: view.Handler(() => env.actions.discardChanges()),
                }),
                ui.button({
                  key: "leave-save",
                  text: "保存并离开",
                  size: "small",
                  variant: "contrast",
                  disabled: ctrl.saving || ctrl.busy || !canSaveDraftFor(ctrl),
                  loading: ctrl.saving,
                  onPress: view.Handler(() => env.actions.saveAndLeave()),
                }),
              ]),
            ],
          ),
        ],
      ),
    ],
  )
}

export function renderTeamPanel(
  view: View,
  props: PanelProps,
  ctrl: ControllerState | undefined,
  env: RenderEnv,
): UiNode {
  const short = props.height > 0 && props.height < 640
  const compact = props.width > 0 && props.width < 620
  const escape = view.Handler((event) => {
    if (event.keyName === "Escape") env.actions.escape()
  })
  const rootChildren: UiNode[] = []

  if (ctrl === undefined || (ctrl.loading && ctrl.data === undefined)) {
    rootChildren.push(
      ui.col(
        { key: "team-main", w: "full", grow: 1, minH: 0, pad: 12 },
        [loadingView("正在读取团队配置…")],
      ),
    )
  } else if (ctrl.blocked !== undefined && !ctrl.loading) {
    rootChildren.push(
      ui.col({ key: "team-main", w: "full", grow: 1, minH: 0, pad: 12, gap: 8 }, [
        banner("blocked-banner", "error", "无法打开团队面板", [
          ui.text(ctrl.blocked, { key: "blocked-message", size: 12, color: "text-base", wrap: true }),
        ]),
        ui.button({
          key: "blocked-refresh",
          text: "重新读取",
          size: "small",
          variant: "neutral",
          disabled: ctrl.loading || ctrl.busy,
          loading: ctrl.loading,
          onPress: view.Handler(() => env.actions.refresh()),
        }),
      ]),
    )
  } else if (ctrl.data === undefined) {
    rootChildren.push(
      ui.col({ key: "team-main", w: "full", grow: 1, minH: 0, pad: 12 }, [
        emptyMessage("团队数据不可用；连接或宿主状态变化后会自动重新读取。"),
      ]),
    )
  } else {
    const data = ctrl.data
    const query = env.editors.agent.Text()
    const groups = groupsFor(ctrl, query)
    const visibleRows = groups.flatMap((group) => group.agents)
    const rows = visibleRowsFor(ctrl, "")
    const activeID = activeIDFor(visibleRows, ctrl.selectedID)
    const configAgent = configAgentFor(ctrl)
    const selected = visibleRows.find((agent) => agent.id === activeID)
    const editing = configAgent
    const agentsWarning = data.agentsSupported
      ? undefined
      : `团队 Agent 注册能力不可用。${data.agentsError ?? ""}`
    const warning = [agentsWarning, data.warning].filter(Boolean).join("；") || undefined
    const batchMode = ctrl.batchStep !== undefined
    const leftHeight = compact
      ? Math.max(140, Math.min(260, Math.round((props.height > 0 ? props.height : 480) * 0.34)))
      : undefined
    const listWidth = compact
      ? undefined
      : Math.max(180, Math.min(280, Math.round((props.width > 0 ? props.width : 740) * 0.3)))
    const detailChildren: UiNode[] = []
    if (batchMode) {
      if (ctrl.batchStep === "model") detailChildren.push(renderBatchModelPicker(view, ctrl, env, short))
      else if (ctrl.batchStep === "targets") detailChildren.push(renderBatchTargets(view, ctrl, env, short))
      else detailChildren.push(renderBatchConfirm(view, ctrl, env, short))
    } else if (editing !== undefined && ctrl.draft !== undefined) {
      detailChildren.push(renderModelEditor(view, ctrl, env, editing, short))
    } else if (selected !== undefined) {
      detailChildren.push(renderAgentDetail(view, ctrl, env, selected))
    } else {
      detailChildren.push(emptyMessage("选择一个 Agent 查看详情。"))
    }
    const detailScroll = !batchMode && editing === undefined
    const detailNode = ui.col(
      {
        key: "team-detail",
        grow: 1,
        minW: 0,
        minH: 0,
        ...(compact ? { w: "full", ...(short ? {} : { grow: 1 }) } : short ? {} : { h: "full" }),
        ...(detailScroll ? { scrollY: true, pad: 10, gap: 8 } : { pad: 8, gap: 8 }),
      },
      detailChildren,
    )
    const listNode = renderAgentList(
      view,
      ctrl,
      env,
      groups,
      ctrl.configAgentID ?? activeID,
      compact ? leftHeight : undefined,
    )
    const splitChildren: UiNode[] = compact
      ? [listNode, ui.divider({ key: "split-divider", color: "border-weak" }), detailNode]
      : [
          ui.col({ key: "agent-list-column", w: listWidth, h: "full", minH: 0 }, [listNode]),
          ui.divider({ key: "split-divider", vertical: true, color: "border-weak" }),
          detailNode,
        ]

    rootChildren.push(
      ui.col(
        {
          key: "team-main",
          w: "full",
          grow: 1,
          minH: 0,
          pad: 10,
          gap: 8,
          ...(short ? { scrollY: true } : {}),
        },
        [
          warning === undefined
            ? null
            : banner("warning-banner", "warning", "注意", [
                ui.text(warning, { key: "warning-message", size: 12, color: "text-base", wrap: true }),
              ]),
          data.modelError === undefined
            ? null
            : banner("global-model-error-banner", "warning", "模型目录不可用", [
                ui.text(data.modelError, { key: "global-model-error-text", size: 12, color: "text-base", wrap: true }),
                ui.text("模型名称回退为原始引用；仍然可以清除团队覆盖。", {
                  key: "global-model-error-hint",
                  size: 12,
                  color: "text-weak",
                  wrap: true,
                }),
                ui.button({
                  key: "global-model-error-refresh",
                  text: "重新读取模型目录",
                  size: "small",
                  variant: "neutral",
                  disabled: ctrl.loading || ctrl.busy,
                  loading: ctrl.loading,
                  onPress: view.Handler(() => env.actions.refresh()),
                }),
              ]),
          renderDefaultRow(view, ctrl, env),
          ui.row({ key: "agent-search-row", w: "full", gap: 6, align: "center", wrap: true }, [
            ui.field({
              key: "agent-search",
              editor: env.editors.agent,
              grow: 1,
              minW: 180,
              placeholder: "Agent 名称 / 角色 / 模型…",
              icon: "magnifying-glass",
              clearable: query !== "",
              label: "搜索 Agent",
              keys: ["Escape"],
            }),
            ctrl.loading
              ? ui.row({ key: "agent-count-loading", gap: 4, align: "center" }, [
                  ui.loader({ key: "agent-count-loader" }),
                  ui.text("正在读取…", { key: "agent-count-loading-text", size: 12, color: "text-weak" }),
                ])
              : ui.text(`${visibleRows.length} / ${rows.length} 个 Agent`, {
                  key: "agent-count",
                  role: "status",
                  size: 12,
                  color: "text-weak",
                  noWrap: true,
                }),
            ui.button({
              key: "batch-entry",
              text: "批量修改模型",
              size: "small",
              variant: "neutral",
              disabled: ctrl.loading || ctrl.busy || ctrl.saving || ctrl.batchStep !== undefined ||
                batchTargets(rows).length === 0,
              onPress: view.Handler(() => env.actions.requestBatch()),
            }),
          ]),
          ui.frame(
            {
              key: "team-split",
              w: "full",
              direction: compact ? "col" : "row",
              ...(short ? { shrink: false, minH: 360 } : { grow: 1, minH: 0 }),
              border: "border-weak",
              radius: 6,
              ...(short ? {} : { clip: 6 }),
              fill: "bg-base",
            },
            splitChildren,
          ),
        ],
      ),
    )
  }

  rootChildren.push(statusBar(ctrl?.feedback))

  if (
    ctrl !== undefined &&
    ctrl.data !== undefined &&
    ctrl.blocked === undefined &&
    ctrl.leave !== undefined
  ) {
    rootChildren.push(renderLeaveModal(view, ctrl, env, visibleRowsFor(ctrl, "")))
  }

  return ui.frame(
    {
      key: "team-root",
      w: "full",
      h: "full",
      direction: "col",
      gap: 0,
      fill: "bg-base",
      keys: ["Escape"],
      onKey: escape,
    },
    rootChildren,
  )
}
