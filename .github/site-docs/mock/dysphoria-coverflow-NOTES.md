# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.5 centre image** (2026-12-09).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- **r6.5 (Jy via Dex):** r6.4 settle copied peek `backgroundImage` (`url("…")`) into an HTML `style="…"` attribute; nested double-quotes truncated the centre `.shot` style so the plate went black while peeks stayed. Centre now always gets `url('…')` from the canonical sheet URL (+ CSSOM set). Peek reuse / no-blank from r6.4 kept.
- Native AR + widthFrac **0.72** + layout lock + mid-drag pitch kept.
- This file lives under `.github/site-docs/` (not published on Pages).
- Live `/dysphoria/` and shared `css/` / `js/` untouched. `noindex,nofollow`.
