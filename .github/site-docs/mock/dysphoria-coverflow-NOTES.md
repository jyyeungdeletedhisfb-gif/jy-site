# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.11 side-stable** (Thu 11 Dec 2026 HKT).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Cache tag: `coverflow-side-r611e-20261211`
- **r6.11 (Jy on r6.10):** Side images enlarged / bounced / split while moving. Verified in DOM at 390×844: (1) peek `scale` tracked `|offset|` and centre occlusion revealed landscape crops (Unquenchable visible width jump). (2) Outgoing Placebo tear: padded `.shot` box changed aspect under `background-size:cover` (~146px mid-card black gap); `filter:blur` flattened preserve-3d; fading centre opacity let the side peek show through; tall portrait peek beside short landscape centre stuck out above/below and read as a tear. Fix: freeze peek scale at 0.82; park peeks at rest gutter slots; clip peeks to the rest-visible gutter band; hide the far-side peek while moving; centre translates at scale 1 / opacity 1 with no CoverFlow rotateY/blur/shot bias. End peeks stay hidden (r6.10). Rest spacing **0.62** / neighbour opacity **0.45** unchanged.
- Kept: r6.5–r6.10 handoff/paint/title-on-settle/end-hide; native AR; widthFrac **0.72**; Flip/loupe/chrome.
- This file lives under `.github/site-docs/` (not published on Pages). Public `mock/dysphoria-coverflow/NOTES.md` must stay 404.
- Live `/dysphoria/` / shared css+js untouched. `noindex,nofollow`.
