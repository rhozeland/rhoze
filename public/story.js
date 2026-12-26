(function () {
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { reduce = false; }
  var revealObs = null;
  var eraScroll = null;

  function mark(id) {
    var links = document.querySelectorAll(".tl-rail a");
    for (var i = 0; i < links.length; i++) {
      var on = links[i].getAttribute("href") === "#" + id;
      if (on) links[i].setAttribute("aria-current", "true");
      else links[i].removeAttribute("aria-current");
    }
  }

  window.rzStoryScan = function () {
    var page = document.querySelector(".tl-page");
    if (!page) return;
    // The React history page owns the spine, reveals and image depth.
    if (page.hasAttribute("data-tl-live")) return;
    if (!reduce) document.documentElement.classList.add("tl-motion");
    var reveals = page.querySelectorAll(".tl-reveal");
    if (revealObs) revealObs.disconnect();
    if (!reduce && "IntersectionObserver" in window) {
      revealObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          revealObs.unobserve(entry.target);
        });
      }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
      reveals.forEach(function (el) {
        var box = el.getBoundingClientRect();
        if (box.top < window.innerHeight * 0.92 && box.bottom > 0) el.classList.add("is-in");
        else revealObs.observe(el);
      });
    } else {
      reveals.forEach(function (el) { el.classList.add("is-in"); });
    }

    var eras = page.querySelectorAll("[data-tl-era]");
    if (eraScroll) window.removeEventListener("scroll", eraScroll);
    eraScroll = function () {
      var line = window.innerHeight * 0.32;
      var current = eras[0];
      for (var i = 0; i < eras.length; i++) {
        if (eras[i].getBoundingClientRect().top <= line) current = eras[i];
      }
      if (current) mark(current.getAttribute("data-tl-era"));
    };
    eraScroll();
    window.addEventListener("scroll", eraScroll, { passive: true });
  };

  var tries = 0;
  (function wait() {
    if (document.querySelector(".tl-page")) window.rzStoryScan();
    else if (tries++ < 180) requestAnimationFrame(wait);
  })();
})();
