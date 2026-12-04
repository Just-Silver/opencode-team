/** @jsxImportSource solid-js */
import { createLatest, type Context, type MountedSession } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js"

import {
  buildDashboardGroups,
  feedbackDismissMs,
  type DashboardAgent,
} from "../view/model.ts"
import type { LoadTeamDashboardResult, TeamDashboardData } from "../view/team-data.ts"
import { errorMessage, type ModelSelectionResult } from "../view/team-policy.ts"
import { TeamDashboard } from "./dashboard.tsx"
import { desktopTeam, missingLocation } from "./data.ts"
import { OperationStatus, type OperationFeedback } from "./parts.tsx"

interface DesktopTeamProps {
  readonly ctx: Context
  readonly session: MountedSession
}

interface Binding {
  readonly session: MountedSession
  readonly location: NonNullable<MountedSession["location"]>
  readonly client: MountedSession["server"]["client"]
}

export function DesktopTeam(props: DesktopTeamProps) {
  const server = () => props.session.server
  const directory = () => props.session.location?.directory
  const problem = () => {
    if (!server().compatible) return "当前 OpenCode 服务端版本与桌面宿主不兼容。"
    if (!server().connected) return "OpenCode 服务端连接已断开，重新连接后将自动刷新。"
    if (!directory()?.trim()) return missingLocation
  }
  const binding = createMemo<Binding | undefined>(() => {
    if (problem() !== undefined) return undefined
    const session = props.session
    const location = session.location
    if (!location) return undefined
    return {
      session,
      location,
      client: session.server.builtin ? props.ctx.client : session.server.client,
    }
  }, undefined, {
    equals: (left, right) => left?.session.key === right?.session.key &&
      left?.session.visit === right?.session.visit &&
      left?.client === right?.client &&
      left?.location.directory === right?.location.directory &&
      left?.location.workspaceID === right?.location.workspaceID,
  })
  return (
    <Show keyed when={binding()} fallback={
      <TeamDashboard
        location={directory()}
        blocked={problem()}
        loading={false}
        busy={false}
        favorites={[]}
        onFeedback={() => {}}
        onSave={async () => ({ saved: false, tone: "info", message: "" })}
        onSaveBatch={async () => ({ saved: false, tone: "info", message: "" })}
        onDefaultAgent={() => {}}
        onToggleFavorite={async () => false}
      />
    }>
      {(current) => (
        <ConnectedTeam
          binding={current}
          signal={props.ctx.signal}
          current={() => binding() === current}
        />
      )}
    </Show>
  )
}

interface ConnectedTeamProps {
  readonly binding: Binding
  readonly signal: AbortSignal
  readonly current: () => boolean
}

