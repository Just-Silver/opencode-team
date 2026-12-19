import type { DashboardAgent } from "./model.ts"

export function batchTargets(agents: readonly DashboardAgent[], query = ""): DashboardAgent[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return agents.filter((agent) => agent.canConfigure && tokens.every((token) => agent.searchText.includes(token)))
}

export function toggleBatchTarget(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected)
  if (!next.delete(id)) next.add(id)
  return next
}

export function toggleVisibleBatchTargets(
  selected: ReadonlySet<string>,
  visible: readonly DashboardAgent[],
): Set<string> {
  const next = new Set(selected)
  const ids = batchTargets(visible).map((agent) => agent.id)
  if (ids.every((id) => selected.has(id))) {
    for (const id of ids) next.delete(id)
  } else {
    for (const id of ids) next.add(id)
  }
  return next
}

export function canApplyBatch(allAgents: readonly DashboardAgent[], selected: ReadonlySet<string>): boolean {
  if (selected.size === 0) return false
  const available = new Set(batchTargets(allAgents).map((agent) => agent.id))
  return [...selected].every((id) => available.has(id))
}
