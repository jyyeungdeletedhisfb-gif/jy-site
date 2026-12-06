# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r5 growing / continuous handoff** (2026-12-06).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Jy approved growing handoff (widget t243s1148): during drag the outgoing centre plate recedes (scale/fade/turn toward neighbour) while the incoming peek grows toward full centre size; mid-hold looks like two similar-sized cards; at full drag the next card is already (nearly) the centre; settle eases those same cards into slots — no fade-and-swap.
- Motion UI constants: `neighbourScale` **0.82**, `neighbourOpacity` **0.45**, `rotateY` ±**22°**, peek `perspective` **1200px** (Flip / `.plate-wrap` **1000px** unchanged).
- Peeks use **plate** layout size so scale 0.82→1 maps onto full centre size; absolute CoverFlow `x = offset * spacing` (`spacing ≈ 0.62 × plateWidth`).
- Commit threshold **0.38** of plate width (r4 was ~0.12); light flick inertia `0.55 px/ms`.
- Three items only. Centre frontal and sharp at rest. `prefers-reduced-motion`: snap, no turning.
- Live `/dysphoria/` and shared `css/` / `js/` untouched. Primary / thisisjyyeung.com untouched.
- `noindex,nofollow`.
