# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.4 settle smooth** (2026-12-08).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- **r6.4 (Jy via Dex):** on settle, peeks no longer flash grey / reload. `settleHandoff` reuses already-painted peek/centre faces; `setPeek` never blanks `backgroundImage` (shared `#111` would flash); new far neighbour is pre-decoded. Native AR + widthFrac **0.72** kept.
- Keeps r6 mid-drag pitch (~1.0×) + growing handoff; r6.1 layout-viewport lock; r6.3 per-sheet AR.
- This file lives under `.github/site-docs/` (not published on Pages).
- Live `/dysphoria/` and shared `css/` / `js/` untouched. `noindex,nofollow`.
