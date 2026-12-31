/* Rhoze visual layer: a light moving mesh behind every public page, plus .rv scroll reveals. */
(function(){
  if (window.__rzFx) return; window.__rzFx = true;
  if (!document.querySelector('link[data-rz-fx]')) { var l=document.createElement('link'); l.rel='stylesheet'; l.href='/rz-fx.css'; l.setAttribute('data-rz-fx',''); document.head.appendChild(l); }
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
  // Fluid mesh: wide colour fields fold and drift like the reference, kept to white, light blue and light yellow.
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
  '  float t = uTime * .055;',
  '  vec2 q = vec2(fbm(p * .92 + vec2(t, -t * .58)), fbm(p * .92 + vec2(4.1, 1.6) - t * .46));',
  '  vec2 r = vec2(fbm(p * .92 + 2.85 * q + vec2(1.4, 8.6) + t * .26), fbm(p * .92 + 2.85 * q.yx + vec2(7.8, 2.4) - t * .21));',
  '  float field = fbm(p * .70 + 3.15 * r);',
  '  float fold = fbm(p * .52 + 2.35 * r.yx + vec2(-t * .16, t * .12));',
  '  float silk = sin((p.x * 1.55 + p.y * 1.05 + r.x * 2.8) * 2.35 + t * 1.35);',
  '  float band = smoothstep(.18, .74, field + silk * .12);',
  '  float wash = smoothstep(.26, .78, fold + silk * .06);',
  '  vec3 white = vec3(.986, .989, .993);',
  '  vec3 blue = vec3(.690, .838, .918);',
  '  vec3 blueSoft = vec3(.792, .888, .938);',
  '  vec3 yellow = vec3(.958, .910, .700);',
  '  vec3 col = white;',
  '  col = mix(col, blueSoft, band * .62);',
  '  col = mix(col, blue, smoothstep(.42, .90, field) * .40);',
  '  col = mix(col, yellow, wash * .50);',
  '  col = mix(col, blueSoft, smoothstep(.52, .92, field * .55 + fold * .55) * .22);',
  '  float left = smoothstep(-.18, .72, uv.x);',
  '  col = mix(white, col, .52 + .48 * left);',
  '  col += (hash(gl_FragCoord.xy) - .5) * .026;',
  '  gl_FragColor = vec4(col, 1.);',
  '}'].join('\n');

  function softwareRenderer(gl){
    // SwiftShader, llvmpipe and similar CPU rasterizers cannot keep a live mesh cheap.
    try {
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var name = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
      return /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(name);
    } catch (e) { return false; }
  }
  function probeGl(){
    // Probe on a throwaway canvas. Creating WebGL on the visible canvas hides the CSS gradient.
    try {
      var probe = document.createElement('canvas');
      var gl = probe.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
      if (!gl) return { ok: false, software: true };
      var software = softwareRenderer(gl);
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return { ok: true, software: software };
    } catch (e) { return { ok: false, software: true }; }
  }
  function createSpectrum(canvas){
    var probe = probeGl();
    if (!probe.ok || probe.software) { canvas.dataset.fallback = 'true'; return { destroy: function(){}, fallback: true }; }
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
    // Cap pixel density, then draw a smaller buffer and let CSS stretch it over the viewport.
    var dprCap = Math.min(Math.max(window.devicePixelRatio || 1, 1), 1.25);
    var internal = 0.75, fpsCap = 30;
    var raf = 0, last = 0, t0 = performance.now(), visible = true, resizeTimer = 0, lastW = 0, lastH = 0;
    function resize(){
      // Viewport only. Document growth must never rebuild the GL drawing buffer.
      var cssW = Math.max(1, innerWidth), cssH = Math.max(1, innerHeight);
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
      var w = Math.max(1, Math.round(cssW * dprCap * internal)), hgt = Math.max(1, Math.round(cssH * dprCap * internal));
      if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt); }
      lastW = cssW; lastH = cssH;
      if (reduce) draw(t0 + 12000);
    }
    function onResize(){
      // Ignore height-only layout noise; only a real window size change resizes the mesh.
      if (innerWidth === lastW && innerHeight === lastH) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 160);
    }
    function draw(now){
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop(now){
      raf = 0; if (!visible || reduce) return; raf = requestAnimationFrame(loop);
      if (now - last < 1000 / fpsCap - 1) return; last = now; draw(now);
    }
    function onVis(){ visible = !document.hidden; if (visible && !reduce && !raf) loop(performance.now()); }
    resize(); addEventListener('resize', onResize); document.addEventListener('visibilitychange', onVis);
    canvas.addEventListener('webglcontextlost', function(e){ e.preventDefault(); visible = false; canvas.dataset.fallback = 'true'; });
    if (reduce) draw(t0 + 12000); else loop(performance.now());
    return { destroy: function(){ cancelAnimationFrame(raf); clearTimeout(resizeTimer); removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis); }, fallback: false };
  }
  window.createSpectrum = createSpectrum;

  function designedCanvas(){
    return root.classList.contains('site-embedded');
  }

  // One fixed canvas behind every public page, including Shop.
  var spec = null, specStarted = false;
  function startSpectrum(cv){
    if (specStarted) return; specStarted = true;
    spec = createSpectrum(cv); window.rzSpectrum = spec;
  }
  function afterFirstPaint(fn){
    // Let the profile (and every other page) finish first paint and its data reads before WebGL starts.
    var ran = false;
    function go(){ if (ran) return; ran = true; fn(); }
    function idle(){
      if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1200 });
      else setTimeout(go, 200);
    }
    function waitFcp(){
      var seen = false;
      try {
        if (window.PerformanceObserver) {
          var po = new PerformanceObserver(function(list){
            if (list.getEntries().some(function(e){ return e.name === 'first-contentful-paint'; })) {
              seen = true; try { po.disconnect(); } catch (e) {} idle();
            }
          });
          po.observe({ type: 'paint', buffered: true });
        }
      } catch (e) {}
      // Timeout fallback when the paint observer never fires.
      setTimeout(function(){ if (!seen) idle(); }, 900);
    }
    if (document.readyState === 'complete') waitFcp();
    else addEventListener('load', waitFcp);
    setTimeout(function(){ if (!ran) idle(); }, 1800);
  }
  function background(){
    if (spec || designedCanvas() || root.querySelector('canvas.spectrum-bg')) return;
    var cv = document.createElement('canvas'); cv.className = 'spectrum-bg'; cv.setAttribute('aria-hidden', 'true');
    cv.style.width = '100%'; cv.style.height = '100%'; // viewport box even before the GL buffer exists
    root.appendChild(cv); // on <html>, so page shells that hide body children never hide it
    root.classList.add('rz-spectrum');
    spec = { destroy: function(){}, fallback: true, pending: true }; window.rzSpectrum = spec;
    afterFirstPaint(function(){ startSpectrum(cv); });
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

  // App routes hide the homepage shell and mount React after first paint. A cross-document
  // view transition can abort in that swap, so skip it and swallow the abort.
  (function(){
    function appRoute(path){ return /^\/(me|creator|brand|release|project|workspace|messages|saved|rewards|dashboard|start|shop|waitlist|podcast|product|get-featured|submissions|play)(\/|$)/.test(path || ''); }
    function swallow(promise){
      // skipTransition rejects these with AbortError. Catch all three so a card tap is not a page error.
      if (promise && promise.catch) promise.catch(function(){});
    }
    function settle(e){
      if (!e || !e.viewTransition) return;
      var vt = e.viewTransition;
      swallow(vt.finished);
      swallow(vt.ready);
      swallow(vt.updateCallbackDone);
      try {
        var dest = '';
        try { dest = (e.activation && e.activation.entry && new URL(e.activation.entry.url).pathname) || location.pathname; } catch (err) { dest = location.pathname; }
        // Only skip when a transition object is actually active on this navigation.
        if (typeof vt.skipTransition === 'function' && (root.classList.contains('release-mode') || appRoute(location.pathname) || appRoute(dest))) vt.skipTransition();
      } catch (err) {}
    }
    addEventListener('pageswap', settle);
    addEventListener('pagereveal', settle);
  })();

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
  var SINK = '.work-card,.paper-gallery-card,.toy-card,.paper-plate,.rz-feed-card,.rz-related-card,.rz-picks-grid a[href*="/project/"]';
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
    var gallery = card.classList.contains('paper-gallery-card') || card.classList.contains('toy-card');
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
      // About is a React page. Splitting its headline wraps each word in overflow:hidden and cuts descenders.
      if (el.closest('.ab-page')) return;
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
    // Only one node may carry rz-cover, or the browser aborts the transition.
    img.style.viewTransitionName = 'rz-cover'; img.setAttribute('data-rz-vt-on', '');
  }, true);
  addEventListener('pageshow', function(){ document.querySelectorAll('[data-rz-vt-on]').forEach(function(el){ el.style.viewTransitionName = ''; el.removeAttribute('data-rz-vt-on'); }); });

  function scan(){
    // The paper homepage keeps its magazine layout. The light mesh still sits behind it, and project cards still sink.
    background();
    if (root.classList.contains('rz-paper')) { sinkAll(); loops(); return; }
    watchSections(); split(); reveal(); kinetic(); loops(); parallax();
  }
  if ('MutationObserver' in window) { var mt = 0; new MutationObserver(function(){ clearTimeout(mt); mt = setTimeout(function(){ background(); if (root.classList.contains('rz-paper')) { sinkAll(); loops(); return; } split(); reveal(); kinetic(); loops(); parallax(); }, 120); }).observe(root, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
  [400, 1200, 2600].forEach(function(ms){ setTimeout(scan, ms); });
  window.rzFxScan = scan;
})();
