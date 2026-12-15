// The word sits in the sky and slides down behind the tower as you scroll. The number is the scroll itself.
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
    // At rest the word stays put, fully readable. Scroll slides it left and down, behind the tower.
    if (word) word.style.transform = 'translate3d(' + (-t * 24) + 'vw,' + (t * 38) + 'vh,0)';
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
  var gl = light.getContext('webgl', { premultipliedAlpha: false, alpha: true });
  if (!gl) return;
  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  // Brand Guide 2025 colours, slow and faint, and only in the sky (the top of the frame).
  // Separate bands, so the five colours stay colours instead of averaging to grey.
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform float t;uniform vec2 r;void main(){vec2 u=gl_FragCoord.xy/r;float sky=smoothstep(.08,.7,u.y);float w=t*.18;vec3 pink=vec3(.949,.298,.682);vec3 aqua=vec3(.486,.835,.941);vec3 orange=vec3(.969,.553,.067);vec3 mint=vec3(.439,.804,.663);vec3 yellow=vec3(.980,.906,.016);float x=u.x*6.283+w;vec3 col=mix(pink,aqua,smoothstep(-.2,.8,sin(x)));col=mix(col,orange,smoothstep(.35,1.,sin(x*0.7+2.)));col=mix(col,mint,smoothstep(.45,1.,sin(x*1.3+4.)));col=mix(col,yellow,smoothstep(.55,1.,sin(x*1.8+1.)));gl_FragColor=vec4(col,.32*sky);}'));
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
