# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.9 held gutter** (Wed 9 Dec 2026 HKT).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Cache tag: `coverflow-held-r69-20261209`
- **r6.9 (parent review of r6.8):** r6.8 shot-translate alone was not enough — at held-far the outgoing plate’s right edge was only ~28px on-screen with a black gap before Trance, so the left band read as a dark thin strip, not Pin. Fix: peeks still track full finger `|p|→1` (incoming reaches centre and stays on top), but the outgoing centre plate **parks at ±HANDOFF_P (0.70)** with scale floor **0.90**, so the trailing edge stays a wider painted gutter strip; light shot `translateX` keeps the subject in that strip. Title: no drag parallax (stay centred / fully visible); swap text in `settleHandoff` when the centre actually changes (not at `commitTo` start). Rest spacing **0.62** / neighbour opacity **0.45** unchanged.
- Kept: r6.5 centre URL; r6.6 always-paint peeks; r6.7 handoff + immediate settle if past; native AR; widthFrac **0.72**; Flip/loupe/chrome.
- This file lives under `.github/site-docs/` (not published on Pages). Public `mock/dysphoria-coverflow/NOTES.md` must stay 404.
- Live `/dysphoria/` / shared css+js untouched. `noindex,nofollow`.
