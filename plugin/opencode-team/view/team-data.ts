import type { AgentInfo, ModelInfo, ProviderInfo } from "@opencode/client"

import type { TeamPolicySummary } from "../rpc.ts"
import type { DashboardAgentInput } from "./model.ts"

export interface TeamDashboardData {
  readonly agents: readonly DashboardAgentInput[]
  readonly overrides: Readonly<Record<string, string>>
  readonly models: readonly ModelInfo[]
  readonly providers: readonly ProviderInfo[]
  readonly modelError?: string
  readonly warning?: string
  readonly agentsSupported: boolean
  readonly agentsError?: string
  readonly defaultAgent: boolean
  readonly favorites: readonly string[]
}

export type LoadTeamDashboardResult =
  | { readonly kind: "ready"; readonly data: TeamDashboardData }
  | { readonly kind: "blocked"; readonly message: string }

export function dashboardData(
  policy: {
    readonly summary: TeamPolicySummary
    readonly models: Readonly<Record<string, string>>
    readonly favorites: readonly string[]
  },
  agents: readonly AgentInfo[],
  catalog: { readonly models: readonly ModelInfo[]; readonly providers: readonly ProviderInfo[]; readonly modelError?: string },
  warning?: string,
): TeamDashboardData {
  const { summary } = policy
  const warnings = [warning, ...(summary.warnings ?? [])].filter(Boolean)
  return {
    ...catalog,
    agents: agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      mode: agent.mode,
      hidden: agent.hidden,
      description: agent.description,
      system: agent.system,
      model: agent.model,
      permissions: agent.permissions,
      known: true,
    })),
    overrides: policy.models,
    ...(warnings.length === 0 ? {} : { warning: warnings.join("；") }),
    agentsSupported: summary.agentsSupported ?? false,
    ...(summary.agentsError === undefined ? {} : { agentsError: summary.agentsError }),
    defaultAgent: summary.defaultAgent === true,
    favorites: policy.favorites,
  }
}
