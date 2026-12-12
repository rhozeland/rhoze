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
      grid.innerHTML = cases.map(function(c, i){ return caseCard(c, i, cases.length); }).join('');
      Array.prototype.forEach.call(grid.querySelectorAll('img[data-stage]'), watchCover);
    }
    var recent = document.getElementById('rzRecent'), items = (data && data.recentClientWork) || [];
    if (recent && items.length) {
      var row = items.map(recentPill).join('');
      recent.innerHTML = '<div class="rz-marquee-track"><div class="rz-marquee-set">' + row + '</div><div class="rz-marquee-set" aria-hidden="true">' + row + '</div></div>';
    }
    if (window.rzFxScan) window.rzFxScan();
  }
  // Hero showreel. Committed clips only; archive-only work (see RZ_ARCHIVE_ONLY in shared.js) never goes in this list.
  var REEL = [
    ['/videos/fingaz-mansa-musa.mp4', 'Mansa Musa', 'MONEE FINGAZ', 'mansa-musa-monee-fingaz'],
    ['/__l5e/assets-v1/c61cdc0d-14ef-4698-a361-3cbe05ac8be6/cozal-sefra.mp4', 'Sefra', 'Cozal', 'sefra-cozal', '/images/cozal-sefra-thumb.jpg'], // 5th item: poster for a vertical clip, used as its soft backdrop on wide screens
    ['/videos/cozal-holy-water.mp4', 'Holy Water', 'Cozal', 'holy-water-cozal'],
    ['/videos/vampurp-2027.mp4', '2027', 'Vampurp', '2027-vampurp'],
    ['/videos/ooak-the-mask.mp4', 'The Mask', 'Ooak', 'the-mask-ooak'],
    ['/videos/bk-whiskey-mma.mp4', 'United MMA Sponsorship', 'BK Whiskey', 'united-mma-sponsorship-bk-whiskey', '/images/bk-whiskey-mma-thumb.webp'],
    ['/videos/fingaz-superhero.mp4', 'Feel Like A Superhero', 'MONEE FINGAZ', 'feel-like-a-superhero-monee-fingaz'],
    ['/videos/ess-b-just-call-me.mp4', 'Just Call Me', 'Ess B', 'just-call-me-ess-b'],
    ['/videos/carina-lucky-charm.mp4', 'Lucky Charm', 'Carina', 'lucky-charm-carina', '/images/carina-lucky-charm-thumb.webp'],
    ['/videos/global-masterminds-doc.mp4', 'Songwriting Camp Documentary', 'Global Masterminds', 'songwriting-camp-documentary-global-masterminds'],
    ['/videos/lex-carter-bet-the-house.mp4', 'Bet The House', 'Lex Carter', 'bet-the-house-lex-carter']
  ];
  var NAMES = ['Cozal', 'MONEE FINGAZ', 'Carina', 'Ess B', 'Ooak', 'Vampurp', 'BK Whiskey', 'Lex Carter', 'Global Masterminds', 'Vero Media', 'Solana Summit Canada', "Runner's Club"];
  function names(){
    var el = document.getElementById('rzNames'); if (!el) return;
    var row = NAMES.map(function(n){ return '<span>' + esc(n) + '</span>'; }).join('');
    el.innerHTML = '<div class="rz-names-set">' + row + '</div><div class="rz-names-set" aria-hidden="true">' + row + '</div>';
  }
  function reel(){
    var box = document.getElementById('rzReel'); if (!box) return;
    var bg = box.querySelector('.rz-reel-bg'), vids = box.querySelectorAll('video'), cap = box.querySelector('.rz-reel-cap'), prog = box.querySelector('.rz-reel-prog');
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // one sharp poster, its caption already in the markup
    var HOLD = 2800, cur = 0, idx = 0, elapsed = 0, last = 0, inView = false, swapping = false, raf = 0;
    prog.innerHTML = REEL.map(function(){ return '<i><b></b></i>'; }).join('');
    var segs = prog.querySelectorAll('i');
    function load(v, n){ var c = REEL[n % REEL.length]; v.classList.toggle('is-tall', !!c[4]); v.src = c[0]; v.preload = 'auto'; v.load(); }
    function label(n){
      var c = REEL[n]; cap.textContent = c[1] + ' \u2014 ' + c[2]; cap.href = '/project/' + c[3];
      if (c[4]) bg.style.backgroundImage = 'url("' + c[4] + '")'; box.classList.toggle('is-tall', !!c[4]);
      for (var k = 0; k < segs.length; k++) { segs[k].classList.toggle('is-done', k < n); segs[k].firstChild.style.transform = ''; }
    }
    function running(){ return inView && !document.hidden; }
    function play(v){ var p = v.play(); if (p && p.catch) p.catch(function(){}); }
    function swap(){
      var next = vids[1 - cur], old = vids[cur];
      if (next.readyState < 2) { if (!swapping) { swapping = true; next.addEventListener('canplay', function ready(){ next.removeEventListener('canplay', ready); swapping = false; }); } return; } // keep the current clip until the next can show a frame
      idx = (idx + 1) % REEL.length; elapsed = 0; cur = 1 - cur;
      try { next.currentTime = 0; } catch (e) {}
      play(next); next.classList.add('is-on'); old.classList.remove('is-on'); label(idx);
      setTimeout(function(){ old.pause(); load(old, idx + 1); }, 700); // only the playing clip and the next one are ever loaded
    }
    function tick(t){
      raf = 0; if (!running()) return;
      if (last) elapsed += Math.min(t - last, 100); last = t;
      segs[idx].firstChild.style.transform = 'scaleX(' + Math.min(elapsed / HOLD, 1) + ')';
      if (elapsed >= HOLD) swap();
      raf = requestAnimationFrame(tick);
    }
    function sync(){
      if (running()) { play(vids[cur]); last = 0; if (!raf) raf = requestAnimationFrame(tick); }
      else { vids[0].pause(); vids[1].pause(); }
    }
    vids[0].loop = vids[1].loop = true;
    load(vids[0], 0); vids[0].classList.add('is-on'); label(0); load(vids[1], 1);
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) new IntersectionObserver(function(es){ inView = es[es.length - 1].isIntersecting; sync(); }, { threshold: .15 }).observe(box);
    else { inView = true; sync(); }
  }
  function start(){
    if (!document.querySelector('.rz-home')) return;
    names(); reel();
    var os = document.querySelector('[data-rz-rhozeos]'); if (os && window.rzRhozeosUrl) os.href = window.rzRhozeosUrl;
    fetch('/case-studies.json').then(function(r){ return r.ok ? r.json() : null; }).then(build).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
