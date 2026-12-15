// Scroll moves the word between the skyline and the boat. The number is the scroll itself, not a delayed animation.
(function () {
  var root = document.getElementById('rzDiorama');
  if (!root) return;
  var word = document.getElementById('rzWordmark');
  var cards = root.querySelectorAll('.rz-float');
  var light = document.getElementById('rzLight');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var now = [
    { href: '/project/runners-club', name: "Runner's Club", cat: 'Campaign', poster: '/covers/runners-club-16x9.webp', src: '/covers/runners-club-16x9.mp4' },
    { href: '/project/just-call-me-ess-b', name: 'Ess B', cat: 'Music', poster: '/covers/just-call-me-ess-b-16x9.webp', src: '/covers/just-call-me-ess-b-16x9.mp4' },
    { href: '/project/sefra-cozal', name: 'Sefra', cat: 'Music', poster: '/covers/sefra-cozal-16x9.webp', src: '/covers/sefra-cozal-16x9.mp4' },
    { href: '/project/jsal-rising-phoenix', name: 'JSAL', cat: 'Film', poster: '/covers/jsal-rising-phoenix-16x9.webp', src: '/covers/jsal-rising-phoenix-16x9.mp4' },
    { href: '/project/palapa-tours', name: 'Palapa Tours', cat: 'Campaign', poster: '/covers/palapa-tours-16x9.webp', src: '/covers/palapa-tours-16x9.mp4' },
    { href: '/project/we-the-ones-monee-fingaz-1cuzzmn', name: 'We The Ones', cat: 'Music', poster: '/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.webp', src: '/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.mp4' }
  ];
  var link = document.getElementById('rzNow');
  var clip = link && link.querySelector('video');
  var nameEl = document.getElementById('rzNowName');
  var catEl = document.getElementById('rzNowCat');
  var n = 0;
  function showNow(i) {
    n = (i + now.length) % now.length;
    var item = now[n];
    if (!link) return;
    link.href = item.href;
    if (nameEl) nameEl.textContent = item.name;
    if (catEl) catEl.textContent = item.cat;
    if (clip) { clip.poster = item.poster; clip.src = item.src; var p = clip.play(); if (p && p.catch) p.catch(function () {}); }
  }
  if (!reduced) setInterval(function () { showNow(n + 1); }, 7000);
  if (clip) { var p = clip.play(); if (p && p.catch) p.catch(function () {}); }

  function paint() {
    if (reduced) return;
    var total = root.offsetHeight - window.innerHeight;
    var scrolled = Math.min(Math.max(-root.getBoundingClientRect().top, 0), Math.max(total, 1));
    var t = total > 0 ? scrolled / total : 0;
    if (word) word.style.transform = 'translate3d(0,' + (t * 28) + 'vh,0) scale(' + (1 - t * 0.08) + ')';
    var fade = String(Math.max(0, 1 - t * 5));
    cards.forEach(function (card) { card.style.opacity = fade; });
    var head = document.querySelector('header.rz-hd');
    if (head) head.classList.toggle('is-on-light', root.getBoundingClientRect().bottom < 90);
  }
  paint();
  window.addEventListener('scroll', paint, { passive: true });
  window.addEventListener('resize', paint);

  // A slow colour leak over the sky only. Low power and reduced motion skip the canvas.
  var weak = navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4;
  if (reduced || weak || !light) return;
  var gl = light.getContext('webgl', { premultipliedAlpha: true, alpha: true });
  if (!gl) return;
  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform float t;uniform vec2 r;void main(){vec2 u=gl_FragCoord.xy/r;float y=smoothstep(.15,.72,u.y);vec3 a=vec3(.949,.298,.682);vec3 b=vec3(.486,.835,.941);vec3 c=vec3(.969,.553,.067);vec3 col=mix(a,b,u.x)+c*(.15+.1*sin(t+u.x*4.));gl_FragColor=vec4(col,(.22+.08*sin(t*.6))*y);}'));
  gl.linkProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  var start = performance.now();
  function frame(nowMs) {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = light.clientWidth, h = light.clientHeight;
    if (light.width !== Math.floor(w * dpr)) { light.width = Math.floor(w * dpr); light.height = Math.floor(h * dpr); }
    gl.viewport(0, 0, light.width, light.height);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(prog, 't'), (nowMs - start) / 1000);
    gl.uniform2f(gl.getUniformLocation(prog, 'r'), light.width, light.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
