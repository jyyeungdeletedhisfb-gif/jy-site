# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.6 side peeks** (Wed 9 Dec 2026 HKT).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Cache tag: `coverflow-sides-r66-20261209`
- **r6.6 (Jy via Dex):** “still like that on the side plates.” Mid-swipe peeks painted; on lock, sides dropped to dark/grey slivers (centre OK). Root cause: (1) far-neighbour peek swapped before decode → `#111` grey card; (2) settle sometimes skipped rewriting peek `backgroundImage` when `dataset.peekSrc` matched a recreated empty face; (3) outgoing peek copied centre CSSOM `backgroundImage` (quote/stale risk); (4) rest tuck 0.62 + opacity 0.45 left only a near-black edge strip vs mid-drag peeks near opacity 1 / ~full width.
- Fix: await far preload before `settleHandoff`; `paintPeek` always writes CSSOM `url("…")`; never blank peeks; never copy centre bg into peeks; rest spacing **0.50**, neighbour opacity **0.62**. Keep r6.5 centre canonical URL + CSSOM.
- Kept: native AR, widthFrac **0.72**, r6.1 layout lock, mid-drag pitch **1.0×**, growing handoff, Flip, loupe, chrome.
- This file lives under `.github/site-docs/` (not published on Pages). Public `mock/dysphoria-coverflow/NOTES.md` must stay 404.
- Live `/dysphoria/` / shared css+js untouched. `noindex,nofollow`.
