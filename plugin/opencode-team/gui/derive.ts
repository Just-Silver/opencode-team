import { draftCanSave } from "./draft.ts"
import {
  buildDashboardGroups,
  filterDashboardGroups,
  type DashboardAgent,
  type DashboardGroup,
} from "./model.ts"
import type { ControllerState } from "./state.ts"

export function allRows(ctrl: ControllerState): DashboardAgent[] {
  const data = ctrl.data
  if (data === undefined) return []
  return buildDashboardGroups(data.agents, data.overrides, data.models, data.providers)
    .flatMap((group) => group.agents)
}

export function groupsFor(ctrl: ControllerState, query: string): DashboardGroup[] {
  const data = ctrl.data
  if (data === undefined) return []
  return filterDashboardGroups(
    buildDashboardGroups(data.agents, data.overrides, data.models, data.providers),
    query,
  )
}

export function visibleRowsFor(ctrl: ControllerState, query: string): DashboardAgent[] {
  return groupsFor(ctrl, query).flatMap((group) => group.agents)
}

export function activeIDFor(rows: readonly DashboardAgent[], selectedID: string): string {
  if (rows.length === 0) return ""
  return rows.some((agent) => agent.id === selectedID) ? selectedID : rows[0]!.id
}

export function configAgentFor(ctrl: ControllerState): DashboardAgent | undefined {
  const id = ctrl.configAgentID
  if (id === undefined) return undefined
  return allRows(ctrl).find((agent) => agent.id === id)
}

export function canSaveDraftFor(ctrl: ControllerState): boolean {
  const agent = configAgentFor(ctrl)
  const draft = ctrl.draft
  if (agent === undefined || draft === undefined || ctrl.data === undefined) return false
  return draftCanSave(draft, agent, ctrl.data.models, ctrl.data.modelError)
}

export function baselineKeyOf(agent: DashboardAgent): string {
  return `${agent.id}\u0000${agent.known ? "1" : "0"}\u0000${agent.teamModel ?? ""}\u0000${agent.hostModel ?? ""}`
}
