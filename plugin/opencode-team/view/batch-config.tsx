/** @jsxImportSource @opentui/solid */
import { TextAttributes, type Renderable, type ScrollBoxRenderable } from "@opentui/core"
import { For, Show } from "solid-js"

import { clipText, type DashboardAgent } from "./model.ts"
import {
  Badge,
  GroupHeader,
  rowBackground,
  rowForeground,
  rowSecondary,
  scrollbarOptions,
  selectedRowAccent,
  toneColor,
  type Theme,
} from "./ui.tsx"

export interface BatchCardProps {
  readonly theme: Theme
  readonly modelLabel: string
  readonly selectedCount: number
  readonly stage: "model" | "targets"
  readonly compact: boolean
}

export function BatchCard(props: BatchCardProps) {
  return (
    <box
      backgroundColor={props.theme.background.raised.base}
      border={["left"]}
      borderColor={selectedRowAccent(props.theme)}
      paddingLeft={1}
      paddingRight={1}
      paddingTop={props.compact ? 0 : 1}
      paddingBottom={props.compact ? 0 : 1}
      flexDirection="column"
    >
      <box flexDirection="row" justifyContent="space-between" gap={2}>
        <text
          flexGrow={1}
          overflow="hidden"
          wrapMode="none"
          fg={props.theme.text.base}
          attributes={TextAttributes.BOLD}
        >
          批量设置模型
        </text>
        <Badge theme={props.theme} text="BATCH" tone="neutral" />
      </box>
      <Show
        when={props.stage === "targets"}
        fallback={
          <text fg={props.theme.text.muted} wrapMode="word">
            先选择模型与思考等级，再选择要应用的可配置子代理。
          </text>
        }
      >
        <text overflow="hidden" wrapMode="none">
          <span style={{ fg: props.theme.text.muted }}>草稿：</span>
          <span style={{ fg: props.theme.text.base }}>{props.modelLabel}</span>
        </text>
        <text fg={props.theme.text.muted} wrapMode="word">
          已选 {props.selectedCount} 个子代理 · 只应用勾选项
        </text>
      </Show>
    </box>
  )
}

export interface BatchTargetListProps {
  readonly theme: Theme
  readonly agents: readonly DashboardAgent[]
  readonly selected: ReadonlySet<string>
  readonly cursorID?: string
  readonly confirming: boolean
  readonly width: number
  readonly onToggle: (id: string) => void
  readonly onRef: (id: string, node: Renderable) => void
  readonly onScrollRef: (value: ScrollBoxRenderable) => void
}

export function BatchTargetList(props: BatchTargetListProps) {
  const modelLabel = (agent: DashboardAgent) =>
    clipText(agent.modelLabel, Math.max(8, props.width - 6))

  return (
    <box flexGrow={1} minWidth={0} minHeight={0}>
      <Show
        when={props.agents.length > 0}
        fallback={
          <box paddingLeft={1} paddingTop={1}>
            <text fg={props.theme.text.muted}>没有匹配的可配置子代理。</text>
          </box>
        }
      >
        <scrollbox
          flexGrow={1}
          minHeight={0}
          verticalScrollbarOptions={scrollbarOptions(props.theme)}
          horizontalScrollbarOptions={{ visible: false }}
          ref={props.onScrollRef}
        >
          <box flexDirection="column">
            <GroupHeader
              theme={props.theme}
              title={props.confirming ? "已选子代理" : "可配置子代理"}
              count={props.agents.length}
              accent
            />
            <For each={props.agents}>
              {(agent) => {
                const active = () => agent.id === props.cursorID
                const checked = () => props.selected.has(agent.id)
                return (
                  <box
                    flexDirection="row"
                    gap={1}
                    paddingLeft={1}
                    paddingRight={1}
                    backgroundColor={rowBackground(props.theme, active())}
                    onMouseUp={() => props.onToggle(agent.id)}
                    ref={(node: Renderable) => props.onRef(agent.id, node)}
                  >
                    <text
                      flexShrink={0}
                      fg={checked() ? selectedRowAccent(props.theme) : props.theme.text.faint}
                      attributes={checked() ? TextAttributes.BOLD : undefined}
                    >
                      {checked() ? "[x]" : "[ ]"}
                    </text>
                    <box flexGrow={1} minWidth={0} flexDirection="column">
                      <box flexDirection="row" gap={1}>
                        <text
                          flexGrow={1}
                          overflow="hidden"
                          wrapMode="none"
                          fg={rowForeground(props.theme)}
                          attributes={active() ? TextAttributes.BOLD : undefined}
                        >
                          {agent.name}
                        </text>
                        <text flexShrink={0} fg={toneColor(props.theme, agent.configTone)}>
                          {agent.configTag}
                        </text>
                      </box>
                      <text
                        overflow="hidden"
                        wrapMode="none"
                        fg={rowSecondary(props.theme, active())}
                      >
                        {modelLabel(agent)}
                      </text>
                    </box>
                  </box>
                )
              }}
            </For>
          </box>
        </scrollbox>
      </Show>
    </box>
  )
}
