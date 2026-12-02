/** @jsxImportSource solid-js */
import { createLatest, type Context, type MountedSession } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js"

import {
  buildDashboardGroups,
  feedbackDismissMs,
  normalizeFavorites,
  toggleFavorite,
  type DashboardAgent,
  type Feedback,
} from "../view/model.ts"
import type { LoadTeamDashboardResult, TeamDashboardData } from "../view/team-data.ts"
import { errorMessage, type ModelSelectionResult } from "../view/team-policy.ts"
import { TeamDashboard } from "./dashboard.tsx"
import { desktopTeam, missingLocation } from "./data.ts"

interface DesktopTeamProps {
  readonly ctx: Context
  readonly session: MountedSession
  readonly favorites: { readonly models: readonly string[] }
  readonly updateFavorites: (update: (draft: unknown) => string[]) => void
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
  const favorites = createMemo(() => normalizeFavorites(props.favorites))

  return (
    <Show keyed when={binding()} fallback={
      <TeamDashboard
        location={directory()}
        blocked={problem()}
        loading={false}
        busy={false}
        favorites={favorites()}
        onSave={() => {}}
        onDefaultAgent={() => {}}
        onToggleFavorite={() => {}}
      />
    }>
      {(current) => (
        <ConnectedTeam
          binding={current}
          signal={props.ctx.signal}
          current={() => binding() === current}
          favorites={favorites()}
          updateFavorites={props.updateFavorites}
        />
      )}
    </Show>
  )
}

interface ConnectedTeamProps extends Pick<DesktopTeamProps, "updateFavorites"> {
  readonly binding: Binding
  readonly signal: AbortSignal
  readonly current: () => boolean
  readonly favorites: readonly string[]
}

function ConnectedTeam(props: ConnectedTeamProps) {
  const { client, location } = props.binding
  const [version, setVersion] = createSignal(1)
  const [busy, setBusy] = createSignal(false)
  const [feedback, setFeedback] = createSignal<Feedback>()
  const [change, setChange] = createSignal<{ readonly base: LoadTeamDashboardResult; readonly data: TeamDashboardData }>()
  const lifetime = new AbortController()
  const signal = AbortSignal.any([props.signal, lifetime.signal])
  onCleanup(() => lifetime.abort())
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
  async function mutate(run: () => Promise<ModelSelectionResult>): Promise<void> {
    const base = request.latest
    const value = data()
    if (!value || !base || busy() || signal.aborted || !props.current()) return
    setBusy(true)
    setFeedback(undefined)
    try {
      const result = await run()
      if (signal.aborted || !props.current() || request.latest !== base) return
      if (result.saved) {
        setChange({
          base,
          data: {
            ...value,
            overrides: result.models ?? value.overrides,
            defaultAgent: result.defaultAgent ?? value.defaultAgent,
          },
        })
      }
      setFeedback({ tone: result.tone, message: result.message })
    } catch (error) {
      if (!signal.aborted && props.current()) {
        setFeedback({ tone: "error", message: `保存失败：${errorMessage(error)}` })
      }
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  function save(agent: DashboardAgent, model: string | null) {
    const view = dashboard()
    const latest = view?.groups.flatMap((group) => group.agents).find((entry) => entry.id === agent.id)
    if (!latest || (model === null ? !latest.canRestore : !latest.canConfigure || view?.modelError !== undefined)) return
    void mutate(() => api.save(latest, model))
  }

  return (
    <TeamDashboard
      location={location.directory}
      data={dashboard()}
      blocked={blocked()}
      loading={request.loading || (request.latest === undefined && request.error === undefined)}
      busy={busy()}
      warning={warning()}
      feedback={feedback()}
      favorites={props.favorites}
      onRefresh={refresh}
      onSave={save}
      onDefaultAgent={(enabled) => {
        if (dashboard()?.defaultAgentAvailable) void mutate(() => api.setDefault(enabled))
      }}
      onToggleFavorite={(ref) => {
        try {
          props.updateFavorites((draft) => toggleFavorite(normalizeFavorites(draft), ref))
        } catch (error) {
          setFeedback({ tone: "error", message: `收藏操作失败：${errorMessage(error)}` })
        }
      }}
    />
  )
}
