/* Rhoze visual layer: Spectrum background (raw WebGL, no dependencies)
   fixed behind every page, palette per section via data-spectrum, plus .rv scroll reveals. */
(function(){
  if (window.__rzFx) return; window.__rzFx = true;
  if (!document.querySelector('link[data-rz-fx]')) { var l=document.createElement('link'); l.rel='stylesheet'; l.href='/rz-fx.css'; l.setAttribute('data-rz-fx',''); document.head.appendChild(l); }
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Rhoze palettes: c0 paper, c1 soft tint, c2 accent, c3 white highlight. Dark mode: same accents over #0D0D10.
  var STATES = {
    magenta: { name: 'MAGENTA', cols: ['#F4F6F7', '#FCE4F2', '#F24CAE', '#FFFFFF'], dark: ['#0D0D10', '#2A1A24', '#F24CAE', '#FFFFFF'] },
    aqua:    { name: 'AQUA',    cols: ['#F4F6F7', '#E3F5FB', '#7CD5F0', '#FFFFFF'], dark: ['#0D0D10', '#1B3335', '#7CD5F0', '#FFFFFF'] },
    orange:  { name: 'ORANGE',  cols: ['#F4F6F7', '#FDECD6', '#F78D11', '#FFFFFF'], dark: ['#0D0D10', '#35230F', '#F78D11', '#FFFFFF'] },
    green:   { name: 'GREEN',   cols: ['#F4F6F7', '#E2F4EC', '#70CDA9', '#FFFFFF'], dark: ['#0D0D10', '#162A1E', '#70CDA9', '#FFFFFF'] },
    yellow:  { name: 'YELLOW',  cols: ['#F4F6F7', '#FFD6A5', '#F9A8D4', '#FFFFFF'], dark: ['#0D0D10', '#3A2A32', '#C4B5FD', '#FFFFFF'] }
  };
  var ORDER = ['magenta', 'aqua', 'orange', 'green', 'yellow'];

  var VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
  var FRAG = [
  'precision mediump float;',
  'uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uVel;',
  'uniform float uScroll; uniform float uPulse; uniform float uLight; uniform vec3 c0,c1,c2,c3;',
  'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }',
  'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);',
  '  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }',
  'float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }',
  'void main(){',
  '  vec2 uv = gl_FragCoord.xy / uRes; float asp = uRes.x / uRes.y;',
  '  vec2 p = (uv - .5) * vec2(asp, 1.);',
  '  vec2 m = (uMouse - .5) * vec2(asp, 1.);',
  '  float t = uTime * .016;',
  '  vec2 c = mix(vec2(0.), m, .35);',                                   // tunnel centre leans toward the cursor
  '  vec2 d = p - c; float r = length(d); float a = atan(d.y, d.x);',
  '  float z = log(r + .08) * .9 - t * 1.4 - uScroll * 1.6;',
  '  vec2 q = vec2(cos(a + t * .5), sin(a + t * .5)) * 1.25 + vec2(1., .7) * z;',
  '  float k = .9 + uVel * 2.2 + uPulse * 1.5;',                         // cursor speed adds disruption
  '  vec2 w = vec2(fbm(q * .8 + t), fbm(q * .8 - t + 4.1));',
  '  float f = fbm(q * .65 + k * w * .8);',
  '  float lobeM = exp(-pow(length(p - m) / (.2 + .1 * uVel), 2.));',
  '  vec2 drift = vec2(sin(t * 2.3) * .45 * asp, cos(t * 1.7) * .25);',
  '  float lobeD = exp(-pow(length(p - drift) / .38, 2.)) * .7;',
  '  float v = clamp(f * 1.0 + lobeM * .26 + lobeD * .28 - r * .4, 0., 1.);',
  '  vec3 col = mix(c0, c1, smoothstep(.0, .45, v));',
  '  col = mix(col, c2, smoothstep(.35, .75, v) * mix(.7, .6, uLight));',
  '  col = mix(col, c3, smoothstep(.78, 1.15, v + lobeM * .2) * .45);',
  '  float vig = smoothstep(1.25, .2, length(p * vec2(.85, 1.)));',
  // dark: the original finish (vignette, desaturate, dim). light: the field eases back to paper at the edges.
  '  vec3 dk = (col + c3 * lobeM * .03) * (.55 + .45 * vig);',
  '  float lum = dot(dk, vec3(.299,.587,.114)); dk = mix(vec3(lum), dk, .6) * .6;',
  '  vec3 lt = mix(c0, col, .6 + .4 * vig);',
  '  col = mix(dk, lt, uLight);',
  '  col += (h(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * mix(.035, .02, uLight);',
  '  gl_FragColor = vec4(col, 1.);',
  '}'].join('\n');

  function hex(s){ return [1, 3, 5].map(function(i){ return parseInt(s.slice(i, i + 2), 16) / 255; }); }
  function isDark(){ return root.classList.contains('dark'); }
  // Only the visible homepage hero forces light; other sections and embedded pages keep their theme.
  function lightHomeHero(){
    if (!root.classList.contains('rz-home-page') || document.querySelector('body.r-inline-active,body.workspace-active')) return false;
    var hero = document.querySelector('.rz-home > .rz-hero');
    return !!hero && hero.getBoundingClientRect().bottom > 64;
  }

  function createSpectrum(canvas, opts){
    // No WebGL on the public site. The old field was a cycling rainbow wash.
    opts = opts || {};
    if (canvas) canvas.dataset.fallback = 'true';
    return { setState: function(){}, destroy: function(){}, fallback: true, release: function(){}, getState: function(){ return { reduced: true }; } };
    var coarse = window.matchMedia('(pointer: coarse)').matches;
    var gl = null; try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); } catch(e) {}
    if (!gl) { canvas.dataset.fallback = 'true'; return { setState: function(){}, destroy: function(){}, fallback: true }; }
    function sh(type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    var prog = gl.createProgram();
    if (!vs || !fs) { canvas.dataset.fallback = 'true'; return { setState: function(){}, destroy: function(){}, fallback: true }; }
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one full-screen triangle
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['uRes', 'uTime', 'uMouse', 'uVel', 'uScroll', 'uPulse', 'uLight', 'c0', 'c1', 'c2', 'c3'].forEach(function(k){ U[k] = gl.getUniformLocation(prog, k); });

    var scale = coarse ? 0.35 : 0.5;            // render resolution vs CSS pixels (well under the 1.5 DPR cap)
    var fpsCap = coarse ? 30 : 60;
    // Per visit (never stored): random start palette, time offset and speed within 15%.
    var cur = opts.state ? ORDER.indexOf(opts.state) : Math.floor(Math.random() * ORDER.length); if (cur < 0) cur = 0;
    var speed = 0.85 + Math.random() * 0.3, offset = Math.random() * 600;
    function dark(){ return isDark() && !(opts.homeHero && lightHomeHero()); }
    function cols(key){ return (dark() ? STATES[key].dark : STATES[key].cols).map(hex); }
    var pal = cols(ORDER[cur]), target = pal.map(function(c){ return c.slice(); });
    var light = dark() ? 0 : 1, lightT = light;
    var manual = false, lastSwitch = 0;
    var mouse = { x: .5, y: .5, sx: .5, sy: .5, vel: 0 }, pulse = 0, scroll = 0, sScroll = 0;
    var raf = 0, last = 0, t0 = performance.now(), slow = 0, visible = true;

    function resize(){
      var w = Math.max(1, Math.round(canvas.clientWidth * scale)), hgt = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt); }
      if (reduce) still();
    }
    function setState(key, isManual){
      var i = ORDER.indexOf(key); if (i < 0) return; cur = i; manual = isManual !== false; lastSwitch = performance.now();
      target = cols(key); if (opts.onState) opts.onState(key, STATES[key]);
      if (reduce) still();
    }
    function onMove(e){ var nx = e.clientX / innerWidth, ny = 1 - e.clientY / innerHeight;
      if (opts.homeHero && lightHomeHero()) { nx = .5 + (nx - .5) * .17; ny = .5 + (ny - .5) * .17; }
      mouse.vel = Math.min(1, mouse.vel + Math.hypot(nx - mouse.x, ny - mouse.y) * 4); mouse.x = nx; mouse.y = ny; }
    function onDown(){ pulse = 1; }
    function onScroll(){ var max = root.scrollHeight - innerHeight; scroll = max > 0 ? scrollY / max : 0; if (opts.homeHero) onTheme(); }
    function onVis(){ visible = !document.hidden; if (visible && !reduce && !raf) loop(performance.now()); }
    function onTheme(){ target = cols(ORDER[cur]); lightT = dark() ? 0 : 1; if (reduce) still(); }

    function draw(now){
      var t = (now - t0) / 1000 * speed + offset;
      mouse.sx += (mouse.x - mouse.sx) * .06; mouse.sy += (mouse.y - mouse.sy) * .06;
      if (coarse) { var homeDrift = opts.homeHero && lightHomeHero(); mouse.x = .5 + Math.sin(t * .21) * (homeDrift ? .06 : .25); mouse.y = .5 + Math.cos(t * .17) * (homeDrift ? .06 : .18); } // touch: gentle drift
      mouse.vel *= .94; pulse *= .95; sScroll += (scroll - sScroll) * .08; light += (lightT - light) * .05;
      for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) pal[i][j] += (target[i][j] - pal[i][j]) * .02; // slow cross-fade
      gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uTime, t);
      gl.uniform2f(U.uMouse, mouse.sx, mouse.sy); gl.uniform1f(U.uVel, mouse.vel); gl.uniform1f(U.uScroll, sScroll); gl.uniform1f(U.uPulse, pulse);
      gl.uniform1f(U.uLight, light);
      ['c0', 'c1', 'c2', 'c3'].forEach(function(k, i){ gl.uniform3fv(U[k], pal[i]); });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function still(){ pal = target.map(function(c){ return c.slice(); }); light = lightT; draw(t0 + 20000); } // reduced motion: one static frame
    function loop(now){
      raf = 0; if (!visible) return; raf = requestAnimationFrame(loop);
      var dt = now - last; if (dt < 1000 / fpsCap - 1) return; last = now;
      // adaptive quality: if frames run long, drop the render scale once or twice
      if (dt > 34 && ++slow > 30 && scale > .25) { scale -= .1; slow = 0; resize(); }
      if (!manual && opts.autoCycle !== false && now - lastSwitch > (opts.cycleMs || 14000)) setState(ORDER[(cur + 1) % ORDER.length], false);
      draw(now);
    }

    resize(); addEventListener('resize', resize);
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true });
    addEventListener('scroll', onScroll, { passive: true }); document.addEventListener('visibilitychange', onVis);
    var themeWatch = new MutationObserver(onTheme); themeWatch.observe(root, { attributes: true, attributeFilter: ['class'] });
    canvas.addEventListener('webglcontextlost', function(e){ e.preventDefault(); visible = false; canvas.dataset.fallback = 'true'; });
    lastSwitch = performance.now(); setState(ORDER[cur], false);
    if (reduce) still(); else loop(performance.now());

    return {
      setState: setState, states: STATES, order: ORDER, reduced: reduce,
      getState: function(){ return { key: ORDER[cur], vel: mouse.vel, reduced: reduce, coarse: coarse }; },
      release: function(){ manual = false; },
      destroy: function(){ cancelAnimationFrame(raf); themeWatch.disconnect(); removeEventListener('resize', resize); removeEventListener('pointermove', onMove);
        removeEventListener('pointerdown', onDown); removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onVis); }
    };
  }
  window.createSpectrum = createSpectrum;

  // SpectrumBackground: one fixed canvas + paper veil behind every page (not inside embedded frames).
  var spec = null;
  function background(){
    // Solid paper only. The old canvas cycled magenta, aqua, orange, green and yellow behind every page.
    return;
    if (spec || root.classList.contains('site-embedded') || root.querySelector('canvas.spectrum-bg')) return;
    var cv = document.createElement('canvas'); cv.className = 'spectrum-bg'; cv.setAttribute('aria-hidden', 'true');
    var veil = document.createElement('div'); veil.className = 'spectrum-veil'; veil.setAttribute('aria-hidden', 'true');
    root.appendChild(cv); root.appendChild(veil); // on <html>, so page shells that hide body children never hide it
    root.classList.add('rz-spectrum');
    var home = !!document.querySelector('.rz-home > .rz-hero');
    spec = createSpectrum(cv, { cycleMs: 60000, state: home ? 'magenta' : undefined, homeHero: true }); window.rzSpectrum = spec;
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ var s = e.target.getAttribute('data-spectrum'); if (e.isIntersecting && s) spec.setState(s); }); }, { rootMargin: '-48% 0px -48% 0px', threshold: 0 });
    var seen = new WeakSet();
    watchSections = function(){ document.querySelectorAll('[data-spectrum]').forEach(function(el){ if (!seen.has(el)) { seen.add(el); io.observe(el); } }); };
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
    // The paper homepage keeps its still spread. Project cards there still sink under the pointer.
    if (root.classList.contains('rz-paper')) { sinkAll(); return; }
    background(); watchSections(); split(); reveal(); kinetic(); loops(); parallax();
  }
  if ('MutationObserver' in window) { var mt = 0; new MutationObserver(function(){ clearTimeout(mt); mt = setTimeout(function(){ if (root.classList.contains('rz-paper')) { sinkAll(); return; } split(); reveal(); kinetic(); loops(); parallax(); }, 120); }).observe(root, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
  [400, 1200, 2600].forEach(function(ms){ setTimeout(scan, ms); });
  window.rzFxScan = scan;
})();
