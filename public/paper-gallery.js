/* Selected Work gallery. Scroll spreads the cards into a curved row.
   A click on any card opens that project. */
(function () {
  var root = document.querySelector("[data-paper-gallery]");
  if (!root) return;

  var stage = root.querySelector(".paper-gallery-stage");
  var title = root.querySelector(".paper-gallery-title");
  var meter = root.querySelector(".paper-gallery-meter i");
  var cards = Array.prototype.slice.call(root.querySelectorAll(".paper-gallery-card"));
  if (!stage || !title || cards.length < 2) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var count = cards.length;
  var progress = 0;
  var target = 0;
  var spread = 1;
  var spreadTarget = 1;
  var active = -1;
  var raf = 0;
  var dragging = false;
  var dragX = 0;
  var dragStart = 0;
  var moved = 0;
  var glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  var scrambleTimer = 0;

  if (reduce) root.classList.add("is-static");

  cards.forEach(function (card) {
    if (card.querySelector(".paper-gallery-reveal")) return;
    var layer = document.createElement("span");
    layer.className = "paper-gallery-reveal";
    layer.setAttribute("aria-hidden", "true");
    for (var tile = 0; tile < 63; tile += 1) {
      var cell = document.createElement("i");
      cell.style.setProperty("--t", String(((tile * 17) % 63) / 63));
      layer.appendChild(cell);
    }
    card.appendChild(layer);
  });

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function wrap(delta) {
    var half = count / 2;
    while (delta > half) delta -= count;
    while (delta < -half) delta += count;
    return delta;
  }

  function nearest(value) {
    return ((Math.round(value) % count) + count) % count;
  }

  function sectionProgress() {
    var rect = root.getBoundingClientRect();
    var travel = root.offsetHeight - window.innerHeight;
    if (travel <= 0) return 0;
    return clamp(-rect.top / travel, 0, 1);
  }

  function readScroll() {
    if (root.classList.contains("is-static")) return;
    target = sectionProgress() * count;
    spreadTarget = 1;
    kick();
  }

  function setTitle(index, animate) {
    var next = cards[index].getAttribute("data-title") || "";
    if (!animate || reduce) {
      title.textContent = next;
      return;
    }
    var frame = 0;
    window.clearInterval(scrambleTimer);
    scrambleTimer = window.setInterval(function () {
      frame += 1;
      var shown = "";
      for (var i = 0; i < next.length; i += 1) {
        if (next.charAt(i) === " ") shown += " ";
        else if (frame > 6 + i) shown += next.charAt(i);
        else shown += glyphs.charAt(Math.floor(Math.random() * glyphs.length));
      }
      title.textContent = shown;
      if (frame > 6 + next.length) {
        window.clearInterval(scrambleTimer);
        title.textContent = next;
      }
    }, 28);
  }

  function layout() {
    var width = stage.clientWidth || window.innerWidth;
    var cardWidth = cards[0].offsetWidth || Math.min(width * 0.22, 280);
    var spacing = Math.max(cardWidth * 0.72, width / 6.4);
    cards.forEach(function (card, index) {
      var delta = wrap(index - progress);
      var depth = Math.abs(delta);
      var x = delta * spacing * spread;
      var y = (1 - spread) * ((index % 3) - 1) * 18;
      var rotate = clamp(delta, -1.7, 1.7) * -28 * spread;
      var scale = (0.72 + 0.28 * spread) * (1.2 - Math.min(depth, 2.6) * 0.16);
      var z = Math.round(40 - depth * 10);
      var reveal = reduce || depth < 0.55 ? 1 : clamp(1 - (depth - 0.55) / 1.7, 0, 1) * spread;
      card.style.zIndex = String(z);
      card.style.opacity = depth > 3.4 ? "0" : "1";
      card.style.filter = "brightness(" + (1 - Math.min(depth, 2.4) * 0.16) + ")";
      card.style.pointerEvents = depth > 2.8 ? "none" : "auto";
      card.style.setProperty("--reveal", reveal.toFixed(3));
      card.style.transform =
        "translate(-50%, -50%) translate3d(" + x + "px," + y + "px," + ((70 - depth * 90) * spread) + "px) rotateY(" + rotate + "deg) scale(" + scale + ")";
      card.setAttribute("aria-hidden", depth > 2.8 ? "true" : "false");
      card.tabIndex = depth < 0.5 ? 0 : -1;
    });
    if (meter) meter.style.transform = "scaleX(" + (nearest(progress) + 1) / count + ")";
    var index = nearest(progress);
    if (index !== active) {
      active = index;
      setTitle(index, spread > 0.85);
    }
  }

  function tick() {
    raf = 0;
    progress += (target - progress) * 0.12;
    spread += (spreadTarget - spread) * 0.08;
    if (Math.abs(target - progress) < 0.001) progress = target;
    if (Math.abs(spreadTarget - spread) < 0.001) spread = spreadTarget;
    layout();
    if (progress !== target || spread !== spreadTarget) kick();
  }

  function kick() {
    if (!raf) raf = window.requestAnimationFrame(tick);
  }

  function scrollToProgress(next) {
    var travel = root.offsetHeight - window.innerHeight;
    var top = root.getBoundingClientRect().top + window.scrollY;
    var ratio = clamp(next / count, 0, 0.999);
    window.scrollTo({ top: top + travel * ratio, behavior: reduce ? "auto" : "smooth" });
  }

  stage.addEventListener("pointerdown", function (event) {
    dragging = true;
    moved = 0;
    dragX = event.clientX;
    dragStart = target;
  });
  stage.addEventListener("pointermove", function (event) {
    if (!dragging) return;
    var dx = event.clientX - dragX;
    moved = Math.max(moved, Math.abs(dx));
    if (moved < 8) return;
    target = dragStart - dx / 180;
    spreadTarget = 1;
    kick();
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    target = Math.round(target);
    scrollToProgress(target);
    kick();
  }
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  cards.forEach(function (card) {
    card.addEventListener("click", function (event) {
      if (moved > 8) event.preventDefault();
    });
  });

  stage.addEventListener("keydown", function (event) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    target = Math.round(target) + (event.key === "ArrowRight" ? 1 : -1);
    scrollToProgress(target);
  });

  window.addEventListener("scroll", readScroll, { passive: true });
  window.addEventListener("resize", function () {
    readScroll();
    layout();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      if (entries[0] && entries[0].isIntersecting) {
        spreadTarget = 1;
        kick();
      }
    }, { threshold: 0.2 }).observe(root.querySelector(".paper-gallery-pin") || root);
  } else {
    spreadTarget = 1;
  }

  readScroll();
  layout();
})();
