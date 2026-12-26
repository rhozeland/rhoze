/* Homepage landing. Project cards assemble into the toy-box logo, then the hero cylinder and scroll sections. */
(function () {
  var home = document.querySelector("[data-toy-home]");
  if (!home) return;

  var projects = [
    { title: "Sefra", artist: "Cozal", tag: "Music", href: "/project/sefra-cozal", image: "/home/plates/cozal-sefra-800.jpg" },
    { title: "Runner's Club", artist: "Runner's Club", tag: "Campaign", href: "/project/runners-club", image: "/home/plates/runners-club-800.jpg" },
    { title: "Rising Phoenix", artist: "JSAL", tag: "Live", href: "/project/jsal-rising-phoenix", image: "/home/plates/jsal-rising-phoenix-800.jpg" },
    { title: "Blockchain Week", artist: "Toronto", tag: "Event", href: "/project/toronto-blockchain-week", image: "/home/plates/toronto-blockchain-week-800.jpg" },
    { title: "Lucky Charm", artist: "Carina", tag: "Reel", href: "/project/lucky-charm-carina", image: "/home/plates/lucky-charm-carina-800.jpg" },
    { title: "After The Night Ends", artist: "Semiah", tag: "Music", href: "/project/semiah-after-the-night-ends", image: "/home/plates/semiah-after-the-night-ends-800.jpg" },
    { title: "Ooak", artist: "Ooak", tag: "Live", href: "/project/ooak", image: "/home/plates/ooak-800.jpg" }
  ];
  var services = [
    { label: "Brand campaigns", image: projects[1].image, href: projects[1].href },
    { label: "Events", image: projects[3].image, href: projects[3].href },
    { label: "Music", image: projects[0].image, href: projects[0].href },
    { label: "Podcasts", image: projects[2].image, href: "/about.html#podcast" },
    { label: "Social content", image: projects[4].image, href: projects[4].href },
    { label: "Live sessions", image: projects[6].image, href: projects[6].href },
    { label: "Artist films", image: projects[5].image, href: projects[5].href },
    { label: "Culture work", image: projects[2].image, href: "/discover" }
  ];

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var intro = home.querySelector("[data-toy-intro]");
  var stage = home.querySelector("[data-toy-logo]");
  var cylinder = home.querySelector("[data-toy-cylinder]");
  var skip = home.querySelector("[data-toy-skip]");
  var hero = home.querySelector(".toy-hero");
  var scatterCards = [];
  var serviceItems = [];
  var storyNodes = [];
  var spin = 0;
  var shown = { statement: 0, scatter: 0, services: 0, approach: 0, strip: 0, hero: 0 };
  var typed = 0;
  var typeStarted = 0;

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }

  function cardLink(project, className) {
    var a = document.createElement("a");
    a.className = className || "toy-card";
    a.href = project.href;
    a.setAttribute("aria-label", project.title);
    var img = document.createElement("img");
    img.src = project.image;
    img.alt = "";
    img.decoding = "async";
    a.appendChild(img);
    return a;
  }

  function cardPlate(project) {
    var card = document.createElement("span");
    card.className = "toy-card";
    var img = document.createElement("img");
    img.src = project.image;
    img.alt = "";
    img.decoding = "async";
    card.appendChild(img);
    return card;
  }

  function buildOrbit() {
    var orbit = home.querySelector("[data-toy-orbit]");
    if (!orbit) return;
    var words = ["Toronto", "Campaigns", "Events", "Music", "Culture", "Podcasts", "Social"];
    var ring = orbit.querySelector(".toy-orbit-words");
    words.forEach(function (word, i) {
      var b = document.createElement("b");
      var ang = (i / words.length) * Math.PI * 2 - Math.PI / 2;
      var deg = ang * 180 / Math.PI;
      b.textContent = word;
      b.style.left = 50 + Math.cos(ang) * 46 + "%";
      b.style.top = 50 + Math.sin(ang) * 46 + "%";
      b.style.transform = "translate(-50%, -50%) rotate(" + (deg + 90) + "deg)";
      ring.appendChild(b);
    });
    for (var d = 0; d < 16; d++) {
      var dot = document.createElement("span");
      var ang = (d / 16) * Math.PI * 2;
      dot.style.transform = "translate(" + Math.cos(ang) * 46 + "%, " + Math.sin(ang) * 46 + "%)";
      orbit.appendChild(dot);
    }
  }

  function cellFilled(data, w, h, c, r, cols, rows) {
    var x0 = Math.floor(c * w / cols);
    var x1 = Math.max(x0 + 1, Math.floor((c + 1) * w / cols));
    var y0 = Math.floor(r * h / rows);
    var y1 = Math.max(y0 + 1, Math.floor((r + 1) * h / rows));
    var hit = 0;
    var total = 0;
    for (var y = y0; y < y1; y += 2) {
      for (var x = x0; x < x1; x += 2) {
        total += 1;
        if (data[(Math.min(h - 1, y) * w + Math.min(w - 1, x)) * 4 + 3] > 90) hit += 1;
      }
    }
    return total > 0 && hit / total > 0.22;
  }

  function logoPoints(img) {
    var canvas = document.createElement("canvas");
    var cols = window.innerWidth < 720 ? 16 : 24;
    var w = 360;
    var h = Math.round(w * img.height / img.width);
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    var data = ctx.getImageData(0, 0, w, h).data;
    var rows = Math.max(8, Math.round(cols * h / w));
    var points = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (cellFilled(data, w, h, c, r, cols, rows)) {
          points.push({ x: (c + 0.5) / cols, y: (r + 0.5) / rows });
        }
      }
    }
    return { points: points, cols: cols, rows: rows };
  }

  function finishIntro() {
    if (!intro || intro.classList.contains("is-done")) return;
    intro.classList.add("is-done");
    document.documentElement.classList.remove("toy-intro-lock");
    if (hero) hero.classList.add("is-in");
    if (window.rzFxScan) window.rzFxScan();
  }

  function playIntro() {
    if (!intro || !stage || reduce) { finishIntro(); return; }
    document.documentElement.classList.add("toy-intro-lock");
    var img = new Image();
    img.onload = function () {
      var sampled = logoPoints(img);
      var points = sampled.points;
      if (points.length < 8) { finishIntro(); return; }
      var tileW = 100 / sampled.cols;
      var tileH = 100 / sampled.rows;
      points.forEach(function (point, i) {
        var project = projects[i % projects.length];
        var card = document.createElement("span");
        card.className = "toy-mosaic";
        card.style.left = "50%";
        card.style.top = "50%";
        card.style.width = tileW * 0.78 + "%";
        card.style.height = tileH * 0.78 + "%";
        card.style.transitionDelay = Math.min(i * 18, 420) + "ms";
        card.style.animationDelay = (i % 7) * 120 + "ms";
        var photo = document.createElement("img");
        photo.src = project.image;
        photo.alt = "";
        card.appendChild(photo);
        stage.appendChild(card);
        requestAnimationFrame(function () {
          card.style.opacity = "1";
          card.style.left = point.x * 100 + "%";
          card.style.top = point.y * 100 + "%";
          card.style.transform = "translate(-50%, -50%) scale(1) rotate(" + ((i % 5) - 2) * 2 + "deg)";
        });
      });
      intro.classList.add("is-formed");
      window.setTimeout(finishIntro, 2800);
    };
    img.onerror = finishIntro;
    img.src = "/images/toybox-silhouette.webp";
  }

  function buildCylinder() {
    if (!cylinder) return;
    var mobile = window.innerWidth < 800;
    var cols = mobile ? 8 : 12;
    var rows = mobile ? 2 : 3;
    var radius = mobile ? Math.min(window.innerWidth * 0.38, 168) : Math.min(window.innerWidth * 0.32, 360);
    var rowGap = mobile ? 112 : 118;
    var y0 = -((rows - 1) * rowGap) / 2;
    for (var r = 0; r < rows; r++) {
      for (var i = 0; i < cols; i++) {
        var project = projects[(r * 3 + i) % projects.length];
        var card = cardLink(project);
        var angle = (i / cols) * 360 + (r % 2 ? 180 / cols : 0);
        card.dataset.angle = String(angle);
        card.dataset.radius = String(radius);
        card.dataset.lift = String(y0 + r * rowGap);
        cylinder.appendChild(card);
      }
    }
  }

  function placeCylinder(time) {
    if (!cylinder) return;
    cylinder.querySelectorAll(".toy-card").forEach(function (card, i) {
      var angle = Number(card.dataset.angle || 0);
      var radius = Number(card.dataset.radius || 280);
      var lift = Number(card.dataset.lift || 0);
      var bob = reduce ? 0 : Math.sin(time / 700 + i * 0.7) * 6;
      card.style.transform = "translate(-50%, -50%) rotateY(" + angle + "deg) translateZ(" + radius + "px) translateY(" + (lift + bob) + "px)";
    });
    if (!reduce) cylinder.style.transform = "rotateY(" + spin + "deg)";
  }

  function clipCardsUnderHeader() {
    var header = document.querySelector("header.site-nav");
    if (!header) return;
    var cutLine = header.getBoundingClientRect().bottom + 8;
    home.querySelectorAll(".toy-card").forEach(function (card) {
      var box = card.getBoundingClientRect();
      if (box.height < 1 || box.bottom <= 0 || box.top >= cutLine) {
        if (card.style.clipPath) card.style.clipPath = "";
        return;
      }
      var cut = Math.max(0, cutLine - box.top);
      card.style.clipPath = cut >= box.height ? "inset(100% 0 0 0)" : "inset(" + cut.toFixed(1) + "px 0 0 0)";
    });
  }

  function buildScatter() {
    var scatter = home.querySelector("[data-toy-scatter] .toy-pin") || home.querySelector("[data-toy-scatter]");
    if (!scatter) return;
    var spots = [
      [8, 18], [78, 14], [6, 68], [80, 64], [20, 78], [68, 80], [46, 8]
    ];
    projects.forEach(function (project, i) {
      var card = cardLink(project);
      scatter.appendChild(card);
      scatterCards.push({
        el: card,
        x: spots[i % spots.length][0],
        y: spots[i % spots.length][1],
        speed: 0.55 + (i % 4) * 0.22,
        phase: i * 0.9,
        rot: ((i % 5) - 2) * 4
      });
    });
  }

  function buildStories() {
    var host = home.querySelector("[data-toy-stories]");
    if (!host) return;
    projects.forEach(function (project, i) {
      var a = document.createElement("a");
      a.className = "toy-story";
      a.href = project.href;
      var thumbs = document.createElement("div");
      thumbs.className = "toy-thumbs";
      for (var t = 0; t < 3; t++) {
        thumbs.appendChild(cardPlate(projects[(i + t) % projects.length]));
      }
      var cover = cardPlate(project);
      cover.classList.add("toy-cover");
      var copy = document.createElement("div");
      copy.innerHTML = "<h3></h3><p></p>";
      copy.querySelector("h3").textContent = project.title;
      copy.querySelector("p").textContent = project.artist + " · " + project.tag;
      a.appendChild(thumbs);
      a.appendChild(cover);
      a.appendChild(copy);
      host.appendChild(a);
      storyNodes.push(a);
    });
  }

  function buildServices() {
    var stageEl = home.querySelector("[data-toy-services]");
    if (!stageEl) return;
    services.forEach(function (service, i) {
      var item = document.createElement("a");
      item.className = "toy-service";
      item.href = service.href;
      var card = document.createElement("span");
      card.className = "toy-card";
      var img = document.createElement("img");
      img.src = service.image;
      img.alt = "";
      card.appendChild(img);
      var label = document.createElement("span");
      label.className = "toy-service-label";
      label.textContent = service.label;
      item.appendChild(card);
      item.appendChild(label);
      stageEl.appendChild(item);
      serviceItems.push(item);
    });
  }

  function buildStrip() {
    var track = home.querySelector("[data-toy-strip]");
    if (!track) return;
    function fill() {
      projects.forEach(function (project) { track.appendChild(cardLink(project)); });
      var copy = document.createElement("div");
      copy.className = "toy-strip-copy";
      copy.innerHTML = "<strong>We make</strong><ul><li>Brand campaigns</li><li>Events</li><li>Podcasts</li><li>Music</li><li>Social content</li></ul>";
      track.appendChild(copy);
    }
    fill();
    fill();
    fill();
  }

  function sectionProgress(el) {
    if (!el) return 0;
    var rect = el.getBoundingClientRect();
    var total = el.offsetHeight - window.innerHeight;
    if (total <= 1) return rect.top < window.innerHeight * 0.45 ? 1 : 0;
    return clamp(-rect.top / total, 0, 1);
  }

  function paintStatement(progress) {
    var phrases = home.querySelectorAll(".toy-phrases h2");
    if (!phrases.length) return;
    var slot = 1 / phrases.length;
    phrases.forEach(function (phrase, i) {
      var local = clamp((progress - i * slot) / slot, 0, 1);
      var fadeIn = ease(clamp(local / 0.28, 0, 1));
      var fadeOut = i === phrases.length - 1 ? 1 : 1 - ease(clamp((local - 0.72) / 0.28, 0, 1));
      var vis = Math.min(fadeIn, fadeOut);
      if (progress <= 0.001 && i === 0) vis = 1;
      phrase.style.opacity = vis.toFixed(3);
      phrase.style.transform = "translateY(" + ((1 - vis) * 22).toFixed(1) + "px) scale(" + (0.94 + vis * 0.06).toFixed(3) + ")";
    });
  }

  function paintScatter(progress, time) {
    var title = home.querySelector("#culture-title");
    if (title) {
      var titleIn = ease(clamp(progress / 0.18, 0, 1));
      title.style.opacity = titleIn.toFixed(3);
      title.style.transform = "scale(" + (0.92 + titleIn * 0.08).toFixed(3) + ")";
    }
    scatterCards.forEach(function (card, i) {
      var spread = ease(clamp((progress + 0.18) / 0.46, 0, 1));
      var drift = (progress - 0.35) * card.speed * 10;
      var bob = reduce ? 0 : Math.sin(time / 640 + card.phase) * 10;
      var x = clamp(lerp(46, card.x, spread), 8, 86);
      var y = clamp(lerp(42, card.y, spread) + drift, 14, 82);
      var scale = lerp(0.78, 1, spread);
      if (progress > 0.78 && i === 2) {
        var grow = ease(clamp((progress - 0.78) / 0.22, 0, 1));
        scale = lerp(1, 1.7, grow);
        x = lerp(card.x, 42, grow);
        y = lerp(y, 36, grow);
      }
      card.el.style.left = x + "%";
      card.el.style.top = y + "%";
      card.el.style.transform = "translate(-50%, -50%) translateY(" + bob.toFixed(1) + "px) rotate(" + (card.rot * (1 - spread * 0.4)).toFixed(2) + "deg) scale(" + scale.toFixed(3) + ")";
    });
  }

  function paintStories(time) {
    storyNodes.forEach(function (story, i) {
      var box = story.getBoundingClientRect();
      var enter = clamp((window.innerHeight * 0.92 - box.top) / (window.innerHeight * 0.38), 0, 1);
      var leave = clamp((box.bottom - 80) / 180, 0, 1);
      var vis = reduce ? 1 : Math.min(ease(enter), leave);
      story.style.opacity = (0.2 + vis * 0.8).toFixed(3);
      story.style.transform = "translateY(" + ((1 - vis) * 42).toFixed(1) + "px)";
      story.querySelectorAll(".toy-card").forEach(function (card, c) {
        var bob = reduce ? 0 : Math.sin(time / 780 + i + c) * 5;
        card.style.transform = "translateY(" + bob.toFixed(1) + "px)";
      });
    });
  }

  function paintServices(progress, time) {
    var sweep = home.querySelector("[data-toy-sweep]");
    var head = home.querySelector(".toy-services-head");
    if (head) head.style.opacity = (1 - clamp((progress - 0.12) / 0.16, 0, 1) * 0.15).toFixed(3);
    if (sweep) {
      var word = sweep.querySelector("b");
      var lead = sweep.querySelector("span");
      var inWord = ease(clamp((progress + 0.02) / 0.16, 0, 1));
      if (lead) lead.style.transform = "translateX(" + ((1 - inWord) * -24).toFixed(1) + "px)";
      if (word) {
        word.style.opacity = inWord.toFixed(3);
        word.style.transform = "translateX(" + ((1 - inWord) * 48).toFixed(1) + "px)";
      }
      sweep.style.opacity = (1 - clamp((progress - 0.34) / 0.12, 0, 1)).toFixed(3);
    }
    var mobile = window.innerWidth < 800;
    var cols = mobile ? 2 : 4;
    var gapX = mobile ? 156 : 200;
    var gapY = mobile ? 236 : 278;
    serviceItems.forEach(function (item, i) {
      var fly = ease(clamp((progress - 0.18 - i * 0.035) / 0.22, 0, 1));
      var open = ease(clamp((progress - 0.62) / 0.28, 0, 1));
      var col = i % cols;
      var row = Math.floor(i / cols);
      var originX = (cols - 1) / 2;
      var stackRot = ((i % 5) - 2) * 8;
      var arcX = lerp(window.innerWidth * 0.46, 0, fly) + Math.sin(fly * Math.PI) * 70;
      var arcY = lerp(80, 0, fly) - Math.sin(fly * Math.PI) * 90;
      var gridX = (col - originX) * gapX;
      var gridY = row * gapY - 40;
      var x = lerp(arcX, gridX, open);
      var y = lerp(arcY, gridY, open);
      var rot = lerp(lerp(18, stackRot, fly), 0, open);
      var bob = reduce ? 0 : Math.sin(time / 700 + i) * 6;
      var scale = lerp(0.72, 1, fly);
      item.style.opacity = fly.toFixed(3);
      item.style.transform = "translate(calc(-50% + " + x.toFixed(1) + "px), calc(-50% + " + (y + bob).toFixed(1) + "px)) rotate(" + rot.toFixed(2) + "deg) scale(" + scale.toFixed(3) + ")";
      var label = item.querySelector(".toy-service-label");
      if (label) label.style.opacity = open.toFixed(3);
    });
  }

  function paintApproach(progress) {
    var pin = home.querySelector("[data-toy-approach] .toy-pin");
    if (!pin) return;
    var open = reduce ? 1 : ease(clamp(progress / 0.55, 0, 1));
    pin.style.clipPath = "circle(" + (open * 140).toFixed(1) + "% at 50% 100%)";
    var copy = pin.firstElementChild;
    if (copy) {
      copy.style.opacity = open.toFixed(3);
      copy.style.transform = "translateY(" + ((1 - open) * 28).toFixed(1) + "px)";
    }
  }

  function paintStrip(progress, time) {
    var track = home.querySelector("[data-toy-strip]");
    if (!track) return;
    var max = Math.max(0, track.scrollWidth / 3);
    var idle = reduce ? 0 : (time / 40) % Math.max(max, 1);
    var shift = (progress * max + idle) % Math.max(max, 1);
    track.style.transform = "translateX(" + (-shift).toFixed(1) + "px)";
    track.querySelectorAll(".toy-card").forEach(function (card, i) {
      var bob = reduce ? 0 : Math.sin(time / 620 + i) * 7;
      card.style.transform = "translateY(" + bob.toFixed(1) + "px) rotate(" + (Math.sin(time / 900 + i) * 2).toFixed(2) + "deg)";
    });
  }

  function paintClose(time) {
    var node = home.querySelector("[data-toy-type]");
    var section = home.querySelector(".toy-close");
    if (!node || !section) return;
    var full = "Start a project.";
    if (reduce) { node.textContent = full; return; }
    var box = section.getBoundingClientRect();
    if (box.top < window.innerHeight * 0.78 && !typeStarted) typeStarted = time;
    if (!typeStarted) { node.textContent = ""; return; }
    var count = clamp(Math.floor((time - typeStarted) / 70), 0, full.length);
    if (count !== typed) {
      typed = count;
      node.textContent = full.slice(0, typed);
    }
    section.querySelectorAll(".toy-actions a").forEach(function (btn, i) {
      var bob = Math.sin(time / 700 + i) * 3;
      btn.style.transform = "translateY(" + bob.toFixed(1) + "px)";
    });
  }

  function paintHero(time) {
    if (!hero) return;
    var rect = hero.getBoundingClientRect();
    var leave = clamp((-rect.top) / Math.max(rect.height * 0.7, 1), 0, 1);
    shown.hero += (leave - shown.hero) * 0.16;
    var copy = hero.querySelectorAll(".toy-kicker, h1, p, .toy-actions");
    copy.forEach(function (el) {
      if (!hero.classList.contains("is-in")) return;
      el.style.opacity = (1 - shown.hero).toFixed(3);
      el.style.transform = "translateY(" + (-shown.hero * 36).toFixed(1) + "px)";
    });
    var wrap = hero.querySelector(".toy-cylinder-wrap");
    if (wrap && hero.classList.contains("is-in")) {
      wrap.style.opacity = (1 - shown.hero * 0.35).toFixed(3);
      wrap.style.transform = "translateY(" + (shown.hero * 28).toFixed(1) + "px) scale(" + (1 - shown.hero * 0.06).toFixed(3) + ")";
    }
  }

  function tick(time) {
    if (!reduce) spin += 0.16;
    placeCylinder(time);
    var statement = home.querySelector("[data-toy-statement]");
    var scatter = home.querySelector("[data-toy-scatter]");
    var servicesSection = home.querySelector(".toy-services");
    var approach = home.querySelector("[data-toy-approach]");
    var strip = home.querySelector(".toy-strip");
    shown.statement += (sectionProgress(statement) - shown.statement) * 0.18;
    shown.scatter += (sectionProgress(scatter) - shown.scatter) * 0.16;
    shown.services += (sectionProgress(servicesSection) - shown.services) * 0.16;
    shown.approach += (sectionProgress(approach) - shown.approach) * 0.16;
    shown.strip += (sectionProgress(strip) - shown.strip) * 0.16;
    if (!reduce) {
      paintHero(time);
      paintStatement(shown.statement);
      paintScatter(shown.scatter, time);
      paintStories(time);
      paintServices(shown.services, time);
      paintApproach(shown.approach);
      paintStrip(shown.strip, time);
      paintClose(time);
    } else {
      paintStatement(1);
      paintScatter(0.55, time);
      paintStories(time);
      paintServices(1, time);
      paintApproach(1);
      paintStrip(0, time);
      paintClose(time);
    }
    clipCardsUnderHeader();
    requestAnimationFrame(tick);
  }

  buildOrbit();
  buildCylinder();
  buildScatter();
  buildStories();
  buildServices();
  buildStrip();
  if (skip) skip.addEventListener("click", finishIntro);
  playIntro();
  if (reduce && hero) hero.classList.add("is-in");
  requestAnimationFrame(tick);
  if (window.rzFxScan) window.rzFxScan();
})();
