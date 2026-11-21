# Design — `@local/dsh-mcp-manager`

A locked Workbench design system for the DeepSeek Harness (DSH) MCP Manager plugin. Grounded in DSH's native `--dsw-alias-*` CSS token layer and UX patterns studied from top open-source MCP & developer workbenches (`farion1231/cc-switch`, `@modelcontextprotocol/inspector`, `CherryHQ/cherry-studio`).

## Genre
`modern-minimal` · Precision Developer Workbench

## Macrostructure Family
- **Primary Panel (`Panel`):** Workbench Inventory — compact header with inline operational controls, interactive 5-cell KPI filter strip, sticky-feel underline view bar with search + transport/source segmented pills, and responsive 1–3 column density-tuned server cards with inline switches and expandable inspector drawers.
- **Configuration & Inspection (`form`, `preview`, `sync`, `probe`):** Right-anchored `560px` Slide-Over Sheet (`mcp-dialog-drawer`) with sticky header, scrollable body, segmented Form ⇄ JSON mode, smart config paste box, and sticky action footer.
- **Confirmations & Quick Choosers (`remove`, `disconnect`, `choose`, `choose-custom`, `oauth`):** Centered `460px` Modal Dialog (`mcp-dialog-compact`) with clear consequence copy and keyboard focus trap.

## Theme & Token Mapping (Official DSH `--dsw-alias-*` System)
All colors reference host-provided `--dsw-alias-*` tokens with zero raw hex improvisation on UI surfaces (except brand SVG artwork fills):

- `--mcp-bg`: `var(--dsw-alias-bg-base)`
- `--mcp-surface`: `var(--dsw-alias-bg-layer-1)`
- `--mcp-surface-raised`: `var(--dsw-alias-bg-layer-2)`
- `--mcp-surface-subtle`: `var(--dsw-alias-card-fill)`
- `--mcp-surface-hover`: `var(--dsw-alias-interactive-bg-hover)`
- `--mcp-surface-hover-solid`: `var(--dsw-alias-interactive-bg-hover-solid)`
- `--mcp-ink`: `var(--dsw-alias-label-primary)`
- `--mcp-ink-2`: `var(--dsw-alias-label-secondary)`
- `--mcp-ink-3`: `var(--dsw-alias-label-tertiary)`
- `--mcp-ink-inverted`: `var(--dsw-alias-label-primary-inverted)`
- `--mcp-border`: `var(--dsw-alias-border-l2)`
- `--mcp-border-strong`: `var(--dsw-alias-border-l3)`
- `--mcp-accent`: `var(--dsw-alias-brand-primary)`
- `--mcp-ok`: `var(--dsw-alias-state-success-primary)`
- `--mcp-warn`: `var(--dsw-alias-state-warn-primary)`
- `--mcp-err`: `var(--dsw-alias-state-error-primary)`
- `--mcp-thumb`: `var(--dsw-alias-switch-thumb, #fff)`

## Typography
- **UI & Display:** `-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif` (inherits DSH host font stack cleanly across Windows/macOS/Linux).
- **Code / Endpoints / Tool Identifiers:** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (`12px/1.5`).
- **Numeric Discipline:** `font-variant-numeric: tabular-nums` enforced on KPI counters, pagination ranges, probe durations, tool counts, and lease timers.

## Spacing & Radii
4-point spatial rhythm:
- Card padding: `14px 16px` (`12px` on narrow `<520px` containers)
- Grid gap: `10px`
- Radii: `--mcp-r-sm: 6px`, `--mcp-r-md: 8px`, `--mcp-r-lg: 12px`, `--mcp-r-xl: 16px`

## Motion & Microinteractions Stance
- **Easing:** `--mcp-ease: cubic-bezier(0.16, 1, 0.3, 1)` (`160ms` for color/transform, `0ms` for `focus-visible` outlines).
- **No `transition-all`:** Only explicit `background-color`, `border-color`, `color`, `opacity`, and `transform` properties transition.
- **Silent Success:** Inline switches, activation toggles, and config edits reflect directly in live card state without celebratory toast clutter; notices appear only when follow-up user awareness is required (e.g., local-only OAuth revocation, copied redacted snippet).
- **Anti-Slop Guarantees:** No gradient heroes or text fills, no thick side-stripe cards, no card-in-card borders, no hover-only affordances, uniform `1.5px` stroke SVG iconography.
