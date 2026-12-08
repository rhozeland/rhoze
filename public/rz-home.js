// Homepage: real project covers only. Fills the hero peek row, the stacked featured works and the full art grid
// from /home-projects.json (the same public registry Discover uses). No invented titles, stats or badges.
(function(){
  document.documentElement.classList.add('rz-home-page');
  var FEATURED = ['/project/just-call-me-ess-b', 'Songwriting Camp Documentary', 'Mansa Musa', 'The Mask', 'Angry Mortgage Podcast'];
  var LOOPS = ['rz-dance-studio', 'rz-studio-night', 'rz-brand-shoot', 'rz-shoot-bts', 'rz-vocal-session'];
  function esc(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function who(artist){ var a = String(artist || '').split(',').map(function(x){ return x.trim(); }).filter(Boolean); return a.length > 2 ? a[0] + ' +' + (a.length - 1) : a.join(', '); }
  function cap(e){ return '<span class="rz-cap"><span>' + esc(e.title) + (e.artist ? ' \u2014 ' + esc(who(e.artist)) : '') + '</span><span>' + esc(e.tag || '') + '</span></span>'; }
  function alt(e){ return esc(e.title + (e.artist ? ' by ' + who(e.artist) : '')); }
  function stackMotion(stack){
    var cards = Array.prototype.slice.call(stack.children), ticking = false;
    var desktop = matchMedia('(min-width: 901px)'), reduce = matchMedia('(prefers-reduced-motion: reduce)');
    function update(){
      ticking = false;
      var on = desktop.matches && !reduce.matches;
      cards.forEach(function(card, i){
        var next = cards[i + 1], p = 0;
        if (on && next) p = Math.max(0, Math.min(1, 1 - (next.getBoundingClientRect().top - 88) / card.offsetHeight));
        card.style.transform = p ? 'scale(' + (1 - .04 * p).toFixed(4) + ')' : '';
        card.style.setProperty('--dim', (1 - .4 * p).toFixed(3)); // content dims over the opaque card, so cards beneath never show through
      });
    }
    function queue(){ if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); update();
  }
  function build(entries){
    var real = entries.filter(function(e){ return e && e.image && e.title && e.href && !(window.rzIsHiddenPublic && window.rzIsHiddenPublic(e)); });
    var featured = FEATURED.map(function(k){ return real.find(function(e){ return e.href === k || e.title === k; }); }).filter(Boolean);
    var rest = real.filter(function(e){ return featured.indexOf(e) < 0; });
    var peek = document.getElementById('rzPeek'), stack = document.getElementById('rzStack'), grid = document.getElementById('rzGrid');
    if (peek) peek.innerHTML = rest.slice(0, 7).map(function(e){ return '<img src="' + esc(e.image) + '" alt="" />'; }).join('');
    if (stack) {
      // Each featured card plays one Rhozeland loop (poster first) through the shared helper; titles and links stay the project's own.
      stack.innerHTML = featured.map(function(e, i){
        var media = window.rzLoopHTML ? window.rzLoopHTML(LOOPS[i % LOOPS.length], { label: alt(e) }) : '<img src="' + esc(e.image) + '" alt="' + alt(e) + '" loading="lazy" />';
        return '<a class="rz-work fh-project rv" href="' + esc(e.href) + '"><span class="rz-work-media">' + media + '</span>' + cap(e) + '</a>';
      }).join('');
      stackMotion(stack);
    }
    if (grid) grid.innerHTML = rest.map(function(e){ return '<figure class="rv"><a class="fh-project" href="' + esc(e.href) + '"><img src="' + esc(e.image) + '" alt="' + alt(e) + '" loading="lazy" />' + cap(e) + '</a></figure>'; }).join('');
    if (window.rzFxScan) window.rzFxScan();
  }
  function start(){
    if (!document.querySelector('.rz-home')) return;
    // Wait briefly for the shared loop helper (rz-fx.js); covers are the fallback if it never arrives.
    var helper = new Promise(function(done){ var n = 0; (function wait(){ if (window.rzLoopHTML || n++ > 30) done(); else setTimeout(wait, 50); })(); });
    Promise.all([fetch('/home-projects.json').then(function(r){ return r.ok ? r.json() : []; }), helper]).then(function(v){ build(v[0]); }).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
