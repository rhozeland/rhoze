// Homepage (design system v2): flagship case studies and the recent client work marquee come from /case-studies.json.
// Facts are rendered as written there; nothing is invented here.
(function(){
  document.documentElement.classList.add('rz-home-page');
  function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  // The big hero clip stays on the singer: skip the 3.9-5.3s close-up. Reduced motion keeps the poster.
  function heroSkip(){
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var v = document.querySelector('.rz-hero-card-a video');
    if (v) v.addEventListener('timeupdate', function(){ if (v.currentTime >= 3.9 && v.currentTime < 5.3) v.currentTime = 5.3; });
  }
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
    var style = stops.length === 3 ? ' style="--s1:' + esc(stops[0]) + ';--s2:' + esc(stops[1]) + ';--s3:' + esc(stops[2]) + '"' : '';
    var media;
    if (c.youtube || c.cover) {
      var src = c.youtube ? 'https://i.ytimg.com/vi/' + encodeURIComponent(c.youtube) + '/maxresdefault.jpg' : c.cover;
      media = '<span class="rz-case-media rz-spectral"><img src="' + esc(src) + '" alt="' + esc(c.title + ' by ' + c.client) + '" loading="lazy" decoding="async" data-stage="' + (c.youtube ? 'max' : 'local') + '"'
        + (c.youtube ? ' data-yt="' + esc(c.youtube) + '"' : '') + (c.cover ? ' data-local="' + esc(c.cover) + '"' : '') + ' /></span>';
    } else {
      media = '<span class="rz-case-media rz-spectral is-empty"><span class="rz-case-big">' + esc(c.title) + '</span></span>';
    }
    var chips = (c.discipline || []).map(function(d){ return '<span>' + esc(d) + '</span>'; }).join('');
    return '<a class="rz-case rz-spectral rv" href="/project/' + encodeURIComponent(c.slug) + '"' + style + '><span class="rz-case-in">'
      + media
      + '<span class="rz-case-tags"><span class="rz-mono">' + esc(palette) + '</span><span class="rz-mono">' + pad(i + 1) + '/' + pad(total) + '</span></span>'
      + '<span class="rz-case-body"><span class="rz-case-title">' + esc(c.title) + '</span><span class="rz-case-client">' + esc(c.client) + (c.released ? ' \u00b7 ' + esc(c.released) : '') + '</span>'
      + '<span class="rz-chips">' + chips + '</span></span></span></a>';
  }
  function recentPill(item){
    var m = /^(.*?)\s*\((.*)\)\s*$/.exec(String(item));
    return '<span class="rz-recent-pill rz-glass"><b>' + esc(m ? m[1] : item) + '</b>' + (m ? '<span class="rz-mono">' + esc(m[2]) + '</span>' : '') + '</span>';
  }
  function build(data){
    var cases = ((data && data.caseStudies) || []).filter(function(c){ return c && c.slug && c.title && !(window.rzIsHiddenPublic && window.rzIsHiddenPublic(c)); });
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
  function start(){
    if (!document.querySelector('.rz-home')) return;
    heroSkip();
    var os = document.querySelector('[data-rz-rhozeos]'); if (os && window.rzRhozeosUrl) os.href = window.rzRhozeosUrl;
    fetch('/case-studies.json').then(function(r){ return r.ok ? r.json() : null; }).then(build).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
