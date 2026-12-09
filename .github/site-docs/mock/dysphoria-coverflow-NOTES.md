# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.10 ends** (Wed 9 Dec 2026 HKT).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Cache tag: `coverflow-ends-r610-20261209`
- **r6.10 (Jy on r6.9):** (1) First/last “shadow slide” = empty end peek kept at opacity 0.08 over `#111` (and sometimes a leftover `backgroundImage`). Fix: fully hide `.peek.empty` (opacity 0, visibility hidden, clear image). (2) Slow-drag black border on the front plate covering side peeks = `.shot` `translateX` exposing the shot’s `#000` fill on the still-visible leading edge. Fix: no shot shift until `|centreP|≥0.62` (leading edge off-screen at held-far park); when shifting, pad the `.shot` box so `#000` never opens inside the wrap. Held-far gutter park (r6.9) kept. Rest spacing **0.62** / neighbour opacity **0.45** unchanged. Fluidity not chased.
- Kept: r6.5–r6.9 handoff/paint/title-on-settle; native AR; widthFrac **0.72**; Flip/loupe/chrome.
- This file lives under `.github/site-docs/` (not published on Pages). Public `mock/dysphoria-coverflow/NOTES.md` must stay 404.
- Live `/dysphoria/` / shared css+js untouched. `noindex,nofollow`.
