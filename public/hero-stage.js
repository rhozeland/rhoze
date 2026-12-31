/* Concept B reel. The poster paints first. Only the active chapter loads a clip. */
(function () {
  var cinema = document.getElementById("cinema");
  if (!cinema) return;

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  var stillOnly = reduce || saveData;
  var DURATION = 7000;

  var layers = Array.prototype.slice.call(cinema.querySelectorAll(".reel-layer"));
  var buttons = Array.prototype.slice.call(document.querySelectorAll("#scrubber .scrub-item"));
  var fills = buttons.map(function (btn) { return btn.querySelector(".scrub-fill"); });
  var eyebrow = document.getElementById("reelEyebrow");
  var title = document.getElementById("reelTitle");
  var note = document.getElementById("reelNote");
  var titleLink = document.getElementById("reelTitleLink");

  var reels = layers.map(function (layer) {
    return {
      num: layer.getAttribute("data-num"),
      title: layer.getAttribute("data-title"),
      note: layer.getAttribute("data-note"),
      href: layer.getAttribute("data-href"),
      mp4: layer.getAttribute("data-mp4"),
      webm: layer.getAttribute("data-webm")
    };
  });

  var cur = 0;
  var startTs = 0;
  var raf = 0;
  var visible = true;

  function canPlayType(video, type) {
    return video.canPlayType && video.canPlayType(type);
  }

  /* Phones get the tall crop. Desktop keeps the wide night-drive frame. */
  function phoneReel() {
    return window.matchMedia && window.matchMedia("(max-width: 900px)").matches;
  }
  function clipSrc(layer, kind) {
    if (phoneReel()) {
      var mobile = layer.getAttribute(kind === "webm" ? "data-webm-m" : "data-mp4-m");
      if (mobile) return mobile;
    }
    return layer.getAttribute(kind === "webm" ? "data-webm" : "data-mp4");
  }

  /* Attach sources only when a chapter is about to play, so the first paint stays the poster. */
  function armVideo(layer, autoplay) {
    if (stillOnly) return null;
    var video = layer.querySelector("video");
    if (!video) return null;
    if (!video.getAttribute("src") && !video.querySelector("source")) {
      var webm = clipSrc(layer, "webm");
      var mp4 = clipSrc(layer, "mp4");
      /* Phone poster matches the tall crop, so a paused clip never flashes the wide frame. */
      if (phoneReel()) {
        var phonePoster = layer.querySelector("picture source");
        if (phonePoster && phonePoster.getAttribute("srcset")) video.poster = phonePoster.getAttribute("srcset");
      }
      if (webm && canPlayType(video, 'video/webm; codecs="vp9"')) video.src = webm;
      else if (mp4) video.src = mp4;
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.loop = true;
      video.preload = "auto";
    }
    if (autoplay) {
      var play = video.play();
      if (play && play.catch) play.catch(function () {});
    }
    return video;
  }

  function preloadNext(idx) {
    if (stillOnly) return;
    var next = layers[(idx + 1) % layers.length];
    if (!next) return;
    armVideo(next, false);
    var video = next.querySelector("video");
    if (video) video.preload = "auto";
  }

  function paintCopy(idx) {
    var reel = reels[idx];
    if (!reel) return;
    eyebrow.textContent = "Toronto content house · Reel " + reel.num + " / 0" + layers.length;
    titleLink.textContent = reel.title;
    titleLink.setAttribute("href", reel.href);
    note.textContent = reel.note;
  }

  function goToReel(idx) {
    cur = idx;
    startTs = performance.now();
    paintCopy(idx);
    layers.forEach(function (layer, i) {
      var active = i === idx;
      layer.classList.toggle("active", active);
      var video = layer.querySelector("video");
      if (!video) return;
      if (active && visible && !stillOnly) {
        armVideo(layer, true);
      } else {
        video.pause();
        layer.classList.remove("is-playing");
      }
    });
    buttons.forEach(function (btn, i) {
      btn.classList.toggle("active", i === idx);
      btn.setAttribute("aria-selected", i === idx ? "true" : "false");
    });
    fills.forEach(function (fill, i) {
      fill.style.width = i < idx ? "100%" : "0%";
    });
    /* Keep the active chapter name in the phone scrubber without scrolling the page. */
    revealScrub(idx);
    preloadNext(idx);
  }

  function revealScrub(idx) {
    var bar = document.getElementById("scrubber");
    var btn = buttons[idx];
    if (!bar || !btn || !phoneReel()) return;
    var left = btn.offsetLeft - (bar.clientWidth - btn.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
  }

  layers.forEach(function (layer) {
    var video = layer.querySelector("video");
    if (!video) return;
    video.addEventListener("playing", function () {
      layer.classList.add("is-playing");
    });
  });

  buttons.forEach(function (btn, i) {
    btn.addEventListener("click", function () { goToReel(i); });
  });

  function tick(now) {
    if (!stillOnly && visible) {
      var pct = Math.min((now - startTs) / DURATION, 1);
      if (fills[cur]) fills[cur].style.width = (pct * 100).toFixed(2) + "%";
      if (pct >= 1) goToReel((cur + 1) % layers.length);
    }
    raf = window.requestAnimationFrame(tick);
  }

  /* Hold the reel when the tab or the first screen is out of view. */
  document.addEventListener("visibilitychange", function () {
    visible = document.visibilityState !== "hidden" && cinema.getBoundingClientRect().bottom > 80;
    var video = layers[cur] && layers[cur].querySelector("video");
    if (!video) return;
    if (visible && !stillOnly) armVideo(layers[cur], true);
    else video.pause();
  });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0] && entries[0].isIntersecting;
      var video = layers[cur] && layers[cur].querySelector("video");
      if (!video) return;
      if (visible && !stillOnly) armVideo(layers[cur], true);
      else video.pause();
    }, { threshold: 0.35 });
    io.observe(cinema);
  }

  goToReel(0);
  if (!stillOnly) raf = window.requestAnimationFrame(tick);

  /* Work index. One row opens at a time, and its film loads only then. */
  var items = Array.prototype.slice.call(document.querySelectorAll("#index .acc-item"));
  function openItem(idx) {
    items.forEach(function (item, i) {
      var open = i === idx && !item.classList.contains("open");
      /* Clicking the open row closes it, so the index can sit fully shut. */
      if (i === idx && item.classList.contains("open")) open = false;
      else if (i === idx) open = true;
      item.classList.toggle("open", open);
      var trigger = item.querySelector(".acc-trigger");
      if (trigger) trigger.setAttribute("aria-expanded", open ? "true" : "false");
      var strip = item.querySelector(".cinema-strip");
      var video = item.querySelector("video");
      if (!video || !strip) return;
      if (open && !stillOnly) {
        if (!video.getAttribute("src")) {
          video.src = video.getAttribute("data-mp4");
          video.muted = true;
          video.playsInline = true;
          video.loop = true;
        }
        var play = video.play();
        if (play && play.catch) play.catch(function () {});
      } else {
        video.pause();
        strip.classList.remove("is-playing");
      }
    });
    /* Keep the opened name and its film on screen together, below the floating pill. */
    var opened = items[idx];
    if (opened && opened.classList.contains("open")) {
      var navClear = phoneReel() ? 120 : 104;
      var heading = document.querySelector("#index .index-top");
      var headingBox = heading ? heading.getBoundingClientRect() : null;
      var dest = window.scrollY + opened.getBoundingClientRect().top - navClear;
      /* If Work by name is still on screen, do not slide it under the pill. */
      if (headingBox && headingBox.bottom > 0 && headingBox.top < window.innerHeight) {
        dest = Math.min(dest, window.scrollY + headingBox.top - navClear);
      }
      window.scrollTo({ top: Math.max(0, dest), behavior: reduce ? "auto" : "smooth" });
    }
  }
  items.forEach(function (item, i) {
    var video = item.querySelector("video");
    var strip = item.querySelector(".cinema-strip");
    if (video && strip) {
      video.addEventListener("playing", function () { strip.classList.add("is-playing"); });
    }
    var trigger = item.querySelector(".acc-trigger");
    if (trigger) trigger.addEventListener("click", function () { openItem(i); });
  });

  /* Light marks over the film and the dark close panel. Paper sections return the brand to ink. */
  var indexSec = document.getElementById("index");
  var closeSec = document.getElementById("start");
  function syncNav() {
    var cinemaBox = cinema.getBoundingClientRect();
    var overFilm = cinemaBox.bottom > 72;
    // The start band is paper and gold, so the brand returns to ink once the film leaves.
    document.documentElement.classList.toggle("rz-reel-over", overFilm);
  }
  window.addEventListener("scroll", syncNav, { passive: true });
  syncNav();

  /* See the work lands on the index itself, so the cinema buttons never sit under the pill. */
  var seeWork = document.querySelector('.cinema-actions a[href="#work"]');
  if (seeWork) {
    seeWork.addEventListener("click", function (event) {
      var workSec = document.getElementById("work");
      if (!workSec) return;
      event.preventDefault();
      /* Land on the portfolio browser. Phone pad already clears the pill, so no extra offset. */
      var top = workSec.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
      if (history.replaceState) history.replaceState(null, "", "#work");
      window.setTimeout(syncNav, reduce ? 0 : 420);
    });
  }
})();
