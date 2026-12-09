# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.7 handoff** (Wed 9 Dec 2026 HKT).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Cache tag: `coverflow-handoff-r67-20261209`
- **r6.7 (Dex QA on r6.6):** lock on 06→07 showed a flat light-grey left band — hit-test = outgoing centre `.shot` (Pin) slid off; only blank white backdrop edge in the gutter; after settle the left peek returned with Pin. Root causes: (1) commit/drag reached `|p|≈1` where the trailing strip is backdrop-only; (2) r6.6 awaited far preload **after** that end pose, extending the grey window. Fix: if release is already past `COVERFLOW_HANDOFF_P` (0.70), **settle immediately** (same frame); otherwise animate only to ±0.70 then settle — never await preload after the end pose. During exit, bias centre `.shot` `background-position` toward the trailing edge so the subject stays in the visible strip while the plate is still on screen. Restored rest spacing **0.62** and neighbour opacity **0.45** (r6.6 tuck/op bump reverted — Dex: don’t tuck further unless Jy asks).
- Kept: r6.5 centre canonical URL; r6.6 always-paint peeks; native AR; widthFrac **0.72**; layout lock; mid-drag pitch **1.0×**; growing handoff; Flip/loupe/chrome.
- This file lives under `.github/site-docs/` (not published on Pages). Public `mock/dysphoria-coverflow/NOTES.md` must stay 404.
- Live `/dysphoria/` / shared css+js untouched. `noindex,nofollow`.
