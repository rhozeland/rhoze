/* Homepage hero film. The poster stays until the shared loop helper starts the muted clip. */
(function () {
  var film = document.querySelector("[data-hero-film] video[data-rz-loop]");
  if (film) {
    film.muted = true;
    film.defaultMuted = true;
    film.setAttribute("playsinline", "");
  }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  var stage = document.querySelector("[data-hero-stage]");
  var lead = document.querySelector("[data-hero-film]");
  var stills = document.querySelectorAll("[data-hero-stills] a");
  if (!stage || !lead) return;

  /* Wait until the entrance finishes, then let scroll move the tiles a little. */
  function settle(el) {
    if (!el) return;
    el.classList.add("is-settled");
  }
  lead.addEventListener("animationend", function () { settle(lead); });
  stills.forEach(function (tile) {
    tile.addEventListener("animationend", function () { settle(tile); });
  });
  /* If the animation never fires, still allow the scroll nudge. */
  window.setTimeout(function () {
    settle(lead);
    stills.forEach(settle);
  }, 1800);

  var ticking = false;
  function paint() {
    ticking = false;
    var rect = stage.getBoundingClientRect();
    var span = Math.max(rect.height, 1);
    /* 0 at the top of the page, 1 once the opening has scrolled away. */
    var p = Math.min(1, Math.max(0, -rect.top / span));
    lead.style.setProperty("--hero-y", (p * 26).toFixed(2) + "px");
    lead.style.setProperty("--hero-s", (1 + p * 0.035).toFixed(4));
    stills.forEach(function (tile, i) {
      /* The lower still drifts a touch farther, so the pair does not move as one slab. */
      var drift = 16 + i * 8;
      tile.style.setProperty("--hero-y", (p * drift).toFixed(2) + "px");
      tile.style.setProperty("--hero-s", (1 + p * 0.025).toFixed(4));
    });
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(paint);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  paint();
})();
