// Homepage (design system v2): flagship case studies and the recent client work marquee come from /case-studies.json.
// Facts are rendered as written there; nothing is invented here.
(function(){
  document.documentElement.classList.add('rz-home-page');
  function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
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
    var palette = String(c.palette && c.palette.name || 'Prism'), stops = (c.palette && c.palette.stops) || [];
    var style = ' data-palette="' + esc(palette.toLowerCase()) + '"'; // soft brand blends live in rz-tokens-v2.css
    var media;
    if (c.youtube || c.cover) {
      var src = c.youtube ? 'https://i.ytimg.com/vi/' + encodeURIComponent(c.youtube) + '/maxresdefault.jpg' : c.cover;
      media = '<span class="rz-case-media rz-spectral"><img src="' + esc(src) + '" alt="' + esc(c.title + ' by ' + c.client) + '" loading="lazy" decoding="async" data-stage="' + (c.youtube ? 'max' : 'local') + '"'
        + (c.youtube ? ' data-yt="' + esc(c.youtube) + '"' : '') + (c.cover ? ' data-local="' + esc(c.cover) + '"' : '') + ' />'
        + (c.clip ? '<video class="rz-loop rz-case-clip" data-rz-loop="hover" muted loop playsinline preload="none" src="' + esc(c.clip) + '" tabindex="-1" aria-hidden="true" disablepictureinpicture></video>' : '') + '</span>'; // hover-to-play only where a clip is listed
    } else {
      media = '<span class="rz-case-media rz-spectral is-empty"><span class="rz-case-big">' + esc(c.title) + '</span></span>';
    }
    var chips = (c.discipline || []).map(function(d){ return '<span>' + esc(d) + '</span>'; }).join('');
    return '<a class="rz-case rz-spectral" data-rz-kin data-rz-vt href="/project/' + encodeURIComponent(c.slug) + '"' + style + '><span class="rz-case-in">'
      + media
      + '<span class="rz-case-tags"><span class="rz-mono">' + esc(palette) + '</span><span class="rz-mono">' + pad(i + 1) + '/' + pad(total) + '</span></span>'
      + '<span class="rz-case-body"><span class="rz-case-title" data-rz-split>' + esc(c.title) + '</span><span class="rz-case-client">' + esc(c.client) + (c.released ? ' \u00b7 ' + esc(c.released) : '') + '</span>'
      + '<span class="rz-chips">' + chips + '</span></span></span></a>';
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
      var cats = [['all', 'All'], ['commercial', 'Commercials'], ['music', 'Music Videos'], ['event', 'Events & Experiences']];
      function paint(){
        var list = active === 'all' ? cases : cases.filter(function(c){ return c.category === active; });
        grid.innerHTML = list.length ? list.map(function(c, i){ return caseCard(c, i, list.length); }).join('') : '<p class="rz-mono">Nothing in this category yet.</p>';
        Array.prototype.forEach.call(grid.querySelectorAll('img[data-stage]'), watchCover);
        if (window.rzFxScan) window.rzFxScan();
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
  // Hero carousel. Flagship 1080p loops and verified covers only. Archive-only work never goes in this list.
  var REEL = [
    ['/videos/rz-jsal-rising-phoenix.mp4', 'Rising Phoenix', 'JSAL', 'jsal-rising-phoenix', '/covers/rz-cover-jsal-rising-phoenix.jpg'],
    ['/videos/rz-vero-media-vol003.mp4', 'Vero Media Vol 003', 'Vero Media', 'vero-media-vol003', '/covers/rz-cover-vero-media-vol003.jpg'],
    ['/videos/rz-saunoa.mp4', 'Saunoa', 'Saunoa', 'saunoa', '/covers/rz-cover-saunoa.jpg'],
    ['/videos/rz-palapa-tours.mp4', 'Palapa Tours', 'Palapa Tours', 'palapa-tours', '/covers/rz-cover-palapa-tours.jpg'],
    ['/videos/rz-toronto-blockchain-week.mp4', 'Toronto Blockchain Week', 'Web3 TO', 'toronto-blockchain-week', '/covers/rz-cover-toronto-blockchain-week.jpg']
  ];
  var NAMES = ['Cozal', 'MONEE FINGAZ', 'Carina', 'Ess B', 'Ooak', 'Vampurp', 'BK Whiskey', 'Lex Carter', 'Vero Media', 'Solana Summit Canada', 'JSAL', 'Palapa Tours'];
  function names(){
    var el = document.getElementById('rzNames'); if (!el) return;
    var row = NAMES.map(function(n){ return '<span>' + esc(n) + '</span>'; }).join('');
    el.innerHTML = '<div class="rz-names-set">' + row + '</div><div class="rz-names-set" aria-hidden="true">' + row + '</div>';
  }
  // Three cards: a flat sharp center and two curved, slightly blurred sides. WebGL when it works, CSS when it does not.
  function reel(){
    var box = document.getElementById('rzReel'); if (!box) return;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var idx = 0, n = REEL.length;
    box.classList.add('rz-cyl');
    box.innerHTML = '<div class="rz-cyl-stage"><canvas class="rz-cyl-gl" aria-hidden="true"></canvas><div class="rz-cyl-fallback"></div><a class="rz-cyl-pill" href="/project/' + REEL[0][3] + '">' + esc(REEL[0][1]) + '</a></div>';
    var stage = box.querySelector('.rz-cyl-stage'), canvas = box.querySelector('canvas'), fallback = box.querySelector('.rz-cyl-fallback'), pill = box.querySelector('.rz-cyl-pill');
    var vids = REEL.map(function(c){
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = still ? 'none' : 'auto'; v.src = c[0]; v.poster = c[4];
      return v;
    });
    function at(offset){ return REEL[(idx + offset + n) % n]; }
    function label(){
      var c = REEL[idx];
      pill.textContent = c[1];
      pill.href = '/project/' + c[3];
      pill.setAttribute('aria-label', c[1] + ', ' + c[2]);
    }
    function drawFallback(){
      var slots = [-1, 0, 1];
      fallback.innerHTML = slots.map(function(off){
        var c = at(off);
        return '<a class="' + (off === 0 ? 'is-center' : 'is-side') + '" href="/project/' + c[3] + '" style="--i:' + off + '"><img src="' + esc(c[4]) + '" alt="' + esc(c[1] + ' — ' + c[2]) + '" /></a>';
      }).join('');
    }
    function go(step){ idx = (idx + step + n) % n; label(); drawFallback(); vids.forEach(function(v, i){ var on = !still && (i === idx || i === (idx + 1) % n || i === (idx + n - 1) % n); if (on) { var p = v.play(); if (p && p.catch) p.catch(function(){}); } else v.pause(); }); }
    drawFallback(); label();
    if (still) return;
    box.addEventListener('click', function(e){
      if (e.target.closest('a')) return;
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width;
      if (x < 0.34) go(-1); else if (x > 0.66) go(1);
    });
    var gl = null;
    try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true }); } catch (e) { gl = null; }
    if (!gl) return;
    var vs = 'attribute vec2 a; uniform vec4 u; uniform float c; varying vec2 v; varying float k; void main(){ float ang = a.x * c; vec2 p = vec2(c > 0.01 ? sin(ang) / c : a.x, a.y * cos(ang * 0.35)); gl_Position = vec4(u.xy + p * u.zw, 0.0, 1.0); v = a * 0.5 + 0.5; k = c; }';
    var fs = 'precision mediump float; uniform sampler2D t; varying vec2 v; varying float k; void main(){ vec2 c = v - 0.5; float e = dot(c, c); vec2 uv = v + c * e * k * 0.45; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard; vec4 col = texture2D(t, uv); if (k > 0.2){ col += texture2D(t, uv + vec2(0.006, 0.0)); col += texture2D(t, uv - vec2(0.006, 0.0)); col *= 0.34; col.rgb *= 0.9; } float vig = smoothstep(0.72, 0.18, length(c)); col.rgb *= mix(0.72, 1.0, vig); gl_FragColor = col; }';
    function sh(type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null; return s; }
    var prog = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    if (!a || !b) return;
    gl.attachShader(prog, a); gl.attachShader(prog, b); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    var tex = REEL.map(function(){ var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; });
    var posters = REEL.map(function(c){ var img = new Image(); img.src = c[4]; return img; });
    function upload(i){
      var v = vids[i], img = posters[i], src = (v.readyState >= 2) ? v : (img.complete && img.naturalWidth ? img : null);
      if (!src) return;
      gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      // Photos and video frames start at the top. WebGL stores the first row at the bottom unless this is set, which turned every hero card upside down.
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) {}
    }
    var locU = gl.getUniformLocation(prog, 'u'), locC = gl.getUniformLocation(prog, 'c');
    var slots = [{ off: -1, u: [-0.58, 0, 0.34, 0.62], c: 0.9 }, { off: 1, u: [0.58, 0, 0.34, 0.62], c: 0.9 }, { off: 0, u: [0, 0, 0.46, 0.82], c: 0 }];
    var raf = 0, inView = true, timer = 0;
    function frame(){
      raf = 0; if (!inView || document.hidden) return;
      var w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      slots.forEach(function(s){
        var i = (idx + s.off + n) % n; upload(i);
        gl.uniform4f(locU, s.u[0], s.u[1], s.u[2], s.u[3]); gl.uniform1f(locC, s.c);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      raf = requestAnimationFrame(frame);
    }
    function poke(){ if (!raf) raf = requestAnimationFrame(frame); }
    var shown = false;
    var draw = frame;
    frame = function(){
      draw();
      if (!shown && vids[idx].readyState >= 2) { box.classList.add('is-gl'); shown = true; }
    };
    go(0);
    document.addEventListener('visibilitychange', poke);
    if ('IntersectionObserver' in window) new IntersectionObserver(function(es){ inView = es[es.length - 1].isIntersecting; if (inView) poke(); }, { threshold: .15 }).observe(box);
    poke();
    timer = setInterval(function(){ if (inView && !document.hidden && !box.matches(':hover')) go(1); }, 5200);
    box.addEventListener('click', function(){ /* go() already uploads on the next frame */ poke(); });
  }
  function start(){
    if (!document.querySelector('.rz-home')) return;
    names(); reel();
    var os = document.querySelector('[data-rz-rhozeos]'); if (os && window.rzRhozeosUrl) os.href = window.rzRhozeosUrl;
    fetch('/case-studies.json').then(function(r){ return r.ok ? r.json() : null; }).then(build).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
