export const teamStyles = String.raw`
.team-panel-frame {
  display: grid;
  flex: 1 1 auto;
  grid-template-rows: minmax(0, 1fr) auto;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.team-operation-status {
  position: relative;
  box-sizing: border-box;
  block-size: calc(2.8em + var(--spacing) * 2 + 1px);
  min-inline-size: 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  padding: var(--spacing) calc(var(--spacing) * 3);
  border-block-start: 1px solid var(--border-weak-base);
  font-family: var(--font-family-sans);
  font-size: var(--font-size-small);
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.team-operation-status > .team-sr-only {
  inset-block-start: 0;
  inset-inline-start: 0;
}

.team-operation-status__message {
  display: flex;
  align-items: flex-start;
  gap: calc(var(--spacing) * 2);
}

.team-operation-status__marker {
  flex: none;
  font-weight: var(--font-weight-bold);
}

/*
 * 原生右侧 Panel 的高度由宿主决定：根节点撑满可用高度，只有 Agent 列表和模型列表
 * 各自滚动；极矮时才让根整体滚动，避免正常尺寸出现双重滚动条。
 */
.team-dashboard {
  container-type: inline-size;
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: calc(var(--spacing) * 3);
  overflow: hidden;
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
  flex: none;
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

/* 默认代理：搜索框上方的紧凑设置行。 */
.team-default {
  display: flex;
  flex: none;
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
  flex: none;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
}

.team-search__count {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  flex: none;
  white-space: nowrap;
}

.team-searchbox {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  min-width: 0;
}

.team-searchbox__input {
  width: 100%;
  min-width: 0;
  padding-inline-end: 30px;
}

.team-searchbox__clear {
  position: absolute;
  inset-inline-end: 3px;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-weak);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  transform: translateY(-50%);
}

.team-searchbox__clear:hover {
  background: var(--surface-base-hover);
  color: var(--text-strong);
}

.team-searchbox__clear:focus-visible {
  outline: 2px solid var(--border-selected);
  outline-offset: 1px;
}

/* 左右双栏：Agent 列表常驻，右侧在原位切换详情与模型配置。 */
.team-split {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: minmax(180px, 30%) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-md);
}

.team-list {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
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
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3) calc(var(--spacing) * 3);
  border-inline-start: 1px solid var(--border-weak-base);
  overflow-wrap: anywhere;
  scrollbar-width: thin;
}

.team-detail > * {
  flex: 0 0 auto;
}

.team-detail--editor {
  overflow: hidden;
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

.team-group__head--favorite,
.team-models .team-group__head {
  color: var(--v2-text-text-accent, var(--text-interactive-base));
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
  gap: 1px;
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

.team-agent[aria-pressed="true"],
.team-agent[aria-current="true"] {
  border-inline-start-color: var(--border-selected);
  background: var(--surface-raised-strong);
}

.team-agent:focus-visible,
.team-model-row__select:focus-visible,
.team-variant:focus-visible,
.team-fav:focus-visible,
.team-prompt:focus-visible,
.team-fold__summary:focus-visible {
  outline: 2px solid var(--border-selected);
  outline-offset: 2px;
}

.team-agent:disabled,
.team-model-row__select:disabled,
.team-variant:disabled,
.team-fav:disabled {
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
  overflow: hidden;
  color: var(--text-strong);
  font-weight: var(--font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-agent__model-line {
  display: flex;
  align-items: baseline;
  gap: 2px;
  min-width: 0;
  font-size: var(--font-size-small);
}

.team-agent__model {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--text-base);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-agent__variant {
  flex: none;
  color: var(--text-weak);
  white-space: nowrap;
}

.team-agent__meta {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--text-weak);
  font-size: var(--font-size-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-dot {
  display: inline-block;
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--v2-text-text-accent, var(--text-interactive-base));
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
  overflow-wrap: anywhere;
  color: var(--text-strong);
  font-size: var(--font-size-large);
  font-weight: var(--font-weight-bold);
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
  overflow-wrap: anywhere;
  color: var(--text-strong);
  font-weight: var(--font-weight-medium);
}

.team-model__actions {
  margin-top: calc(var(--spacing) * 1);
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
  overflow-wrap: anywhere;
  color: var(--text-strong);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-medium);
}

.team-fold {
  min-width: 0;
  border-top: 1px solid var(--border-weak-base);
}

.team-fold__summary {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  padding: calc(var(--spacing) * 2) 0;
  cursor: pointer;
  color: var(--text-strong);
  font-weight: var(--font-weight-medium);
  list-style: none;
}

.team-fold__summary::-webkit-details-marker {
  display: none;
}

.team-fold__arrow {
  flex: none;
  width: 1em;
  color: var(--text-weak);
}

.team-fold__arrow::before {
  content: "▸";
}

.team-fold[open] .team-fold__arrow::before {
  content: "▾";
}

.team-fold__summary .team-note {
  flex: 1 1 auto;
  text-align: end;
}

.team-fold__body {
  display: flex;
  flex-direction: column;
  gap: calc(var(--spacing) * 1);
  padding-bottom: calc(var(--spacing) * 2);
  padding-inline-start: calc(1em + var(--spacing) * 2);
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
  overflow-wrap: anywhere;
  font-family: var(--font-family-mono);
  font-size: var(--font-size-small);
}

.team-permission__effect {
  flex: none;
  font-weight: var(--font-weight-medium);
}

.team-prompt {
  max-height: 320px;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
  background: var(--background-weak);
  overflow: auto;
  color: var(--text-base);
  font-family: var(--font-family-mono);
  font-size: var(--font-size-small);
  line-height: var(--line-height-large);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.team-empty {
  padding: calc(var(--spacing) * 2);
  color: var(--text-base);
  font-size: var(--font-size-small);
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
  overflow-wrap: anywhere;
  color: var(--text-weak);
  font-size: var(--font-size-small);
}

.team-faint {
  color: var(--text-weak);
}

.team-mono {
  overflow-wrap: anywhere;
  font-family: var(--font-family-mono);
  font-size: var(--font-size-small);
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
  margin-top: calc(var(--spacing) * 2);
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid var(--border-critical-base);
  border-radius: var(--radius-sm);
  background: var(--surface-critical-weak);
  color: var(--text-strong);
  overflow-wrap: anywhere;
}

.team-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  border: 0;
  white-space: nowrap;
}

/* 未保存草稿的离开确认：面板内模态，Esc / 遮罩等同继续编辑。 */
.team-leave {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(var(--spacing) * 3);
}

.team-leave__backdrop {
  position: absolute;
  inset: 0;
  background: var(--background-weak);
  opacity: 0.82;
}

.team-leave__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  width: min(420px, 100%);
  max-height: 100%;
  padding: calc(var(--spacing) * 4);
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-md);
  background: var(--surface-raised-strong);
  color: var(--text-strong);
  overflow: auto;
}

.team-leave__title {
  font-size: var(--font-size-large);
  font-weight: var(--font-weight-bold);
}

.team-leave__actions {
  justify-content: flex-end;
}

/* ---------- 模型配置：固定卡片槽位 + 独立滚动的模型列表 ---------- */

.team-editor {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.team-editor__head {
  display: flex;
  flex: none;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
}

.team-editor__back {
  flex: none;
}

.team-editor__title {
  min-width: 0;
  overflow: hidden;
  color: var(--text-strong);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-bold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-candidate {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
  background: var(--surface-raised-base);
  overflow-wrap: anywhere;
}

.team-candidate__body {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.team-candidate__body--inert {
  pointer-events: none;
  visibility: hidden;
}

.team-candidate__effective {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-weak-base);
}

.team-candidate__effective > span,
.team-candidate__name,
.team-candidate__id,
.team-candidate__meta {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-candidate__name {
  height: 21px;
  color: var(--text-strong);
  line-height: 21px;
}

.team-candidate__id,
.team-candidate__meta {
  height: 18px;
  line-height: 18px;
}

.team-candidate__variantline {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  height: 38px;
  min-width: 0;
  margin: 0;
}

.team-candidate__variantline > .team-note {
  flex: none;
  white-space: nowrap;
}

.team-candidate__variants {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 4px;
  height: 38px;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
}

.team-candidate__variants > .team-note {
  white-space: nowrap;
}

.team-variant {
  appearance: none;
  flex: none;
  padding: 5px 9px;
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
  background: var(--surface-base);
  color: var(--text-base);
  font: inherit;
  font-size: var(--font-size-small);
  white-space: nowrap;
  cursor: pointer;
}

.team-variant:hover:not(:disabled) {
  background: var(--surface-base-hover);
}

.team-variant[aria-pressed="true"] {
  border-color: var(--border-selected);
  background: var(--surface-interactive-weak);
  color: var(--v2-text-text-accent, var(--text-interactive-base));
}

.team-candidate__status {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  min-width: 0;
}

.team-candidate__status > span {
  min-width: 0;
  height: 18px;
  overflow: hidden;
  font-size: var(--font-size-small);
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-candidate__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
  justify-content: flex-end;
  min-width: 0;
}

.team-candidate__confirm {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: calc(var(--spacing) * 2);
  padding: calc(var(--spacing) * 3);
  border-radius: inherit;
  background: var(--surface-raised-strong);
  color: var(--text-strong);
  overflow: auto;
}

.team-editor__filter {
  display: flex;
  flex: none;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
  flex-wrap: wrap;
}

/* 刷新按钮固定窄宽，窄容器换行时也不挤压搜索框。 */
.team-editor__refresh {
  flex: none;
  min-width: calc(var(--spacing) * 8);
  padding-inline: calc(var(--spacing) * 1);
}

.team-editor__filter > .team-searchbox {
  flex: 1 1 200px;
}

.team-editor__provider {
  flex: 0 1 160px;
  min-width: 120px;
}

.team-models {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  padding: 4px;
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
}

.team-model-row {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  margin: 1px 0;
  border-radius: var(--radius-sm);
}

.team-model-row:hover {
  background: var(--surface-base-hover);
}

.team-model-row--chosen {
  background: var(--surface-raised-strong);
}

.team-model-row__select {
  appearance: none;
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  min-width: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.team-model-row__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--text-strong);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-model-row__provider {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--text-weak);
  font-size: var(--font-size-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-fav {
  appearance: none;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-weak);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.team-fav:hover:not(:disabled) {
  background: var(--surface-base-hover);
}

.team-fav--on {
  color: var(--v2-state-fg-warning, var(--icon-warning-base));
}

.team-editor__status {
  display: flex;
  flex: none;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  color: var(--text-weak);
  font-size: var(--font-size-small);
}

/* ---------- 批量修改：目标多选与独立确认 ---------- */

.team-batch-entry {
  flex: none;
  white-space: nowrap;
}

.team-batch {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.team-batch__toolbar {
  display: flex;
  flex: none;
  align-items: center;
  gap: calc(var(--spacing) * 2);
  min-width: 0;
  flex-wrap: wrap;
}

.team-batch__toolbar > .team-searchbox {
  flex: 1 1 200px;
}

.team-batch__select-all {
  flex: none;
  white-space: nowrap;
}

.team-batch__list {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  padding: 4px;
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
}

.team-batch__rows {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-batch__row {
  appearance: none;
  display: flex;
  align-items: flex-start;
  gap: calc(var(--spacing) * 2);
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

.team-batch__row:hover {
  background: var(--surface-base-hover);
}

.team-batch__row[aria-pressed="true"] {
  border-inline-start-color: var(--border-selected);
  background: var(--surface-raised-strong);
}

.team-batch__row:focus-visible {
  outline: 2px solid var(--border-selected);
  outline-offset: 2px;
}

.team-batch__row:disabled {
  opacity: 0.55;
  cursor: default;
}

.team-batch__check {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  border: 1px solid var(--border-weak-base);
  border-radius: var(--radius-sm);
  background: var(--surface-base);
  color: var(--v2-text-text-accent, var(--text-interactive-base));
  font-size: var(--font-size-small);
  line-height: 1;
}

.team-batch__row[aria-pressed="true"] .team-batch__check {
  border-color: var(--border-selected);
  background: var(--surface-interactive-weak);
}

.team-batch__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.team-batch__line {
  display: flex;
  align-items: baseline;
  gap: calc(var(--spacing) * 1);
  min-width: 0;
}

.team-batch__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text-strong);
  font-weight: var(--font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-batch__model {
  flex: none;
  max-width: 50%;
  margin-inline-start: auto;
  overflow: hidden;
  color: var(--text-base);
  font-size: var(--font-size-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-batch__meta {
  min-width: 0;
  overflow: hidden;
  color: var(--text-weak);
  font-size: var(--font-size-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-batch__footer {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: calc(var(--spacing) * 2);
  flex-wrap: wrap;
}

.team-batch__warning {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: calc(var(--spacing) * 2);
  flex-wrap: wrap;
  padding: calc(var(--spacing) * 1) calc(var(--spacing) * 2);
  border-inline-start: 2px solid var(--border-warning-base);
  border-radius: var(--radius-sm);
  background: var(--surface-warning-weak);
}

.team-batch__footer .team-actions {
  margin-inline-start: auto;
}

.team-batch__summary {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border-inline-start: 3px solid var(--border-selected);
  border-radius: var(--radius-sm);
  background: var(--surface-raised-base);
  overflow-wrap: anywhere;
}

.team-batch__summary-name {
  min-width: 0;
  overflow: hidden;
  color: var(--text-strong);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-batch__confirm-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.team-batch__confirm-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 6px 8px;
  border-bottom: 1px solid var(--border-weak-base);
  overflow-wrap: anywhere;
}

.team-batch__confirm-row:last-child {
  border-bottom: 0;
}

.team-batch__target-name {
  color: var(--text-strong);
  font-weight: var(--font-weight-medium);
}

.team-batch__target-current,
.team-batch__target-next {
  font-size: var(--font-size-small);
}

.team-batch__target-current {
  color: var(--text-weak);
}

.team-batch__target-next {
  color: var(--v2-text-text-accent, var(--text-interactive-base));
}

.team-batch__arrow {
  color: var(--text-weak);
}

/* 容器变窄时改为上下排列：列表保留可滚动高度，配置区继续使用剩余空间。 */
@container (max-width: 560px) {
  .team-split {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(160px, 40%) minmax(0, 1fr);
    grid-template-rows: minmax(160px, min(40%, 360px)) minmax(0, 1fr);
  }

  .team-list {
    border-bottom: 1px solid var(--border-weak-base);
  }

  .team-detail {
    border-inline-start: 0;
  }

  .team-agent {
    padding: 3px calc(var(--spacing) * 2);
  }

  .team-group__head {
    padding-top: calc(var(--spacing) * 1);
  }

  .team-candidate__status {
    align-items: flex-start;
  }

  .team-candidate__actions {
    flex-wrap: wrap;
  }
}

/* 极矮时允许整块滚动，保证所有按钮可达；正常高度仍只在列表内部滚动。 */
.team-dashboard--short {
  overflow: auto;
}

.team-dashboard--short .team-split {
  flex: 0 0 auto;
  min-height: 460px;
}

.team-dashboard--short .team-detail--editor {
  overflow: visible;
}

.team-dashboard--short .team-editor {
  height: auto;
}

.team-dashboard--short .team-batch {
  height: auto;
}

.team-dashboard--short .team-batch__list {
  flex: 0 0 auto;
  min-height: 160px;
  max-height: 320px;
}

.team-dashboard--short .team-models {
  flex: 0 0 auto;
  min-height: 160px;
  max-height: 320px;
}
`
