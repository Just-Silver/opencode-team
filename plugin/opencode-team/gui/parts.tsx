/** @jsxImportSource solid-js */
import { usePlugin } from "@opencode/plugin/gui"
import { Show, type JSX } from "solid-js"

import type { DashboardAgent, Feedback, PermissionEffect, Tone } from "../view/model.ts"

export function toneClass(tone: Tone): string {
  return `team-tone--${tone}`
}

export function SearchBox(props: {
  readonly value: string
  readonly label: string
  readonly placeholder: string
  readonly disabled?: boolean
  readonly autofocus?: boolean
  readonly onInput: (value: string) => void
}) {
  const ui = usePlugin().ui
  let box: HTMLDivElement | undefined
  const focus = () => box?.querySelector("input")?.focus()
  return (
    <div
      class="team-searchbox"
      ref={(el) => (box = el)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || props.value === "") return
        event.preventDefault()
        event.stopPropagation()
        props.onInput("")
        focus()
      }}
    >
      <ui.TextInput
        class="team-searchbox__input"
        label={props.label}
        type="search"
        value={props.value}
        onInput={props.onInput}
        placeholder={props.placeholder}
        disabled={props.disabled}
        autofocus={props.autofocus}
      />
      <Show when={props.value !== ""}>
        <button
          type="button"
          class="team-searchbox__clear"
          aria-label="清空搜索"
          title="清空搜索"
          onClick={() => {
            props.onInput("")
            focus()
          }}
        >
          ×
        </button>
      </Show>
    </div>
  )
}

export function badgeClass(tone: Tone): string {
  return `team-badge team-badge--${tone}`
}

export function Badge(props: {
  readonly text: string
  readonly tone?: Tone
  readonly title?: string
}) {
  return (
    <span class={badgeClass(props.tone ?? "neutral")} title={props.title}>
      {props.text}
    </span>
  )
}

export type OperationFeedback = Feedback & { readonly announcedByDialog?: true }

export function OperationStatus(props: { readonly feedback: OperationFeedback | undefined }) {
  const announcement = () => props.feedback?.announcedByDialog ? undefined : props.feedback
  return (
    <div
      class="team-operation-status"
      aria-label="团队操作通知"
      role="region"
      tabIndex={props.feedback === undefined ? undefined : 0}
      title={props.feedback?.message}
    >
      <span class="team-sr-only" role="status" aria-atomic="true">
        {announcement()?.tone !== "error" ? announcement()?.message : ""}
      </span>
      <span class="team-sr-only" role="alert" aria-atomic="true">
        {announcement()?.tone === "error" ? announcement()?.message : ""}
      </span>
      <Show when={props.feedback}>
        {(feedback) => (
          <div class={`team-operation-status__message ${toneClass(feedback().tone)}`}>
            <span class="team-operation-status__marker" aria-hidden="true">
              {feedback().tone === "success" ? "✓" : feedback().tone === "info" ? "·" : "!"}
            </span>
            <span>{feedback().message}</span>
          </div>
        )}
      </Show>
    </div>
  )
}

export function Banner(props: {
  readonly tone: "info" | "warning" | "error"
  readonly title?: string
  readonly children: JSX.Element
}) {
  return (
    <div class={`team-banner team-banner--${props.tone}`} role={props.tone === "error" ? "alert" : "status"}>
      {props.title === undefined ? undefined : <p class="team-banner__title">{props.title}</p>}
      <div class="team-banner__body">{props.children}</div>
    </div>
  )
}

export function effectLabel(effect: PermissionEffect): string {
  if (effect === "allow") return "允许"
  if (effect === "deny") return "拒绝"
  return "询问"
}

/** 清除后的落点：主代理始终由会话选择，子代理回到 Agent 配置或原生继承。 */
export function clearTargetLabel(agent: DashboardAgent): string {
  if (!agent.known) return "原生 / Agent 配置（Agent 重新可用时生效）"
  if (agent.mode === "primary") return "OpenCode 会话选择（原生）"
  return agent.hostModel === undefined
    ? "原生继承：继承调用方模型"
    : `Agent 配置的 ${agent.hostModel}`
}

export function restoreMessage(agent: DashboardAgent): string {
  if (!agent.known) {
    return `${agent.name} 已不在当前团队视图中。清除旧覆盖后该行不再显示；如果 Agent 重新可用，将按宿主配置展示。`
  }
  if (agent.mode === "primary") {
    return `清除 ${agent.name} 的团队模型覆盖后，主代理模型仍由 OpenCode 会话选择；团队策略只覆盖子代理。`
  }
  return `清除 ${agent.name} 的团队模型覆盖后，将回到${clearTargetLabel(agent)}。团队覆盖优先于 Agent 配置。`
}

export function ClearConfirm(props: {
  readonly agent: DashboardAgent
  readonly busy: boolean
  readonly onConfirm: () => void
  readonly onCancel: () => void
}) {
  const ui = usePlugin().ui
  return (
    <div class="team-confirm" role="alert" aria-live="assertive">
      <p>{restoreMessage(props.agent)}</p>
      <div class="team-actions">
        <ui.Button
          variant="danger"
          size="small"
          onClick={props.onConfirm}
          disabled={props.busy}
          busy={props.busy}
        >
          确认清除
        </ui.Button>
        <ui.Button variant="neutral" size="small" onClick={props.onCancel} disabled={props.busy}>
          取消
        </ui.Button>
      </div>
    </div>
  )
}
