# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy (updated 2026-12-06).

- Path: `/mock/dysphoria-coverflow/`
- Middle plate: CoverFlow `rotateY` during swipe (`COVERFLOW_TURN_DEG = 22`) + existing blur/opacity.
- Peeks (Jy r3): upright (mock CSS drops live ±3deg; keeps static `scale(0.88)` — no shrink/fade during swipe). Both peeks travel with the centre plate at **85%** of plate travel (`PEEK_TRAVEL_FRAC = 0.85`) so the carousel moves in harmony (not still sides, not Motion UI shrink). At 390 / 25% drag: plate ≈70px, each peek ≈60px.
- Live `/dysphoria/` and shared `css/` / `js/` untouched.
- Primary / thisisjyyeung.com untouched.
- `noindex,nofollow`. Site CSS/assets via `<base href="../../">`; CoverFlow JS + peek CSS are local to this mock.
