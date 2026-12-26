/* Rhoze visual layer: a light moving mesh behind every public page, plus .rv scroll reveals. */
(function(){
  if (window.__rzFx) return; window.__rzFx = true;
  if (!document.querySelector('link[data-rz-fx]')) { var l=document.createElement('link'); l.rel='stylesheet'; l.href='/rz-fx.css'; l.setAttribute('data-rz-fx',''); document.head.appendChild(l); }
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
  // Domain-warped mesh: large soft colour masses fold over each other, always moving, kept light.
  var FRAG = [
  'precision mediump float;',
  'uniform vec2 uRes; uniform float uTime;',
  'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }',
  'float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);',
  '  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }',
  'float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }',
  'void main(){',
  '  vec2 uv = gl_FragCoord.xy / uRes; float asp = uRes.x / uRes.y;',
  '  vec2 p = (uv - .5) * vec2(asp, 1.);',
  '  float t = uTime * .072;',
  '  vec2 q = vec2(fbm(p * 1.18 + vec2(t, -t * .62)), fbm(p * 1.18 + vec2(4.8, 1.7) - t * .74));',
  '  vec2 r = vec2(fbm(p * 1.18 + 2.35 * q + vec2(1.7, 9.2) + t * .34), fbm(p * 1.18 + 2.35 * q.yx + vec2(8.3, 2.8) - t * .29));',
  '  float f = fbm(p * 1.12 + 2.85 * r);',
  '  float g = fbm(p * .90 + 2.15 * r.yx + vec2(-t * .2, t * .24));',
  '  float h = fbm(p * 1.38 + 1.75 * q + vec2(t * .22, -t * .16));',
  '  vec2 lobeA = vec2(.38 * sin(t * .62), .26 * cos(t * .47));',
  '  vec2 lobeB = vec2(.48 * cos(t * .41 + 1.1), -.30 * sin(t * .53));',
  '  float a = exp(-dot(p - lobeA, p - lobeA) * 1.8);',
  '  float b = exp(-dot(p - lobeB, p - lobeB) * 1.6);',
  '  vec3 paper = vec3(.980, .984, .988);',
  '  vec3 sky = vec3(.486, .835, .941);',
  '  vec3 pink = vec3(.949, .298, .682);',
  '  vec3 mint = vec3(.439, .804, .663);',
  '  vec3 peach = vec3(.969, .553, .067);',
  '  vec3 lilac = vec3(.769, .710, .992);',
  '  vec3 col = paper;',
  '  col = mix(col, mix(paper, sky, .52), smoothstep(.20, .68, f));',
  '  col = mix(col, mix(paper, lilac, .46), smoothstep(.28, .74, g) * .92);',
  '  col = mix(col, mix(paper, pink, .42), smoothstep(.40, .86, f * .52 + g * .58));',
  '  col = mix(col, mix(paper, mint, .36), a * .62);',
  '  col = mix(col, mix(paper, peach, .34), b * .55);',
  '  col = mix(col, mix(paper, lilac, .40), smoothstep(.50, .90, h) * .48);',
  '  float wash = smoothstep(-.05, .58, uv.x);',
  '  col = mix(paper, col, .50 + .50 * wash);',
  '  col += (hash(gl_FragCoord.xy + fract(uTime * .7) * 80.) - .5) * .030;',
  '  gl_FragColor = vec4(col, 1.);',
  '}'].join('\n');

  function createSpectrum(canvas){
    var coarse = window.matchMedia('(pointer: coarse)').matches;
    var gl = null; try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); } catch(e) {}
    if (!gl) { canvas.dataset.fallback = 'true'; return { destroy: function(){}, fallback: true }; }
    function sh(type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    var prog = gl.createProgram();
    if (!vs || !fs) { canvas.dataset.fallback = 'true'; return { destroy: function(){}, fallback: true }; }
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.dataset.fallback = 'true'; return { destroy: function(){}, fallback: true }; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uRes = gl.getUniformLocation(prog, 'uRes'), uTime = gl.getUniformLocation(prog, 'uTime');
    var scale = coarse ? 0.45 : 0.65, fpsCap = coarse ? 30 : 45;
    var raf = 0, last = 0, t0 = performance.now(), visible = true;
    function resize(){
      var w = Math.max(1, Math.round(innerWidth * scale)), hgt = Math.max(1, Math.round(innerHeight * scale));
      if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt); }
      if (reduce) draw(t0 + 12000);
    }
    function draw(now){
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop(now){
      raf = 0; if (!visible) return; raf = requestAnimationFrame(loop);
      if (now - last < 1000 / fpsCap - 1) return; last = now; draw(now);
    }
    function onVis(){ visible = !document.hidden; if (visible && !reduce && !raf) loop(performance.now()); }
    resize(); addEventListener('resize', resize); document.addEventListener('visibilitychange', onVis);
    canvas.addEventListener('webglcontextlost', function(e){ e.preventDefault(); visible = false; canvas.dataset.fallback = 'true'; });
    if (reduce) draw(t0 + 12000); else loop(performance.now());
    return { destroy: function(){ cancelAnimationFrame(raf); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis); }, fallback: false };
  }
  window.createSpectrum = createSpectrum;

  function designedCanvas(){
    var path = location.pathname.replace(/\/+$/, '') || '/';
    return root.classList.contains('site-embedded') || root.classList.contains('rz-start-dark') ||
      path === '/start' || path.indexOf('/start/') === 0 || path === '/start.html' ||
      path === '/shop' || path === '/shop.html' || !!document.querySelector('.rz-shop2-shell');
  }

  // One fixed canvas behind every light public page. Start and Shop keep their own designed grounds.
  var spec = null;
  function background(){
    if (spec || designedCanvas() || root.querySelector('canvas.spectrum-bg')) return;
    var cv = document.createElement('canvas'); cv.className = 'spectrum-bg'; cv.setAttribute('aria-hidden', 'true');
    root.appendChild(cv); // on <html>, so page shells that hide body children never hide it
    root.classList.add('rz-spectrum');
    spec = createSpectrum(cv); window.rzSpectrum = spec;
  }
  var watchSections = function(){};

  // Reveals: .rv -> .in at 15% visibility, once, 60ms stagger for up to 6 siblings.
  var AUTO = '.story-section,.rz-rw-intro,.rz-rw-col,.rz-dist-card,.rz-pass-benefits,[data-rz-reveal]';
  var rio = null;
  function reveal(){
    document.querySelectorAll(AUTO).forEach(function(el){ if (!el.__rzAuto) { el.__rzAuto = true; if (el.getBoundingClientRect().top > innerHeight * .9) el.classList.add('rv'); } });
    var items = document.querySelectorAll('.rv:not(.in)');
    if (reduce || !('IntersectionObserver' in window)) { items.forEach(function(el){ el.classList.add('in'); }); return; }
    if (!rio) rio = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }); }, { threshold: .15 });
    items.forEach(function(el){
      if (el.__rzRv) return; el.__rzRv = true;
      var i = 0, s = el; while ((s = s.previousElementSibling) && i < 5) if (s.classList.contains('rv')) i++;
      if (i) el.style.transitionDelay = (i * 60) + 'ms';
      rio.observe(el);
    });
  }
  // Loops: the one shared helper for the Rhozeland clips in /media. Markup comes from rzLoopHTML() (or the React
  // LoopVideo component); playback is lazy (starts in view, pauses off-screen). mode "hover" plays only while its
  // card is hovered or focused. Under reduced motion nothing plays: the poster is the picture. Clips start at
  // preload="none" and switch to "metadata" when they first come into view, so hidden pages never fetch video.
  function rzLoopHTML(name, opts){
    opts = opts || {};
    var hover = opts.mode === 'hover';
    return '<video class="rz-loop' + (opts.className ? ' ' + opts.className : '') + '" data-rz-loop="' + (hover ? 'hover' : 'view') + '"' + (hover || reduce ? '' : ' autoplay') +
      ' muted loop playsinline preload="none" poster="/media/' + name + '-poster.jpg" src="/media/' + name + '.mp4"' +
      (opts.label ? ' aria-label="' + String(opts.label).replace(/"/g, '&quot;') + '"' : ' aria-hidden="true"') + ' tabindex="-1" disablepictureinpicture></video>';
  }
  window.rzLoopHTML = rzLoopHTML;
  function play(v){ if (reduce) return; v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function(){}); }
  var vio = null;
  function loops(){
    document.querySelectorAll('video[data-rz-loop]').forEach(function(v){
      if (v.__rzLoop) return; v.__rzLoop = true;
      v.muted = true; v.defaultMuted = true; v.setAttribute('playsinline', '');
      if (reduce) { v.removeAttribute('autoplay'); v.pause(); v.preload = 'none'; return; }
      if (v.getAttribute('data-rz-loop') === 'hover') {
        var host = v.closest('a,[data-rz-loop-host]') || v.parentElement;
        var on = function(){ host.classList.add('is-playing'); play(v); };
        var off = function(){ host.classList.remove('is-playing'); v.pause(); };
        host.addEventListener('pointerenter', on); host.addEventListener('pointerleave', off);
        host.addEventListener('focusin', on); host.addEventListener('focusout', off);
        return;
      }
      v.setAttribute('autoplay', '');
      if (!('IntersectionObserver' in window)) { play(v); return; }
      if (!vio) vio = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { e.target.preload = 'metadata'; play(e.target); } else e.target.pause(); }); }, { threshold: .2 });
      vio.observe(v);
    });
  }
  document.addEventListener('visibilitychange', function(){ if (document.hidden) document.querySelectorAll('video[data-rz-loop]').forEach(function(v){ v.pause(); }); else document.querySelectorAll('video[data-rz-loop="view"]').forEach(function(v){ var r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) play(v); }); });

  // Parallax: [data-rz-parallax="0.12"] drifts with scroll. Off under reduced motion.
  var plx = [], plxTick = false;
  function plxUpdate(){ plxTick = false; plx.forEach(function(el){ if (!el.isConnected) return; var r = el.parentElement.getBoundingClientRect(); var k = parseFloat(el.getAttribute('data-rz-parallax')) || .1; el.style.transform = 'translate3d(0,' + ((r.top + r.height / 2 - innerHeight / 2) * k).toFixed(1) + 'px,0)'; }); }
  function parallax(){
    if (reduce) return;
    document.querySelectorAll('[data-rz-parallax]').forEach(function(el){ if (!el.__rzPlx) { el.__rzPlx = true; plx.push(el); } });
    if (plx.length && !parallax.on) { parallax.on = true; addEventListener('scroll', function(){ if (!plxTick) { plxTick = true; requestAnimationFrame(plxUpdate); } }, { passive: true }); addEventListener('resize', plxUpdate); }
    if (plx.length) plxUpdate();
  }

  // Page transitions. Browsers with cross-document View Transitions use the @view-transition rule in rz-tokens.css;
  // everywhere else same-origin links get a 220ms fade/translate out, and the next page fades in.
  (function(){
    if (reduce || root.classList.contains('site-embedded')) return;
    if ('CSSViewTransitionRule' in window) return;
    root.classList.add('rz-enter');
    setTimeout(function(){ root.classList.remove('rz-enter'); }, 400);
    addEventListener('pageshow', function(){ root.classList.remove('rz-leaving'); });
    addEventListener('click', function(e){
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search) return; // in-page anchors
      if (/^\/(team|pitch)/.test(a.pathname)) return;
      e.preventDefault(); root.classList.add('rz-leaving');
      setTimeout(function(){ location.href = a.href; }, 220);
    });
  })();

  // Kinetic portfolio: cards spring in on scroll (staggered), covers drift slowly (ken-burns)
  // while in view. Project cards sink under the pointer. Everything here is off under reduced motion.
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var KIN = '[data-rz-kin],.projects-grid .work-card,.story-tile';
  var SINK = '.work-card,.paper-gallery-card,.paper-plate,.rz-feed-card,.rz-related-card,.rz-picks-grid a[href*="/project/"]';
  var tilts = [], tiltRaf = 0;
  var kio = null, kbio = null, kBatch = 0, kTimer = 0;
  function paintTilt(t){
    var rx = (-t.y * 10).toFixed(2), ry = (t.x * 10).toFixed(2), sink = (-14 * t.lit).toFixed(2);
    t.face.style.setProperty('--rx', rx + 'deg');
    t.face.style.setProperty('--ry', ry + 'deg');
    t.face.style.setProperty('--sink', sink + 'px');
    var px = ((t.x + 1) / 2) * 100, py = ((t.y + 1) / 2) * 100;
    var dark = (0.55 * 0.6 * t.lit).toFixed(3), rim = (0.34 * 0.6 * t.lit).toFixed(3);
    t.sheen.style.backgroundImage = 'radial-gradient(42% 34% at ' + px + '% ' + py + '%, rgba(9,14,28,' + dark + ') 0%, rgba(9,14,28,0) 100%), radial-gradient(52% 42% at ' + (100 - px) + '% ' + (100 - py) + '%, rgba(255,255,255,' + rim + ') 0%, rgba(255,255,255,0) 100%)';
  }
  function tickTilt(){
    var moving = false;
    tilts.forEach(function(t){
      t.x += (t.tx - t.x) * 0.18; t.y += (t.ty - t.y) * 0.18; t.lit += (t.tlit - t.lit) * 0.18;
      if (Math.abs(t.tx - t.x) > 0.002 || Math.abs(t.ty - t.y) > 0.002 || Math.abs(t.tlit - t.lit) > 0.002) moving = true;
      else { t.x = t.tx; t.y = t.ty; t.lit = t.tlit; }
      paintTilt(t);
    });
    tiltRaf = moving ? requestAnimationFrame(tickTilt) : 0;
  }
  function kickTilt(){ if (!tiltRaf) tiltRaf = requestAnimationFrame(tickTilt); }
  function sinkCard(card){
    if (card.__rzSink || reduce) return;
    card.__rzSink = true;
    var gallery = card.classList.contains('paper-gallery-card');
    var face = gallery ? card.querySelector('img') : card;
    if (!face) return;
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    var sheen = document.createElement('span');
    sheen.className = 'rz-tilt-sheen';
    sheen.setAttribute('aria-hidden', 'true');
    card.appendChild(sheen);
    face.classList.add('rz-sink');
    var state = { face: face, sheen: sheen, x: 0, y: 0, lit: 0, tx: 0, ty: 0, tlit: 0 };
    tilts.push(state);
    card.addEventListener('pointermove', function(e){
      var r = card.getBoundingClientRect();
      state.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      state.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      state.tlit = 1;
      kickTilt();
    });
    function rest(e){
      if (e && e.relatedTarget && card.contains(e.relatedTarget)) return;
      state.tx = 0; state.ty = 0; state.tlit = 0; kickTilt();
    }
    card.addEventListener('pointerleave', rest);
    card.addEventListener('pointercancel', rest);
  }
  function sinkAll(){
    if (reduce) return;
    document.querySelectorAll(SINK).forEach(sinkCard);
  }
  function kinetic(){
    sinkAll();
    var cards = document.querySelectorAll(KIN);
    if (reduce || !('IntersectionObserver' in window)) { cards.forEach(function(el){ el.classList.add('rz-kin-in'); }); return; }
    if (!kio) kio = new IntersectionObserver(function(es){ es.forEach(function(e){
      if (!e.isIntersecting) return;
      e.target.style.setProperty('--kd', ((kBatch++ % 8) * 70) + 'ms'); e.target.classList.add('rz-kin-in'); kio.unobserve(e.target);
      clearTimeout(kTimer); kTimer = setTimeout(function(){ kBatch = 0; }, 240);
    }); }, { threshold: .08 });
    if (!kbio) kbio = new IntersectionObserver(function(es){ es.forEach(function(e){ e.target.classList.toggle('rz-kb', e.isIntersecting); }); }, { rootMargin: '10% 0px' });
    cards.forEach(function(el){
      if (el.__rzKin) return; el.__rzKin = true;
      el.classList.add('rz-kin'); kio.observe(el); kbio.observe(el);
    });
    sinkAll();
  }

  // Headline clip reveals: each word sits in an overflow-hidden wrapper and slides up from 100%, staggered per line.
  // Only plain-text headings on static pages are split (never React-rendered ones); the text itself is unchanged.
  var SPLIT = '.rz-home h1,.rz-home h2:not(.rz-mono),[data-rz-split],.story-page main h1,.story-page .lore-h2,.story-page .lore-quote,.story-page .lore-close h2,.projects-grid .work-card h3';
  var sio = null;
  function split(){
    if (reduce) return;
    document.querySelectorAll(SPLIT).forEach(function(el){
      if (el.__rzSplit || el.children.length || !el.textContent.trim()) return; el.__rzSplit = true;
      var words = el.textContent.trim().split(/\s+/); el.textContent = '';
      words.forEach(function(w, i){
        var o = document.createElement('span'), n = document.createElement('span'); o.className = 'rz-ln'; n.textContent = w; o.appendChild(n); el.appendChild(o);
        if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
      el.classList.add('rz-hl');
      var top = null, line = -1;
      Array.prototype.forEach.call(el.children, function(o){ if (o.offsetTop !== top) { top = o.offsetTop; line++; } o.style.setProperty('--l', line); });
      if (!('IntersectionObserver' in window)) { el.classList.add('rz-hl-in'); return; }
      if (!sio) sio = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('rz-hl-in'); sio.unobserve(e.target); } }); }, { threshold: .1 });
      sio.observe(el);
    });
  }

  // Card to project page: the clicked cover carries a shared view-transition name so supporting browsers morph it
  // into the project cover; everything else gets the page fade above.
  addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('[data-rz-vt],.projects-grid .work-card');
    var img = a && a.querySelector('img'); if (!img || reduce) return;
    document.querySelectorAll('[data-rz-vt-on]').forEach(function(el){ el.style.viewTransitionName = ''; el.removeAttribute('data-rz-vt-on'); });
    img.style.viewTransitionName = 'rz-cover'; img.setAttribute('data-rz-vt-on', '');
  }, true);
  addEventListener('pageshow', function(){ document.querySelectorAll('[data-rz-vt-on]').forEach(function(el){ el.style.viewTransitionName = ''; el.removeAttribute('data-rz-vt-on'); }); });

  function scan(){
    // The paper homepage keeps its magazine layout. The light mesh still sits behind it, and project cards still sink.
    background();
    if (root.classList.contains('rz-paper')) { sinkAll(); return; }
    watchSections(); split(); reveal(); kinetic(); loops(); parallax();
  }
  if ('MutationObserver' in window) { var mt = 0; new MutationObserver(function(){ clearTimeout(mt); mt = setTimeout(function(){ background(); if (root.classList.contains('rz-paper')) { sinkAll(); return; } split(); reveal(); kinetic(); loops(); parallax(); }, 120); }).observe(root, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
  [400, 1200, 2600].forEach(function(ms){ setTimeout(scan, ms); });
  window.rzFxScan = scan;
})();
