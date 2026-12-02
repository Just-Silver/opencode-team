/** @jsxImportSource solid-js */
import type { ModelInfo, ProviderInfo } from "@opencode/client"
import { usePlugin } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js"

import {
  buildModelRef,
  firstVisibleRef,
  formatContextWindow,
  formatModelPrice,
  modelGroups,
  modelRefOf,
  parseModelRef,
  providerLabel,
  resolveModel,
  roleLabel,
  selectionState,
  variantsFor,
  type DashboardAgent,
  type Feedback,
} from "../view/model.ts"
import {
  Badge,
  Banner,
  ClearConfirm,
  FeedbackLine,
  clearTargetLabel,
  toneClass,
} from "./parts.tsx"

export interface TeamModelPickerProps {
  readonly agent: DashboardAgent
  readonly models: readonly ModelInfo[]
  readonly providers: readonly ProviderInfo[]
  readonly favorites: readonly string[]
  readonly modelError?: string
  readonly loading: boolean
  readonly busy: boolean
  readonly feedback?: Feedback
  readonly onRefresh?: () => void
  readonly onBack: () => void
  readonly onSave: (model: string | null) => void
  readonly onToggleFavorite: (ref: string) => void
}

interface ParsedCurrent {
  readonly baseRef: string
  readonly variant?: string
}