function ConnectedTeam(props: ConnectedTeamProps) {
  const { client, location } = props.binding
  const [version, setVersion] = createSignal(1)
  const [busy, setBusy] = createSignal(false)
  const [feedback, setFeedback] = createSignal<OperationFeedback>()
  const [change, setChange] = createSignal<{ readonly base: LoadTeamDashboardResult; readonly data: TeamDashboardData }>()
  const lifetime = new AbortController()
  const signal = AbortSignal.any([props.signal, lifetime.signal])
  onCleanup(() => lifetime.abort())
  function publishFeedback({ tone, message, announcedByDialog }: OperationFeedback): void {
    if (!signal.aborted && props.current()) {
      setFeedback({ tone, message, ...(announcedByDialog ? { announcedByDialog } : {}) })
    }
  }
  createEffect(() => {
    const value = feedback()
    if (value === undefined) return
    const delay = feedbackDismissMs(value.tone)
    if (delay === 0) return
    const timer = setTimeout(() => setFeedback(undefined), delay)
    onCleanup(() => clearTimeout(timer))
  })

  const request = createLatest(version, (_, readSignal) =>
    desktopTeam(client, location, AbortSignal.any([signal, readSignal])).load(),
  )
  const api = desktopTeam(client, location, signal)
  const data = () => {
    const latest = request.latest
    if (request.loading || request.error !== undefined || latest?.kind !== "ready") return undefined
    const updated = change()
    return updated?.base === latest ? updated.data : latest.data
  }
  const dashboard = createMemo(() => {
    const value = data()
    if (!value) return undefined
    return {
      groups: buildDashboardGroups(value.agents, value.overrides, value.models, value.providers),
      models: value.models,
      providers: value.providers,
      modelError: value.modelError,
      defaultAgent: value.defaultAgent,
      defaultAgentAvailable: value.agentsSupported && value.agents.some((agent) =>
        agent.id === "orchestrator" && !agent.hidden && agent.mode !== "subagent"),
    }
  })
  const favorites = () => data()?.favorites ?? []
  const warning = () => {
    const value = data()
    if (!value) return undefined
    const agentsWarning = value.agentsSupported ? undefined
      : `团队 Agent 注册能力不可用。${value.agentsError ?? ""}`
    return [agentsWarning, value.warning].filter(Boolean).join("；") || undefined
  }
  const blocked = () => {
    if (request.loading) return undefined
    if (request.error !== undefined) return `同步团队数据失败：${errorMessage(request.error)}`
    return request.latest?.kind === "blocked" ? request.latest.message : undefined
  }
  const refresh = () => {
    if (busy()) return
    setFeedback(undefined)
    setChange(undefined)
    setVersion((value) => value + 1)
  }
  async function mutate(
    run: () => Promise<ModelSelectionResult>,
    options?: { readonly background?: boolean },
  ): Promise<ModelSelectionResult> {
    const background = options?.background === true
    const base = request.latest
    if (!data() || !base || busy() || signal.aborted || !props.current()) {
      return { saved: false, tone: "info", message: "当前无法提交，请稍后重试。" }
    }
    if (!background) setBusy(true)
    setFeedback(undefined)
    try {
      const result = await run()
      const latest = data()
      if (!latest || signal.aborted || !props.current() || request.latest !== base) {
        return { saved: false, tone: "warning", message: "团队数据已刷新，请基于最新配置重试。" }
      }
      if (result.saved) {
        setChange({
          base,
          data: {
            ...latest,
            overrides: result.models ?? latest.overrides,
            defaultAgent: result.defaultAgent ?? latest.defaultAgent,
            favorites: result.favorites ?? latest.favorites,
          },
        })
      }
      return result
    } catch (error) {
      return { saved: false, tone: "error", message: `保存失败：${errorMessage(error)}` }
    } finally {
      if (!signal.aborted && !background) setBusy(false)
    }
  }

  function save(agent: DashboardAgent, model: string | null): Promise<ModelSelectionResult> {
    const view = dashboard()
    const latest = view?.groups.flatMap((group) => group.agents).find((entry) => entry.id === agent.id)
    if (!latest || (model === null ? !latest.canRestore : !latest.canConfigure || view?.modelError !== undefined)) {
      return Promise.resolve({
        saved: false,
        tone: "info",
        message: "当前 Agent 或模型目录不允许这次写入。",
      })
    }
    return mutate(() => api.save(latest, model))
  }

  function saveBatch(
    agents: readonly DashboardAgent[],
    model: string,
  ): Promise<ModelSelectionResult> {
    const view = dashboard()
    if (!view || view.modelError !== undefined) {
      return Promise.resolve({
        saved: false,
        tone: "info",
        message: "模型目录不可用，无法批量保存。",
      })
    }
    const latest = new Map(view.groups.flatMap((group) => group.agents).map((agent) => [agent.id, agent]))
    const stale = agents.some((agent) => {
      const current = latest.get(agent.id)
      return current === undefined || !current.canConfigure || current.mode === "primary"
    })
    if (agents.length === 0 || stale) {
      return Promise.resolve({
        saved: false,
        tone: "warning",
        message: "部分子代理已不在当前团队视图中，请刷新后重试。",
      })
    }
    return mutate(() => api.saveBatch(agents, model))
  }

  return (
    <div class="team-panel-frame">
      <TeamDashboard
        location={location.directory}
        data={dashboard()}
        blocked={blocked()}
        loading={request.loading || (request.latest === undefined && request.error === undefined)}
        busy={busy()}
        warning={warning()}
        favorites={favorites()}
        onFeedback={publishFeedback}
        onRefresh={refresh}
        onSave={save}
        onSaveBatch={saveBatch}
        onDefaultAgent={async (enabled) => {
          if (dashboard()?.defaultAgentAvailable) publishFeedback(await mutate(() => api.setDefault(enabled)))
        }}
        onToggleFavorite={async (ref, favorite) => {
          const result = await mutate(() => api.favorite(ref, favorite), { background: true })
          publishFeedback(result.saved
            ? { tone: "success", message: favorite ? "已加入收藏，可在「收藏」筛选中查看。" : "已取消收藏。" }
            : result)
          return result.saved
        }}
      />
      <OperationStatus feedback={feedback()} />
    </div>
  )
}
