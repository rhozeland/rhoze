/* Artist tiles. Carina first, Angels later. A tap opens the film on this page. */
(function () {
  var root = document.getElementById("work");
  if (!root) return;

  // Order: Carina, Cozal, Ess B, Fingaz, then Angels in the Snow. Names only.
  var pieces = [
    // pos frames the still. loopPos frames the moving clip when the face sits somewhere else.
    { name: "Carina", title: "Lucky Charm", poster: "/covers/lucky-charm-carina-16x9.webp", loop: "/videos/carina-lucky-charm.mp4", play: "/videos/carina-lucky-charm.mp4", pos: "50% 28%" },
    // 50% keeps both eyes in the close-up. A right-shifted crop cuts the left side of the face.
    { name: "Cozal", title: "Sefra", poster: "/covers/sefra-cozal-16x9.webp", loop: "/covers/sefra-cozal-16x9.mp4", play: "/covers/sefra-cozal-16x9.mp4", pos: "50% 36%", loopPos: "50% 42%" },
    { name: "Ess B", title: "Just Call Me", poster: "/covers/just-call-me-ess-b-16x9.webp", loop: "/covers/just-call-me-ess-b-16x9.mp4", play: "/covers/just-call-me-ess-b-16x9.mp4", pos: "48% 22%", loopPos: "44% 42%" },
    // Perfection has no local or Bunny film in the repo, so the tile stays a still and the player uses the official embed.
    { name: "Fingaz", title: "Perfection", poster: "/covers/perfection-monee-fingaz-1cuzzmn-16x9.webp", yt: "QBHdCtYxSLM", pos: "38% 28%" },
    { name: "Angels in the Snow", title: "Angels in the Snow", poster: "/covers/angels-in-the-snow-cozal-16x9.webp", loop: "/home/concept-b/sefra-night-drive.mp4", play: "/home/concept-b/sefra-night-drive.mp4", yt: "VgO4GVnQhhI", pos: "50% 36%", loopPos: "16% 40%" }
  ];

  var row = document.getElementById("home-tiles");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  var active = 0;

  function build() {
    row.innerHTML = "";
    pieces.forEach(function (piece, i) {
      var tile = document.createElement("button");
      tile.type = "button";
      tile.className = "home-tile";
      tile.setAttribute("aria-label", "Play " + piece.name);
      // Still first. The muted loop sits on top only when motion is allowed.
      tile.innerHTML = '<span class="home-tile-media"><img alt="" src="' + piece.poster + '"><video muted loop playsinline preload="metadata" hidden></video></span><span class="home-tile-name">' + piece.name + "</span>";
      var img = tile.querySelector("img");
      var video = tile.querySelector("video");
      // Cover keeps the frame. The focal point keeps the face inside a small tile.
      img.style.objectPosition = piece.pos;
      if (piece.loop && !reduce) {
        video.poster = piece.poster;
        video.src = piece.loop;
        // The loop can sit on a different part of the frame than the still.
        video.style.objectPosition = piece.loopPos || piece.pos;
        // Keep the still up until the loop actually paints, so a late first frame never blanks the face.
        video.addEventListener("playing", function () { video.hidden = false; });
      }
      tile.addEventListener("click", function () { openPlayer(i); });
      if (!coarse && piece.loop && !reduce) {
        tile.addEventListener("pointerenter", function () { video.play().catch(function () {}); });
        tile.addEventListener("pointerleave", function () { video.pause(); });
      }
      row.appendChild(tile);
    });
    if (coarse && !reduce) playVisible();
  }

  function playVisible() {
    // Phones have no hover, so the loops run while the row is on screen.
    // Videos start hidden, so play first. The playing event then unhides the clip.
    Array.prototype.forEach.call(row.querySelectorAll("video"), function (video) {
      if (!video.getAttribute("src")) return;
      video.play().catch(function () {});
    });
  }

  var player = document.getElementById("home-player");
  function openPlayer(i) {
    active = i;
    var piece = pieces[active];
    if (!piece || !player) return;
    var video = player.querySelector("video");
    var frame = player.querySelector("iframe");
    player.querySelector("[data-player-title]").textContent = piece.name;
    if (piece.play) {
      frame.hidden = true;
      frame.removeAttribute("src");
      video.hidden = false;
      video.src = piece.play;
      video.play().catch(function () {});
    } else if (piece.yt) {
      video.pause();
      video.hidden = true;
      video.removeAttribute("src");
      frame.hidden = false;
      // The official film plays here. The page never sends the visitor out to YouTube.
      frame.src = "https://www.youtube-nocookie.com/embed/" + piece.yt + "?autoplay=1&rel=0&playsinline=1";
    }
    // Lift the player onto the body so the fixed overlay covers the navbar too.
    if (player.parentElement !== document.body) document.body.appendChild(player);
    player.hidden = false;
  }
  function closePlayer() {
    if (!player) return;
    player.hidden = true;
    player.querySelector("video").pause();
    player.querySelector("iframe").removeAttribute("src");
  }
  Array.prototype.forEach.call(player.querySelectorAll("[data-close]"), function (btn) {
    btn.addEventListener("click", closePlayer);
  });
  player.addEventListener("click", function (e) { if (e.target === player) closePlayer(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && player && !player.hidden) closePlayer();
  });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      var on = entries[0] && entries[0].isIntersecting;
      Array.prototype.forEach.call(row.querySelectorAll("video"), function (video) {
        if (!video.getAttribute("src")) return;
        if (on && coarse && !reduce) video.play().catch(function () {});
        else if (!on) video.pause();
      });
    }, { threshold: 0.2 });
    io.observe(root);
  }

  build();

  /* Start band. Ink, white and the logo yellow only, moving with cursor and scroll. */
  var start = document.getElementById("start");
  var grad = start && start.querySelector("canvas");
  if (grad) {
    var g = !reduce && grad.getContext("webgl", { alpha: false });
    var dark = document.documentElement.classList.contains("dark");
    if (!g) {
      grad.style.background = dark ? "#221E1F" : "#F7F1C8";
    } else {
      var gv = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
      var gf = "precision mediump float;uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uScroll;uniform float uDark;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 m=uMouse;float d=distance(uv,m);float wave=sin((uv.x*3.2+uv.y*1.6+uTime*.25+uScroll*.8))*0.5+0.5;float glow=smoothstep(.55,.0,d);vec3 ink=vec3(.137,.122,.125);vec3 paper=vec3(.98,.98,.97);vec3 gold=vec3(.98,.906,.016);vec3 base=mix(paper,ink,uDark);vec3 col=mix(base,gold,.18+.22*wave+.28*glow);col+=(hash(gl_FragCoord.xy)-.5)*.04;gl_FragColor=vec4(col,1.);}";
      function sh2(type, src) { var s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; }
      var prog2 = g.createProgram();
      g.attachShader(prog2, sh2(g.VERTEX_SHADER, gv));
      g.attachShader(prog2, sh2(g.FRAGMENT_SHADER, gf));
      g.linkProgram(prog2);
      g.useProgram(prog2);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      var loc2 = g.getAttribLocation(prog2, "p");
      g.enableVertexAttribArray(loc2);
      g.vertexAttribPointer(loc2, 2, g.FLOAT, false, 0, 0);
      var mouse = [0.7, 0.5];
      start.addEventListener("pointermove", function (e) {
        var box = start.getBoundingClientRect();
        mouse = [(e.clientX - box.left) / box.width, 1 - (e.clientY - box.top) / box.height];
      });
      function frame(now) {
        var dpr = Math.min(devicePixelRatio || 1, 1.25);
        grad.width = Math.floor(start.clientWidth * dpr);
        grad.height = Math.floor(start.clientHeight * dpr);
        g.viewport(0, 0, grad.width, grad.height);
        g.uniform2f(g.getUniformLocation(prog2, "uRes"), grad.width, grad.height);
        g.uniform1f(g.getUniformLocation(prog2, "uTime"), now * 0.001);
        g.uniform2f(g.getUniformLocation(prog2, "uMouse"), mouse[0], mouse[1]);
        g.uniform1f(g.getUniformLocation(prog2, "uScroll"), window.scrollY * 0.0004);
        g.uniform1f(g.getUniformLocation(prog2, "uDark"), document.documentElement.classList.contains("dark") ? 1 : 0);
        g.drawArrays(g.TRIANGLES, 0, 3);
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
  }
})();
