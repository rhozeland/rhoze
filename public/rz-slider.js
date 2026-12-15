// Full-width slides crossfade through a liquid displacement. A 16:10 grid sits underneath.
(function () {
  var box = document.getElementById('rzSlider');
  var grid = document.getElementById('rzWorkGrid');
  if (!box) return;
  var slides = [
    { slug: 'runners-club', name: "Runner's Club", cat: 'Campaign', poster: '/covers/runners-club-16x9.webp', src: '/covers/runners-club-16x9.mp4', play: '/covers/runners-club-16x9.mp4', ratio: 16 / 9 },
    { slug: 'just-call-me-ess-b', name: 'Ess B', cat: 'Music', poster: '/covers/just-call-me-ess-b-16x9.webp', src: '/covers/just-call-me-ess-b-16x9.mp4', play: '/covers/just-call-me-ess-b-16x9.mp4', ratio: 16 / 9 },
    { slug: 'sefra-cozal', name: 'Sefra', cat: 'Music', poster: '/covers/sefra-cozal-16x9.webp', src: '/covers/sefra-cozal-16x9.mp4', play: '/covers/sefra-cozal-16x9.mp4', ratio: 16 / 9 },
    { slug: 'jsal-rising-phoenix', name: 'JSAL', cat: 'Film', poster: '/covers/jsal-rising-phoenix-16x9.webp', src: '/covers/jsal-rising-phoenix-16x9.mp4', play: '/hero/jsal.mp4', ratio: 9 / 16 },
    { slug: 'palapa-tours', name: 'Palapa Tours', cat: 'Campaign', poster: '/covers/palapa-tours-16x9.webp', src: '/covers/palapa-tours-16x9.mp4', play: '/covers/palapa-tours-16x9.mp4', ratio: 16 / 9 },
    { slug: 'we-the-ones-monee-fingaz-1cuzzmn', name: 'We The Ones', cat: 'Music', poster: '/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.webp', src: '/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.mp4', play: '/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.mp4', ratio: 16 / 9 }
  ];
  var canvas = document.createElement('canvas');
  box.appendChild(canvas);
  var ui = document.createElement('div');
  ui.className = 'rz-slider-ui';
  ui.innerHTML = '<div><p class="rz-slider-name"></p><p class="rz-slider-meta"></p></div><div class="rz-slider-bars"></div>';
  box.appendChild(ui);
  var nameEl = ui.querySelector('.rz-slider-name');
  var metaEl = ui.querySelector('.rz-slider-meta');
  var bars = ui.querySelector('.rz-slider-bars');
  slides.forEach(function (_, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<i></i>';
    b.setAttribute('aria-label', 'Show slide ' + (i + 1));
    b.addEventListener('click', function () { go(i); });
    bars.appendChild(b);
  });
  var index = 0;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gl = !reduced && canvas.getContext('webgl', { premultipliedAlpha: false });
  var imgs = slides.map(function (s) { var im = new Image(); im.src = s.poster; return im; });
  function label() {
    var s = slides[index];
    nameEl.textContent = s.name;
    metaEl.textContent = s.cat;
    Array.prototype.forEach.call(bars.children, function (b, i) { b.toggleAttribute('aria-current', i === index); });
  }
  function go(i) { index = (i + slides.length) % slides.length; label(); draw(index, index, 1); }

  if (!gl) {
    canvas.remove();
    var fallback = document.createElement('img');
    fallback.alt = '';
    fallback.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
    box.insertBefore(fallback, ui);
    function show(i) { index = (i + slides.length) % slides.length; fallback.src = slides[index].poster; label(); }
    show(0);
    go = show;
    box.addEventListener('click', function (e) { if (e.target.closest('button,a')) return; openPlayer(slides[index]); });
  } else {
    var vert = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
    var frag = 'precision mediump float;uniform sampler2D A,B;uniform float u;varying vec2 v;float n(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}void main(){float w=n(floor(v*28.));vec2 d=(w-.5)*vec2(.08,.04)*sin(u*3.14);vec4 a=texture2D(A,v+d*u);vec4 b=texture2D(B,v-d*(1.-u));float m=smoothstep(u-.18,u+.18,w*.55+v.x*.45);gl_FragColor=mix(a,b,m);}';
    function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }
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
    var textures = [];
    function ready(i, cb) {
      var im = imgs[i];
      if (im.complete && im.naturalWidth) cb(im);
      else im.onload = function () { cb(im); };
    }
    function draw(from, to, u) {
      ready(from, function () {
        ready(to, function () {
          if (!textures[from]) textures[from] = texOf(imgs[from]);
          if (!textures[to]) textures[to] = texOf(imgs[to]);
          var dpr = Math.min(devicePixelRatio || 1, 1.5);
          canvas.width = Math.floor(box.clientWidth * dpr);
          canvas.height = Math.floor(box.clientHeight * dpr);
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.useProgram(prog);
          var loc = gl.getAttribLocation(prog, 'p');
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textures[from]);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textures[to]);
          gl.uniform1i(gl.getUniformLocation(prog, 'A'), 0);
          gl.uniform1i(gl.getUniformLocation(prog, 'B'), 1);
          gl.uniform1f(gl.getUniformLocation(prog, 'u'), u);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      });
    }
    function animate(to) {
      var from = index;
      index = (to + slides.length) % slides.length;
      label();
      var t0 = performance.now();
      function step(now) {
        var u = Math.min(1, (now - t0) / 900);
        draw(from, index, u);
        if (u < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    go = animate;
    label();
    draw(0, 0, 1);
    var drag = null;
    box.addEventListener('pointerdown', function (e) { drag = e.clientX; });
    box.addEventListener('pointerup', function (e) {
      if (drag == null) return;
      var dx = e.clientX - drag; drag = null;
      if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
      else if (Math.abs(dx) < 8 && !e.target.closest('button')) openPlayer(slides[index]);
    });
  }
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
  });
  box.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) < 20 && Math.abs(e.deltaY) < 20) return;
    e.preventDefault();
    go(index + ((e.deltaX || e.deltaY) > 0 ? 1 : -1));
  }, { passive: false });

  var light;
  function openPlayer(item) {
    if (!light) {
      light = document.createElement('div');
      light.className = 'rz-light';
      light.innerHTML = '<img class="rz-light-blur" alt="" /><figure><video playsinline controls></video></figure><button type="button">Close</button>';
      document.body.appendChild(light);
      light.querySelector('button').onclick = close;
      light.addEventListener('click', function (e) { if (e.target === light) close(); });
    }
    var video = light.querySelector('video');
    light.classList.toggle('is-tall', item.ratio < 1);
    light.querySelector('.rz-light-blur').src = item.poster;
    // A wide poster inside the tall film would letterbox. The 9:16 file paints its own frame.
    video.poster = item.ratio < 1 ? '' : item.poster;
    video.src = item.play;
    video.style.aspectRatio = item.ratio;
    light.hidden = false;
    document.addEventListener('keydown', onKey);
  }
  function close() { if (!light) return; light.hidden = true; light.querySelector('video').pause(); document.removeEventListener('keydown', onKey); }
  function onKey(e) {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') openPlayer(slides[(index + 1) % slides.length]);
    if (e.key === 'ArrowLeft') openPlayer(slides[(index - 1 + slides.length) % slides.length]);
  }
  var touchX = 0;
  document.addEventListener('touchstart', function (e) { if (light && !light.hidden) touchX = e.changedTouches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!light || light.hidden) return;
    var dx = e.changedTouches[0].clientX - touchX;
    if (dx > 50) close();
  }, { passive: true });

  if (!grid) return;
  fetch('/covers.json').then(function (r) { return r.json(); }).then(function (covers) {
    var ban = /indol|ooak|annabelle|saunoa|emc|true-north/;
    Object.keys(covers).forEach(function (slug) {
      var c = covers[slug];
      if (!c || c.weak || ban.test(slug) || !c.poster) return;
      var a = document.createElement('a');
      a.href = '/project/' + slug;
      a.innerHTML = '<img alt="" loading="lazy" decoding="async" src="' + c.poster + '"><span>' + slug.replace(/-/g, ' ') + '</span>';
      grid.appendChild(a);
    });
  }).catch(function () {});
})();
