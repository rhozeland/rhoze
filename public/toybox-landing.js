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
        card.style.transform = "translate(-50%, -50%) rotateY(" + angle + "deg) translateZ(" + radius + "px) translateY(" + (y0 + r * rowGap) + "px)";
        cylinder.appendChild(card);
      }
    }
    if (reduce) return;
    var spin = 0;
    function tick() {
      spin += 0.16;
      cylinder.style.transform = "rotateY(" + spin + "deg)";
      clipCardsUnderHeader();
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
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
    var scatter = home.querySelector("[data-toy-scatter]");
    if (!scatter) return;
    var spots = [
      [8, 16], [78, 12], [4, 68], [82, 64], [18, 78], [70, 80], [46, 8]
    ];
    projects.forEach(function (project, i) {
      var card = cardLink(project);
      var spot = spots[i % spots.length];
      card.style.left = spot[0] + "%";
      card.style.top = spot[1] + "%";
      scatter.appendChild(card);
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
    });
  }

  function buildServices() {
    var stageEl = home.querySelector("[data-toy-services]");
    var section = home.querySelector(".toy-services");
    if (!stageEl || !section) return;
    services.forEach(function (service, i) {
      var cols = window.innerWidth < 800 ? 2 : 4;
      var col = i % cols;
      var row = Math.floor(i / cols);
      var item = document.createElement("a");
      item.className = "toy-service";
      item.href = service.href;
      var gapX = window.innerWidth < 800 ? 156 : 200;
      var gapY = window.innerWidth < 800 ? 236 : 268;
      var originX = (cols - 1) / 2;
      item.style.setProperty("--gx", ((col - originX) * gapX) + "px");
      item.style.setProperty("--gy", (row * gapY) + "px");
      item.style.setProperty("--stack", (((i % 5) - 2) * 8) + "deg");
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
    });
    if (reduce || !("IntersectionObserver" in window)) { section.classList.add("is-open"); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) section.classList.add("is-open");
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
    io.observe(section);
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
  }

  buildOrbit();
  buildCylinder();
  buildScatter();
  buildStories();
  buildServices();
  buildStrip();
  if (skip) skip.addEventListener("click", finishIntro);
  playIntro();
  clipCardsUnderHeader();
  window.addEventListener("scroll", clipCardsUnderHeader, { passive: true });
  window.addEventListener("resize", clipCardsUnderHeader);
  if (window.rzFxScan) window.rzFxScan();
})();
