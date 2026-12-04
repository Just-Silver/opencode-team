/** @jsxImportSource solid-js */
import { usePlugin } from "@opencode/plugin/gui"
import { For, Show } from "solid-js"

import type { DashboardAgent } from "../view/model.ts"
import { SearchBox } from "./parts.tsx"

export interface BatchTargetsProps {
  readonly agents: readonly DashboardAgent[]
  readonly total: number
  readonly selected: ReadonlySet<string>
  readonly query: string
  readonly busy: boolean
  readonly allVisibleSelected: boolean
  readonly canNext: boolean
  readonly expired: boolean
  readonly modelUnavailable: boolean
  readonly onQuery: (value: string) => void
  readonly onToggle: (id: string) => void
  readonly onToggleVisible: () => void
  readonly onPruneExpired: () => void
  readonly onBack: () => void
  readonly onCancel: () => void
  readonly onNext: () => void
}

export function BatchTargets(props: BatchTargetsProps) {
  const ui = usePlugin().ui
  return (
    <div class="team-batch" aria-busy={props.busy}>
      <div class="team-editor__head">
        <ui.Button
          size="small"
          variant="ghost"
          class="team-editor__back"
          onClick={props.onBack}
          disabled={props.busy}
        >
          ←<span class="team-sr-only">返回选择模型</span>
        </ui.Button>
        <h3 class="team-editor__title">批量修改模型 / 选择 Agent</h3>
      </div>

      <div class="team-batch__toolbar">
        <SearchBox
          value={props.query}
          label="搜索目标子代理"
          placeholder="Agent 名称 / 角色 / 模型…"
          disabled={props.busy}
          autofocus
          onInput={props.onQuery}
        />
        <ui.Button
          size="small"
          variant="neutral"
          class="team-batch__select-all"
          onClick={props.onToggleVisible}
          disabled={props.busy || props.agents.length === 0}
        >
          {props.allVisibleSelected ? "取消全选当前列表" : "全选当前列表"}
        </ui.Button>
      </div>

      <p class="team-note">
        默认不勾选任何子代理；只修改勾选项的团队模型，其他 Agent 与未选项保持不变。
      </p>

      <Show when={props.expired}>
        <div class="team-batch__warning" role="alert">
          <span class="team-tone--warning">
            部分已选 Agent 已不在当前团队视图中，请取消勾选或返回重新选择。
          </span>
          <ui.Button
            size="small"
            variant="neutral"
            onClick={props.onPruneExpired}
            disabled={props.busy}
          >
            清除失效选择
          </ui.Button>
        </div>
      </Show>
      <ModelUnavailable show={props.modelUnavailable} />

      <section class="team-batch__list" aria-label="目标子代理">
        <Show
          when={props.agents.length > 0}
          fallback={
            <p class="team-empty" role="status">
              {props.query.trim() === "" ? "没有可批量配置的子代理。" : "没有匹配的子代理。"}
            </p>
          }
        >
          <ul class="team-batch__rows">
            <For each={props.agents}>
              {(agent) => {
                const checked = () => props.selected.has(agent.id)
                return (
                  <li>
                    <button
                      type="button"
                      class="team-batch__row"
                      aria-pressed={checked()}
                      onClick={() => props.onToggle(agent.id)}
                      disabled={props.busy}
                    >
                      <span class="team-batch__check" aria-hidden="true">
                        {checked() ? "✓" : ""}
                      </span>
                      <span class="team-batch__text">
                        <span class="team-batch__line">
                          <span class="team-batch__name">{agent.name}</span>
                          <Show when={agent.source === "team"}>
                            <span class="team-dot" title="团队覆盖" aria-label="团队覆盖" />
                          </Show>
                          <span class="team-batch__model" title={agent.modelLabel}>
                            {agent.modelParts.model}
                          </span>
                        </span>
                        <span class="team-batch__meta">
                          当前模型：{agent.modelLabel}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              }}
            </For>
          </ul>
        </Show>
      </section>

      <div class="team-batch__footer">
        <span class="team-note" role="status">
          已选 {props.selected.size} 个 · 当前列表 {props.agents.length} / 共 {props.total} 个
        </span>
        <div class="team-actions">
          <ui.Button
            size="small"
            variant="neutral"
            onClick={props.onCancel}
            disabled={props.busy}
          >
            取消
          </ui.Button>
          <ui.Button
            size="small"
            variant="contrast"
            onClick={props.onNext}
            disabled={props.busy || !props.canNext}
          >
            下一步：确认
          </ui.Button>
        </div>
      </div>
    </div>
  )
}

export interface BatchConfirmProps {
  readonly modelLabel: string
  readonly modelRef: string
  readonly targets: readonly DashboardAgent[]
  readonly selectedCount: number
  readonly expired: boolean
  readonly modelUnavailable: boolean
  readonly canApply: boolean
  readonly busy: boolean
  readonly onBack: () => void
  readonly onCancel: () => void
  readonly onApply: () => void
}

export function BatchConfirm(props: BatchConfirmProps) {
  const ui = usePlugin().ui
  return (
    <div class="team-batch" aria-busy={props.busy}>
      <div class="team-editor__head">
        <ui.Button
          size="small"
          variant="ghost"
          class="team-editor__back"
          onClick={props.onBack}
          disabled={props.busy}
        >
          ←<span class="team-sr-only">返回选择 Agent</span>
        </ui.Button>
        <h3 class="team-editor__title">批量修改模型 / 确认</h3>
      </div>

      <div class="team-batch__summary" aria-label="批量应用摘要">
        <small class="team-note">将应用</small>
        <strong class="team-batch__summary-name" title={props.modelLabel}>
          {props.modelLabel}
        </strong>
        <span class="team-mono team-faint" title={props.modelRef}>
          {props.modelRef}
        </span>
        <span class="team-note">
          仅覆盖所选子代理的模型与 Variant；不改动其他团队设置，也不清除未选 Agent 的覆盖。
        </span>
      </div>

      <Show when={props.expired}>
        <p class="team-tone--warning" role="alert">
          部分已选 Agent 已不在当前团队视图中，请返回重新选择。
        </p>
      </Show>
      <ModelUnavailable show={props.modelUnavailable} />

      <section class="team-batch__list" aria-label="将应用的目标子代理">
        <Show
          when={props.targets.length > 0}
          fallback={<p class="team-empty" role="status">没有可应用的目标子代理。</p>}
        >
          <ul class="team-batch__confirm-list">
            <For each={props.targets}>
              {(agent) => (
                <li class="team-batch__confirm-row">
                  <span class="team-batch__target-name">{agent.name}</span>
                  <span class="team-batch__target-current" title={agent.modelLabel}>
                    {agent.modelLabel}
                  </span>
                  <span class="team-batch__arrow" aria-hidden="true">
                    ↓
                  </span>
                  <span class="team-batch__target-next" title={props.modelLabel}>
                    {props.modelLabel}
                  </span>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>

      <div class="team-batch__footer">
        <span class="team-note" role="status">
          已选 {props.selectedCount} 个 · 将写入团队覆盖
        </span>
        <div class="team-actions">
          <ui.Button
            size="small"
            variant="neutral"
            onClick={props.onCancel}
            disabled={props.busy}
          >
            取消
          </ui.Button>
          <ui.Button
            size="small"
            variant="contrast"
            onClick={props.onApply}
            disabled={props.busy || !props.canApply}
            busy={props.busy}
          >
            确认应用
          </ui.Button>
        </div>
      </div>
    </div>
  )
}

function ModelUnavailable(props: { readonly show: boolean }) {
  return (
    <Show when={props.show}>
      <p class="team-tone--warning" role="alert">所选模型或 Variant 已不可用，请返回重新选择。</p>
    </Show>
  )
}
