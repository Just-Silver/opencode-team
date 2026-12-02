/** @jsxImportSource solid-js */
import { Schema } from "effect"
import {
  MenuItem,
  Panel,
  Plugin,
  Slot,
  Store,
  Style,
  type PanelTab,
  type SessionPanelMenuItem,
  type SessionRef,
} from "@opencode/plugin/gui"
import { Show } from "solid-js"

import { teamStyles } from "./gui/dashboard.tsx"
import { DesktopTeam } from "./gui/window.tsx"

const tab: PanelTab = { id: "team", title: "Team", closable: "hover" }
const label = "团队管理"

export default Plugin.define({
  stores: {
    favorites: Store.global(Schema.Struct({ models: Schema.Array(Schema.String) }), { models: [] }),
  },
  icons: {
    team: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round">
      <circle cx="6" cy="5" r="2.25"/>
      <path d="M1.75 13v-.8A3.2 3.2 0 0 1 4.95 9h2.1a3.2 3.2 0 0 1 3.2 3.2v.8M11 2.85a2.25 2.25 0 0 1 0 4.3M12 9.15a3.2 3.2 0 0 1 2.25 3.05v.8"/>
    </svg>`,
  },
  setup(ctx) {
    if (ctx.app.platform !== "desktop") return

    const key = `${ctx.id}:${tab.id}`
    const ui = ctx.ui
    const openTeam = (session: SessionRef) => ctx.layout.open(key, session, { tab: "select" })
    ctx.add(Style, teamStyles)
    ctx.add(Panel, {
      id: tab.id,
      region: "side",
      width: 740,
      list: ({ open }) => open.includes(tab.id) ? [tab] : [],
      render: (props) => (
        <DesktopTeam
          ctx={ctx}
          session={props.session}
          favorites={ctx.stores.favorites.value}
          updateFavorites={(update) => ctx.stores.favorites.update((draft) => {
            draft.models = update(draft)
            return undefined
          })}
        />
      ),
    })
    ctx.add(Slot, {
      at: "session.header",
      render: (input) => (
        <Show when={input.active}>
          <ui.Tooltip value={label} placement="bottom">
            <ui.IconButton
              icon={ctx.icons.team}
              label={label}
              size="small"
              onClick={() => { if (input.active) openTeam(input.session) }}
            />
          </ui.Tooltip>
        </Show>
      ),
    })
    ctx.add(MenuItem, (): SessionPanelMenuItem | undefined => {
      const session = ctx.sessions.current()
      if (!session) return undefined
      return {
        id: tab.id,
        menu: "session.panel",
        title: tab.title,
        icon: ctx.icons.team,
        opened: ctx.layout.state(key, session) !== "closed",
        run() {
          const current = ctx.sessions.current()
          if (current) openTeam(current)
        },
      }
    })
  },
})
