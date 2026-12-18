/* Shared liquid-glass pointer light. Sets --mx, --my and --pointer-active on the
   pill navbar and accent surfaces. No dependencies. Ambient drift at rest hands
   off to the pointer. prefers-reduced-motion keeps one still highlight. */
(function () {
  if (window.__rzLiquid) return;
  window.__rzLiquid = true;

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var selector = [
    "header.site-nav.rz-hd",
    ".rz-hd-pill",
    ".rz-ib[aria-current='page']",
    ".rz-sheet-row[aria-current='page']",
    ".rhoze-gradient",
    ".paper-yellow",
    ".paper-kind.is-live",
    ".paper-kicker-dot",
    ".tl-rail a[aria-current='true']",
    ".tl-node.is-on",
    ".rz-cp .rz-pill:not(.rz-pill--glass)",
    ".rz-cp-progress .on i",
    ".cm-app__live",
    ".cine-gem",
    ".flux-lens"
  ].join(",");
  var items = new Map();
  var seq = 0;
  var pointer = null;
  var tick = 0;
  var dirty = true;

  function adopt(el) {
    if (items.has(el)) return;
    seq += 1;
    items.set(el, { x: 36, y: 28, tx: 36, ty: 28, hot: 0, thot: 0, phase: seq * 0.85 });
    el.classList.add("rz-liquid");
  }

  function scan() {
    var nodes = document.querySelectorAll(selector);
    var live = new Set();
    for (var i = 0; i < nodes.length; i++) {
      live.add(nodes[i]);
      adopt(nodes[i]);
    }
    items.forEach(function (_item, el) {
      if (!live.has(el) || !el.isConnected) items.delete(el);
    });
    dirty = false;
  }

  function aim(el, item, now) {
    var driftX = 50 + Math.sin(now * 0.00045 + item.phase) * 18;
    var driftY = 42 + Math.cos(now * 0.00037 + item.phase) * 14;
    if (reduce || !pointer) {
      item.tx = reduce ? 38 : driftX;
      item.ty = reduce ? 30 : driftY;
      item.thot = 0;
      return;
    }
    var rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    var px = pointer.x;
    var py = pointer.y;
    var inside = px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom;
    var nx = Math.min(Math.max(px, rect.left), rect.right);
    var ny = Math.min(Math.max(py, rect.top), rect.bottom);
    if (!inside && Math.hypot(px - nx, py - ny) > 72) {
      item.tx = driftX;
      item.ty = driftY;
      item.thot = 0;
      return;
    }
    var sx = inside ? px : nx;
    var sy = inside ? py : ny;
    item.tx = ((sx - rect.left) / rect.width) * 100;
    item.ty = ((sy - rect.top) / rect.height) * 100;
    item.thot = 1;
  }

  function apply(item, el, k) {
    item.x += (item.tx - item.x) * k;
    item.y += (item.ty - item.y) * k;
    item.hot += (item.thot - item.hot) * k;
    el.style.setProperty("--mx", item.x.toFixed(2) + "%");
    el.style.setProperty("--my", item.y.toFixed(2) + "%");
    el.style.setProperty("--pointer-active", item.hot.toFixed(3));
  }

  function paint(now) {
    items.forEach(function (item, el) {
      aim(el, item, now || 0);
      apply(item, el, reduce ? 1 : 0.14);
    });
  }

  function frame(now) {
    if (!document.hidden) {
      tick += 1;
      if (dirty || tick % 24 === 0) scan();
      if (!reduce) {
        root.style.setProperty("--mx", (50 + Math.sin(now * 0.00045) * 16).toFixed(2) + "%");
        root.style.setProperty("--my", (40 + Math.cos(now * 0.00033) * 12).toFixed(2) + "%");
      }
      paint(now);
    }
    requestAnimationFrame(frame);
  }

  var mo = new MutationObserver(function () {
    dirty = true;
    if (reduce) {
      scan();
      paint(0);
    }
  });
  mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "aria-current"] });

  if (reduce) {
    root.style.setProperty("--mx", "38%");
    root.style.setProperty("--my", "30%");
    root.style.setProperty("--pointer-active", "0");
    scan();
    paint(0);
    return;
  }

  window.addEventListener("pointermove", function (e) {
    pointer = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  document.addEventListener("pointerleave", function () { pointer = null; });
  requestAnimationFrame(frame);
})();
