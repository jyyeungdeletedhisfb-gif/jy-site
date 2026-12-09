# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.8 long drag** (Wed 9 Dec 2026 HKT).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Cache tag: `coverflow-longdrag-r68-20261209`
- **r6.8 (Dex QA on r6.7):** button-next lock stayed painted (r6.7 handoff kept). Long finger drag held far still showed a flat light-grey left band — outgoing centre `.shot` (Pin) at `|p|≈1`; trailing strip was blank backdrop. Root cause: r6.7 `background-position` % bias is a **no-op** when `background-size: cover` and photo AR matches the plate (Pin 1:1 fills exactly). Fix: translate the inner `.shot` in px inside overflow:hidden `.shot-wrap` during held drag (`translateX` sign = `-p`, so exit-left shifts shot rightward into the trailing strip; proportional to `|p|`, capped so the black gap stays on the leading/off-screen edge). Title: remove 160ms `setTimeout` before text swap on commit; during held drag once `|p|>0.5` show incoming sheet title (restore on cancel). Rest spacing **0.62** / neighbour opacity **0.45** unchanged — dark thin rest slivers are the restored tuck (matches r6.6 QA rest-06), not a paint failure.
- Kept: r6.5 centre canonical URL; r6.6 always-paint peeks; r6.7 handoff at ±0.70 + immediate settle if past; native AR; widthFrac **0.72**; layout lock; mid-drag pitch **1.0×**; Flip/loupe/chrome.
- This file lives under `.github/site-docs/` (not published on Pages). Public `mock/dysphoria-coverflow/NOTES.md` must stay 404.
- Live `/dysphoria/` / shared css+js untouched. `noindex,nofollow`.
