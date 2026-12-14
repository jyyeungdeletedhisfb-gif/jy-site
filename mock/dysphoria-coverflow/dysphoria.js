(function () {
  "use strict";

  const CONTENT_URL = (() => {
    const u = new URL("content/dysphoria.json", document.baseURI);
    u.searchParams.set("v", "caption-dash-v1");
    return u.href;
  })();
  const VARIANTS_URL = new URL("content/image-variants.json", document.baseURI).href;
  const ASSET_V = "img-srcset-v2";
  function assetUrl(path) {
    if (!path) return "";
    if (/^https?:/i.test(path)) return path;
    const clean = path.replace(/^\//, "");
    const url = new URL(clean, document.baseURI);
    if (!url.searchParams.has("v")) url.searchParams.set("v", ASSET_V);
    return url.href;
  }
  /** @type {Record<string, {width:number, height:number, variants:number[]}>} */
  let variantMap = {};
  function pickVariantWidth(path, needPx, maxCap) {
    const meta = variantMap[path];
    if (!meta || !meta.variants || !meta.variants.length) return null;
    let vars = meta.variants.slice();
    if (maxCap) {
      const capped = vars.filter((w) => w <= maxCap);
      if (capped.length) vars = capped;
    }
    let chosen = vars[vars.length - 1];
    for (let n = 0; n < vars.length; n++) {
      if (vars[n] >= needPx) {
        chosen = vars[n];
        break;
      }
    }
    return chosen;
  }
  function variantFile(path, width) {
    const meta = variantMap[path];
    if (!meta || width == null || width >= meta.width) return path;
    return path.replace(/\.jpg$/i, "-" + width + "w.jpg");
  }
  /**
   * Responsive asset URL for background-image consumers.
   * opts.largest → always native/base file (loupe).
   * opts.maxCap → max variant width (phone gates).
   */
  function responsiveAsset(path, needCssPx, opts) {
    opts = opts || {};
    if (!path) return "";
    if (opts.largest) return assetUrl(path);
    const meta = variantMap[path];
    if (!meta) return assetUrl(path);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const need = Math.ceil((needCssPx || meta.width) * dpr);
    const width = pickVariantWidth(path, need, opts.maxCap || null);
    return assetUrl(variantFile(path, width));
  }
  function gateDisplayUrl(path) {
    const vmin = Math.min(window.innerWidth, window.innerHeight);
    const base = Math.min(0.42 * vmin, 320);
    const maxCss = base * 6.4;
    // Phone: cap at 1600w so mid-expand stays under ~500KB transferred.
    // Desktop: full master so MacBook expand stays sharp.
    const maxCap = window.innerWidth < 900 ? 1600 : null;
    return responsiveAsset(path, maxCss, { maxCap: maxCap });
  }
  function coverDisplayUrl(path) {
    // Size from the cover's laid-out CSS width (520px desktop, 280px phone via
    // the max-width:800px rule) so the pick matches what is actually painted.
    // Fallback estimate only if the element isn't laid out yet.
    // Never need the 2400 master for display.
    const el = introCover || document.getElementById("introCover");
    const laidOut = el ? el.offsetWidth : 0;
    const css = laidOut > 0 ? laidOut : Math.min(520, window.innerWidth * 0.92);
    return responsiveAsset(path, css, { maxCap: 1600 });
  }
  function backdropDisplayUrl(path) {
    // Blurred playlist backdrop — 1600w is enough at any viewport.
    return responsiveAsset(path, Math.min(window.innerWidth, 1600), { maxCap: 1600 });
  }
  const ZOOM = 2.2;

  let sheets = [];
  let i = 0, flipped = false, animating = false, loupeOn = false, usingAlt = false;
  let flipLockTimer = null;
  // Explicit Prev/Next (and ←/→) while commitTo is in flight — queue, do not drop.
  // Peek ghost-clicks after a horizontal swipe stay suppressed via suppressPeekClickUntil.
  let pendingDir = 0;
  let suppressPeekClickUntil = 0;
  // Shallow CoverFlow turn (preview, Jy 2026-12-04): mild rotateY on the swipe plate only,
  // driven by the same progress p the existing translateX drag uses, so it tracks the finger.
  // 22° at full drag (|p| = 1 plate width), Motion UI CoverFlow's default neighbour rotation.
  // Depth comes from the existing .plate-wrap perspective: 1000px (left as is; Flip uses it).
  // Sign: rotateY = +p, so the edge facing centre comes forward. No scale / z / fade.
  // prefers-reduced-motion: no turn (existing snap unchanged).
  const COVERFLOW_TURN_DEG = 0; // r6.11: match peek turn (no mid-drag pitch tear)
  function coverflowTurn(p) {
    if (preferReducedMotion()) return "";
    const deg = Math.max(-1, Math.min(1, p)) * COVERFLOW_TURN_DEG;
    if (Math.abs(deg) < 0.01) return "";
    return ` rotateY(${deg.toFixed(2)}deg)`;
  }
  let plate, plateStage, peekLeft, peekRight, prevBtn, nextBtn, flipBtn, loupeBtn, replaceBtn, loupe;
  let titleBtn, titleJump, tracklist, intro, introCover, introCopy, introSticky, toTop;
  let playlistBg, soundtrackLayer, soundtrackDarken, soundtrackInner;
  let enterGate, exitGate, enterBg, enterGateImg, exitGateImg;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function displayTitle(s) { return s.titleDisplay || s.title; }
  function escapeHtml(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }
  /** Slide counter: "01/15" (no spaces) — title bar + liner footer share this. */
  function slideLabel(index) {
    return `${String(index + 1).padStart(2, "0")}/${String(sheets.length).padStart(2, "0")}`;
  }
  /** Only http(s) post URLs are linked; anything else renders no IG button. */
  function igHref(s) {
    const raw = (s && typeof s.ig === "string") ? s.ig.trim() : "";
    return /^https?:\/\//i.test(raw) ? raw : "";
  }
  const IG_GLYPH =
    '<svg class="ig-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/>' +
    '<circle cx="12" cy="12" r="4"/>' +
    '<circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none"/>' +
    "</svg>";
  function linerMarkup(s, index) {
    // Caption (ported IG text, may hold line breaks) wins over the short liner.
    // Escaped as plain text; CSS white-space: pre-line keeps the breaks.
    const text = (typeof s.caption === "string" && s.caption.trim()) ? s.caption.trim() : (s.liner || "");
    const href = igHref(s);
    const title = displayTitle(s);
    const ig = href
      ? `<a class="liner-ig" href="${escapeHtml(href)}" target="_blank" rel="noopener" aria-label="View ${escapeHtml(title)} on Instagram">` +
        `${IG_GLYPH}<span>View on Instagram</span></a>`
      : "";
    return (
      `<div class="liner"><h2>${title}</h2>` +
      `<div class="liner-scroll"><p class="liner-text">${escapeHtml(text)}</p></div>` +
      `<div class="liner-foot">${ig}<span class="liner-no">${slideLabel(index)}</span></div></div>`
    );
  }
  /** Back face only takes taps / focus while flipped (link must not fire from the front). */
  function syncLinerInteractive() {
    const liner = plate && plate.querySelector(".liner");
    if (!liner) return;
    liner.inert = !flipped;
    if (flipped) liner.removeAttribute("aria-hidden");
    else liner.setAttribute("aria-hidden", "true");
  }
  /** Soft bottom fade on the caption only while more text sits below the fold. */
  function syncLinerFade() {
    const sc = plate && plate.querySelector(".liner-scroll");
    if (!sc) return;
    const more = sc.scrollHeight - sc.clientHeight - sc.scrollTop > 1;
    sc.classList.toggle("has-more", more);
    sc.classList.toggle("is-scrolled", sc.scrollTop > 1);
  }
  function currentPath() {
    const s = sheets[i];
    return (usingAlt && s.alt) ? s.alt : s.src;
  }
  function currentSrc() {
    // Display plate / peek-sized: plate box width * dpr
    const s = sheets[i];
    const { w } = plateBox(s.ar);
    return responsiveAsset(currentPath(), w);
  }
  function currentLoupeSrc() {
    return responsiveAsset(currentPath(), 0, { largest: true });
  }
  // r6.1 phone stability: lock layout viewport; ignore height-only URL-bar resize.
  // r6.2: COVERFLOW_WIDTH_FRAC 0.72 (match live phone size; keep).
  // r6.3 (Jy t360u): restore per-sheet native AR (drop shared 0.75 stage). Size each
  // peek by THAT sheet's plateBox during rest AND gesture so settle does not change
  // silhouette (stutter / different profile on side lock).
  let layoutViewport = null;
  // Match live /dysphoria/ plateBox maxW frac (Jy: 0.72 feels right; not r6 0.88).
  const COVERFLOW_WIDTH_FRAC = 0.72;
  function captureLayoutViewport(force) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (force || !layoutViewport) {
      layoutViewport = { w, h };
      return layoutViewport;
    }
    if (Math.abs(w - layoutViewport.w) >= 48) {
      layoutViewport = { w, h };
    }
    return layoutViewport;
  }
  /** Live-equivalent plate box for a sheet AR, using the locked layout viewport. */
  function plateBox(ar) {
    const vp = captureLayoutViewport(false);
    const ratio = (ar && ar > 0) ? ar : 1;
    const maxH = Math.min(vp.h * 0.65, 720);
    const maxW = Math.min(vp.w * COVERFLOW_WIDTH_FRAC, 560);
    // Same height-first clamp as live js/dysphoria.js plateBox.
    let h = maxH, w = h * ratio;
    if (w > maxW) { w = maxW; h = w / ratio; }
    return { w, h };
  }
  function maxPlateBox() {
    let maxH = 0;
    for (let n = 0; n < sheets.length; n++) {
      const { h } = plateBox(sheets[n].ar);
      if (h > maxH) maxH = h;
    }
    return { h: maxH };
  }
  function syncStageReserve() {
    if (!plateStage || !sheets.length) return;
    const { h } = maxPlateBox();
    plateStage.style.setProperty("--plate-reserve-h", h + "px");
    return h;
  }
  function peekBox(ar) {
    const { w, h } = plateBox(ar);
    return { w: w * 0.55, h: h * 0.55 };
  }
  function gestureBusy() {
    return !!(animating || (plateStage && plateStage.classList.contains("is-gesture")));
  }

  let tracklistOpenY = 0;
  function setTracklistOpen(open) {
    if (!titleJump) return;
    titleJump.classList.toggle("is-open", !!open);
    if (open) tracklistOpenY = window.scrollY;
    if (titleBtn) titleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  function closeTracklist() { setTracklistOpen(false); }

  function fillTracklist() {
    tracklist.innerHTML = sheets.map((s, idx) =>
      `<button type="button" data-i="${idx}"><span class="n">${String(idx + 1).padStart(2, "0")}</span><span>${displayTitle(s)}</span></button>`
    ).join("");
    tracklist.querySelectorAll("button").forEach((b) => {
      b.onclick = () => {
        closeTracklist();
        jumpTo(+b.dataset.i);
      };
    });
  }

  function sheetDisplaySrc(sheet) {
    if (!sheet) return "";
    const { w } = plateBox(sheet.ar);
    return responsiveAsset(sheet.src, w);
  }
  function preloadSheet(sheet) {
    const src = sheetDisplaySrc(sheet);
    if (!src) return Promise.resolve();
    return new Promise((resolve) => {
      const img = new Image();
      const done = () => resolve();
      img.onload = done;
      img.onerror = done;
      img.src = src;
      if (img.complete && img.naturalWidth) done();
      else if (img.decode) img.decode().then(done).catch(done);
    });
  }
  function preloadAround(index) {
    [index - 2, index - 1, index, index + 1, index + 2].forEach((n) => {
      if (n >= 0 && n < sheets.length) preloadSheet(sheets[n]);
    });
  }
  function peekHasPaint(el) {
    const bg = (el && el.style && el.style.backgroundImage) || "";
    return bg.indexOf("url(") !== -1 && bg !== "none";
  }
  /** Paint a peek face from a sheet. Never blanks. Always writes backgroundImage. */
  function paintPeek(el, sheet, sheetIndex) {
    if (!el) return;
    if (!sheet) {
      // r6.10: end peek has no neighbour — hide completely (Jy: shadow slide on
      // first/last). Earlier kept leftover backgroundImage at .empty opacity 0.08
      // over #111, which read as a dark ghost card.
      el.classList.add("empty");
      el.style.backgroundImage = "none";
      el.style.backgroundColor = "transparent";
      el.style.width = el.style.height = "120px";
      el.style.aspectRatio = "";
      el.dataset.peekSrc = "";
      el.dataset.sheetIndex = "";
      el.style.setProperty("--peek-x", "0px");
      el.style.setProperty("--peek-scale", String(COVERFLOW_NEIGHBOUR_SCALE));
      el.style.setProperty("--peek-op", "0");
      el.style.setProperty("--peek-ry", "0deg");
      el.style.opacity = "0";
      el.style.visibility = "hidden";
      el.style.pointerEvents = "none";
      el.style.zIndex = "";
      el.style.transition = "";
      return;
    }
    el.classList.remove("empty");
    el.style.visibility = "";
    el.style.pointerEvents = "";
    el.style.opacity = "";
    el.style.backgroundColor = "";
    const { w, h } = plateBox(sheet.ar);
    const src = responsiveAsset(sheet.src, w);
    el.style.width = w + "px";
    el.style.height = h + "px";
    el.style.aspectRatio = String((sheet.ar && sheet.ar > 0) ? sheet.ar : (w / h));
    el.style.backgroundSize = "cover";
    el.style.backgroundPosition = "center";
    // Always assign — skipping when dataset matched but paint was missing caused grey sides.
    el.style.backgroundImage = `url("${src}")`;
    el.dataset.peekSrc = src;
    el.dataset.sheetIndex = sheetIndex != null ? String(sheetIndex) : "";
    el.style.setProperty("--peek-x", "0px");
    el.style.transition = "";
  }
  function setPeek(el, sheet, sheetIndex) {
    paintPeek(el, sheet, sheetIndex);
  }

  // Jy CoverFlow mock r6–r6.11: mid-drag pitch; layout lock; widthFrac 0.72; native AR;
  // r6.5–r6.10 kept; r6.11 side images stay one size/one piece while moving.
  // https://motion.dev/ui/components/coverflow — keeps r5 growing handoff.
  // Remy: rest spacing 0.62 (peeks tuck behind opaque centre). During drag,
  // pitch opens toward ~1.0× plate width so mid-hold cards sit a full card apart
  // with a clear gap; keep the nearer card more opaque / higher z so leftover
  // overlap occludes instead of double-exposing. Far peek fades harder so it
  // does not blend through. Phone plate widthFrac 0.72 kept (r6.2). Native AR (r6.3).
  // r6.11 (Jy on r6.10): side peeks keep neighbour scale (no mid-drag resize);
  // no plate blur during CoverFlow (flatten/tear); shot subject bias via
  // background-position only (no padded box / cover re-crop).
  const COVERFLOW_NEIGHBOUR_SCALE = 0.82;
  // Rest neighbour opacity restored to 0.45 (r6.7 — Dex: do not raise unless Jy asks).
  const COVERFLOW_NEIGHBOUR_OPACITY = 0.45;
  // r6.11: no CoverFlow rotateY — side/outgoing plates stayed one piece without it
  // in translate-only probes; residual thin floor seam tracked the pitch.
  const COVERFLOW_PEEK_TURN_DEG = 0;
  // Rest neighbour pitch restored to 0.62 (r6.7 — Dex: do not tuck further unless Jy asks).
  const COVERFLOW_REST_SPACING_FRAC = 0.62;
  // Mid-drag pitch ≈ one plate width — Motion mid-hold clear gap between the two.
  const COVERFLOW_DRAG_SPACING_FRAC = 1.0;
  // Alias kept for any leftover readers; rest value.
  const COVERFLOW_PEEK_SPACING_FRAC = COVERFLOW_REST_SPACING_FRAC;
  // r6.7: commit anim targets ±this, not ±1. At |p|≈1 the outgoing centre's
  // trailing strip is only the photo's blank backdrop (Dex: flat light-grey on
  // Pin→Trance). Handoff while the subject is still in the visible side band.
  // r6.12: hand off only once the incoming plate has arrived at centre (p=±1).
  // At 0.70 the incoming side was still short of centre and at neighbour scale,
  // so the swap grew it into the centre in one frame (sudden enlarge).
  const COVERFLOW_HANDOFF_P = 1;
  // r6.9: finger p may reach ±1 (incoming peek fully centre), but the outgoing
  // centre plate parks at ±HANDOFF_P so its trailing edge stays in the gutter
  // as a readable painted strip (~50–120px), not a ~28px dark sliver with a
  // black gap before the incoming card. Rest spacing/opacity constants unchanged.
  const COVERFLOW_EXIT_P_CAP = COVERFLOW_HANDOFF_P;
  // r6.11: exiting centre parks at the same scale as side peeks (no mid-size).
  const COVERFLOW_EXIT_SCALE_FLOOR = COVERFLOW_NEIGHBOUR_SCALE;
  // Shot subject bias inside the (now wider) trailing strip.
  const COVERFLOW_SHOT_SHIFT_FRAC = 0.36;
  const COVERFLOW_COMMIT_FRAC = 0.38;
  const COVERFLOW_FLICK_V = 0.55;
  let coverflowP = 0;
  let coverflowRaf = 0;
  function preferCoverflowPeekTurn() {
    return !preferReducedMotion();
  }
  /** Rest 0.62 → drag 1.0 by |p|=0.5 so mid-hold already has a full-card gap. */
  function coverflowSpacingFrac(p) {
    const a = Math.min(Math.abs(p || 0), 1);
    const t = a >= 0.5 ? 1 : a / 0.5;
    const s = t * t * (3 - 2 * t);
    return (
      COVERFLOW_REST_SPACING_FRAC +
      (COVERFLOW_DRAG_SPACING_FRAC - COVERFLOW_REST_SPACING_FRAC) * s
    );
  }
  function coverflowPeekFromOffset(offset) {
    const a = Math.min(Math.abs(offset), 1);
    // r6.11: peeks stay at neighbour scale while moving (Jy: no sudden enlarge /
    // resize / bounce of side images). Centre plate still scales via its own path.
    const scale = COVERFLOW_NEIGHBOUR_SCALE;
    // r6.11c: side peeks keep rest opacity while moving (no brighten/pop).
    let opacity = COVERFLOW_NEIGHBOUR_OPACITY;
    // Third / far peek: fade past the neighbour floor so it does not blend through.
    const aa = Math.abs(offset);
    if (aa > 1) {
      opacity *= Math.max(0.1, 1 - (aa - 1) * 0.9);
    }
    const ry = preferCoverflowPeekTurn()
      ? -Math.max(-1, Math.min(1, offset)) * COVERFLOW_PEEK_TURN_DEG
      : 0;
    return { scale, opacity, ry };
  }
  /** Centre plate holds opacity longer so mid-hold leftover overlap occludes. */
  function coverflowCentreOpacity(p) {
    const a = Math.min(Math.abs(p || 0), 1);
    return 1 - Math.pow(a, 1.75) * (1 - COVERFLOW_NEIGHBOUR_OPACITY);
  }
  function coverflowXFromOffset(offset, spacing) {
    const a = Math.abs(offset);
    const d = a <= 1 ? a * spacing : spacing + (a - 1) * spacing * 0.42;
    return (offset < 0 ? -1 : offset > 0 ? 1 : 0) * d;
  }
  function coverflowZ(offset, boost) {
    return Math.round(20 - Math.min(Math.abs(offset), 2) * 10) + (boost || 0);
  }
  function plateWrapEl() {
    return plate && plate.closest ? plate.closest(".plate-wrap") : null;
  }
  function applyPeekCoverflow(el, px, scale, opacity, ry, withTransition, z) {
    if (!el) return;
    const t = withTransition
      ? "transform 0.42s var(--ease), opacity 0.38s var(--ease)"
      : "none";
    el.style.transition = t;
    // r6.10: empty end peeks stay fully hidden (no shadow slide).
    if (el.classList.contains("empty")) {
      el.style.setProperty("--peek-x", (px || 0) + "px");
      el.style.setProperty("--peek-scale", String(scale));
      el.style.setProperty("--peek-op", "0");
      el.style.setProperty("--peek-ry", ry.toFixed(2) + "deg");
      el.style.opacity = "0";
      el.style.visibility = "hidden";
      el.style.pointerEvents = "none";
      if (z != null) el.style.zIndex = String(z);
      return;
    }
    el.style.setProperty("--peek-x", (px || 0) + "px");
    el.style.setProperty("--peek-scale", String(scale));
    el.style.setProperty("--peek-op", String(opacity));
    el.style.setProperty("--peek-ry", ry.toFixed(2) + "deg");
    if (z != null) el.style.zIndex = String(z);
    placePeekWindow(el);
  }

  function peekWindowOf(el) {
    return el && el.parentElement && el.parentElement.classList.contains("peek-window")
      ? el.parentElement
      : null;
  }

  function ensurePeekWindows() {
    [peekLeft, peekRight].forEach((el) => {
      if (!el || peekWindowOf(el)) return;
      const win = document.createElement("div");
      win.className = "peek-window " + (el.classList.contains("left") ? "left" : "right");
      el.parentElement.insertBefore(win, el);
      win.appendChild(el);
    });
  }

  /** Crop the side plate to the rest band with an overflow-hidden window that stays beside the centre. */
  function placePeekWindow(el) {
    const win = peekWindowOf(el);
    if (!win || !plateStage || !plate) return;
    if (el.classList.contains("empty")) {
      win.classList.add("is-empty");
      return;
    }
    win.classList.remove("is-empty");
    const stage = plateStage.getBoundingClientRect();
    const centre = plate.getBoundingClientRect();
    if (coverflowRestLeftGutter == null || coverflowRestRightGutter == null) {
      // Only snapshot gutters while the centre is at rest.
      if (Math.abs(coverflowP || 0) < 0.001) captureCoverflowRestGutters();
    }
    const isLeft = el.classList.contains("left");
    const band = isLeft ? coverflowRestLeftGutter : coverflowRestRightGutter;
    if (band == null) return;
    const winLeft = isLeft ? centre.left - band : centre.right;
    const leftPx = stage.left + stage.width / 2 - winLeft;
    win.style.left = (winLeft - stage.left).toFixed(2) + "px";
    win.style.width = Math.max(0, band).toFixed(2) + "px";
    el.style.setProperty("--peek-left", leftPx.toFixed(2) + "px");
  }

  // Rest-visible gutter widths, captured at p=0, in CSS px (stage edge → centre edge).
  let coverflowRestLeftGutter = null;
  let coverflowRestRightGutter = null;

  function coverflowStageRect() {
    const stage = plateStage || document.getElementById("plateStage");
    return stage ? stage.getBoundingClientRect() : null;
  }

  function captureCoverflowRestGutters() {
    const stage = coverflowStageRect();
    if (!stage || !plate) return;
    const P = plate.getBoundingClientRect();
    coverflowRestLeftGutter = Math.max(0, P.left - stage.left);
    coverflowRestRightGutter = Math.max(0, stage.right - P.right);
  }

  function clipPeekToScreenBand(el, bandLeft, bandRight) {
    if (!el || el.classList.contains("empty")) {
      if (el) {
        el.style.clipPath = "";
        el.style.webkitClipPath = "";
      }
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 1) return;
    const visL = Math.max(r.left, bandLeft);
    const visR = Math.min(r.right, bandRight);
    let insetL = 0;
    let insetR = 0;
    if (visR <= visL + 0.5) {
      insetL = 100;
      insetR = 0;
    } else {
      insetL = ((visL - r.left) / r.width) * 100;
      insetR = ((r.right - visR) / r.width) * 100;
    }
    const clip = `inset(0 ${insetR.toFixed(3)}% 0 ${insetL.toFixed(3)}%)`;
    el.style.clipPath = clip;
    el.style.webkitClipPath = clip;
  }

  function clearSideGutterClips() {
    coverflowRestLeftGutter = null;
    coverflowRestRightGutter = null;
    [peekLeft, peekRight].forEach((el) => {
      if (!el) return;
      el.style.clipPath = "";
      el.style.webkitClipPath = "";
    });
  }

  /** Keep each side peek inside the rest gutter beside the moving centre edge. */
  function clearSideGutterClipStyles() {
    [peekLeft, peekRight].forEach((el) => {
      if (!el) return;
      el.style.clipPath = "";
      el.style.webkitClipPath = "";
    });
  }

  function applySideGutterClips(p) {
    if (Math.abs(p || 0) < 0.001) {
      // Drop the visual clip at rest, but keep the rest-gutter snapshot taken
      // on pointerdown. Clearing it here made the next move re-measure a gutter
      // after the centre had already shifted, so the side band grew.
      clearSideGutterClipStyles();
      return;
    }
    // Capture the rest gutter once, before this drag has moved the centre.
    // Do not recapture from a handoff pose (p≈±0.7), which is off-centre.
    if (coverflowRestLeftGutter == null) captureCoverflowRestGutters();
    if (!plate || coverflowRestLeftGutter == null) return;
    const P = plate.getBoundingClientRect();
    clipPeekToScreenBand(
      peekLeft,
      P.left - coverflowRestLeftGutter,
      P.left
    );
    clipPeekToScreenBand(
      peekRight,
      P.right,
      P.right + coverflowRestRightGutter
    );
  }

  function setPeekCoverflow(p, withTransition) {
    p = Math.max(-1, Math.min(1, p || 0));
    const w = (plate && plate.offsetWidth) || 300;
    // r6.11b: peeks travel with the finger (leftOff=-1+p) so the carousel still
    // slides, but spacing stays at the rest pitch and peek scale stays 0.82.
    // Rigid relative offset keeps the visible side crop from jumping.
    // Do not clip peeks: clip-path inset split Placebo into horizontal bands.
    const spacing = w * COVERFLOW_REST_SPACING_FRAC;
    const leftOff = -1 + p;
    const rightOff = 1 + p;
    const left = coverflowPeekFromOffset(leftOff);
    const right = coverflowPeekFromOffset(rightOff);
    const ap = Math.abs(p);
    const leftBoost =
      Math.abs(leftOff) + 1e-6 < ap ? 3 : Math.abs(leftOff) <= ap + 1e-6 && p > 0.5 ? 3 : 0;
    const rightBoost =
      Math.abs(rightOff) + 1e-6 < ap ? 3 : Math.abs(rightOff) <= ap + 1e-6 && p < -0.5 ? 3 : 0;
    applyPeekCoverflow(
      peekLeft,
      coverflowXFromOffset(leftOff, spacing),
      left.scale,
      left.opacity,
      left.ry,
      withTransition,
      coverflowZ(leftOff, leftBoost)
    );
    applyPeekCoverflow(
      peekRight,
      coverflowXFromOffset(rightOff, spacing),
      right.scale,
      right.opacity,
      right.ry,
      withTransition,
      coverflowZ(rightOff, rightBoost)
    );
  }
  /** Cap used only for the outgoing centre plate; peeks still track full finger p. */
  function coverflowCentreDriveP(p) {
    const a = Math.abs(p || 0);
    if (a <= COVERFLOW_EXIT_P_CAP) return p || 0;
    return (p < 0 ? -1 : 1) * COVERFLOW_EXIT_P_CAP;
  }

  /** Project centre plate + peeks from CoverFlow progress p (finger-tracked). */
  function applyCoverflowProgress(p, withTransition) {
    p = Math.max(-1, Math.min(1, p || 0));
    coverflowP = p;
    const w = (plate && plate.offsetWidth) || 300;
    // r6.11b: same rest spacing and same finger p for centre and peeks, so the
    // gap between them stays constant while dragging (no spread, no crop jump).
    const spacing = w * COVERFLOW_REST_SPACING_FRAC;
    const centreP = p;
    const aCentre = Math.min(Math.abs(centreP), 1);
    // r6.11: outgoing centre keeps scale 1 (no shrink/bounce). Peeks are parked
    // at neighbour scale; handoff swaps the plate. No CoverFlow rotateY.
    const scale = 1;
    const x = coverflowXFromOffset(centreP, spacing);
    const t = withTransition
      ? "transform 0.42s var(--ease), opacity 0.38s var(--ease)"
      : "none";
    plate.style.transition = t;
    plate.style.transform = `translateX(${x.toFixed(2)}px) scale(${scale})`;
    // r6.11: keep centre fully opaque while moving. Fading it (old coverflowCentreOpacity)
    // let the parked side peek show through the plate and read as a horizontal tear /
    // ghost split on Placebo. Handoff still swaps the plate at full opacity.
    plate.style.opacity = "1";
    // r6.11: no mid-drag blur. filter on .plate forces preserve-3d flat and, with
    // the high-contrast Placebo floor edge, reads as a horizontal tear / split.
    plate.style.filter = "none";
    // r6.11: no shot subject bias at all. r6.10 padded-box translate caused the
    // severe Placebo mid-card tear (cover re-crop). background-position shift
    // still tore the far-right sliver at held-far. Keep .shot at 100%×100% cover
    // center for the whole drag; leading-edge #000 rim stays gone because we
    // never translate the shot element.
    const shot = plate.querySelector && plate.querySelector(".shot");
    if (shot) {
      shot.style.position = "";
      shot.style.top = "";
      shot.style.height = "";
      shot.style.width = "";
      shot.style.left = "";
      shot.style.right = "";
      shot.style.bottom = "";
      shot.style.backgroundColor = "";
      shot.style.transform = "";
      shot.style.backgroundSize = "cover";
      shot.style.backgroundPosition = "center";
    }
    const wrap = plateWrapEl();
    // r6.11c: centre stays above both side peeks for the whole drag. The old
    // past-halfway boost put the incoming peek on top, so a side card painted
    // over the moving centre and its full width/crop popped into view.
    if (wrap) wrap.style.zIndex = "30";
    setPeekCoverflow(p, withTransition);
    // TEMP disabled gutter clip
    // applySideGutterClips(p);
  }

  function setPeekHarmony(p, withTransition) { setPeekCoverflow(p, withTransition); }
  function setPeekMakeRoom(p, withTransition) { setPeekCoverflow(p, withTransition); }
  function setPeekShift(px, withTransition) {
    const w = (plate && plate.offsetWidth) || 300;
    applyCoverflowProgress(w ? (px || 0) / w : 0, withTransition);
  }
  function clearPeekShift(withTransition) {
    applyCoverflowProgress(0, withTransition);
  }
  function cancelCoverflowAnim() {
    if (coverflowRaf) {
      cancelAnimationFrame(coverflowRaf);
      coverflowRaf = 0;
    }
  }
  function animateCoverflowTo(targetP, duration, then) {
    cancelCoverflowAnim();
    animating = true;
    const start = coverflowP;
    const t0 = performance.now();
    const dur = Math.max(200, duration || 420);
    function frame(now) {
      const t = Math.min(1, (now - t0) / dur);
      // ease-out cubic — continuous settle of the same projected cards
      const e = 1 - Math.pow(1 - t, 3);
      applyCoverflowProgress(start + (targetP - start) * e, false);
      if (t < 1) {
        coverflowRaf = requestAnimationFrame(frame);
      } else {
        coverflowRaf = 0;
        applyCoverflowProgress(targetP, false);
        if (then) then();
      }
    }
    coverflowRaf = requestAnimationFrame(frame);
  }

  function titleMarkup(label, name) {
    // Spaces inside title-line keep one continuous underline through the em dash
    return (
      `<span class="title-line"><span class="num">${label}</span> — <span class="name">${name}</span></span>` +
      `<span class="title-caret" aria-hidden="true">▾</span>`
    );
  }

  function setTitle(dir, index = i) {
    const s = sheets[index];
    const label = slideLabel(index);
    const name = displayTitle(s);
    titleBtn.style.transform = "";
    titleBtn.style.opacity = "";
    if (!dir) {
      titleBtn.className = "title-btn";
      titleBtn.innerHTML = titleMarkup(label, name);
      return;
    }
    // r6.9: called from settleHandoff when centre has already become `index`
    // (not at commitTo start — that made button-mid title say 07 while Pin was centre).
    // Immediate text swap (no 160ms lag). Keep existing enter-from-* only.
    titleBtn.classList.remove("enter-from-left", "enter-from-right", "exit-left", "exit-right");
    titleBtn.innerHTML = titleMarkup(label, name);
    titleBtn.className = "title-btn " + (dir > 0 ? "enter-from-right" : "enter-from-left");
  }

  function renderPlate(keepTitle) {
    const s = sheets[i];
    const { w, h } = plateBox(s.ar);
    coverflowP = 0;
    clearSideGutterClips();
    plate.style.width = w + "px";
    plate.style.height = h + "px";
    // Native sheet AR (r6.3) — matches live Dysphoria plateBox ratio for this track.
    plate.style.aspectRatio = String((s.ar && s.ar > 0) ? s.ar : (w / h));
    plate.style.transform = "";
    plate.style.opacity = "";
    plate.style.filter = "";
    plate.style.transition = "";
    const wrap = plateWrapEl();
    if (wrap) wrap.style.zIndex = "";
    plate.className = "plate" + (flipped ? " flipped" : "");
    plate.innerHTML =
      `<div class="plate-card">` +
      `<div class="shot-wrap"><div class="shot" style="background-image:url('${currentSrc()}')" role="img" aria-label="${displayTitle(s)}"></div></div>` +
      linerMarkup(s, i) +
      `</div>`;
    const linerScroll = plate.querySelector(".liner-scroll");
    if (linerScroll) linerScroll.addEventListener("scroll", syncLinerFade, { passive: true });
    syncLinerInteractive();
    syncLinerFade();
    if (!keepTitle) setTitle(0);
    setPeek(peekLeft, i > 0 ? sheets[i - 1] : null, i > 0 ? i - 1 : null);
    setPeek(peekRight, i < sheets.length - 1 ? sheets[i + 1] : null, i < sheets.length - 1 ? i + 1 : null);
    setPeekCoverflow(0, false);
    preloadAround(i);
    tracklist.querySelectorAll("button").forEach((b) =>
      b.classList.toggle("active", +b.dataset.i === i)
    );
    loupe.style.backgroundImage = `url("${currentLoupeSrc()}")`;
    loupe.style.backgroundSize = `${w * ZOOM}px ${h * ZOOM}px`;
    // Reserve tallest sheet height so title + tools stay fixed while plate varies.
    const reserveH = syncStageReserve() || h;
    // Phone: peek cy = mid of reserved stage (plate is vertically centered in it).
    // Desktop keeps CSS top:50% of tall stage.
    if (plateStage) {
      if (window.matchMedia("(max-width: 800px)").matches) {
        plateStage.style.setProperty("--peek-cy", reserveH / 2 + "px");
      } else {
        plateStage.style.removeProperty("--peek-cy");
      }
    }
    replaceBtn.disabled = !s.alt;
    replaceBtn.classList.toggle("on", !!s.alt && usingAlt);
    flipBtn.classList.toggle("on", flipped);
    flipBtn.setAttribute("aria-pressed", flipped ? "true" : "false");
    loupeBtn.classList.toggle("on", loupeOn);
    loupeBtn.setAttribute("aria-pressed", loupeOn ? "true" : "false");
    if (prevBtn) prevBtn.disabled = i <= 0;
    if (nextBtn) nextBtn.disabled = i >= sheets.length - 1;
  }

  /**
   * r6.4–r6.9 settle: centre .shot from canonical URL (r6.5). Side peeks always
   * painted (r6.6). Called on the same frame the commit anim ends at ±HANDOFF_P
   * (r6.7). Title swaps here (r6.9) so it tracks the new centre, not commit start.
   */
  function settleHandoff(dir, prevIndex, prevSheet) {
    const s = sheets[i];
    const { w, h } = plateBox(s.ar);
    coverflowP = 0;
    clearSideGutterClips();
    const centreUrl = currentSrc();

    plate.style.width = w + "px";
    plate.style.height = h + "px";
    plate.style.aspectRatio = String((s.ar && s.ar > 0) ? s.ar : (w / h));
    plate.style.transform = "";
    plate.style.opacity = "1";
    plate.style.filter = "none";
    plate.style.transition = "";
    const wrap = plateWrapEl();
    if (wrap) wrap.style.zIndex = "";
    plate.className = "plate";
    // Single-quoted url inside the attribute (same as renderPlate) — never paste
    // a computed backgroundImage string (nested quotes break the attribute).
    plate.innerHTML =
      `<div class="plate-card">` +
      `<div class="shot-wrap"><div class="shot" style="background-image:url('${centreUrl}')" role="img" aria-label="${displayTitle(s)}"></div></div>` +
      linerMarkup(s, i) +
      `</div>`;
    const shot = plate.querySelector(".shot");
    // Belt-and-suspenders: set via CSSOM so a future quote slip cannot blank centre.
    if (shot) shot.style.backgroundImage = `url("${centreUrl}")`;
    const linerScroll = plate.querySelector(".liner-scroll");
    if (linerScroll) linerScroll.addEventListener("scroll", syncLinerFade, { passive: true });
    syncLinerInteractive();
    syncLinerFade();

    // Outgoing centre → side peek. Always paint from canonical sheet URL via
    // CSSOM (r6.6) — never copy centre style.backgroundImage (that string can
    // carry nested quotes / stale paint and leave a #111 grey card at lock).
    const outPeek = dir > 0 ? peekLeft : peekRight;
    if (prevSheet) {
      paintPeek(outPeek, prevSheet, prevIndex);
    } else {
      paintPeek(outPeek, null);
    }

    // Far peek beyond the new centre. Preload started at commitTo begin so paint
    // here is usually warm; never block settle on a promise (r6.7).
    const farIndex = dir > 0 ? i + 1 : i - 1;
    const farPeek = dir > 0 ? peekRight : peekLeft;
    const farSheet =
      farIndex >= 0 && farIndex < sheets.length ? sheets[farIndex] : null;
    paintPeek(farPeek, farSheet, farSheet ? farIndex : null);

    // Safety: both peeks must have paint at rest (Jy: sides went grey/black on lock).
    if (i > 0 && !peekHasPaint(peekLeft)) paintPeek(peekLeft, sheets[i - 1], i - 1);
    if (i < sheets.length - 1 && !peekHasPaint(peekRight)) {
      paintPeek(peekRight, sheets[i + 1], i + 1);
    }

    setPeekCoverflow(0, false);
    preloadAround(i);

    // Ensure centre is opaque at rest (drag left opacity/filter on the plate element).
    plate.style.opacity = "1";
    plate.style.filter = "none";

    // r6.9: title follows the centre plate on the settle frame (not commitTo start).
    setTitle(dir);

    tracklist.querySelectorAll("button").forEach((b) =>
      b.classList.toggle("active", +b.dataset.i === i)
    );
    loupe.style.backgroundImage = `url("${currentLoupeSrc()}")`;
    loupe.style.backgroundSize = `${w * ZOOM}px ${h * ZOOM}px`;
    const reserveH = syncStageReserve() || h;
    if (plateStage) {
      if (window.matchMedia("(max-width: 800px)").matches) {
        plateStage.style.setProperty("--peek-cy", reserveH / 2 + "px");
      } else {
        plateStage.style.removeProperty("--peek-cy");
      }
    }
    replaceBtn.disabled = !s.alt;
    replaceBtn.classList.toggle("on", !!s.alt && usingAlt);
    flipBtn.classList.remove("on");
    flipBtn.setAttribute("aria-pressed", "false");
    loupeBtn.classList.remove("on");
    loupeBtn.setAttribute("aria-pressed", "false");
    if (prevBtn) prevBtn.disabled = i <= 0;
    if (nextBtn) nextBtn.disabled = i >= sheets.length - 1;
  }

  function commitTo(next, dir) {
    cancelCoverflowAnim();
    animating = true;
    if (coverflowRestLeftGutter == null && Math.abs(coverflowP || 0) < 0.02) {
      captureCoverflowRestGutters();
    }
    flipped = false;
    usingAlt = false;
    loupe.classList.remove("on");
    loupeOn = false;
    loupeBtn.classList.remove("on");
    loupeBtn.setAttribute("aria-pressed", "false");
    if (plateStage) plateStage.classList.remove("is-loupe");
    flipBtn.classList.remove("on");
    flipBtn.setAttribute("aria-pressed", "false");
    // Title swaps in settleHandoff (r6.9) — not here (button-mid must keep old title).
    // Pre-decode destination + far neighbour before settle frame.
    preloadSheet(sheets[next]);
    const far = next + (dir > 0 ? 1 : -1);
    if (far >= 0 && far < sheets.length) preloadSheet(sheets[far]);

    // r6.7: handoff at ±HANDOFF_P (not ±1). Full ±1 leaves only the outgoing
    // plate's blank backdrop edge in the gutter (Dex lock-moment grey).
    const targetP = dir > 0 ? -COVERFLOW_HANDOFF_P : COVERFLOW_HANDOFF_P;
    if (preferReducedMotion()) {
      i = next;
      coverflowP = 0;
      renderPlate(true);
      setTitle(dir);
      endAnimate();
      return;
    }
    const prevIndex = i;
    const prevSheet = sheets[i];
    // Finger often releases past HANDOFF_P (already in the backdrop-edge pose).
    // Settle immediately — do not animate further/back while that grey strip shows,
    // and never await preload after the end pose (r6.6 extended that window).
    const pastHandoff =
      Math.abs(coverflowP) >= COVERFLOW_HANDOFF_P - 0.02 &&
      ((dir > 0 && coverflowP < 0) || (dir < 0 && coverflowP > 0));
    if (pastHandoff) {
      i = next;
      settleHandoff(dir, prevIndex, prevSheet);
      endAnimate();
      return;
    }
    const remaining = Math.abs(targetP - coverflowP);
    // r6.12: snap about 400ms, ease-out (animateCoverflowTo). Scale does not change.
    const dur = Math.max(280, Math.round(400 * Math.max(0.35, remaining)));
    animateCoverflowTo(targetP, dur, () => {
      i = next;
      settleHandoff(dir, prevIndex, prevSheet);
      endAnimate();
    });
  }

  function endAnimate() {
    animating = false;
    if (!pendingDir) return;
    const d = pendingDir;
    pendingDir = 0;
    go(d, true);
  }
  function go(d, fromNav) {
    if (animating) {
      // Nav / keyboard: keep the latest intent. Peek/plate ghost clicks omit fromNav.
      if (fromNav) pendingDir = d;
      return;
    }
    const n = i + d;
    if (n < 0 || n >= sheets.length) return;
    commitTo(n, d);
  }
  function jumpTo(idx) {
    closeTracklist();
    if (animating || idx === i) return;
    pendingDir = 0;
    commitTo(idx, idx > i ? 1 : -1);
  }

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function smoothstep(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /** Progress 0–1 through a tall sticky scrub section */
  function sectionProgress(el) {
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const topH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top-h")) || 52;
    const viewH = window.innerHeight - topH;
    const total = el.offsetHeight - viewH;
    if (total <= 0) return 0;
    const scrolled = -rect.top + topH;
    return clamp(scrolled / total, 0, 1);
  }

  function scrubEnter(t) {
    if (!enterGateImg) return;
    // Solid black void under gate (no blurred backdrop).
    if (enterBg) enterBg.style.opacity = "1";

    // 0.00–0.10 gate fades in small on black
    // 0.06–0.72 scale up / circle expand — still rising through soundtrack crossfade
    // 0.48–0.72 soundtrack fades in; gate blurs+darkens toward soundtrack filter
    // Late opacity soft-out once blur-matched; no darken wipe — soundtrack stays visible
    const gateIn = smoothstep((t - 0.0) / 0.10);
    const scaleT = smoothstep((t - 0.06) / 0.66);
    // base .gate-img = min(42vmin, 320px); ~6.4 covers sticky viewport on typical desktop
    const scale = lerp(0.32, 6.4, scaleT);
    const clipR = lerp(32, 82, scaleT);

    const snd = smoothstep((t - 0.48) / 0.24);
    const blurPx = lerp(0, 18, snd);
    const bright = lerp(1, 0.45, snd);
    const sat = lerp(1, 0.85, snd);

    enterGateImg.style.opacity = String(gateIn);
    enterGateImg.style.transform = `scale(${scale})`;
    enterGateImg.style.clipPath = `circle(${clipR}% at 50% 50%)`;
    enterGateImg.style.filter = `blur(${blurPx}px) saturate(${sat}) brightness(${bright})`;

    if (soundtrackLayer) {
      soundtrackLayer.style.opacity = String(snd);
      soundtrackLayer.classList.toggle("is-live", snd > 0.4);
    }
    if (t > 0.68) {
      const fadeGate = 1 - smoothstep((t - 0.68) / 0.14);
      enterGateImg.style.opacity = String(gateIn * fadeGate);
    } else {
      enterGateImg.style.opacity = String(gateIn);
    }

    // Never fade soundtrack out; darken wipe stays off
    if (soundtrackDarken) soundtrackDarken.style.opacity = "0";
    if (soundtrackInner) soundtrackInner.style.opacity = "1";
  }

  function scrubExit(t) {
    if (!exitGateImg) return;
    // hold ~0–0.12; contract 0.12–0.80; fade late; footer reveal
    const contractT = smoothstep((t - 0.12) / 0.68);
    const scale = lerp(4.4, 0.28, contractT);
    const clipR = lerp(78, 34, contractT);
    const fadeOut = 1 - smoothstep((t - 0.78) / 0.18);

    exitGateImg.style.opacity = String(fadeOut);
    exitGateImg.style.transform = `scale(${scale})`;
    exitGateImg.style.clipPath = `circle(${clipR}% at 50% 50%)`;

  }

  function scrub() {
    const enterT = sectionProgress(enterGate);
    const exitT = sectionProgress(exitGate);

    if (reduceMotion) {
      const mid = window.scrollY + window.innerHeight * 0.4;
      const sheetsEl = document.getElementById("sheets");
      const sheetsTop = sheetsEl ? sheetsEl.offsetTop : 0;
      if (!enterGate || mid < enterGate.offsetTop) {
        scrubEnter(0);
        scrubExit(0);
      } else if (mid < sheetsTop) {
        scrubEnter(1);
        scrubExit(0);
      } else if (!exitGate || mid < exitGate.offsetTop) {
        scrubEnter(1);
        scrubExit(0);
      } else {
        scrubEnter(1);
        scrubExit(1);
      }
    } else {
      scrubEnter(enterT);
      scrubExit(exitT);
    }

    // Topbar dark once past intro (entering gate scrub or beyond)
    const pastIntro = window.scrollY > intro.offsetHeight - 80 || enterT > 0.01;
    document.body.classList.toggle("on-dark", pastIntro);
  }

  function moveLoupe(cx, cy) {
    if (!loupeOn) return;
    const stage = plateStage.getBoundingClientRect();
    const rect = plate.getBoundingClientRect();
    const lw = loupe.offsetWidth;
    const lh = loupe.offsetHeight;
    const r = lw / 2;
    // Hotspot = bottom-right rim (~4 o'clock). Pointer sits on the rim while
    // the glass sits up-left of the finger so it is not covered.
    const ang = Math.PI / 6; // 4 o'clock ≈ 30° below +x
    const localX = cx - stage.left;
    const localY = cy - stage.top;
    let left = localX - r - r * Math.cos(ang);
    let top = localY - r - r * Math.sin(ang);
    // Keep loupe on-stage; hotspot stays BR-biased (never UL / glass-center)
    left = Math.max(0, Math.min(stage.width - lw, left));
    top = Math.max(0, Math.min(stage.height - lh, top));
    loupe.style.left = left + "px";
    loupe.style.top = top + "px";
    // Magnified sample = what's under the glass CENTER (not the rim hotspot)
    const centerClientX = stage.left + left + lw / 2;
    const centerClientY = stage.top + top + lh / 2;
    const sx = Math.max(0, Math.min(rect.width, centerClientX - rect.left));
    const sy = Math.max(0, Math.min(rect.height, centerClientY - rect.top));
    loupe.style.backgroundPosition = `${-(sx * ZOOM - lw / 2)}px ${-(sy * ZOOM - lh / 2)}px`;
  }

  function applyChrome(data) {
    const brand = document.querySelector(".brand");
    const project = document.querySelector(".project-title");
    if (brand && data.chrome) {
      /* Don't clobber an in-flight enter scramble from chrome.js */
      if (!brand.classList.contains("is-shuffling")) {
        brand.textContent = data.chrome.brand || "Jy Yeüng";
      }
      brand.setAttribute("href", data.chrome.brandHref || "./");
    }
    if (project && data.chrome) {
      project.textContent = data.chrome.projectTitle || "Dysphoria";
    }
  }

  function applyIntro(data) {
    const introData = data.intro || {};
    if (introCover && introData.cover) {
      introCover.style.backgroundImage = `url('${coverDisplayUrl(introData.cover)}')`;
    }
    const h1 = introCopy && introCopy.querySelector("h1");
    const p = introCopy && introCopy.querySelector("p");
    const hint = document.getElementById("introHint");
    if (h1 && introData.heading) h1.textContent = introData.heading;
    if (p && introData.body) p.textContent = introData.body;
    if (hint && introData.hint) hint.setAttribute("aria-label", introData.hint);
  }

  function applySoundtrack(data) {
    const st = data.soundtrack || {};
    const section = soundtrackInner || document.getElementById("soundtrackInner");
    if (!section) return;
    const h2 = section.querySelector("h2");
    const sub = section.querySelector(".sub");
    const apple = section.querySelector('a[data-listen="apple"]');
    const iframe = section.querySelector("iframe");
    const bg = playlistBg || document.getElementById("playlistBg");
    if (h2 && st.heading) h2.textContent = st.heading;
    if (sub && st.sub) sub.textContent = st.sub;
    if (apple && st.appleMusicUrl) apple.href = st.appleMusicUrl;
    // Embed src is warmed offscreen during the load gate (see warmAppleEmbed).
    if (iframe && st.appleMusicEmbed) iframe.setAttribute("data-src", st.appleMusicEmbed);
    if (bg && st.backdrop) {
      bg.style.backgroundImage = `url("${backdropDisplayUrl(st.backdrop)}")`;
    }
  }

  function applySheets(data) {
    const sh = data.sheets || {};
    const el = document.getElementById("sheetsHeading");
    if (el && sh.heading) el.textContent = sh.heading;
  }

  function applyMeta(data) {
    const m = data.meta || {};
    if (m.title) document.title = m.title;
    const setMeta = (sel, attr, val) => {
      const el = document.querySelector(sel);
      if (el && val) el.setAttribute(attr, val);
    };
    setMeta('meta[name="description"]', "content", m.description);
    setMeta('meta[property="og:title"]', "content", m.title);
    setMeta('meta[property="og:description"]', "content", m.description);
    setMeta('meta[property="og:image"]', "content", m.ogImage);
    setMeta('meta[name="twitter:title"]', "content", m.title);
    setMeta('meta[name="twitter:description"]', "content", m.description);
    setMeta('meta[name="twitter:image"]', "content", m.ogImage);
    const yearEl = document.querySelector("[data-year]");
    if (yearEl && m.year) yearEl.textContent = m.year;
  }


  function preferReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function markFloatIn(el) {
    if (!el) return;
    if (preferReducedMotion()) {
      el.classList.add("is-in");
      return;
    }
    // Double-rAF so initial opacity/transform paint before transition
    requestAnimationFrame(() => {
      requestAnimationFrame(() => el.classList.add("is-in"));
    });
  }

  function bindFloatEntrances() {
    const cover = document.getElementById("introCover");
    const copy = document.getElementById("introCopy");
    const heading = document.getElementById("sheetsHeading");
    const reveal = document.getElementById("sheetsReveal");

    [cover, copy, heading, reveal].forEach((el) => {
      if (el) el.classList.add("float-up");
    });

    if (preferReducedMotion()) {
      [cover, copy, heading, reveal].forEach((el) => el && el.classList.add("is-in"));
      return;
    }

    // Intro: soft float after load gate dismisses (or immediately if already gone)
    const startIntro = () => {
      markFloatIn(cover);
      markFloatIn(copy);
    };
    const gate = document.getElementById("loadGate");
    if (!gate || gate.classList.contains("is-done") || !gate.parentNode) {
      startIntro();
    } else {
      gate.addEventListener("transitionend", startIntro, { once: true });
      // Fallback if transitionend never fires
      setTimeout(startIntro, 900);
    }

    // The Images heading (+ optional sheets block) once when scrolled into view
    const ioTargets = [heading, reveal].filter(Boolean);
    if (!ioTargets.length || !("IntersectionObserver" in window)) {
      ioTargets.forEach(markFloatIn);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          markFloatIn(entry.target);
          io.unobserve(entry.target);
        });
      },
      { root: null, threshold: 0.18, rootMargin: "0px 0px -8% 0px" }
    );
    ioTargets.forEach((el) => io.observe(el));
  }

  function bindInteractions() {
    // Nested two-direction scroll on the plate stage (Dex A/B/C iPad fix):
    // - Touch owns mobile (single id); pointer owns mouse/pen only (no dual-path race).
    // - Claim touch-action:none at gesture start (.is-gesture), not after 6px — WebKit
    //   ignores mid-gesture touch-action changes and often ignores late preventDefault.
    // - If axis locks to y, forward vertical via window.scrollBy so page still scrolls.
    // - overscroll-behavior-x:none (CSS) blocks iPadOS history back-swipe.
    const AXIS_LOCK_PX = 6;
    let drag = null; // { id, x0, y0, lastY, dx, dy, axis, captured, pointerType }
    function clearGesture() {
      if (plateStage) plateStage.classList.remove("is-gesture", "is-axis-x");
    }
    function applyPlateDrag(dx) {
      const w = plate.offsetWidth || 300;
      const p = Math.max(-1, Math.min(1, dx / w));
      applyCoverflowProgress(p, false);
      // r6.9: title stays fully visible and centred while the finger is held
      // (no translateX(p*40%) parallax that clipped "07/15 — trance" to "i — trance").
      titleBtn.style.transition = "none";
      titleBtn.style.transform = "";
      titleBtn.style.opacity = "";
    }
    function resetTitleDragChrome() {
      titleBtn.style.transition = "";
      titleBtn.style.transform = "";
      titleBtn.style.opacity = "";
    }
    // Peeks sit in the side gutters and must allow L/R swipe start (Jy iPad).
    // Keep Prev/Next (.plate-nav) and Loupe/Flip/Replace (.icon-btn / .plate-controls)
    // exclusive so taps still hit those controls.
    function shouldIgnoreTarget(t) {
      return !!(t && t.closest && t.closest(".icon-btn,.plate-controls,.plate-nav,.liner-ig"));
    }
    /** Flipped liner caption that can scroll — vertical pans scroll it instead of the page. */
    function captionScroller(t) {
      if (!flipped || !t || !t.closest) return null;
      const sc = t.closest(".liner-scroll");
      return sc && sc.scrollHeight - sc.clientHeight > 1 ? sc : null;
    }
    // Vertical pan: caption (latched at axis lock) or page. Latch only if the caption
    // can move in the first pan direction, so a caption at its end still lets the page scroll.
    function panY(deltaY) {
      if (!deltaY) return;
      if (drag && drag.scrollLatch) drag.scrollLatch.scrollTop -= deltaY;
      else window.scrollBy(0, -deltaY);
    }
    function startDrag(id, x, y, pointerType, target) {
      if (animating || loupeOn) return;
      drag = {
        scrollEl: captionScroller(target),
        scrollLatch: null,
        id,
        x0: x,
        y0: y,
        lastY: y,
        lastX: x,
        lastT: performance.now(),
        vx: 0,
        dx: 0,
        dy: 0,
        axis: null,
        captured: false,
        pointerType: pointerType || "touch",
      };
      // Claim before axis lock (Dex C). Class must land in the starting handler.
      if (plateStage) plateStage.classList.add("is-gesture");
      // Snapshot rest gutters while the centre is still in its rest slot.
      clearSideGutterClips();
      captureCoverflowRestGutters();
    }
    function moveDrag(id, x, y, e) {
      if (loupeOn) {
        moveLoupe(x, y);
        if (e && e.cancelable) e.preventDefault();
        return;
      }
      if (!drag || id !== drag.id) return;
      drag.dx = x - drag.x0;
      drag.dy = y - drag.y0;
      if (!drag.axis) {
        const adx = Math.abs(drag.dx);
        const ady = Math.abs(drag.dy);
        if (adx < AXIS_LOCK_PX && ady < AXIS_LOCK_PX) {
          // Already claimed .is-gesture; block browser so WebKit does not take the gesture.
          if (e && e.cancelable) e.preventDefault();
          drag.lastY = y;
          return;
        }
        // Bias to horizontal: equal travel counts as x (carousel intent on stage)
        if (adx >= ady) {
          drag.axis = "x";
          plateStage.classList.add("is-axis-x");
          plate.style.transition = "none";
          setPeekShift(0, false);
          if (e && e.pointerId != null && drag.pointerType !== "touch") {
            try {
              plateStage.setPointerCapture(e.pointerId);
              drag.captured = true;
            } catch (_) { /* ignore */ }
          }
          if (e && e.cancelable) e.preventDefault();
        } else {
          drag.axis = "y";
          const sc = drag.scrollEl;
          if (sc) {
            const canDown = sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1;
            const canUp = sc.scrollTop > 0;
            if ((drag.dy < 0 && canDown) || (drag.dy > 0 && canUp)) drag.scrollLatch = sc;
          }
          // Forward first vertical delta now that pan is JS-owned
          const deltaY = y - drag.lastY;
          drag.lastY = y;
          if (e && e.cancelable) e.preventDefault();
          panY(deltaY);
          return;
        }
      }
      if (drag.axis === "y") {
        const deltaY = y - drag.lastY;
        drag.lastY = y;
        if (e && e.cancelable) e.preventDefault();
        panY(deltaY);
        return;
      }
      if (drag.axis !== "x") return;
      if (e && e.cancelable) e.preventDefault();
      drag.lastY = y;
      {
        const now = performance.now();
        const dt = Math.max(1, now - (drag.lastT || now));
        drag.vx = (x - (drag.lastX || x)) / dt;
        drag.lastX = x;
        drag.lastT = now;
      }
      applyPlateDrag(drag.dx);
    }
    function finishDrag(id) {
      if (!drag || id !== drag.id) return;
      const dx = drag.dx;
      const axis = drag.axis;
      const wasCaptured = drag.captured;
      const pid = drag.id;
      const vx = drag.vx || 0;
      drag = null;
      clearGesture();
      if (wasCaptured) {
        try { plateStage.releasePointerCapture(pid); } catch (_) { /* ignore */ }
      }
      resetTitleDragChrome();
      if (axis !== "x") return;
      // Block peek ghost-click (pointerup→click) from double-advancing after a swipe.
      // Prev/Next (.plate-nav) never consult this — they use go(..., true) / pendingDir.
      suppressPeekClickUntil = performance.now() + 450;
      const w = plate.offsetWidth || 300;
      const th = w * COVERFLOW_COMMIT_FRAC;
      const flick = Math.abs(vx) > COVERFLOW_FLICK_V;
      const goNext = (dx < -th || (flick && dx < -16 && vx < 0)) && i < sheets.length - 1;
      const goPrev = (dx > th || (flick && dx > 16 && vx > 0)) && i > 0;
      if (goNext) commitTo(i + 1, 1);
      else if (goPrev) commitTo(i - 1, -1);
      else {
        // Cancel: restore current-sheet title (may have previewed incoming at |p|>0.5).
        setTitle(0);
        // Cancel: ease the same projected cards back to rest (light settle).
        const remaining = Math.abs(coverflowP);
        const dur = Math.max(260, Math.round(400 * Math.max(0.3, remaining)));
        animateCoverflowTo(0, dur, () => {
          plate.style.transition = "";
          applyCoverflowProgress(0, false);
          animating = false;
        });
      }
    }
    function abortDrag() {
      if (!drag) {
        clearGesture();
        return;
      }
      const wasCaptured = drag.captured;
      const pid = drag.id;
      const axis = drag.axis;
      drag = null;
      clearGesture();
      if (wasCaptured) {
        try { plateStage.releasePointerCapture(pid); } catch (_) { /* ignore */ }
      }
      resetTitleDragChrome();
      if (axis === "x") {
        setTitle(0);
        animateCoverflowTo(0, 360, () => {
          plate.style.transition = "";
          applyCoverflowProgress(0, false);
          animating = false;
        });
      }
    }

    // Pointer path — mouse/pen only (Dex B). Touch pointer* events are ignored so
    // touch.identifier stays the sole mobile drag id (no overwrite / early cancel race).
    plateStage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      if (shouldIgnoreTarget(e.target)) return;
      startDrag(e.pointerId, e.clientX, e.clientY, e.pointerType, e.target);
    });
    plateStage.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      moveDrag(e.pointerId, e.clientX, e.clientY, e);
    }, { passive: false });
    function endPointer(e) {
      if (e.pointerType === "touch") return;
      finishDrag(e.pointerId);
    }
    plateStage.addEventListener("pointerup", endPointer);
    plateStage.addEventListener("pointercancel", endPointer);
    plateStage.addEventListener("lostpointercapture", (e) => {
      if (e.pointerType === "touch") return;
      if (drag && e.pointerId === drag.id) finishDrag(e.pointerId);
    });

    // Touch path — owns all mobile fingers (Android + iPad). Single id through start→move→end.
    plateStage.addEventListener(
      "touchstart",
      (e) => {
        if (shouldIgnoreTarget(e.target)) return;
        // Second finger: abort swipe + release .is-gesture (stage is pan-y only; no plate pinch)
        if (e.touches.length !== 1) {
          abortDrag();
          return;
        }
        const t = e.touches[0];
        startDrag(t.identifier, t.clientX, t.clientY, "touch", e.target);
      },
      { passive: true }
    );
    plateStage.addEventListener(
      "touchmove",
      (e) => {
        // Loupe tracks without a drag session (startDrag no-ops while loupeOn)
        if (loupeOn) {
          if (e.touches.length !== 1) return;
          const t = e.touches[0];
          moveDrag(t.identifier, t.clientX, t.clientY, e);
          return;
        }
        if (e.touches.length !== 1) {
          abortDrag();
          return;
        }
        if (!drag) return;
        const t = e.touches[0];
        if (t.identifier !== drag.id) return;
        moveDrag(t.identifier, t.clientX, t.clientY, e);
      },
      { passive: false }
    );
    plateStage.addEventListener(
      "touchend",
      (e) => {
        if (!drag) return;
        const ended = e.changedTouches[0];
        if (ended) finishDrag(ended.identifier);
      },
      { passive: true }
    );
    plateStage.addEventListener(
      "touchcancel",
      (e) => {
        if (!drag) return;
        const ended = e.changedTouches[0];
        if (ended) finishDrag(ended.identifier);
      },
      { passive: true }
    );

    function peekClick(dir) {
      if (performance.now() < suppressPeekClickUntil) return;
      go(dir);
    }
    peekLeft.onclick = () => peekClick(-1);
    peekRight.onclick = () => peekClick(1);
    if (prevBtn) prevBtn.onclick = () => go(-1, true);
    if (nextBtn) nextBtn.onclick = () => go(1, true);
    flipBtn.onclick = () => {
      flipped = !flipped;
      /* Drop a leftover translateX(0) from swipe — parent transforms flatten 3D faces */
      if (plate.style.transform === "translateX(0px)" || plate.style.transform === "translateX(0)") {
        plate.style.transform = "";
      }
      const card = plate.querySelector(".plate-card");
      if (flipLockTimer) { clearTimeout(flipLockTimer); flipLockTimer = null; }
      plate.classList.add("is-flipping");
      plate.classList.toggle("flipped", flipped);
      syncLinerInteractive();
      syncLinerFade();
      flipBtn.classList.toggle("on", flipped);
      flipBtn.setAttribute("aria-pressed", flipped ? "true" : "false");
      const endFlip = (e) => {
        if (e && e.target !== card) return;
        if (card) card.removeEventListener("transitionend", endFlip);
        if (flipLockTimer) { clearTimeout(flipLockTimer); flipLockTimer = null; }
        plate.classList.remove("is-flipping");
        syncLinerFade();
      };
      if (card) card.addEventListener("transitionend", endFlip);
      else endFlip();
      /* safety if transitionend is skipped (tab background, reduced motion) */
      flipLockTimer = setTimeout(endFlip, 800);
    };
    loupeBtn.onclick = () => {
      loupeOn = !loupeOn;
      loupe.classList.toggle("on", loupeOn);
      loupeBtn.classList.toggle("on", loupeOn);
      loupeBtn.setAttribute("aria-pressed", loupeOn ? "true" : "false");
      plateStage.classList.toggle("is-loupe", loupeOn);
      if (loupeOn) {
        const r = plate.getBoundingClientRect();
        // Seed hotspot at BR rim so glass center lands near plate mid
        const lw = loupe.offsetWidth || 168;
        const ang = Math.PI / 6;
        const hr = lw / 2;
        const hx = r.left + r.width / 2 + hr * Math.cos(ang);
        const hy = r.top + r.height / 2 + hr * Math.sin(ang);
        moveLoupe(hx, hy);
      }
    };
    replaceBtn.onclick = () => {
      if (!sheets[i].alt || animating) return;
      animating = true;
      plate.classList.add("swapping");
      setTimeout(() => {
        usingAlt = !usingAlt;
        const shot = plate.querySelector(".shot");
        if (shot) shot.style.backgroundImage = `url("${currentSrc()}")`;
        loupe.style.backgroundImage = `url("${currentLoupeSrc()}")`;
        replaceBtn.classList.toggle("on", usingAlt);
        setTimeout(() => {
          plate.classList.remove("swapping");
          setTimeout(() => endAnimate(), 550);
        }, 40);
      }, 520);
    };

    if (titleBtn && titleJump) {
      titleBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const open = !titleJump.classList.contains("is-open");
        setTracklistOpen(open);
        if (!open) titleBtn.blur();
      });
      document.addEventListener(
        "pointerdown",
        (e) => {
          if (!titleJump.classList.contains("is-open")) return;
          if (titleJump.contains(e.target)) return;
          closeTracklist();
        },
        true
      );
      // v1.2: page scroll closes the dropdown (small jitter ignored)
      window.addEventListener(
        "scroll",
        () => {
          if (!titleJump.classList.contains("is-open")) return;
          if (Math.abs(window.scrollY - tracklistOpenY) > 8) closeTracklist();
        },
        { passive: true }
      );
      // Outside touch closes too (pointerdown above covers mouse/pen and most touch)
      document.addEventListener(
        "touchstart",
        (e) => {
          if (!titleJump.classList.contains("is-open")) return;
          if (titleJump.contains(e.target)) return;
          closeTracklist();
        },
        { passive: true, capture: true }
      );
      titleJump.addEventListener("focusout", (e) => {
        // Close when focus leaves the jump control (keyboard)
        if (!titleJump.contains(e.relatedTarget)) closeTracklist();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeTracklist();
      });
    }

    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") go(1, true);
      if (e.key === "ArrowLeft") go(-1, true);
      if (e.key === "f" || e.key === "F") flipBtn.click();
    });
    window.addEventListener("scroll", scrub, { passive: true });
    // Capture once after bind so the first layout is stable before any URL-bar flicker.
    captureLayoutViewport(true);
    window.addEventListener("resize", () => {
      scrub();
      const prev = layoutViewport ? layoutViewport.w : 0;
      captureLayoutViewport(false);
      const widthJump = Math.abs((layoutViewport ? layoutViewport.w : 0) - prev) >= 48;
      // Mobile URL-bar: height-only resize — do NOT renderPlate (that was the rescale bug).
      if (!widthJump) return;
      if (gestureBusy()) return;
      renderPlate(true);
    });
    // Orientation is a real layout change; force a fresh lock then relayout when idle.
    window.addEventListener("orientationchange", () => {
      setTimeout(() => {
        captureLayoutViewport(true);
        if (!gestureBusy()) renderPlate(true);
      }, 250);
    });

    toTop.addEventListener("click", () =>
      window.scrollTo({ top: 0, behavior: "smooth" })
    );
    function syncToTop() {
      toTop.classList.toggle("show", window.scrollY > window.innerHeight * 0.6);
    }
    window.addEventListener("scroll", syncToTop, { passive: true });
    syncToTop();
  }

  function collectImageUrls(data) {
    const urls = [];
    const cover = data.intro && data.intro.cover;
    if (cover) urls.push(coverDisplayUrl(cover));
    const backdrop = data.soundtrack && data.soundtrack.backdrop;
    if (backdrop) urls.push(backdropDisplayUrl(backdrop));
    urls.push(gateDisplayUrl("assets/dysphoria/gate-enter.jpg"));
    urls.push(gateDisplayUrl("assets/dysphoria/gate-exit.jpg"));
    (data.tracks || []).forEach((t) => {
      // Preload display-sized plates (not loupe masters) for the load gate.
      const { w } = plateBox(t.ar || 1);
      if (t.src) urls.push(responsiveAsset(t.src, w));
      if (t.alt) urls.push(responsiveAsset(t.alt, w));
    });
    return [...new Set(urls.filter(Boolean))];
  }


  const AM_EMBED_FALLBACK = "https://embed.music.apple.com/us/playlist/pl.u-jV890pjsd12y6xr";
  let warmWrap = null;
  let warmIframe = null;

  function makeAppleIframe(src, title) {
    const iframe = document.createElement("iframe");
    iframe.id = "soundtrackEmbed";
    iframe.title = title || "Dysphoria soundtrack on Apple Music";
    iframe.setAttribute("allow", "autoplay *; encrypted-media *; fullscreen *; clipboard-write");
    iframe.setAttribute("frameborder", "0");
    iframe.setAttribute("height", "450");
    iframe.setAttribute("scrolling", "no");
    iframe.setAttribute(
      "sandbox",
      "allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
    );
    iframe.src = src;
    return iframe;
  }

  /** Warm Apple Music embed during load gate so soundtrack is further along when opened. */
  function warmAppleEmbed(src) {
    if (warmIframe || !document.body) return;
    const embedSrc = src || AM_EMBED_FALLBACK;
    const slot = document.getElementById("soundtrackEmbed");
    if (slot) {
      // Drop any early src so we don't double-fetch; warm owns the network.
      slot.removeAttribute("src");
    }
    warmWrap = document.createElement("div");
    warmWrap.id = "dysphoria-embed-warm";
    warmWrap.setAttribute("aria-hidden", "true");
    warmIframe = makeAppleIframe(embedSrc, slot && slot.title);
    warmWrap.appendChild(warmIframe);
    document.body.appendChild(warmWrap);
  }

  function installWarmedEmbed() {
    const section = soundtrackInner || document.getElementById("soundtrackInner");
    if (!section || !warmIframe) {
      // Fallback: set src on the placeholder if warm never ran.
      const slot = document.getElementById("soundtrackEmbed");
      if (slot && !slot.getAttribute("src")) {
        const ds = slot.getAttribute("data-src") || AM_EMBED_FALLBACK;
        slot.src = ds;
      }
      return;
    }
    const old = section.querySelector("iframe");
    if (old && old !== warmIframe) {
      old.replaceWith(warmIframe);
    } else if (!old) {
      section.appendChild(warmIframe);
    }
    if (warmWrap && warmWrap.parentNode) warmWrap.parentNode.removeChild(warmWrap);
    warmWrap = null;
  }

  function preloadImages(urls) {
    return Promise.all(
      urls.map(
        (src) =>
          new Promise((resolve) => {
            const img = new Image();
            img.decoding = "async";
            img.onload = img.onerror = () => resolve(src);
            img.src = src;
          })
      )
    );
  }

  function dismissLoadGate() {
    const gate = document.getElementById("loadGate");
    if (!gate || gate.classList.contains("is-done")) return;
    gate.classList.add("is-done");
    gate.setAttribute("aria-busy", "false");
    installWarmedEmbed();
    const remove = () => {
      if (gate.parentNode) gate.parentNode.removeChild(gate);
    };
    gate.addEventListener("transitionend", remove, { once: true });
    setTimeout(remove, 700);
  }

  async function runLoadGate(data) {
    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const urls = collectImageUrls(data);
    const timeoutMs = reduced ? 400 : 2200;
    const minMs = reduced ? 0 : 320;

    const started = performance.now();
    const embedSrc =
      (data && data.soundtrack && data.soundtrack.appleMusicEmbed) ||
      (document.getElementById("soundtrackEmbed") &&
        document.getElementById("soundtrackEmbed").getAttribute("data-src")) ||
      AM_EMBED_FALLBACK;
    warmAppleEmbed(embedSrc);
    await Promise.race([
      preloadImages(urls),
      new Promise((r) => setTimeout(r, timeoutMs)),
    ]);
    const waited = performance.now() - started;
    if (waited < minMs) {
      await new Promise((r) => setTimeout(r, minMs - waited));
    }
    dismissLoadGate();
  }

  async function boot() {
    plate = document.getElementById("plate");
    plateStage = document.getElementById("plateStage");
    peekLeft = document.getElementById("peekLeft");
    peekRight = document.getElementById("peekRight");
    ensurePeekWindows();
    prevBtn = document.getElementById("prevBtn");
    nextBtn = document.getElementById("nextBtn");
    flipBtn = document.getElementById("flipBtn");
    loupeBtn = document.getElementById("loupeBtn");
    replaceBtn = document.getElementById("replaceBtn");
    loupe = document.getElementById("loupe");
    titleBtn = document.getElementById("titleBtn");
    titleJump = document.getElementById("titleJump");
    tracklist = document.getElementById("tracklist");
    intro = document.getElementById("intro");
    introCover = document.getElementById("introCover");
    introCopy = document.getElementById("introCopy");
    introSticky = document.querySelector(".intro-sticky");
    playlistBg = document.getElementById("playlistBg");
    soundtrackLayer = document.getElementById("soundtrackLayer");
    soundtrackDarken = document.getElementById("soundtrackDarken");
    soundtrackInner = document.getElementById("soundtrackInner");
    enterGate = document.getElementById("enterGate");
    exitGate = document.getElementById("exitGate");
    enterBg = document.getElementById("enterBg");
    enterGateImg = document.getElementById("enterGateImg");
    exitGateImg = document.getElementById("exitGateImg");
    toTop = document.getElementById("toTop");

    // Gate backgrounds via assetUrl so <base href> resolves correctly
    const [res, variantsRes] = await Promise.all([
      fetch(CONTENT_URL),
      fetch(VARIANTS_URL).catch(() => null),
    ]);
    if (!res.ok) throw new Error("Failed to load content/dysphoria.json");
    const data = await res.json();
    if (variantsRes && variantsRes.ok) {
      try {
        variantMap = await variantsRes.json();
      } catch (_) {
        variantMap = {};
      }
    }

    if (enterGateImg) {
      enterGateImg.style.backgroundImage = `url("${gateDisplayUrl("assets/dysphoria/gate-enter.jpg")}")`;
    }
    if (exitGateImg) {
      exitGateImg.style.backgroundImage = `url("${gateDisplayUrl("assets/dysphoria/gate-exit.jpg")}")`;
    }
    sheets = data.tracks || [];
    applyMeta(data);
    applyChrome(data);
    applyIntro(data);
    applySoundtrack(data);
    applySheets(data);
    fillTracklist();
    bindInteractions();
    bindFloatEntrances();
    renderPlate(false);
    scrub();
    // QA harness for gate scrub (mirrors locked mock)
    window.__gateMock = {
      sectionProgress,
      scrubEnter,
      scrubExit,
      update: scrub,
      getEnterT: () => sectionProgress(enterGate),
      getExitT: () => sectionProgress(exitGate),
      scrollToProgress(kind, t) {
        const el = kind === "exit" ? exitGate : enterGate;
        if (!el) return;
        const topH = 52;
        const viewH = window.innerHeight - topH;
        const total = el.offsetHeight - viewH;
        const y = el.offsetTop - topH + total * clamp(t, 0, 1);
        window.scrollTo(0, y);
        scrub();
      }
    };
    // Gate runs after first paint of chrome so sheets don't hitch on first open
    runLoadGate(data).catch(() => dismissLoadGate());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => boot().catch(console.error));
  } else {
    boot().catch(console.error);
  }
})();
