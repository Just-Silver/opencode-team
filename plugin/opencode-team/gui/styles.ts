export const teamStyles = String.raw`
/*
 * 原生右侧 Panel 由宿主提供 flex 布局；根撑满可用高度，主体占剩余空间，
 * 窗口过矮时根整体滚动，保证操作按钮仍可到达。
 */
.team-dashboard {
  container-type: inline-size;
  box-sizing: border-box;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: calc(var(--spacing) * 3);
  overflow: auto;
  color: var(--text-strong);
  font-family: var(--font-family-sans);
  font-size: var(--font-size-base);
  line-height: var(--line-height-normal);
}

.team-dashboard *,
.team-dashboard *::before,
.team-dashboard *::after {
  box-sizing: border-box;
}

.team-dashboard p,
.team-dashboard h2,
.team-dashboard h3,
.team-dashboard ul,
.team-dashboard pre {
  margin: 0;
}

.team-dashboard ul {
  list-style: none;
  padding: 0;
}

.team-loading {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  color: var(--text-base);
  font-size: var(--font-size-small);
}

.team-blocked {
  display: flex;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  align-items: flex-start;
}

.team-banner {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 0;
  border-inline-start: 3px solid var(--border-base);
  border-radius: var(--radius-sm);
  background: var(--surface-raised-base);
  color: var(--text-base);
  overflow-wrap: anywhere;
}

.team-banner--info {
  border-inline-start-color: var(--border-selected);
}

.team-banner--warning {
  border-inline-start-color: var(--v2-state-fg-warning, var(--icon-warning-base));
}

.team-banner--error {
  border-inline-start-color: var(--v2-state-fg-danger, var(--icon-critical-base));
  color: var(--text-strong);
}

.team-banner__title {
  font-weight: var(--font-weight-medium);
  color: var(--text-strong);
}

.team-banner__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-feedback {
  display: flex;
  align-items: flex-start;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid currentColor;
  border-radius: var(--radius-sm);
  background: var(--surface-raised-base);
  overflow-wrap: anywhere;
}

.team-feedback__marker {
  flex: none;
  font-weight: var(--font-weight-bold);
}

/* 默认代理：与 TUI 一样是搜索框上方的一行紧凑设置，不额外拆卡片。 */
.team-default {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(var(--spacing) * 3);
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border-inline-start: 3px solid var(--border-base);
  border-radius: var(--radius-sm);
  background: var(--surface-raised-base);
}

.team-default__text {
  display: flex;
  align-items: baseline;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
  flex: 1 1 auto;
  flex-wrap: wrap;
}

.team-default__label {
  font-weight: var(--font-weight-medium);
  color: var(--text-strong);
}

.team-default__target {
  color: var(--text-base);
}

.team-default__meta {
  flex: 0 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.team-search {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
}

.team-search__input {
  flex: 1 1 auto;
  min-width: 0;
}

.team-search__count {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  flex: none;
  white-space: nowrap;
}

/* 两栏沿用 TUI：列表栏自带抬升背景，详情栏由分隔线隔开。 */
.team-body {
  display: flex;
  flex: 1 1 auto;
  align-items: stretch;
  min-width: 0;
  min-height: 240px;
  overflow: hidden;
  border-radius: var(--radius-md);
}

.team-list {
  display: flex;
  flex: 0 0 min(40%, 300px);
  flex-direction: column;
  min-width: 200px;
  min-height: 0;
  background: var(--surface-raised-base);
}

.team-list__scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 0 calc(var(--spacing) * 1) calc(var(--spacing) * 2);
  overflow-wrap: anywhere;
  scrollbar-width: thin;
}

.team-detail {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3) calc(var(--spacing) * 3)
    calc(var(--spacing) * 3);
  border-inline-start: 1px solid var(--border-weak-base);
  overflow-wrap: anywhere;
  scrollbar-width: thin;
}

.team-detail > * {
  flex: 0 0 auto;
}

.team-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-group__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: calc(var(--spacing) * 2);
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 2) 2px;
  color: var(--text-weak);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-medium);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.team-group__head--unavailable {
  color: var(--v2-state-fg-warning, var(--icon-warning-base));
}

.team-group__head > span:first-child {
  min-width: 0;
  overflow-wrap: anywhere;
}

.team-group__head > span:last-child {
  flex: none;
}

.team-group__head--favorite {
  color: var(--v2-text-text-accent, var(--text-interactive-base));
}

/* Provider 分组沿用 TUI 的强调色标题；Agent 分组保持次要色。 */
.team-model-list .team-group__head {
  color: var(--v2-text-text-accent, var(--text-interactive-base));
  font-weight: var(--font-weight-medium);
}

.team-group__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-agent {
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-width: 0;
  padding: calc(var(--spacing) * 1) calc(var(--spacing) * 2);
  border: 0;
  border-inline-start: 3px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.team-agent:hover {
  background: var(--surface-base-hover);
}

.team-agent[aria-pressed="true"] {
  border-inline-start-color: var(--border-selected);
  background: var(--surface-raised-strong);
}

.team-agent:focus-visible,
.team-model-row:focus-visible,
.team-variant-row:focus-visible,
.team-prompt:focus-visible {
  outline: 2px solid var(--border-selected);
  outline-offset: 2px;
}

.team-agent:disabled,
.team-model-row:disabled,
.team-variant-row:disabled {
  opacity: 0.55;
  cursor: default;
}

.team-agent__line {
  display: flex;
  align-items: baseline;
  gap: calc(var(--spacing) * 1);
  min-width: 0;
}

.team-agent__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: var(--font-weight-medium);
  color: var(--text-strong);
}

.team-agent__badges {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2px;
}

.team-agent__line--model {
  color: var(--text-weak);
  font-size: var(--font-size-small);
}

.team-agent__provider {
  flex: 0 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.team-agent__provider::after {
  content: "·";
  margin: 0 calc(var(--spacing) * 1);
}

.team-agent__model {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.team-agent__variant {
  flex: 0 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.team-badge,
.team-tag {
  display: inline-flex;
  align-items: center;
  flex: none;
  padding: 0 calc(var(--spacing) * 1);
  border: 1px solid var(--border-weak-base);
  border-radius: 999px;
  background: var(--surface-base);
  color: var(--text-base);
  font-size: var(--font-size-small);
  line-height: 1.4;
  white-space: nowrap;
}

.team-badge {
  padding-inline: calc(var(--spacing) * 2);
}

.team-badge--neutral,
.team-tag--neutral {
  color: var(--text-base);
}

.team-badge--accent,
.team-tag--accent {
  border-color: var(--border-selected);
  background: var(--surface-interactive-weak);
  color: var(--v2-text-text-accent, var(--text-interactive-base));
}

.team-badge--success,
.team-tag--success {
  border-color: var(--border-success-base);
  background: var(--surface-success-weak);
  color: var(--v2-state-fg-success, var(--text-on-success-base));
}

.team-badge--warning,
.team-tag--warning {
  border-color: var(--border-warning-base);
  background: var(--surface-warning-weak);
  color: var(--v2-state-fg-warning, var(--icon-warning-base));
}

.team-badge--error,
.team-tag--error {
  border-color: var(--border-critical-base);
  background: var(--surface-critical-weak);
  color: var(--v2-state-fg-danger, var(--text-on-critical-base));
}

.team-badge--info,
.team-tag--info {
  border-color: var(--border-info-base);
  background: var(--surface-info-weak);
  color: var(--v2-state-fg-info, var(--text-interactive-base));
}

.team-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: calc(var(--spacing) * 2);
  flex-wrap: wrap;
}

.team-detail__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-detail__title {
  font-size: var(--font-size-large);
  font-weight: var(--font-weight-bold);
  color: var(--text-strong);
  overflow-wrap: anywhere;
}

.team-detail__badges {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-wrap: wrap;
}

.team-model {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border-inline-start: 3px solid var(--border-selected);
  border-radius: var(--radius-sm);
  background: var(--surface-raised-base);
}

.team-model__label {
  color: var(--text-strong);
  font-weight: var(--font-weight-medium);
  overflow-wrap: anywhere;
}

.team-section {
  display: flex;
  flex-direction: column;
  gap: calc(var(--spacing) * 1);
  min-width: 0;
}

.team-section__title {
  padding-bottom: calc(var(--spacing) * 1);
  border-bottom: 1px solid var(--border-weak-base);
  color: var(--text-strong);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-medium);
  overflow-wrap: anywhere;
}

.team-model-title {
  border-bottom: 0;
  padding-bottom: 0;
  font-size: var(--font-size-large);
  font-weight: var(--font-weight-bold);
}

.team-variant-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: calc(var(--spacing) * 2);
}

.team-variant-head .team-section__title {
  border-bottom: 0;
  padding-bottom: 0;
}

.team-divider {
  height: 1px;
  background: var(--border-weak-base);
}

.team-permission-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-permission {
  display: flex;
  align-items: baseline;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
  font-family: var(--font-family-mono);
  font-size: var(--font-size-small);
  overflow-wrap: anywhere;
}

.team-permission__effect {
  flex: none;
  font-weight: var(--font-weight-medium);
}

.team-prompt {
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
  background: var(--background-weak);
  color: var(--text-base);
  font-family: var(--font-family-mono);
  font-size: var(--font-size-small);
  line-height: var(--line-height-large);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.team-empty {
  padding: calc(var(--spacing) * 2);
  color: var(--text-base);
  font-size: var(--font-size-small);
}

.team-footer {
  display: flex;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  padding-top: calc(var(--spacing) * 2);
  border-top: 1px solid var(--border-weak-base);
}

.team-actions {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  flex-wrap: wrap;
}

.team-spacer {
  flex: 1 1 auto;
}

.team-note {
  color: var(--text-weak);
  font-size: var(--font-size-small);
  overflow-wrap: anywhere;
}

.team-faint {
  color: var(--text-weak);
}

.team-mono {
  font-family: var(--font-family-mono);
  font-size: var(--font-size-small);
  overflow-wrap: anywhere;
}

.team-tone--neutral {
  color: var(--text-base);
}

.team-tone--accent,
.team-tone--info {
  color: var(--v2-text-text-accent, var(--text-interactive-base));
}

.team-tone--success {
  color: var(--v2-state-fg-success, var(--text-on-success-base));
}

.team-tone--warning {
  color: var(--v2-state-fg-warning, var(--icon-warning-base));
}

.team-tone--error {
  color: var(--v2-state-fg-danger, var(--icon-critical-base));
}

.team-confirm {
  display: flex;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid var(--border-critical-base);
  border-radius: var(--radius-sm);
  background: var(--surface-critical-weak);
  color: var(--text-strong);
  overflow-wrap: anywhere;
}

/* 模型配置：当前 Agent 简洁条、搜索，再接 Provider 列表与右侧模型/Variant。 */
.team-agentbar {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border-inline-start: 3px solid var(--border-selected);
  border-radius: var(--radius-sm);
  background: var(--surface-raised-base);
}

.team-agentbar__line {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  flex-wrap: wrap;
  min-width: 0;
}

.team-agentbar__name {
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: var(--font-weight-bold);
  color: var(--text-strong);
}

.team-agentbar__meta {
  overflow-wrap: anywhere;
}

.team-model-list {
  flex: 1 1 58%;
  min-width: 240px;
}

.team-model-detail {
  flex: 1 1 42%;
  min-width: 220px;
}

.team-model-row {
  appearance: none;
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  width: 100%;
  min-width: 0;
  padding: 2px calc(var(--spacing) * 2);
  border: 0;
  border-inline-start: 3px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.team-model-row:hover {
  background: var(--surface-base-hover);
}

.team-model-row[aria-pressed="true"] {
  border-inline-start-color: var(--border-selected);
  background: var(--surface-raised-strong);
}

.team-model-row__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--text-strong);
}

.team-model-row__provider {
  flex: 0 1 auto;
  min-width: 0;
  color: var(--text-weak);
  font-size: var(--font-size-small);
  overflow-wrap: anywhere;
}

.team-variant-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-variant-row {
  appearance: none;
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  width: 100%;
  min-width: 0;
  padding: 2px calc(var(--spacing) * 2);
  border: 0;
  border-inline-start: 3px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.team-variant-row:hover {
  background: var(--surface-base-hover);
}

.team-variant-row[aria-pressed="true"] {
  border-inline-start-color: var(--border-selected);
  background: var(--surface-raised-strong);
}

.team-variant-row__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.team-summary {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
}

.team-summary__title {
  color: var(--text-strong);
  font-weight: var(--font-weight-medium);
}

.team-summary--pending .team-summary__title {
  color: var(--v2-state-fg-warning, var(--icon-warning-base));
}

/* 只有容器窄到放不下并排两栏时才上下堆叠；两栏始终可见并各自滚动。 */
@container (max-width: 480px) {
  .team-body {
    flex-direction: column;
  }

  .team-list,
  .team-model-list,
  .team-detail,
  .team-model-detail {
    flex: 1 1 0;
    width: 100%;
    min-width: 0;
  }

  .team-detail,
  .team-model-detail {
    padding: calc(var(--spacing) * 2);
    border-block-start: 1px solid var(--border-weak-base);
    border-inline-start: 0;
  }
}
`
