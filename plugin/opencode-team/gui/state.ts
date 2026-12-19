import type { BatchModelDraft, LeaveRequest, ModelDraft, ModelFilter } from "./draft.ts"
import type { TeamData } from "./data.ts"
import type { Feedback } from "./model.ts"

export type OperationFeedback = Feedback & { readonly announcedByDialog?: true }
export type BatchStep = "model" | "targets" | "confirm"

export interface ControllerState {
  key: string
  sessionId: string
  directory: string
  server?: string
  disposed: boolean
  attempt: number
  loading: boolean
  blocked?: string
  data?: TeamData
  busy: boolean
  feedback?: OperationFeedback
  feedbackTimer?: TaskHandle
  saving: boolean
  selectedID: string
  configAgentID?: string
  draft?: ModelDraft
  baselineRef?: string
  configBaselineKey?: string
  pendingClearID?: string
  leave?: LeaveRequest
  leaveAnnouncement: string
  favoritesSnapshot: string[]
  optimistic: Record<string, boolean>
  editorFilter: ModelFilter
  lastModelQuery: string
  batchStep?: BatchStep
  batchDraft?: BatchModelDraft
  batchSelected: string[]
  detailOpen: {
    permissions: boolean
    prompt: boolean
  }
}

export interface SessionEventScope {
  readonly directory?: string
  readonly serverId?: string
}

// Sessions.Changed / RoutedChanged 的载荷只带会话摘要，没有 serverId；服务端身份要以 Sessions.Get 为准，
// 否则每次消息或工具更新的事件都会被误判为切换服务端而重建控制器。
export function sessionScopeChanged(
  ctrl: Pick<ControllerState, "directory" | "server">,
  eventSession: SessionEventScope,
  liveSession: SessionEventScope | null | undefined,
): boolean {
  const directory = (liveSession?.directory ?? eventSession.directory ?? "").trim()
  const server = liveSession?.serverId ?? eventSession.serverId
  return directory !== ctrl.directory || (server ?? undefined) !== (ctrl.server ?? undefined)
}

// 团队数据按目录与服务端确定；父会话与其子代理页面共用同一份 Team 状态，切换路由不应重建。
export function sameTeamScope(
  ctrl: Pick<ControllerState, "directory" | "server">,
  directory: string,
  server: string | undefined,
): boolean {
  return ctrl.directory === directory && (ctrl.server ?? undefined) === (server ?? undefined)
}

export function newController(input: {
  readonly key: string
  readonly sessionId: string
  readonly directory: string
  readonly server?: string
}): ControllerState {
  return {
    key: input.key,
    sessionId: input.sessionId,
    directory: input.directory,
    ...(input.server === undefined ? {} : { server: input.server }),
    disposed: false,
    attempt: 0,
    loading: false,
    busy: false,
    saving: false,
    selectedID: "",
    leaveAnnouncement: "",
    favoritesSnapshot: [],
    optimistic: {},
    editorFilter: { kind: "all" },
    lastModelQuery: "",
    batchSelected: [],
    detailOpen: { permissions: true, prompt: true },
  }
}
