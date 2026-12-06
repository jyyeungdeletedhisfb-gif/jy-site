# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.1 phone stability** (2026-12-06).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- Keeps r6 mid-drag pitch (~1.0×) + growing handoff + phone widthFrac **0.88**.
- **r6.1 (Jy phone bug):** mobile URL-bar show/hide was firing `resize` → `renderPlate` → `plateBox(innerHeight)` so the page kept rescaling on any interaction. Layout viewport is now locked (width-jump / orientation only). Peeks use the **centre plate box** (one stage aspect; cover-crop) so neighbour AR differences cannot warp the carousel. Plate sets `aspect-ratio` with width/height. Reverted r6 `overflow: visible` (scrollWidth jumps).
- Motion UI: neighbourScale **0.82**, neighbourOpacity **0.45**, rotateY ±**22°**, peek perspective **1200px**.
- Live `/dysphoria/` and shared `css/` / `js/` untouched. `noindex,nofollow`.
