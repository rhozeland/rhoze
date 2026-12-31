/* Homepage portfolio carousel and the scroll-driven start stage. */
(function () {
  var root = document.getElementById("work");
  var row = document.getElementById("home-tiles");
  if (!root || !row) return;

  // August 2026 featured row: still first, hover clip when the clip fills the card.
  // Order starts with the current standouts. Angels stays later. Rising Phoenix is never first.
  var pieces = [
    { slug: "lucky-charm-carina", title: "Lucky Charm", who: "Carina", poster: "/covers/lucky-charm-carina-16x9.webp", loop: "/videos/carina-lucky-charm.mp4", pos: "50% 28%" },
    // Shelter loop keeps the person and the stop in frame. The face close-up filled the whole card.
    { slug: "sefra-cozal", title: "Sefra", who: "Cozal", poster: "/covers/sefra-cozal-16x9.webp", loop: "/covers/sefra-shelter-16x9.mp4", pos: "50% 32%" },
    { slug: "just-call-me-ess-b", title: "Just Call Me", who: "Ess B", poster: "/covers/just-call-me-ess-b-16x9.webp", loop: "/covers/just-call-me-ess-b-16x9.mp4", pos: "48% 36%" },
    { slug: "perfection-monee-fingaz-1cuzzmn", title: "Perfection", who: "Fingaz", poster: "/covers/perfection-monee-fingaz-1cuzzmn-16x9.webp", pos: "42% 40%" },
    // Portrait sprint still and loop. The 16:9 crop cuts one face on the 4:5 card.
    { slug: "runners-club", title: "Runner's Club", who: "Runner's Club", poster: "/covers/runners-club.webp", loop: "/covers/runners-club.mp4", pos: "50% 42%" },
    { slug: "jsal-rising-phoenix", title: "Rising Phoenix", who: "JSAL", poster: "/covers/jsal-rising-phoenix-16x9.webp", pos: "50% 22%" },
    { slug: "fus", title: "FUS", who: "Rhozeland", poster: "/covers/fus-16x9.webp", pos: "50% 40%" },
    // Portrait Pikachu still. The 16:9 crop is the card face, and the 4:5 tile needs the full card and thumb.
    { slug: "ebay-live", title: "eBay Live", who: "eBay", poster: "/covers/ebay-live.webp", loop: "/covers/ebay-live-16x9.mp4", pos: "50% 50%" },
    { slug: "capital-conquest", title: "Capital Conquest", who: "Capital Conquest", poster: "/covers/capital-conquest-16x9.webp", pos: "50% 40%" },
    { slug: "holy-water-cozal", title: "Holy Water", who: "Cozal", poster: "/covers/holy-water-cozal-16x9.webp", loop: "/covers/holy-water-cozal-16x9.mp4", pos: "50% 34%" },
    { slug: "we-the-ones-monee-fingaz-1cuzzmn", title: "We The Ones", who: "Fingaz", poster: "/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.webp", loop: "/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.mp4", pos: "50% 36%" },
    // Angels has its own still. The night-drive clip is Sefra, so this card stays a still.
    { slug: "angels-in-the-snow-cozal", title: "Angels in the Snow", who: "Cozal", poster: "/covers/angels-in-the-snow-cozal-16x9.webp", pos: "50% 42%" }
  ];

  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;

  function makeCard(piece, clone) {
    var card = document.createElement("a");
    card.className = "home-card";
    card.href = "/project/" + piece.slug;
    card.setAttribute("aria-label", piece.title + ", " + piece.who);
    // The second copy is only there so the loop can wrap. Hide it from keyboard and screen readers.
    if (clone) {
      card.setAttribute("aria-hidden", "true");
      card.tabIndex = -1;
    }
    card.innerHTML = '<span class="home-card-media"><img alt="" src="' + piece.poster + '"><video muted loop playsinline preload="none" hidden></video></span><span class="home-card-meta"><b>' + piece.title + "</b><i>" + piece.who + "</i></span>";
    var img = card.querySelector("img");
    var video = card.querySelector("video");
    // Native image/link drag steals the pointer, so a mouse pull barely moves the row.
    card.draggable = false;
    card.setAttribute("draggable", "false");
    img.draggable = false;
    img.setAttribute("draggable", "false");
    video.draggable = false;
    video.setAttribute("draggable", "false");
    img.style.objectPosition = piece.pos;
    if (piece.loop && !reduce) {
      video.poster = piece.poster;
      video.style.objectPosition = piece.pos;
      card.addEventListener("pointerenter", function () {
        if (!video.getAttribute("src")) video.src = piece.loop;
        video.play().then(function () { video.hidden = false; }).catch(function () {});
      });
      card.addEventListener("pointerleave", function () {
        video.pause();
        video.hidden = true;
      });
    }
    return card;
  }

  function fillSet(set, clone) {
    pieces.forEach(function (piece) { set.appendChild(makeCard(piece, clone)); });
  }

  var track = document.createElement("div");
  track.className = "home-reel-track";
  var lead = document.createElement("div");
  lead.className = "home-reel-set";
  fillSet(lead, false);
  track.appendChild(lead);
  // Reduced motion keeps one scrollable set. Motion duplicates the set so the drift can wrap without a jump.
  if (!reduce) {
    var copy = document.createElement("div");
    copy.className = "home-reel-set";
    copy.setAttribute("aria-hidden", "true");
    fillSet(copy, true);
    track.appendChild(copy);
  }
  row.innerHTML = "";
  row.appendChild(track);
  if (reduce) row.classList.add("is-static");

  // Drag, swipe, and sideways trackpad. A short tap still follows the project link.
  var drag = null;
  var hovering = false;
  var offset = 0;
  var loopWidth = 0;
  function setHoverFromPoint(event) {
    if (!event) return;
    var box = row.getBoundingClientRect();
    hovering = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  }
  function measure() {
    loopWidth = lead.getBoundingClientRect().width;
  }
  function wrap() {
    if (loopWidth <= 0) return;
    offset = ((offset % loopWidth) + loopWidth) % loopWidth;
  }
  function paint() {
    if (reduce) return;
    track.style.transform = "translate3d(" + (-offset) + "px,0,0)";
  }
  measure();
  window.addEventListener("resize", function () { measure(); wrap(); paint(); });

  row.addEventListener("dragstart", function (event) {
    // Block the browser's ghost-image drag so the pointer stays with our carousel drag.
    event.preventDefault();
  });
  row.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag = { x: event.clientX, start: reduce ? row.scrollLeft : offset, moved: false, pointerId: event.pointerId };
  });
  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    var dx = event.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (!drag.moved) return;
    // Capture after the tap threshold so a short click still lands on the card link.
    if (!drag.captured) {
      try { row.setPointerCapture(event.pointerId); drag.captured = true; } catch (err) {}
    }
    event.preventDefault();
    if (reduce) row.scrollLeft = drag.start - dx;
    else {
      offset = drag.start - dx;
      wrap();
      paint();
    }
  }
  row.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointermove", onPointerMove);
  function endDrag(event) {
    if (!drag) return;
    if (event && event.pointerId !== drag.pointerId) return;
    if (drag.moved) {
      if (event) event.preventDefault();
      row.dataset.dragged = "1";
      window.setTimeout(function () { delete row.dataset.dragged; }, 0);
    }
    if (drag.captured) {
      try { if (row.hasPointerCapture(drag.pointerId)) row.releasePointerCapture(drag.pointerId); } catch (err) {}
    }
    drag = null;
    // Capture can swallow pointerleave, so re-check whether the pointer is still over the row.
    setHoverFromPoint(event);
    // Mouse clicks leave focus on the card. Only keyboard :focus-visible should keep the drift paused.
    var active = document.activeElement;
    if (active && row.contains(active) && !(active.matches && active.matches(":focus-visible"))) active.blur();
  }
  row.addEventListener("pointerup", endDrag);
  window.addEventListener("pointerup", endDrag);
  function cancelDrag(event) {
    if (!drag) return;
    if (event && event.pointerId !== drag.pointerId) return;
    if (drag.captured) {
      try { if (row.hasPointerCapture(drag.pointerId)) row.releasePointerCapture(drag.pointerId); } catch (err) {}
    }
    drag = null;
    setHoverFromPoint(event);
  }
  row.addEventListener("pointercancel", cancelDrag);
  window.addEventListener("pointercancel", cancelDrag);
  row.addEventListener("click", function (event) {
    if (row.dataset.dragged) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  // Sideways trackpad swipes move the row. Vertical wheel stays with the page.
  row.addEventListener("wheel", function (event) {
    if (reduce) return;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    offset += event.deltaX;
    wrap();
    paint();
  }, { passive: false });

  // Slow drift. Pause while a card is hovered or keyboard-focused, and while its hover clip is playing.
  if (!reduce) {
    var onScreen = false;
    var last = performance.now();
    function keyboardFocusInRow() {
      var el = document.activeElement;
      // Mouse focus after a click or drag must not freeze the row. Tab focus uses :focus-visible.
      return !!(el && row.contains(el) && el.matches && el.matches(":focus-visible"));
    }
    row.addEventListener("pointerenter", function () { hovering = true; });
    row.addEventListener("pointerleave", function () { hovering = false; });
    if ("IntersectionObserver" in window) {
      var driftIo = new IntersectionObserver(function (entries) {
        onScreen = !!(entries[0] && entries[0].isIntersecting);
      }, { threshold: 0.2 });
      driftIo.observe(root);
    } else {
      onScreen = true;
    }
    function hoverClipPlaying() {
      // Phone autoplay is not a hover. Only a pointed-at preview should hold the row still.
      if (!hovering && !keyboardFocusInRow()) return false;
      return !!row.querySelector("video:not([hidden])");
    }
    function drift(now) {
      var dt = now - last;
      last = now;
      if (onScreen && !hovering && !keyboardFocusInRow() && !drag && !hoverClipPlaying()) {
        offset += dt * 0.028;
        wrap();
        paint();
      }
      requestAnimationFrame(drift);
    }
    requestAnimationFrame(drift);
  }

  if (coarse && !reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      var on = entries[0] && entries[0].isIntersecting;
      Array.prototype.forEach.call(row.querySelectorAll(".home-card"), function (card) {
        var video = card.querySelector("video");
        var piece = pieces.filter(function (item) { return card.getAttribute("href") === "/project/" + item.slug; })[0];
        if (!video || !piece || !piece.loop) return;
        if (on) {
          if (!video.getAttribute("src")) video.src = piece.loop;
          video.play().then(function () { video.hidden = false; }).catch(function () {});
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.35 });
    io.observe(root);
  }
})();

/* Start stage. Scroll opens the room. Choices are ready on the first screen. */
(function () {
  var stage = document.getElementById("start");
  if (!stage) return;
  var canvas = stage.querySelector("canvas");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var answers = { make: "", when: "", budget: "", amount: "", name: "", email: "" };

  function show(step) {
    Array.prototype.forEach.call(stage.querySelectorAll("[data-step]"), function (node) {
      node.hidden = node.getAttribute("data-step") !== step;
    });
  }

  stage.addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-make], button[data-when], button[data-budget]");
    if (!btn) return;
    if (btn.dataset.make) {
      answers.make = btn.dataset.make;
      show("when");
    } else if (btn.dataset.when) {
      answers.when = btn.dataset.when;
      show("budget");
    } else if (btn.dataset.budget) {
      answers.budget = btn.dataset.budget;
      answers.amount = btn.dataset.amount || "";
      show("who");
      var name = stage.querySelector('input[name="name"]');
      if (name) name.focus();
    }
  });

  var form = stage.querySelector(".home-start-form");
  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var err = form.querySelector(".home-start-error");
      answers.name = String(form.name.value || "").trim();
      answers.email = String(form.email.value || "").trim();
      if (!answers.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answers.email)) {
        if (err) { err.hidden = false; err.textContent = "Add your name and a valid email."; }
        return;
      }
      // Hand the answers to the existing Start flow. That page keeps the same save path.
      try { sessionStorage.setItem("rz-home-start", JSON.stringify(answers)); } catch (e) {}
      location.assign("/start");
    });
  }

  function progress() {
    var box = stage.getBoundingClientRect();
    var view = window.innerHeight || 1;
    var raw = 1 - Math.max(0, box.top) / view;
    var t = Math.max(0, Math.min(1, raw));
    stage.style.setProperty("--open", reduce ? "1" : t.toFixed(3));
    stage.classList.toggle("is-open", t > 0.35 || reduce);
    // Headline and tiles play once, the first time the stage is mostly on screen.
    if (t > 0.35 || reduce) stage.classList.add("is-in");
  }
  progress();
  window.addEventListener("scroll", progress, { passive: true });
  window.addEventListener("resize", progress);

  if (!canvas) return;
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  var phone = coarse || (window.innerWidth || 0) < 720;
  // A phone draws fewer pixels. Desktop stays sharper, still capped so a wide stage cannot flood the GPU.
  var dprCap = phone ? 0.5 : 1.25;
  var pixelCap = phone ? 180000 : 1100000;
  var minGap = phone ? 32 : 0;
  var lowEnd = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  function stillPaint() {
    // Still field in the same white, blue, yellow, and ink family. Used when WebGL is missing or too slow.
    var dark = document.documentElement.classList.contains("dark");
    canvas.style.display = "none";
    stage.style.background = dark
      ? "radial-gradient(120% 80% at 70% 80%, #24343c 0%, #1c2830 42%, #161314 100%)"
      : "radial-gradient(120% 80% at 30% 20%, #FBFCFD 0%, #CAE2EF 46%, #F4E8B3 100%)";
  }
  if (lowEnd || reduce) {
    // Reduced motion and very small devices keep the still field. No live draw loop.
    stillPaint();
    new MutationObserver(stillPaint).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return;
  }
  var g = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: phone ? "low-power" : "default" });
  if (!g) {
    stillPaint();
    return;
  }
  var gv = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  // Same white, blue, and yellow mesh as /work. Dark mode folds those colours into ink. No rainbow.
  // Phones use three noise layers. Desktop keeps five, which costs more per pixel.
  var octaves = phone ? 3 : 5;
  var gf = [
    "precision mediump float;",
    "uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uScroll;uniform float uOpen;uniform float uDark;",
    "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}",
    "float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<" + octaves + ";i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}",
    "void main(){",
    "vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;",
    "vec2 p=(uv-.5)*vec2(asp,1.);",
    "float t=uTime*.045+uScroll*.08;",
    // Cursor bends the field like glass, so the mesh follows the pointer without a hard spotlight.
    "vec2 m=(uMouse-.5)*vec2(asp,1.);",
    "float pull=smoothstep(.72,.0,distance(p,m));",
    "p+=normalize(p-m+0.0001)*pull*.045;",
    "vec2 q=vec2(fbm(p*.92+vec2(t,-t*.58)),fbm(p*.92+vec2(4.1,1.6)-t*.46));",
    "vec2 r=vec2(fbm(p*.92+2.85*q+vec2(1.4,8.6)+t*.26),fbm(p*.92+2.85*q.yx+vec2(7.8,2.4)-t*.21));",
    "float field=fbm(p*.70+3.15*r);",
    "float fold=fbm(p*.52+2.35*r.yx+vec2(-t*.16,t*.12));",
    "float silk=sin((p.x*1.55+p.y*1.05+r.x*2.8)*2.35+t*1.35);",
    "float band=smoothstep(.18,.74,field+silk*.12);",
    "float wash=smoothstep(.26,.78,fold+silk*.06);",
    "vec3 white=vec3(.984,.988,.992);",
    "vec3 blue=vec3(.690,.839,.918);",
    "vec3 blueSoft=vec3(.792,.886,.937);",
    "vec3 yellow=vec3(.957,.910,.702);",
    "vec3 ink=vec3(.086,.075,.078);",
    "vec3 light=white;",
    "light=mix(light,blueSoft,band*.62);",
    "light=mix(light,blue,smoothstep(.42,.90,field)*.40);",
    "light=mix(light,yellow,wash*.46);",
    "light=mix(light,blueSoft,smoothstep(.52,.92,field*.55+fold*.55)*.22);",
    "vec3 dark=ink;",
    "dark=mix(dark,vec3(.18,.28,.34),band*.72);",
    "dark=mix(dark,blue*.62,smoothstep(.36,.90,field)*.55);",
    "dark=mix(dark,yellow*.42,wash*.48);",
    "dark+=yellow*pull*(.08+.05*uOpen);",
    "vec3 col=mix(light,dark,uDark);",
    "float glass=pow(pull,1.6)*(.10+.06*uOpen);",
    "col+=mix(white,blueSoft,uDark)*glass;",
    "col+=(hash(gl_FragCoord.xy+uTime)-.5)*.028;",
    "gl_FragColor=vec4(col,1.);",
    "}"
  ].join("");
  function shader(type, src) {
    var s = g.createShader(type);
    g.shaderSource(s, src);
    g.compileShader(s);
    return s;
  }
  var prog = g.createProgram();
  g.attachShader(prog, shader(g.VERTEX_SHADER, gv));
  g.attachShader(prog, shader(g.FRAGMENT_SHADER, gf));
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) {
    stillPaint();
    return;
  }
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  var loc = g.getAttribLocation(prog, "p");
  g.enableVertexAttribArray(loc);
  g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
  var uRes = g.getUniformLocation(prog, "uRes");
  var uTime = g.getUniformLocation(prog, "uTime");
  var uMouse = g.getUniformLocation(prog, "uMouse");
  var uScroll = g.getUniformLocation(prog, "uScroll");
  var uOpen = g.getUniformLocation(prog, "uOpen");
  var uDark = g.getUniformLocation(prog, "uDark");
  var mouse = [0.72, 0.48];
  var visible = true;
  var raf = 0;
  var still = false;
  var scrolling = false;
  var scrollTimer = 0;
  var lastDraw = 0;
  var samples = 0;
  var sampleMs = 0;
  stage.addEventListener("pointermove", function (event) {
    var box = stage.getBoundingClientRect();
    mouse = [(event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height];
  });
  function draw(now) {
    if (still) return;
    var dpr = Math.min(devicePixelRatio || 1, dprCap);
    var w = Math.max(1, Math.floor(stage.clientWidth * dpr));
    var h = Math.max(1, Math.floor(stage.clientHeight * dpr));
    var pixels = w * h;
    if (pixels > pixelCap) {
      var scale = Math.sqrt(pixelCap / pixels);
      w = Math.max(1, Math.floor(w * scale));
      h = Math.max(1, Math.floor(h * scale));
    }
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    var t0 = performance.now();
    g.viewport(0, 0, canvas.width, canvas.height);
    g.uniform2f(uRes, canvas.width, canvas.height);
    g.uniform1f(uTime, now * 0.001);
    g.uniform2f(uMouse, mouse[0], mouse[1]);
    g.uniform1f(uScroll, window.scrollY * 0.00045);
    g.uniform1f(uOpen, Number(stage.style.getPropertyValue("--open") || 0));
    g.uniform1f(uDark, document.documentElement.classList.contains("dark") ? 1 : 0);
    g.drawArrays(g.TRIANGLES, 0, 3);
    // The first draws tell us if this device can keep the live mesh. Slow frames switch to the still field.
    if (samples < 6) {
      samples += 1;
      sampleMs += performance.now() - t0;
      if (samples === 6 && sampleMs / 6 > 12) {
        still = true;
        stillPaint();
      }
    }
  }
  function frame(now) {
    raf = 0;
    if (still || !visible || document.hidden || scrolling) return;
    if (minGap && now - lastDraw < minGap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastDraw = now;
    draw(now);
    if (!still) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (still) return;
    if (!raf && visible && !document.hidden && !scrolling) raf = requestAnimationFrame(frame);
  }
  if ("IntersectionObserver" in window) {
    var stageIo = new IntersectionObserver(function (entries) {
      visible = !!(entries[0] && entries[0].isIntersecting);
      if (visible) kick();
    }, { threshold: 0.05 });
    stageIo.observe(stage);
  }
  if (phone) {
    // Touch scroll already costs a frame. Hold the mesh still until the finger stops.
    window.addEventListener("scroll", function () {
      scrolling = true;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function () {
        scrolling = false;
        kick();
      }, 140);
    }, { passive: true });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) kick(); });
  window.addEventListener("resize", function () { draw(performance.now()); });
  // Theme can change after first paint. A still fallback repaints its CSS field too.
  new MutationObserver(function () {
    if (still) stillPaint();
    else draw(performance.now());
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  kick();
})();
