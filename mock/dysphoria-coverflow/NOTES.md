# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy (2026-12-05).

- Path: `/mock/dysphoria-coverflow/`
- Middle plate: CoverFlow `rotateY` during swipe (`COVERFLOW_TURN_DEG = 22`) + existing blur/opacity.
- Peeks (Jy revision): upright (mock CSS drops live ±3deg; keeps `scale(0.88)`). No lockstep with the plate — only the peek the plate moves toward gets a make-room shift at **12%** of plate travel (`PEEK_ROOM_FRAC = 0.12`). At 390 / 25% drag: plate ≈70px, that peek ≈8px (was 70px on both).
- Live `/dysphoria/` and shared `css/` / `js/` untouched.
- Primary / thisisjyyeung.com untouched.
- `noindex,nofollow`. Site CSS/assets via `<base href="../../">`; CoverFlow JS + peek CSS are local to this mock.
