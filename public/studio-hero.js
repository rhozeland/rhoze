/* Studio hero. Poster first, then the game. The iframe loads only after the still is up. */
(function () {
  var hero = document.getElementById("studio");
  if (!hero) return;

  var GAME = "https://rhozeland-play.b-cdn.net/?mode=hero";
  var ORIGIN = "https://rhozeland-play.b-cdn.net";
  var poster = hero.querySelector(".studio-poster img");
  var mount = hero.querySelector(".studio-frame-mount");
  var hint = hero.querySelector(".studio-hint");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  var frame = null;
  var ready = false;
  var visible = true;
  var watchdog = 0;

  if (reduce) hero.classList.add("is-reduced");
  if (coarse) hero.classList.add("is-touch");

  function postVisibility(next) {
    visible = next;
    if (!frame || !frame.contentWindow) return;
    // The game's own offscreen check misses phones, so the homepage always sends this.
    frame.contentWindow.postMessage({ type: "rhoze-play-visibility", visible: !!next }, ORIGIN);
  }

  function reveal() {
    if (ready || reduce) return;
    ready = true;
    window.clearTimeout(watchdog);
    hero.classList.add("is-ready");
    hero.classList.remove("is-fallback");
    postVisibility(visible);
  }

  function keepPoster() {
    if (ready) return;
    hero.classList.add("is-fallback");
    if (frame) {
      frame.removeAttribute("src");
      frame.style.pointerEvents = "none";
    }
  }

  function armWatchdog() {
    window.clearTimeout(watchdog);
    // Eight seconds with no first frame: leave the lobby still in place.
    watchdog = window.setTimeout(keepPoster, 8000);
  }

  // Listen before the iframe exists, so the first-frame message cannot arrive unheard.
  window.addEventListener("message", function (event) {
    if (event.origin !== ORIGIN) return;
    var data = event.data;
    if (!data || data.type !== "rhoze-play-ready") return;
    reveal();
  });

  function loadGame() {
    if (reduce || frame || !mount) return;
    frame = document.createElement("iframe");
    frame.className = "studio-frame";
    frame.title = "Rhozeland Virtual Studio";
    frame.setAttribute("allow", "fullscreen; autoplay; xr-spatial-tracking; gyroscope; accelerometer");
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.addEventListener("error", keepPoster);
    mount.appendChild(frame);
    armWatchdog();
    // Direct CDN hero URL. /play on rhozeland.com still has its own Enter gate.
    frame.src = GAME;
  }

  function enableLook() {
    if (!coarse || hero.classList.contains("is-live")) return;
    hero.classList.add("is-live");
    if (hint) hint.hidden = true;
  }
  // One tap on the lobby, not the pills, turns look-around on. Scroll still works until then.
  hero.addEventListener("pointerup", function (event) {
    if (!coarse) return;
    if (event.target.closest && event.target.closest("a, button")) return;
    enableLook();
  });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      var entry = entries[0];
      postVisibility(!!(entry && entry.isIntersecting && entry.intersectionRatio > 0.15));
    }, { threshold: [0, 0.15, 0.4] });
    io.observe(hero);
  }

  function syncNav() {
    var over = hero.getBoundingClientRect().bottom > 72;
    document.documentElement.classList.toggle("rz-reel-over", over);
  }
  window.addEventListener("scroll", syncNav, { passive: true });
  syncNav();

  // Poster is the LCP image. The game starts only after that still has painted.
  if (reduce) return;
  if (poster && !poster.complete) {
    poster.addEventListener("load", loadGame, { once: true });
    poster.addEventListener("error", loadGame, { once: true });
  } else {
    loadGame();
  }
})();