export function TeamModelPicker(props: TeamModelPickerProps) {
  const ui = usePlugin().ui

  const parsedCurrent = createMemo<ParsedCurrent | undefined>(() => {
    if (props.agent.effectiveModel === undefined) return undefined
    const parsed = parseModelRef(props.agent.effectiveModel)
    if (parsed === undefined) return undefined
    return {
      baseRef: `${parsed.providerID}/${parsed.id}`,
      ...(parsed.variant === undefined ? {} : { variant: parsed.variant }),
    }
  })
  const currentBase = () => parsedCurrent()?.baseRef
  const currentVariant = () => parsedCurrent()?.variant
  const currentModel = createMemo(() => {
    const base = currentBase()
    return base === undefined ? undefined : resolveModel(props.models, base)
  })

  const initial = parsedCurrent()
  const [selectedRef, setSelectedRef] = createSignal(initial?.baseRef ?? "")
  const [explicitModel, setExplicitModel] = createSignal(initial !== undefined)
  const [variant, setVariant] = createSignal<string | undefined>(initial?.variant)
  const [variantChosen, setVariantChosen] = createSignal(false)
  const [dirty, setDirty] = createSignal(false)
  const [query, setQuery] = createSignal("")
  const [confirmClear, setConfirmClear] = createSignal(false)
  let detailRef: HTMLElement | undefined

  const groups = createMemo(() =>
    modelGroups(props.models, props.providers, query(), props.favorites, currentBase()),
  )
  const visibleModels = createMemo(() => groups().flatMap((group) => group.models))
  const selectedModel = createMemo(() =>
    visibleModels().find((model) => modelRefOf(model) === selectedRef()),
  )
  const variants = createMemo(() => variantsFor(selectedModel()))
  const favorite = createMemo(() => {
    const model = selectedModel()
    return model === undefined ? false : props.favorites.includes(modelRefOf(model))
  })

  const currentVariantRemoved = createMemo(() => {
    if (props.modelError !== undefined) return false
    const value = currentVariant()
    const model = currentModel()
    if (value === undefined || model === undefined) return false
    return !variantsFor(model).includes(value)
  })
  const currentModelMissing = createMemo(() => {
    if (props.modelError !== undefined) return false
    return currentBase() !== undefined && currentModel() === undefined
  })
  const staleSelection = createMemo(
    () => selectedRef() === currentBase() && currentVariantRemoved(),
  )
  const staleNeedsChoice = createMemo(() => staleSelection() && !variantChosen())
  const needsExplicit = createMemo(
    () => selectedModel() !== undefined && !explicitModel() && !variantChosen(),
  )

  const selection = createMemo(() =>
    selectionState({
      ...(currentBase() === undefined ? {} : { currentBase: currentBase()! }),
      ...(currentVariant() === undefined ? {} : { currentVariant: currentVariant()! }),
      selectedRef: selectedRef(),
      ...(variant() === undefined ? {} : { variant: variant()! }),
      dirty: dirty(),
    }),
  )
  const hasCurrent = () => selection().hasCurrent
  const pending = () => selection().pending || (dirty() && !hasCurrent())
  const differs = () => selection().modelChanged || selection().variantChanged

  const pendingLabel = () => {
    const model = selectedModel()
    if (model === undefined) return "未选择模型"
    return `${model.name || model.id} · ${variant() ?? "默认"}`
  }

  const statusText = () => {
    if (staleNeedsChoice()) return "当前 Variant 不可用"
    if (needsExplicit()) return "尚未确认选择"
    if (pending()) return "待保存"
    if (currentModelMissing()) return "当前模型不在目录"
    if (!hasCurrent()) return "未设置覆盖"
    if (differs()) return "选中项未生效"
    return "当前配置"
  }

  const statusDetail = () => {
    if (staleNeedsChoice()) {
      return `当前生效 Variant「${currentVariant()}」已不在模型目录中。请明确选择「默认」或一个可用 Variant 后再保存，避免静默改为默认。`
    }
    if (needsExplicit()) {
      return "自动落点不会被当作选择。请点击一个模型，或选择 Variant 后再保存。"
    }
    if (pending()) return pendingLabel()
    if (currentModelMissing()) {
      return `当前生效模型 ${props.agent.modelLabel} 不在目录中；保留实际引用，请选择模型后保存，或清除团队覆盖。`
    }
    if (!hasCurrent()) {
      return props.agent.mode === "primary"
        ? "主代理模型由 OpenCode 会话选择。"
        : "团队覆盖与 Agent 配置都没有独立模型，保持原生继承。"
    }
    if (differs()) return `当前生效：${props.agent.modelLabel}`
    return "本地选择与当前生效配置一致。"
  }

  const canSave = () =>
    props.agent.known &&
    props.modelError === undefined &&
    selectedModel() !== undefined &&
    !staleNeedsChoice() &&
    (explicitModel() || variantChosen())

  // 搜索过滤后选中项必须仍在可见列表里；自动落点不算用户改动，也不能直接保存。
  createEffect(() => {
    const list = visibleModels()
    if (list.length === 0) return
    const next = firstVisibleRef(list, selectedRef())
    if (next !== undefined && next !== selectedRef()) {
      setSelectedRef(next)
      setExplicitModel(false)
      setDirty(false)
      setVariantChosen(false)
    }
  })

  createEffect(
    on(
      selectedRef,
      (ref) => {
        setVariant(ref === currentBase() ? currentVariant() : undefined)
        setVariantChosen(false)
        setConfirmClear(false)
        if (detailRef !== undefined) detailRef.scrollTop = 0
      },
      { defer: true },
    ),
  )

  // 保存或清除成功后宿主数据会更新；只有策略值变化才重置本地选择，避免覆盖用户未提交的改动。
  createEffect(
    on(
      () =>
        `${props.agent.id}\u0000${props.agent.teamModel ?? ""}\u0000${props.agent.hostModel ?? ""}`,
      () => {
        const next = parsedCurrent()
        setSelectedRef(next?.baseRef ?? "")
        setExplicitModel(next !== undefined)
        setVariant(next?.variant)
        setVariantChosen(false)
        setDirty(false)
        setConfirmClear(false)
      },
      { defer: true },
    ),
  )

  function selectModel(ref: string): void {
    setExplicitModel(true)
    setConfirmClear(false)
    if (detailRef !== undefined) detailRef.scrollTop = 0
    if (ref === selectedRef()) {
      // 单点自动落点也要能把它标成用户选择；与当前生效不同则进入待保存。
      if (ref !== currentBase() || variant() !== currentVariant()) setDirty(true)
      return
    }
    setSelectedRef(ref)
    setDirty(true)
  }

  function chooseVariant(value: string | undefined): void {
    setVariantChosen(true)
    if (value !== variant()) setDirty(true)
    setVariant(value)
    setConfirmClear(false)
  }

  function save(): void {
    if (props.busy || confirmClear() || !canSave()) return
    const model = selectedModel()
    if (model === undefined) return
    props.onSave(buildModelRef(selectedRef(), variant()))
  }

  function requestClear(): void {
    if (props.busy || confirmClear() || !props.agent.canRestore) return
    setConfirmClear(true)
  }

  function confirmClearNow(): void {
    setConfirmClear(false)
    props.onSave(null)
  }

  function toggleFavorite(): void {
    const model = selectedModel()
    if (model === undefined || props.busy || confirmClear()) return
    props.onToggleFavorite(modelRefOf(model))
  }

  const emptyDetail = () => {
    if (props.modelError !== undefined) {
      return "模型目录不可用，无法验证模型与 Variant；仍然可以清除团队覆盖。"
    }
    if (props.models.length === 0) {
      return "模型目录为空，无法选择模型；仍然可以清除团队覆盖。"
    }
    if (query().trim() !== "") {
      return "当前搜索没有结果，清空搜索后可重新选择。"
    }
    return "请选择一个模型。"
  }

  const variantState = () => {
    if (selectedRef() !== currentBase()) return hasCurrent() ? "未生效" : "未设置"
    if (currentModelMissing()) return "当前模型不在目录"
    if (currentVariantRemoved()) return `当前 ${currentVariant()} 不可用`
    return `当前：${currentVariant() ?? "默认"}`
  }

  return (
    <section
      class="team-dashboard team-dashboard--model"
      aria-label="模型配置"
      aria-busy={props.loading || props.busy}
    >
      <div class="team-agentbar">
        <div class="team-agentbar__line">
          <span class="team-agentbar__name">{props.agent.name}</span>
          <Badge text={props.agent.known ? roleLabel(props.agent.mode) : "当前不可见"} />
          <Badge text={props.agent.configBadge} tone={props.agent.configTone} />
        </div>
        <p class="team-note team-agentbar__meta" title={props.agent.modelLabel}>
          当前：{props.agent.modelLabel} · {props.agent.sourceLabel}
        </p>
        <Show when={!props.agent.known}>
          <p class="team-tone--warning" role="status">
            该 Agent 已不在团队视图中，只能清除旧覆盖；模型目录不可用时也仍然可以清除。
          </p>
        </Show>
        <Show when={currentModelMissing()}>
          <p class="team-tone--warning" role="status">
            当前生效模型不在目录中；详情保留实际引用，不会自动换成别的模型。请选择模型后保存，或清除团队覆盖。
          </p>
        </Show>
        <Show when={currentVariantRemoved()}>
          <p class="team-tone--warning" role="status">
            当前生效 Variant「{currentVariant()}」已从模型目录移除；详情保留实际引用，不会静默改为默认。
          </p>
        </Show>
      </div>

      <div class="team-search">
        <ui.TextInput
          class="team-search__input"
          label="搜索模型"
          type="search"
          value={query()}
          onInput={setQuery}
          placeholder="模型 / Provider / ID…"
          disabled={props.busy || confirmClear()}
          autofocus
        />
        <span class="team-note team-search__count" role="status">
          <Show
            when={props.loading}
            fallback={`${visibleModels().length} / ${props.models.length} 个模型`}
          >
            <ui.Loader size="small" /> 正在刷新…
          </Show>
        </span>
      </div>

      <Show when={props.modelError}>
        {(error) => (
          <Banner tone="warning" title="模型目录不可用">
            <p>{error()}</p>
            <p>模型名称回退为原始引用；无法保存新模型，但仍然可以清除团队覆盖。</p>
            <Show
              when={props.onRefresh}
              fallback={<p>连接或宿主状态变化后会自动重新读取模型目录。</p>}
            >
              <ui.Button
                size="small"
                variant="neutral"
                onClick={() => props.onRefresh?.()}
                disabled={props.loading || props.busy}
                busy={props.loading}
              >
                重新读取模型目录
              </ui.Button>
            </Show>
          </Banner>
        )}
      </Show>

      <Show when={props.models.length === 0 && props.modelError === undefined}>
        <Banner tone="warning" title="没有可用模型">
          <p>模型目录为空，无法选择模型；仍然可以清除团队覆盖。</p>
          <Show when={props.onRefresh} fallback={<p>连接或宿主状态变化后会自动重新读取。</p>}>
            <ui.Button
              size="small"
              variant="neutral"
              onClick={() => props.onRefresh?.()}
              disabled={props.loading || props.busy}
              busy={props.loading}
            >
              重新读取模型目录
            </ui.Button>
          </Show>
        </Banner>
      </Show>

      <div class="team-body">
        <section class="team-list team-model-list" aria-label="模型列表">
          <div class="team-list__scroll">
            <Show
              when={groups().length > 0}
              fallback={
                <p class="team-empty" role="status">
                  {query().trim() === ""
                    ? "模型目录为空，无法选择模型。"
                    : "没有匹配的模型。"}
                </p>
              }
            >
              <For each={groups()}>
                {(group) => (
                  <section
                    class="team-group"
                    aria-label={group.favoriteGroup === true ? "FAVORITES" : group.providerName}
                  >
                    <h3
                      class={`team-group__head${group.favoriteGroup === true ? " team-group__head--favorite" : ""}`}
                    >
                      <span>
                        {group.favoriteGroup === true
                          ? "FAVORITES"
                          : group.providerName.toUpperCase()}
                      </span>
                      <span>{group.models.length}</span>
                    </h3>
                    <ul class="team-group__list">
                      <For each={group.models}>
                        {(model) => {
                          const ref = modelRefOf(model)
                          const isCurrent = () => ref === currentBase()
                          const pendingHere = () => ref === selectedRef() && pending()
                          return (
                            <li>
                              <button
                                type="button"
                                class="team-model-row"
                                aria-pressed={ref === selectedRef()}
                                onClick={() => selectModel(ref)}
                                disabled={props.busy || confirmClear()}
                                title={model.name || model.id}
                              >
                                <span class="team-model-row__name">
                                  {model.name || model.id}
                                </span>
                                <Show when={group.favoriteGroup === true}>
                                  <span class="team-model-row__provider">
                                    {providerLabel(props.providers, model.providerID)}
                                  </span>
                                </Show>
                                <Show when={isCurrent()}>
                                  <span class="team-tag team-tag--accent">当前</span>
                                </Show>
                                <Show when={pendingHere()}>
                                  <span class="team-tag team-tag--warning">待保存</span>
                                </Show>
                              </button>
                            </li>
                          )
                        }}
                      </For>
                    </ul>
                  </section>
                )}
              </For>
            </Show>
          </div>
        </section>

        <section
          class="team-detail team-model-detail"
          aria-label="所选模型与 Variant"
          ref={(el) => (detailRef = el)}
        >
          <Show
            when={selectedModel()}
            fallback={
              <p class="team-empty" role="status">
                {emptyDetail()}
              </p>
            }
          >
            {(model) => (
              <>
                <div class="team-section">
                  <h2 class="team-section__title team-model-title">
                    {model().name || model().id}
                  </h2>
                  <p class="team-mono team-faint">{modelRefOf(model())}</p>
                  <p class="team-note">
                    Provider：{providerLabel(props.providers, model().providerID)} · 上下文{" "}
                    {formatContextWindow(model().limit?.context ?? 0)}
                  </p>
                  <Show when={formatModelPrice(model())}>
                    {(price) => <p class="team-note">{price()}</p>}
                  </Show>
                </div>

                <div class="team-divider" />

                <div class="team-section">
                  <div class="team-variant-head">
                    <h3 class="team-section__title">Variant</h3>
                    <span
                      class={
                        selectedRef() === currentBase()
                          ? toneClass(currentVariantRemoved() ? "warning" : "accent")
                          : "team-faint"
                      }
                    >
                      {variantState()}
                    </span>
                  </div>
                  <Show
                    when={variants().length > 0}
                    fallback={
                      <p class="team-note">
                        该模型不提供 Variant；保存时只写模型引用。
                      </p>
                    }
                  >
                    <div class="team-variant-list">
                      <button
                        type="button"
                        class="team-variant-row"
                        aria-pressed={variant() === undefined}
                        onClick={() => chooseVariant(undefined)}
                        disabled={props.busy || confirmClear()}
                      >
                        <span class="team-variant-row__label">默认</span>
                        <Show
                          when={
                            selectedRef() === currentBase() && currentVariant() === undefined
                          }
                        >
                          <span class="team-tag team-tag--accent">当前</span>
                        </Show>
                        <Show
                          when={
                            pending() &&
                            variant() === undefined &&
                            !(selectedRef() === currentBase() &&
                              currentVariant() === undefined)
                          }
                        >
                          <span class="team-tag team-tag--warning">待保存</span>
                        </Show>
                      </button>
                      <For each={variants()}>
                        {(id) => {
                          const isCurrent = () =>
                            selectedRef() === currentBase() && currentVariant() === id
                          const pendingHere = () =>
                            pending() && variant() === id && !isCurrent()
                          return (
                            <button
                              type="button"
                              class="team-variant-row"
                              aria-pressed={variant() === id}
                              onClick={() => chooseVariant(id)}
                              disabled={props.busy || confirmClear()}
                            >
                              <span class="team-variant-row__label">{id}</span>
                              <Show when={isCurrent()}>
                                <span class="team-tag team-tag--accent">当前</span>
                              </Show>
                              <Show when={pendingHere()}>
                                <span class="team-tag team-tag--warning">待保存</span>
                              </Show>
                            </button>
                          )
                        }}
                      </For>
                    </div>
                  </Show>
                  <Show when={props.modelError !== undefined}>
                    <p class="team-note">
                      模型目录不可用，无法验证该模型与 Variant；仍可清除团队覆盖。
                    </p>
                  </Show>
                  <Show when={staleSelection()}>
                    <p class="team-tone--warning" role="status">
                      当前生效 Variant「{currentVariant()}」已从目录移除。请选择「默认」或一个可用
                      Variant 后再保存。
                    </p>
                  </Show>
                </div>

                <div class={`team-summary${pending() ? " team-summary--pending" : ""}`}>
                  <span class="team-summary__title">{statusText()}</span>
                  <span class="team-note">{statusDetail()}</span>
                  <Show when={staleNeedsChoice()}>
                    <span class="team-tone--warning" role="status">
                      保存已暂停，需要先明确选择 Variant。
                    </span>
                  </Show>
                  <Show when={needsExplicit()}>
                    <span class="team-tone--warning" role="status">
                      自动落点不是选择；点击模型或选择 Variant 后才能保存。
                    </span>
                  </Show>
                  <Show when={confirmClear()}>
                    <span class="team-note">
                      清除团队覆盖后回到：{clearTargetLabel(props.agent)}。
                    </span>
                  </Show>
                </div>
              </>
            )}
          </Show>
        </section>
      </div>

      <footer class="team-footer">
        <Show when={confirmClear()}>
          <ClearConfirm
            agent={props.agent}
            busy={props.busy}
            onConfirm={confirmClearNow}
            onCancel={() => setConfirmClear(false)}
          />
        </Show>
        <Show when={props.feedback}>
          {(feedback) => <FeedbackLine feedback={feedback()} />}
        </Show>
        <div class="team-actions">
          <ui.Button
            size="small"
            variant="contrast"
            onClick={save}
            disabled={props.busy || confirmClear() || !canSave()}
            busy={props.busy}
          >
            保存模型
          </ui.Button>
          <ui.Button
            size="small"
            variant="neutral"
            onClick={toggleFavorite}
            disabled={props.busy || confirmClear() || selectedModel() === undefined}
          >
            {favorite() ? "取消收藏" : "收藏"}
          </ui.Button>
          <ui.Button
            size="small"
            variant="danger"
            onClick={requestClear}
            disabled={props.busy || confirmClear() || !props.agent.canRestore}
          >
            清除团队覆盖
          </ui.Button>
          <span class="team-spacer" />
          <ui.Button
            size="small"
            variant="neutral"
            onClick={() => (confirmClear() ? setConfirmClear(false) : props.onBack())}
            disabled={props.busy}
          >
            返回
          </ui.Button>
        </div>
      </footer>
    </section>
  )
}
