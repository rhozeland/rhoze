/* Portfolio browser. Drag or tap through the strongest pieces. Films play on this page. */
(function () {
  var root = document.getElementById("work");
  if (!root) return;

  var pieces = [
    { cat: "film", title: "Angels in the Snow", who: "Cozal", href: "/project/angels-in-the-snow-cozal", poster: "/covers/angels-in-the-snow-cozal-16x9.webp", play: "/home/concept-b/sefra-night-drive.mp4", yt: "VgO4GVnQhhI", fit: "cover", pos: "50% 40%" },
    { cat: "film", title: "Perfection", who: "MONEE FINGAZ and 1CUZZMN", href: "/project/perfection-monee-fingaz-1cuzzmn", poster: "/covers/perfection-monee-fingaz-1cuzzmn-16x9.webp", yt: "QBHdCtYxSLM", fit: "cover", pos: "42% 40%" },
    { cat: "film", title: "Just Call Me", who: "Ess B", href: "/project/just-call-me-ess-b", poster: "/home/concept-b/just-call-me.webp", play: "/home/concept-b/just-call-me.mp4", fit: "cover", pos: "48% 36%" },
    { cat: "campaign", title: "Rising Phoenix", who: "JSAL", href: "/project/jsal-rising-phoenix", poster: "/home/concept-b/rising-phoenix.webp", fit: "cover", pos: "42% 36%" },
    { cat: "campaign", title: "Runner's Club", who: "Runner's Club", href: "/project/runners-club", poster: "/home/final/runners-club.webp", play: "/home/final/runners-club.mp4", fit: "cover", pos: "62% 42%" },
    { cat: "podcast", title: "The Rhoze Podcast", who: "Michael and guests", href: "/about.html#podcast", poster: "/podcast/frames/ep01-studio.webp", fit: "contain", pos: "50% 50%" },
    { cat: "merch", title: "Solstalgia Mall", who: "Worlds and objects", href: "/project/solstalgia-mall", poster: "/covers/solstalgia-mall-16x9.webp", play: "/covers/solstalgia-mall-16x9.mp4", fit: "cover", pos: "50% 50%" }
  ];

  var cats = [
    { id: "film", label: "Film", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>' },
    { id: "campaign", label: "Campaign", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l6 4V6L7 10H4z"/><path d="M16 9.5a4 4 0 0 1 0 5"/></svg>' },
    { id: "podcast", label: "Podcast", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/></svg>' },
    { id: "merch", label: "Merch", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/></svg>' }
  ];

  var catBar = root.querySelector(".home-cats");
  var stage = root.querySelector(".home-stage");
  var canvas = stage.querySelector("canvas");
  var copyTitle = stage.querySelector("h3");
  var copyWho = stage.querySelector("p");
  var thumbs = root.querySelector(".home-thumbs");
  var playBtn = stage.querySelector(".home-play");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var activeCat = "film";
  var index = 0;
  var list = [];

  cats.forEach(function (cat) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "home-cat";
    btn.setAttribute("aria-pressed", cat.id === activeCat ? "true" : "false");
    btn.innerHTML = cat.icon + cat.label;
    btn.addEventListener("click", function () {
      activeCat = cat.id;
      index = 0;
      paintCats();
      build();
    });
    catBar.appendChild(btn);
  });

  function paintCats() {
    Array.prototype.forEach.call(catBar.children, function (btn, i) {
      btn.setAttribute("aria-pressed", cats[i].id === activeCat ? "true" : "false");
    });
  }

  function current() { return list[index]; }

  function build() {
    list = pieces.filter(function (p) { return p.cat === activeCat; });
    thumbs.innerHTML = "";
    list.forEach(function (piece, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "home-thumb";
      b.innerHTML = '<img alt="" src="' + piece.poster + '"><span>' + piece.title + "</span>";
      b.querySelector("img").style.objectPosition = piece.pos;
      b.addEventListener("click", function () { go(i); });
      thumbs.appendChild(b);
    });
    show(index, index, 1);
  }

  function paintMeta() {
    var piece = current();
    if (!piece) return;
    copyTitle.textContent = piece.title;
    copyWho.textContent = piece.who;
    stage.classList.toggle("is-contain", piece.fit === "contain");
    playBtn.hidden = !(piece.play || piece.yt);
    Array.prototype.forEach.call(thumbs.children, function (btn, i) {
      btn.setAttribute("aria-current", i === index ? "true" : "false");
    });
  }

  var gl = !reduce && canvas.getContext("webgl", { premultipliedAlpha: false });
  var textures = {};
  var images = {};
  function imageOf(src, cb) {
    if (images[src] && images[src].complete) return cb(images[src]);
    var im = images[src] || new Image();
    images[src] = im;
    im.onload = function () { cb(im); };
    im.src = src;
  }

  if (gl) {
    var vert = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}";
    var frag = "precision mediump float;uniform sampler2D A,B;uniform float u;uniform vec2 uRes;uniform vec2 uPos;varying vec2 v;float n(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}void main(){float w=n(floor(v*26.));vec2 d=(w-.5)*vec2(.07,.035)*sin(u*3.1416);vec2 uv=v;vec4 a=texture2D(A,uv+d*u);vec4 b=texture2D(B,uv-d*(1.-u));float m=smoothstep(u-.2,u+.2,w*.5+v.x*.5);vec3 col=mix(a.rgb,b.rgb,m);col+=(n(gl_FragCoord.xy)-.5)*.035;gl_FragColor=vec4(col,1.);}";
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    function texOf(im) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      return t;
    }
    function draw(fromSrc, toSrc, u) {
      imageOf(fromSrc, function (a) {
        imageOf(toSrc, function (b) {
          if (!textures[fromSrc]) textures[fromSrc] = texOf(a);
          if (!textures[toSrc]) textures[toSrc] = texOf(b);
          var dpr = Math.min(devicePixelRatio || 1, 1.5);
          canvas.width = Math.floor(stage.clientWidth * dpr);
          canvas.height = Math.floor(stage.clientHeight * dpr);
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.useProgram(prog);
          var loc = gl.getAttribLocation(prog, "p");
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textures[fromSrc]);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textures[toSrc]);
          gl.uniform1i(gl.getUniformLocation(prog, "A"), 0);
          gl.uniform1i(gl.getUniformLocation(prog, "B"), 1);
          gl.uniform1f(gl.getUniformLocation(prog, "u"), u);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      });
    }
    function show(from, to, u) {
      index = to;
      paintMeta();
      var a = list[from] || list[0];
      var b = list[to] || list[0];
      if (!a || !b) return;
      draw(a.poster, b.poster, u);
    }
    function go(to) {
      var from = index;
      var next = (to + list.length) % list.length;
      var t0 = performance.now();
      function step(now) {
        var u = Math.min(1, (now - t0) / 780);
        show(from, next, u);
        if (u < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    window.homeWorkGo = go;
  } else {
    canvas.remove();
    var still = document.createElement("img");
    still.alt = "";
    stage.insertBefore(still, stage.querySelector(".home-stage-copy"));
    function show(from, to) {
      index = (to + list.length) % list.length;
      var piece = current();
      still.src = piece.poster;
      still.style.objectPosition = piece.pos;
      paintMeta();
    }
    function go(to) { show(index, to); }
    window.homeWorkGo = go;
  }

  stage.querySelector("[data-prev]").addEventListener("click", function () { window.homeWorkGo(index - 1); });
  stage.querySelector("[data-next]").addEventListener("click", function () { window.homeWorkGo(index + 1); });
  var drag = null;
  stage.addEventListener("pointerdown", function (e) { drag = e.clientX; });
  stage.addEventListener("pointerup", function (e) {
    if (drag == null) return;
    var dx = e.clientX - drag; drag = null;
    if (Math.abs(dx) > 40) window.homeWorkGo(index + (dx < 0 ? 1 : -1));
  });

  var player = document.getElementById("home-player");
  function openPlayer() {
    var piece = current();
    if (!piece || !player) return;
    var video = player.querySelector("video");
    var frame = player.querySelector("iframe");
    player.querySelector("[data-player-title]").textContent = piece.title;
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
    player.hidden = false;
  }
  function closePlayer() {
    if (!player) return;
    player.hidden = true;
    player.querySelector("video").pause();
    player.querySelector("iframe").removeAttribute("src");
  }
  playBtn.addEventListener("click", openPlayer);
  player.querySelector("[data-close]").addEventListener("click", closePlayer);
  player.addEventListener("click", function (e) { if (e.target === player) closePlayer(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePlayer(); });

  build();
  window.addEventListener("resize", function () { if (list.length) show(index, index, 1); });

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
