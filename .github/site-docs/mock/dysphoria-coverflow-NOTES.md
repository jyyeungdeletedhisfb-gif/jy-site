# Dysphoria CoverFlow preview (noindex mock)

Mirror-only taste preview for Jy — **r6.3 native AR** (2026-12-08).

Reference: https://motion.dev/ui/components/coverflow

- Path: `/mock/dysphoria-coverflow/`
- **r6.3 (Jy t360u):** restore per-plate **native aspect ratios** (drop r6.2 shared 0.75 stage / cover-crop). Each centre + peek uses that sheet’s `plateBox(ar)`. Peeks keep their own AR through the gesture so settle does not stutter into a different silhouette. Phone **widthFrac 0.72** kept (r6.2 size).
- Keeps r6 mid-drag pitch (~1.0×) + growing handoff; r6.1 layout-viewport lock.
- Motion UI: neighbourScale **0.82**, neighbourOpacity **0.45**, rotateY ±**22°**, peek perspective **1200px**.
- Live `/dysphoria/` and shared `css/` / `js/` untouched. `noindex,nofollow`.
