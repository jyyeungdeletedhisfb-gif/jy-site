# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6 mid-drag gap + phone plate fill** (2026-12-06).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Keeps r5 growing / continuous handoff (Jy approved). Remy r6 (t246u follow-up):
  1. **Mid-drag overlap:** rest spacing stays **0.62×**; during drag pitch opens to **~1.0×** plate width by mid-hold so the two main cards sit a full card apart with a clear gap. Nearer card keeps higher opacity / z so leftover overlap occludes (no double exposure); far peek fades harder.
  2. **Phone black gutters:** plate widthFrac **0.88** on phone (was 0.72); mock eases sheet pad 16→8 and `overflow: visible` on frame/stage so peeks still read. Desktop rest size unchanged (0.72 / 560 cap).
- Motion UI: neighbourScale **0.82**, neighbourOpacity **0.45**, rotateY ±**22°**, peek perspective **1200px** (Flip / `.plate-wrap` **1000px** unchanged).
- Commit **0.38**; flick **0.55 px/ms**. Three items. `prefers-reduced-motion`: snap, no turning.
- Live `/dysphoria/` and shared `css/` / `js/` untouched. Primary untouched. `noindex,nofollow`.
