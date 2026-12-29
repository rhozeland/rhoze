/* Homepage hero. Cards assemble into the toy-box logo, then the title, Start a project, and the project reel. */
(function () {
  var intro = document.querySelector("[data-hero-intro]");
  var stage = document.querySelector("[data-hero-stage]");
  var logo = document.querySelector("[data-hero-logo]");
  var reel = document.querySelector("[data-hero-reel]");
  var title = document.querySelector("[data-hero-reel-title]");
  var skip = document.querySelector("[data-hero-skip]");
  if (!stage || !reel) return;

  var projects = [
    { title: "Sefra", href: "/project/sefra-cozal", image: "/covers/sefra-cozal-16x9.webp" },
    // Holy Water sits second so both Cozal films lead the reel.
    { title: "Holy Water", href: "/project/holy-water-cozal", image: "/covers/holy-water-cozal-16x9.webp" },
    { title: "Rising Phoenix", href: "/project/jsal-rising-phoenix", image: "/covers/jsal-rising-phoenix-16x9.webp" },
    { title: "Runner's Club", href: "/project/runners-club", image: "/covers/runners-club-16x9.webp" },
    { title: "Toronto Blockchain Week", href: "/project/toronto-blockchain-week", image: "/covers/toronto-blockchain-week-16x9.webp" },
    { title: "After The Night Ends", href: "/project/semiah-after-the-night-ends", image: "/covers/semiah-after-the-night-ends-16x9.webp" },
    { title: "Lucky Charm", href: "/project/lucky-charm-carina", image: "/covers/lucky-charm-carina-16x9.webp" },
    { title: "Ooak", href: "/project/ooak", image: "/covers/ooak-cover.webp" },
    { title: "Solstalgia Mall", href: "/project/solstalgia-mall", image: "/covers/solstalgia-mall-16x9.webp" },
    { title: "Show Me Something", href: "/project/show-me-something-marv", image: "/covers/show-me-something-marv-16x9.webp" }
  ];

  /* Card centres trace the toy-box mark: front face, lid, right wall, and the small lower box. */
  var slots = [
    { x: 24, y: 50, r: 0, s: 0.9 },
    { x: 38, y: 50, r: 0, s: 0.9 },
    { x: 24, y: 68, r: 0, s: 0.9 },
    { x: 38, y: 68, r: 0, s: 0.9 },
    { x: 24, y: 86, r: 0, s: 0.84 },
    { x: 38, y: 86, r: 0, s: 0.84 },
    { x: 32, y: 28, r: -28, s: 0.62 },
    { x: 48, y: 22, r: -28, s: 0.58 },
    { x: 60, y: 32, r: 8, s: 0.62 },
    { x: 62, y: 50, r: 8, s: 0.62 },
    { x: 62, y: 68, r: 8, s: 0.58 },
    { x: 76, y: 82, r: 32, s: 0.5 }
  ];

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cards = [];
  var progress = 0;
  var target = 0;
  var dragging = false;
  var dragX = 0;
  var dragStart = 0;
  var moved = 0;
  var active = -1;
  var scrambleTimer = 0;
  var glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  function finishIntro() {
    if (intro) intro.classList.add("is-done");
    document.documentElement.classList.remove("hero-intro-lock");
    stage.classList.add("is-in");
  }

  function placeLogoCard(card, slot, i) {
    card.style.opacity = "1";
    card.style.left = slot.x + "%";
    card.style.top = slot.y + "%";
    card.style.transitionDelay = Math.min(i * 60, 420) + "ms";
    card.style.transform = "translate(-50%, -50%) rotate(" + slot.r + "deg) scale(" + slot.s + ")";
  }

  function playIntro() {
    if (!intro || !logo || reduce) {
      finishIntro();
      return;
    }
    document.documentElement.classList.add("hero-intro-lock");
    slots.forEach(function (slot, i) {
      var project = projects[i % projects.length];
      if (!project) return;
      var card = document.createElement("span");
      card.className = "hero-logo-card";
      var img = document.createElement("img");
      img.src = project.image;
      img.alt = "";
      card.appendChild(img);
      logo.appendChild(card);
      card.style.left = "50%";
      card.style.top = "52%";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { placeLogoCard(card, slot, i); });
      });
    });
    window.setTimeout(finishIntro, 2600);
  }

  function buildReel() {
    projects.forEach(function (project) {
      var a = document.createElement("a");
      a.className = "hero-reel-card";
      a.href = project.href;
      a.setAttribute("aria-label", project.title);
      var img = document.createElement("img");
      img.src = project.image;
      img.alt = "";
      a.appendChild(img);
      reel.appendChild(a);
      cards.push(a);
    });
    if (window.rzApplyHoverClips) window.rzApplyHoverClips();
  }

  function scrambleTo(next) {
    if (!title) return;
    if (reduce) {
      title.textContent = next;
      return;
    }
    var ticks = 0;
    window.clearInterval(scrambleTimer);
    scrambleTimer = window.setInterval(function () {
      ticks += 1;
      if (ticks > 7) {
        window.clearInterval(scrambleTimer);
        title.textContent = next;
        return;
      }
      var out = "";
      for (var i = 0; i < next.length; i++) {
        out += next[i] === " " ? " " : glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      title.textContent = out;
    }, 36);
  }

  function paintReel() {
    var count = cards.length;
    if (!count) return;
    progress += (target - progress) * (reduce ? 1 : 0.14);
    var nearest = ((Math.round(progress) % count) + count) % count;
    if (nearest !== active) {
      active = nearest;
      if (title && title.textContent !== projects[active].title) scrambleTo(projects[active].title);
    }
    // Space cards from their own width so the gaps stay even as the centre card grows.
    var cardW = window.innerWidth < 800 ? Math.min(window.innerWidth * 0.62, 240) : Math.min(window.innerWidth * 0.22, 260);
    var spacing = cardW * (window.innerWidth < 800 ? 0.78 : 0.72);
    cards.forEach(function (card, i) {
      var offset = i - progress;
      var half = count / 2;
      while (offset > half) offset -= count;
      while (offset < -half) offset += count;
      var abs = Math.abs(offset);
      var scale = Math.max(0.52, 1.08 - abs * 0.2);
      var x = offset * spacing;
      var z = -abs * 110;
      var rot = offset * -26;
      card.style.zIndex = String(30 - Math.round(abs * 4));
      card.style.opacity = abs > 3.4 ? "0" : "1";
      card.style.filter = "brightness(" + Math.max(0.72, 1 - abs * 0.08).toFixed(3) + ")";
      card.style.transform =
        "translate(-50%, -50%) translate3d(" + x.toFixed(1) + "px, 0, " + z.toFixed(1) + "px) rotateY(" + rot.toFixed(2) + "deg) scale(" + scale.toFixed(3) + ")";
    });
    if (!reduce && !dragging) target += 0.0028;
    requestAnimationFrame(paintReel);
  }

  function bindReel() {
    var tapHref = "";
    reel.addEventListener("pointerdown", function (e) {
      var card = e.target.closest && e.target.closest(".hero-reel-card");
      tapHref = card ? card.getAttribute("href") || "" : "";
      dragging = true;
      moved = 0;
      dragX = e.clientX;
      dragStart = target;
      reel.classList.add("is-drag");
    });
    reel.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - dragX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 8) target = dragStart - dx / 180;
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      reel.classList.remove("is-drag");
      if (moved > 8) {
        target = Math.round(target);
        tapHref = "";
        return;
      }
      var href = tapHref;
      tapHref = "";
      if (href) {
        e.preventDefault();
        location.href = href;
      }
    }
    reel.addEventListener("pointerup", endDrag);
    reel.addEventListener("pointercancel", function () {
      dragging = false;
      tapHref = "";
      reel.classList.remove("is-drag");
    });
  }

  buildReel();
  bindReel();
  if (skip) skip.addEventListener("click", finishIntro);
  playIntro();
  requestAnimationFrame(paintReel);
})();
