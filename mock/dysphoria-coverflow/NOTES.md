# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r4 Remy / Motion UI CoverFlow** (2026-12-06).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Middle plate: CoverFlow `rotateY` during swipe (`COVERFLOW_TURN_DEG = 22`) + existing blur/opacity. Flip / `.plate-wrap` perspective **1000px** unchanged.
- Peeks (r4): Motion UI neighbour projection from drag progress `p` (left offset `-1+p`, right `1+p`):
  - `neighbourScale` **0.82**, `neighbourOpacity` **0.45**, `rotateY` ±**22°** (clamped)
  - slide delta `p * plateWidth * 0.62` (Motion-like neighbour spacing)
  - peek-local `perspective(1200px)` in mock CSS only
- At 390 / 25% drag: plate ≈70px + ±5.5°; each peek slides ≈43.5px with interpolated scale/opacity/turn.
- Live `/dysphoria/` and shared `css/` / `js/` untouched.
- Primary / thisisjyyeung.com untouched.
- `noindex,nofollow`.
