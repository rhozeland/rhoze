// Homepage: real project covers only. Fills the hero peek row, the stacked featured works and the full art grid
// from /home-projects.json (the same public registry Discover uses). No invented titles, stats or badges.
(function(){
  document.documentElement.classList.add('rz-home-page');
  var FEATURED = ['Mansa Musa', 'Just Call Me', 'Feel Like A Superhero', 'Figure It Out', 'Holy Water'];
  function key(s){ return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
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
  // Covers are never enlarged past 1.15x their file size: wide covers fill the panel, square, tall or small ones sit beside their title.
  function fitCover(img){
    var w = img.naturalWidth, h = img.naturalHeight, card = img.closest('.rz-work');
    if (!w || !h || !card) return;
    if (w / h >= 1.4 && w >= 900) { card.style.maxWidth = Math.round(w * 1.15) + 'px'; return; }
    card.classList.add('is-art');
    img.parentNode.style.setProperty('--art-max', Math.round(Math.min(w, h) * 1.15) + 'px');
  }
  // The big hero clip stays on the singer: skip the 3.9-5.3s close-up. Reduced motion keeps the poster.
  function heroSkip(){
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var v = document.querySelector('.rz-hero-card-a video');
    if (v) v.addEventListener('timeupdate', function(){ if (v.currentTime >= 3.9 && v.currentTime < 5.3) v.currentTime = 5.3; });
  }
  function build(entries){
    var real = entries.filter(function(e){ return e && e.image && e.title && e.href && !(window.rzIsHiddenPublic && window.rzIsHiddenPublic(e)); });
    var featured = FEATURED.map(function(k){ return real.find(function(e){ return key(e.title) === key(k); }); }).filter(Boolean);
    var rest = real.filter(function(e){ return featured.indexOf(e) < 0; });
    var peek = document.getElementById('rzPeek'), stack = document.getElementById('rzStack'), grid = document.getElementById('rzGrid');
    if (peek) peek.innerHTML = ['/images/rc4-thumb.webp', '/images/rc1-thumb.webp', '/images/carina-lucky-charm-thumb.webp', '/images/rhozeland-fus-thumb.webp'].map(function(image){ return '<img src="' + image + '" alt="" decoding="async" />'; }).join('');
    if (stack) {
      // Featured works show their own artwork, never unrelated studio footage.
      stack.innerHTML = featured.map(function(e){
        var media = '<img src="' + esc(e.image) + '" alt="' + alt(e) + '" loading="lazy" decoding="async" sizes="(min-width: 901px) min(1380px, 92vw), 100vw" />';
        var copy = '<span class="rz-work-copy"><span class="rz-work-title">' + esc(e.title) + '</span><span class="rz-cap"><span>' + esc(who(e.artist)) + '</span><span>' + esc(e.tag || '') + '</span></span></span>';
        return '<a class="rz-work fh-project rv" href="' + esc(e.href) + '"><span class="rz-work-media">' + media + '</span>' + copy + cap(e) + '</a>';
      }).join('');
      Array.prototype.forEach.call(stack.querySelectorAll('.rz-work-media img'), function(img){
        if (img.complete && img.naturalWidth) fitCover(img); else img.addEventListener('load', function(){ fitCover(img); });
      });
      stackMotion(stack);
    }
    if (grid) grid.innerHTML = rest.map(function(e){ return '<figure class="rv"><a class="fh-project" href="' + esc(e.href) + '"><img src="' + esc(e.image) + '" alt="' + alt(e) + '" loading="lazy" />' + cap(e) + '</a></figure>'; }).join('');
    if (window.rzFxScan) window.rzFxScan();
  }
  function start(){
    if (!document.querySelector('.rz-home')) return;
    heroSkip();
    fetch('/home-projects.json').then(function(r){ return r.ok ? r.json() : []; }).then(build).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
