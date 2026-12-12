// Homepage (design system v2): flagship case studies and the recent client work marquee come from /case-studies.json.
// Facts are rendered as written there; nothing is invented here.
(function(){
  document.documentElement.classList.add('rz-home-page');
  function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  // Cover chain: YouTube maxres, then hqdefault (only where it would not be enlarged past 1.15x), then the local cover.
  function nextCover(img){
    var id = img.getAttribute('data-yt'), local = img.getAttribute('data-local'), stage = img.getAttribute('data-stage');
    if (stage === 'max' && id && img.clientWidth <= 480 * 1.15) { img.setAttribute('data-stage', 'hq'); img.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; return; }
    if (stage !== 'local' && local) { img.setAttribute('data-stage', 'local'); img.src = local; return; }
    img.setAttribute('data-stage', 'none');
    var box = img.closest('.rz-case-media'); if (box) box.classList.add('is-empty'); // palette cover shows instead of a broken image
  }
  function watchCover(img){
    function check(){ if (img.getAttribute('data-stage') !== 'local' && img.naturalWidth <= 120) nextCover(img); } // YouTube answers a 120px placeholder when a size is missing
    img.addEventListener('error', function(){ nextCover(img); });
    img.addEventListener('load', check);
    if (img.complete) { if (img.naturalWidth) check(); else nextCover(img); }
  }
  function caseCard(c, i, total){
    var media;
    if (c.youtube || c.cover) {
      var src = c.youtube ? 'https://i.ytimg.com/vi/' + encodeURIComponent(c.youtube) + '/maxresdefault.jpg' : c.cover;
      media = '<span class="rz-case-media rz-spectral"><img src="' + esc(src) + '" alt="' + esc(c.title + ' by ' + c.client) + '" loading="lazy" decoding="async" data-stage="' + (c.youtube ? 'max' : 'local') + '"'
        + (c.youtube ? ' data-yt="' + esc(c.youtube) + '"' : '') + (c.cover ? ' data-local="' + esc(c.cover) + '"' : '') + ' />'
        + (c.clip ? '<video class="rz-loop rz-case-clip" data-rz-loop="hover" muted loop playsinline preload="none" src="' + esc(c.clip) + '" tabindex="-1" aria-hidden="true" disablepictureinpicture></video>' : '') + '</span>'; // hover-to-play only where a clip is listed
    } else {
      media = '<span class="rz-case-media rz-spectral is-empty"><span class="rz-case-big">' + esc(c.title) + '</span></span>';
    }
    // The visible label follows the work itself. A podcast is never called a music video.
    var cat = window.rzWorkLabel ? window.rzWorkLabel(c) : ((c.discipline && c.discipline[0]) || '');
    return '<a class="rz-case" data-rz-kin data-rz-vt href="/project/' + encodeURIComponent(c.slug) + '"><span class="rz-case-in">'
      + media
      + '<span class="rz-case-body"><span class="rz-mono rz-case-cat">' + esc(cat) + '</span><span class="rz-case-title" data-rz-split>' + esc(c.title) + '</span><span class="rz-case-client">' + esc(c.client) + (c.year || c.released ? ' \u00b7 ' + esc(c.year || c.released) : '') + '</span></span></span></a>';
  }
  function recentPill(item){
    var m = /^(.*?)\s*\((.*)\)\s*$/.exec(String(item));
    return '<span class="rz-recent-pill rz-glass"><b>' + esc(m ? m[1] : item) + '</b>' + (m ? '<span class="rz-mono">' + esc(m[2]) + '</span>' : '') + '</span>';
  }
  function build(data){
    var cases = ((data && data.caseStudies) || []).filter(function(c){ return c && c.slug && c.title && !(window.rzIsArchiveOnly && window.rzIsArchiveOnly(c)); });
    var grid = document.getElementById('rzCases');
    if (grid) {
      // Same three categories as Discover, with a spring on the pressed pill.
      var bar = document.getElementById('rzFilters');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'rzFilters';
        bar.className = 'rz-filters';
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Work categories');
        grid.parentNode.insertBefore(bar, grid);
      }
      var active = 'all';
      var cats = [['all', 'All'], ['videos', 'Videos'], ['experiences', 'Experiences'], ['design', 'Design & Brand'], ['music', 'Music']];
      function paint(){
        var list = active === 'all' ? cases : cases.filter(function(c){ return window.rzWorkBuckets && window.rzWorkBuckets(c).indexOf(active) >= 0; });
        grid.innerHTML = list.length ? list.map(function(c, i){ return caseCard(c, i, list.length); }).join('') : '<p class="rz-mono">Nothing in this category yet.</p>';
        Array.prototype.forEach.call(grid.querySelectorAll('img[data-stage]'), watchCover);
        if (window.rzFxScan) window.rzFxScan();
        window.dispatchEvent(new Event('rz-work-painted'));
      }
      bar.innerHTML = cats.map(function(c){ return '<button type="button" data-cat="' + c[0] + '" aria-pressed="' + (c[0] === 'all') + '">' + c[1] + '</button>'; }).join('');
      bar.addEventListener('click', function(e){
        var b = e.target.closest('button'); if (!b) return;
        active = b.getAttribute('data-cat');
        Array.prototype.forEach.call(bar.querySelectorAll('button'), function(btn){ btn.setAttribute('aria-pressed', btn === b ? 'true' : 'false'); });
        paint();
      });
      paint();
    }
    var recent = document.getElementById('rzRecent'), items = (data && data.recentClientWork) || [];
    if (recent && items.length) {
      var row = items.map(recentPill).join('');
      recent.innerHTML = '<div class="rz-marquee-track"><div class="rz-marquee-set">' + row + '</div><div class="rz-marquee-set" aria-hidden="true">' + row + '</div></div>';
    }
    if (window.rzFxScan) window.rzFxScan();
  }
  // Hero carousel. Landscape loops and verified covers only. Archive-only work never goes in this list.
  // Mix: brand films, Carina's set (visual direction), a live show, and flagship covers. No holiday stills are in the repo.
  var REEL = [
    ['/videos/rz-palapa-tours.mp4', 'Palapa Tours', 'Palapa Tours', 'palapa-tours', '/covers/rz-cover-palapa-tours.jpg'],
    ['/videos/rz-saunoa.mp4', 'Saunoa', 'Saunoa', 'saunoa', '/covers/rz-cover-saunoa.jpg'],
    ['/videos/bts/lucky-charm-bts-set.mp4', 'Lucky Charm', 'Carina', 'lucky-charm-carina', '/images/bts/lucky-charm-bts-set-poster.jpg'],
    ['/videos/rz-jsal-rising-phoenix.mp4', 'Rising Phoenix', 'JSAL', 'jsal-rising-phoenix', '/covers/rz-cover-jsal-rising-phoenix.jpg'],
    ['', 'Sefra', 'Cozal', 'sefra-cozal', '/covers/rz-cover-cozal-sefra.jpg'],
    ['', 'Vibrant Media Night', 'VIBRANT', 'vibrant-media-night', '/covers/rz-cover-vibrant-media-night.jpg'],
    ['/videos/rz-toronto-blockchain-week.mp4', 'Toronto Blockchain Week', 'Web3 TO', 'toronto-blockchain-week', '/covers/rz-cover-toronto-blockchain-week.jpg'],
    ['', 'Solana Summit Canada', 'Solana', 'solana-summit-canada', '/covers/rz-cover-solana-summit-canada.jpg']
  ];
  var NAMES = ['Cozal', 'MONEE FINGAZ', 'Carina', 'Ess B', 'Ooak', 'Vampurp', 'BK Whiskey', 'Lex Carter', 'Vero Media', 'Solana Summit Canada', 'JSAL', 'Palapa Tours'];
  function names(){
    var el = document.getElementById('rzNames'); if (!el) return;
    var row = NAMES.map(function(n){ return '<span>' + esc(n) + '</span>'; }).join('');
    el.innerHTML = '<div class="rz-names-set">' + row + '</div><div class="rz-names-set" aria-hidden="true">' + row + '</div>';
  }
  // Three cards: a crisp flat center, flanking cards on a concave cylinder with depth-of-field blur.
  // The position is a spring, so rapid prev/next clicks ease from wherever the carousel already is.
  function reel(){
    var box = document.getElementById('rzReel'); if (!box) return;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var n = REEL.length, target = 0, pos = 0, vel = 0, playing = !still, dragging = false, inView = true, shown = false, named = '';
    var autoAt = 0, last = 0, raf = 0, wheelAcc = 0, fallbackKey = '';
    var chevL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6 9 12l6 6"/></svg>';
    var chevR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    var icoPause = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12"/><path d="M15 6v12"/></svg>';
    var icoPlay = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    box.classList.add('rz-cyl'); box.tabIndex = 0;
    box.innerHTML = '<div class="rz-cyl-glow" aria-hidden="true"></div><div class="rz-cyl-stage">'
      + '<canvas class="rz-cyl-gl" aria-hidden="true"></canvas><div class="rz-cyl-fallback"></div>'
      + '<a class="rz-cyl-hit" href="/project/' + REEL[0][3] + '" aria-label="Open ' + esc(REEL[0][1]) + '"></a>'
      + '<div class="rz-cyl-nav" role="group" aria-label="Featured work">'
      + '<button type="button" class="rz-cyl-btn" data-dir="-1" aria-label="Previous project">' + chevL + '</button>'
      + '<a class="rz-cyl-title" href="/project/' + REEL[0][3] + '"><span>' + esc(REEL[0][1]) + '</span></a>'
      + '<button type="button" class="rz-cyl-btn" data-dir="1" aria-label="Next project">' + chevR + '</button>'
      + '<button type="button" class="rz-cyl-pause" aria-pressed="' + (playing ? 'false' : 'true') + '" aria-label="' + (playing ? 'Pause' : 'Play') + ' slideshow">' + (playing ? icoPause : icoPlay) + '</button>'
      + '</div></div>';
    var stage = box.querySelector('.rz-cyl-stage'), canvas = box.querySelector('canvas'), fallback = box.querySelector('.rz-cyl-fallback');
    var title = box.querySelector('.rz-cyl-title'), hit = box.querySelector('.rz-cyl-hit'), pauseBtn = box.querySelector('.rz-cyl-pause'), labelGen = 0;
    var vids = REEL.map(function(c){
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', '');
      if (c[0]) { v.preload = still ? 'none' : 'metadata'; v.poster = c[4]; if (!still) v.src = c[0]; }
      return v;
    });
    function wrap(i){ return ((i % n) + n) % n; }
    function label(i){
      var c = REEL[wrap(i)];
      var next = c[1];
      title.href = '/project/' + c[3];
      hit.href = title.href;
      hit.setAttribute('aria-label', 'Open ' + c[1]);
      title.setAttribute('aria-label', c[1] + ', ' + c[2]);
      if (named === next) return;
      named = next;
      var span = title.querySelector('span');
      if (still) { span.textContent = next; return; }
      var gen = ++labelGen;
      title.classList.add('is-swap');
      window.setTimeout(function(){ if (gen !== labelGen) return; span.textContent = next; title.classList.remove('is-swap'); }, 110);
    }
    function drawFallback(){
      var center = Math.round(pos);
      fallback.innerHTML = [-1, 0, 1].map(function(off){
        var c = REEL[wrap(center + off)];
        var t = (center + off) - pos;
        return '<a class="' + (off === 0 ? 'is-center' : 'is-side') + '" href="/project/' + c[3] + '" style="--i:' + t.toFixed(3) + ';--blur:' + Math.min(Math.abs(t), 1).toFixed(3) + '"><img src="' + esc(c[4]) + '" alt="' + esc(c[1] + ': ' + c[2]) + '" /></a>';
      }).join('');
    }
    function syncMedia(){
      var center = Math.round(pos), hot = {};
      for (var k = -1; k <= 1; k++) hot[wrap(center + k)] = 1;
      vids.forEach(function(v, i){
        if (still || !REEL[i][0] || !hot[i]) { if (!v.paused) v.pause(); return; }
        var p = v.play(); if (p && p.catch) p.catch(function(){});
      });
    }
    function go(step){ target += step; autoAt = performance.now(); if (still) { pos = target; vel = 0; label(target); drawFallback(); } }
    function setPlaying(on){
      playing = on;
      pauseBtn.setAttribute('aria-pressed', on ? 'false' : 'true');
      pauseBtn.setAttribute('aria-label', (on ? 'Pause' : 'Play') + ' slideshow');
      pauseBtn.innerHTML = on ? icoPause : icoPlay;
      autoAt = performance.now();
    }
    box.addEventListener('click', function(e){
      var btn = e.target.closest('button');
      if (!btn) return;
      e.preventDefault();
      if (btn === pauseBtn) setPlaying(!playing);
      else go(Number(btn.getAttribute('data-dir')) || 0);
    });
    stage.addEventListener('click', function(e){
      if (e.target.closest('a,button')) return;
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width;
      if (x < 0.28) go(-1); else if (x > 0.72) go(1);
    });
    var ptr = null;
    stage.addEventListener('pointerdown', function(e){
      if (e.target.closest('a,button') || e.button) return;
      ptr = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragging = true;
    });
    window.addEventListener('pointerup', function(e){
      if (!ptr || e.pointerId !== ptr.id) return;
      var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
      ptr = null; dragging = false; autoAt = performance.now();
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
    });
    box.addEventListener('wheel', function(e){
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      wheelAcc += e.deltaX;
      if (Math.abs(wheelAcc) > 48) { go(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; }
    }, { passive: false });
    box.addEventListener('keydown', function(e){
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });
    label(0); drawFallback();
    if (still) return;
    var gl = null;
    try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true }); } catch (e) { gl = null; }
    var prog = null, buf = null, tex = null, posters = null, locU = null, locC = null, locS = null;
    if (gl) {
      var vs = 'attribute vec2 a; uniform vec4 u; uniform float c; uniform float s; varying vec2 v; varying float k;'
        + 'void main(){ float along = s == 0.0 ? 0.5 : (a.x * s + 1.0) * 0.5; float yScale = mix(1.0 - c * 0.34, 1.0 + c * 0.12, along);'
        + 'float pinch = s * c * 0.16 * (1.0 - a.x * s) * 0.5; vec2 p = vec2(a.x - pinch, a.y * yScale);'
        + 'gl_Position = vec4(u.xy + p * u.zw, 0.0, 1.0); v = a * 0.5 + 0.5; k = c; }';
      var fs = 'precision mediump float; uniform sampler2D t; varying vec2 v; varying float k;'
        + 'void main(){ vec2 q = abs(v - 0.5); float rad = 0.075; vec2 b = vec2(0.5 - rad); vec2 dd = q - b;'
        + 'float dist = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rad; if (dist > 0.0) discard;'
        + 'float blur = k * k * 0.016; vec4 col = texture2D(t, v);'
        + 'col += texture2D(t, v + vec2(blur, 0.0)); col += texture2D(t, v - vec2(blur, 0.0));'
        + 'col += texture2D(t, v + vec2(0.0, blur * 0.7)); col += texture2D(t, v - vec2(0.0, blur * 0.7));'
        + 'col *= 0.2; col.rgb *= mix(1.0, 0.8, k);'
        + 'float scrim = smoothstep(0.42, 0.0, v.y) * (1.0 - k); col.rgb = mix(col.rgb, col.rgb * 0.42, scrim);'
        + 'gl_FragColor = col; }';
      function sh(type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null; return s; }
      prog = gl.createProgram(); var vert = sh(gl.VERTEX_SHADER, vs), frag = sh(gl.FRAGMENT_SHADER, fs);
      if (vert && frag) {
        gl.attachShader(prog, vert); gl.attachShader(prog, frag); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
      } else prog = null;
      if (prog) {
        buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        tex = REEL.map(function(){ var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; });
        posters = REEL.map(function(c){ var img = new Image(); img.src = c[4]; return img; });
        locU = gl.getUniformLocation(prog, 'u'); locC = gl.getUniformLocation(prog, 'c'); locS = gl.getUniformLocation(prog, 's');
      }
    }
    function upload(i){
      if (!gl || !prog) return;
      var v = vids[i], img = posters[i], src = (REEL[i][0] && v.readyState >= 2) ? v : (img.complete && img.naturalWidth ? img : null);
      if (!src) return;
      gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) {}
    }
    function paintGl(){
      if (!gl || !prog) return;
      var w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      var base = Math.floor(pos), slots = [];
      for (var i = base - 1; i <= base + 2; i++) {
        var t = i - pos; if (t < -1.25 || t > 1.25) continue;
        var ad = Math.min(Math.abs(t), 1);
        slots.push({ i: wrap(i), t: t, x: t * 0.58, w: 0.44 - ad * 0.12, h: 0.8 - ad * 0.14, c: ad, s: t < -0.02 ? -1 : t > 0.02 ? 1 : 0 });
      }
      slots.sort(function(a, b){ return Math.abs(b.t) - Math.abs(a.t); });
      slots.forEach(function(s){
        upload(s.i);
        gl.uniform4f(locU, s.x, 0, s.w, s.h); gl.uniform1f(locC, s.c); gl.uniform1f(locS, s.s);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      if (!shown && ((REEL[wrap(Math.round(pos))][0] && vids[wrap(Math.round(pos))].readyState >= 2) || (posters[wrap(Math.round(pos))] && posters[wrap(Math.round(pos))].complete))) { box.classList.add('is-gl'); shown = true; }
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      if (!inView || document.hidden) return;
      var dt = Math.min(0.034, last ? (now - last) / 1000 : 0.016); last = now;
      if (playing && !dragging && Math.abs(target - pos) < 0.03 && Math.abs(vel) < 0.08 && now - autoAt > 2000) { target += 1; autoAt = now; }
      var acc = (target - pos) * 46 - vel * 14;
      vel += acc * dt; pos += vel * dt;
      if (Math.abs(target - pos) < 0.0008 && Math.abs(vel) < 0.01) { pos = target; vel = 0; }
      label(Math.round(pos));
      if (!box.classList.contains('is-gl')) { var key = Math.round(pos * 24) + ':' + Math.round(target); if (key !== fallbackKey) { fallbackKey = key; drawFallback(); } }
      syncMedia(); paintGl();
    }
    autoAt = performance.now();
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) autoAt = performance.now(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function(es){ inView = es[es.length - 1].isIntersecting; if (inView) autoAt = performance.now(); }, { threshold: .15 }).observe(box);
    raf = requestAnimationFrame(frame);
  }
  function start(){
    if (!document.querySelector('.rz-home')) return;
    names(); reel();
    var os = document.querySelector('[data-rz-rhozeos]'); if (os && window.rzRhozeosUrl) os.href = window.rzRhozeosUrl;
    fetch('/case-studies.json').then(function(r){ return r.ok ? r.json() : null; }).then(build).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
