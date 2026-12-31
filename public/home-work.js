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
    { slug: "ebay-live", title: "eBay Live", who: "eBay", poster: "/covers/ebay-live-16x9.webp", loop: "/covers/ebay-live-16x9.mp4", pos: "50% 38%" },
    { slug: "capital-conquest", title: "Capital Conquest", who: "Capital Conquest", poster: "/covers/capital-conquest-16x9.webp", pos: "50% 40%" },
    { slug: "holy-water-cozal", title: "Holy Water", who: "Cozal", poster: "/covers/holy-water-cozal-16x9.webp", loop: "/covers/holy-water-cozal-16x9.mp4", pos: "50% 34%" },
    { slug: "we-the-ones-monee-fingaz-1cuzzmn", title: "We The Ones", who: "Fingaz", poster: "/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.webp", loop: "/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.mp4", pos: "50% 36%" },
    // Angels has its own still. The night-drive clip is Sefra, so this card stays a still.
    { slug: "angels-in-the-snow-cozal", title: "Angels in the Snow", who: "Cozal", poster: "/covers/angels-in-the-snow-cozal-16x9.webp", pos: "50% 42%" }
  ];

  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;

  function build() {
    row.innerHTML = "";
    pieces.forEach(function (piece) {
      var card = document.createElement("a");
      card.className = "home-card";
      card.href = "/project/" + piece.slug;
      card.setAttribute("aria-label", piece.title + ", " + piece.who);
      card.innerHTML = '<span class="home-card-media"><img alt="" src="' + piece.poster + '"><video muted loop playsinline preload="none" hidden></video></span><span class="home-card-meta"><b>' + piece.title + "</b><i>" + piece.who + "</i></span>";
      var img = card.querySelector("img");
      var video = card.querySelector("video");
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
      row.appendChild(card);
    });
  }

  // Drag and swipe. A short tap still follows the project link.
  var drag = null;
  row.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag = { x: event.clientX, left: row.scrollLeft, moved: false };
  });
  row.addEventListener("pointermove", function (event) {
    if (!drag) return;
    var dx = event.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (drag.moved) row.scrollLeft = drag.left - dx;
  });
  function endDrag(event) {
    if (!drag) return;
    if (drag.moved) {
      event.preventDefault();
      row.dataset.dragged = "1";
      window.setTimeout(function () { delete row.dataset.dragged; }, 0);
    }
    drag = null;
  }
  row.addEventListener("pointerup", endDrag);
  row.addEventListener("pointercancel", function () { drag = null; });
  row.addEventListener("click", function (event) {
    if (row.dataset.dragged) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  // Slow drift, same idea as the August featured row. Hold at the Work heading until the row is on screen.
  if (!reduce) {
    var paused = true;
    var last = performance.now();
    row.scrollLeft = 0;
    row.addEventListener("pointerenter", function () { paused = true; });
    row.addEventListener("pointerleave", function () { paused = false; });
    row.addEventListener("focusin", function () { paused = true; });
    row.addEventListener("touchstart", function () { paused = true; }, { passive: true });
    if ("IntersectionObserver" in window) {
      var driftIo = new IntersectionObserver(function (entries) {
        var on = entries[0] && entries[0].isIntersecting;
        if (on && row.scrollLeft < 2) row.scrollLeft = 0;
        paused = !on;
      }, { threshold: 0.35 });
      driftIo.observe(root);
    } else {
      paused = false;
    }
    function drift(now) {
      var dt = now - last;
      last = now;
      if (!paused && !drag) row.scrollLeft += dt * 0.028;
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

  build();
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
  var g = !reduce && canvas.getContext("webgl", { alpha: false });
  if (!g) {
    // Both themes stay on the ink ground when the shader cannot run.
    canvas.style.background = "#161314";
    return;
  }
  var gv = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  // Ink ground in both themes. One soft yellow bloom rises from the bottom, a second follows the pointer, and grain keeps the field from looking flat.
  var gf = "precision mediump float;uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uScroll;uniform float uOpen;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}void main(){vec2 uv=gl_FragCoord.xy/uRes;float rise=smoothstep(1.05,.12,uv.y+sin(uTime*.12+uScroll)*.04);float d=distance(uv,uMouse);float glow=smoothstep(.58,.0,d);vec3 ink=vec3(.086,.075,.078);vec3 gold=vec3(.98,.906,.016);vec3 col=ink;col+=gold*rise*(.22+.16*uOpen);col+=gold*glow*(.28+.14*uOpen);col+=(hash(gl_FragCoord.xy+uTime)-.5)*.06;gl_FragColor=vec4(col,1.);}";
  function shader(type, src) { var s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; }
  var prog = g.createProgram();
  g.attachShader(prog, shader(g.VERTEX_SHADER, gv));
  g.attachShader(prog, shader(g.FRAGMENT_SHADER, gf));
  g.linkProgram(prog);
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  var loc = g.getAttribLocation(prog, "p");
  g.enableVertexAttribArray(loc);
  g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
  var mouse = [0.72, 0.48];
  stage.addEventListener("pointermove", function (event) {
    var box = stage.getBoundingClientRect();
    mouse = [(event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height];
  });
  function frame(now) {
    var dpr = Math.min(devicePixelRatio || 1, 1.25);
    canvas.width = Math.floor(stage.clientWidth * dpr);
    canvas.height = Math.floor(stage.clientHeight * dpr);
    g.viewport(0, 0, canvas.width, canvas.height);
    g.uniform2f(g.getUniformLocation(prog, "uRes"), canvas.width, canvas.height);
    g.uniform1f(g.getUniformLocation(prog, "uTime"), now * 0.001);
    g.uniform2f(g.getUniformLocation(prog, "uMouse"), mouse[0], mouse[1]);
    g.uniform1f(g.getUniformLocation(prog, "uScroll"), window.scrollY * 0.00045);
    g.uniform1f(g.getUniformLocation(prog, "uOpen"), Number(stage.style.getPropertyValue("--open") || 0));
    g.drawArrays(g.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
