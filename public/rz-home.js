// Homepage (design system v2): flagship case studies and the recent client work marquee come from /case-studies.json.
// Facts are rendered as written there; nothing is invented here.
(function(){
  document.documentElement.classList.add('rz-home-page');
  function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  // Cover chain: YouTube maxres, then hqdefault (only where it would not be enlarged past 1.15x), then the local cover.
  function nextCover(img){
    var id = img.getAttribute('data-yt'), local = img.getAttribute('data-local'), stage = img.getAttribute('data-stage');
    // hqdefault is the YouTube size that exists. maxresdefault often 404s, so it is never requested.
    if (stage === 'local' && id) { img.setAttribute('data-stage', 'hq'); img.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; return; }
    if (stage !== 'local' && local && stage !== 'hq') { img.setAttribute('data-stage', 'local'); img.src = local; return; }
    img.setAttribute('data-stage', 'none');
    var box = img.closest('.rz-case-media'); if (box) box.classList.add('is-empty'); // palette cover shows instead of a broken image
  }
  function watchCover(img){
    function check(){ if (img.getAttribute('data-stage') !== 'local' && img.naturalWidth <= 120) nextCover(img); } // YouTube answers a 120px placeholder when a size is missing
    img.addEventListener('error', function(){ nextCover(img); });
    img.addEventListener('load', check);
    if (img.complete) { if (img.naturalWidth) check(); else nextCover(img); }
  }
  // Sharp stills already used on the page. A card always has a picture, never a black box.
  var STILLS = {
    'just-call-me-ess-b': '/hero/ess-b.jpg',
    'we-the-ones-monee-fingaz-1cuzzmn': '/images/fingaz-we-the-ones-poster.jpg',
    'sefra-cozal': '/covers/sefra-cozal-16x9.webp', // Shelter frame of Cozal, face fully in the 16:9 card.
    'jsal-rising-phoenix': '/hero/jsal.jpg',
    'runners-club': '/covers/runners-club-16x9.webp',
    'cafe-drambuie': '/media/cases/cafe-drambuie/poster.jpg',
    'house-of-horror-2026': '/projects/house-of-horror-2026/poster.jpg',
    'semiah-after-the-night-ends': '/covers/semiah-after-the-night-ends-16x9.webp'
  };
  function caseCard(c, i, total){
    var media;
    var still = STILLS[c.slug];
    if (still || c.youtube || c.cover) {
      var cover = (window.RZ_COVERS && window.RZ_COVERS[c.slug]) || {};
      if (cover.cover) still = cover.cover;
      else if (!still && (cover.poster || cover.hero)) still = cover.poster || cover.hero;
      if (!still && c.cover) still = c.cover;
      var src = still || (c.youtube ? 'https://i.ytimg.com/vi/' + encodeURIComponent(c.youtube) + '/hqdefault.jpg' : '');
      // A portrait cover needs its own crop. The focal point is stored with that one picture.
      var spot = cover.focal || cover.focus || ({ 'jsal-rising-phoenix': '40% 20%', 'runners-club': '50% 8%', 'semiah-after-the-night-ends': 'center 40%' }[c.slug] || '');
      var face = spot ? ' style="object-position:' + String(spot).replace(/"/g, '') + '"' : '';
      media = '<span class="rz-case-media"><img src="' + esc(src) + '" alt="' + esc(c.title + (c.client ? ' by ' + c.client : '')) + '" decoding="async"' + face + ' /></span>';
    } else {
      media = '<span class="rz-case-media rz-spectral is-empty"><span class="rz-case-big">' + esc(c.title) + '</span></span>';
    }
    // The visible label follows the work itself. A podcast is never called a film.
    // A music piece is labeled Music. A campaign stays a campaign.
    var cat = c.category === 'event' ? 'Event' : c.category === 'commercial' ? 'Campaign' : c.category === 'music' ? 'Music' : (window.rzWorkLabel ? window.rzWorkLabel(c) : ((c.discipline && c.discipline[0]) || ''));
    return '<a class="rz-case" href="/project/' + encodeURIComponent(c.slug) + '"><span class="rz-case-in">'
      + media
      + '<span class="rz-case-body"><span class="rz-mono rz-case-cat">' + esc(cat) + '</span><span class="rz-case-title" data-rz-split>' + esc(c.title) + '</span><span class="rz-case-client">' + esc(c.client) + (c.year || c.released ? ' \u00b7 ' + esc(c.year || c.released) : '') + '</span></span></span></a>';
  }
  // The recent strip links a name only when that project has a real page.
  var RECENT_PAGES = { 'house of horror 2026': '/project/house-of-horror-2026', 'after the night ends': '/project/semiah-after-the-night-ends', 'recess': '/project/recess' };
  function recentPill(item){
    if (/kid logi|world cup anthem/i.test(String(item))) return '';
    var m = /^(.*?)\s*\((.*)\)\s*$/.exec(String(item));
    var name = m ? m[1] : String(item);
    var href = RECENT_PAGES[name.toLowerCase()];
    var inner = '<b>' + esc(name) + '</b>' + (m ? '<span class="rz-mono">' + esc(m[2]) + '</span>' : '');
    return href ? '<a class="rz-recent-pill rz-glass" href="' + href + '">' + inner + '</a>' : '<span class="rz-recent-pill rz-glass">' + inner + '</span>';
  }
  function build(data){
    // One piece per client on this row. A case marked home:false stays on its own page.
    var seenClient = {};
    var cases = ((data && data.caseStudies) || []).filter(function(c){
      if (!c || !c.slug || !c.title || c.home === false) return false;
      if (/saunoa/i.test(c.slug + ' ' + c.title + ' ' + (c.client || ''))) return false;
      if (window.rzIsArchiveOnly && window.rzIsArchiveOnly(c)) return false;
      var key = String(c.client || '').toLowerCase();
      if (!key || seenClient[key]) return false;
      seenClient[key] = 1;
      return true;
    });
    var grid = document.getElementById('rzCases');
    var work = document.getElementById('work');
    if (!cases.length && work) work.remove();
    else if (grid) {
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
    var recent = document.getElementById('rzRecent');
    var seenRecent = {};
    var items = ((data && data.recentClientWork) || []).filter(function(item){
      if (/kid logi|world cup anthem/i.test(String(item))) return false;
      // The eBay Live pill and the JSAL "Live, 2026" pill stay on Discover only.
      var label = String(item).split("(")[0].trim().toLowerCase();
      if (label === "ebay live" || label === "jsal") return false;
      var name = String(item).split('(')[0].trim().toLowerCase();
      if (seenRecent[name]) return false;
      seenRecent[name] = 1;
      return true;
    });
    if (recent && items.length) {
      var row = items.map(recentPill).join('');
      recent.innerHTML = '<div class="rz-marquee-track"><div class="rz-marquee-set">' + row + '</div><div class="rz-marquee-set" aria-hidden="true">' + row + '</div></div>';
    }
    if (window.rzFxScan) window.rzFxScan();
  }
  // Name strip under the film. Each name once.
  var NAMES = ['Cozal', 'MONEE FINGAZ', 'Carina', 'Ess B', 'Vampurp', 'BK Whiskey', 'Lex Carter', 'Vero Media', 'Maison Flvme', 'JSAL', "Runner's Club"];
  function names(){
    var el = document.getElementById('rzNames'); if (!el) return;
    var row = NAMES.map(function(n){ return '<span>' + esc(n) + '</span>'; }).join('');
    el.innerHTML = '<div class="rz-names-set">' + row + '</div><div class="rz-names-set" aria-hidden="true">' + row + '</div>';
  }
  // One full-width film. Six thumbnails switch it. One piece per artist.
  // HD files in /hero/<slug> win. The paths below are the fallback already in the repo.
  // View counts were checked 15 Dec 2026. Brands and JSAL have no public count.
  var REEL = [
    { file: 'ess-b', title: 'Just Call Me', who: 'Ess B', slug: 'just-call-me-ess-b', views: 168560, yt: '2Nuyr57Xe3o', video: '/videos/ess-b-just-call-me.mp4', poster: '/images/ess-b-just-call-me-thumb.webp' },
    { file: 'we-the-ones', title: 'We The Ones', who: 'MONEE FINGAZ x 1CUZZMN', slug: 'we-the-ones-monee-fingaz-1cuzzmn', views: 167272, yt: 'IDnaGbAzRlk', video: '/videos/fingaz-we-the-ones.mp4', poster: '/images/fingaz-we-the-ones-poster.jpg' },
    { file: 'sefra', title: 'Sefra', who: 'Cozal', slug: 'sefra-cozal', views: 101029, yt: 'WLpDRh8JsxY', video: '/__l5e/assets-v1/c61cdc0d-14ef-4698-a361-3cbe05ac8be6/cozal-sefra.mp4', poster: '/covers/rz-cover-cozal-sefra.jpg' },
    { file: 'jsal', title: 'Rising Phoenix', who: 'JSAL', slug: 'jsal-rising-phoenix', views: 0, yt: '', video: '/videos/rz-jsal-rising-phoenix.mp4', poster: '/covers/rz-cover-jsal-rising-phoenix.jpg', tall: true, focus: 'center 34%' },
    { file: 'runners-club', title: "Runner's Club", who: "Runner's Club", slug: 'runners-club', views: 0, yt: '', video: '/videos/rc1.mp4', poster: '/images/rc1-thumb.webp' }
  ];
  function count(n){ return n ? n.toLocaleString('en-CA') + ' YouTube views' : ''; }
  function postersOf(item){
    // covers.json wins, so a new still can replace a card without a layout change.
    var cover = window.RZ_COVERS && window.RZ_COVERS[item.slug];
    var listed = cover && (cover.hero || cover.poster);
    var list = listed ? [listed] : [];
    list.push('/hero/' + item.file + '.jpg');
    if (item.yt) list.push('https://i.ytimg.com/vi/' + item.yt + '/hqdefault.jpg');
    if (item.poster) list.push(item.poster);
    return list;
  }
  function advancePoster(img, chain, at){
    function step(){
      if (at.n >= chain.length) return;
      img.src = chain[at.n++];
    }
    img.onerror = step;
    img.onload = function(){ if (img.naturalWidth && img.naturalWidth <= 120) step(); };
    step();
  }
  // The stage plays one reel. A poster shows until the file can play. HD in /hero wins over the older clip.
  function reel(){
    var box = document.getElementById('rzReel'); if (!box) return;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var i = 0, alive = true;
    box.className = 'rz-stage';
    // Media sits in its own panel so a vertical film can stand beside the title on a wide screen.
    box.innerHTML = '<div class="rz-stage-frame"><div class="rz-stage-media"><img class="rz-stage-poster" alt="" /><video class="rz-stage-video" muted loop playsinline autoplay></video></div><div class="rz-stage-meta"><a class="rz-stage-link"><b class="rz-stage-name"></b><span class="rz-stage-who"></span></a><span class="rz-stage-views"></span></div></div><div class="rz-stage-thumbs" role="tablist" aria-label="Featured films"></div>';
    var frame = box.querySelector('.rz-stage-frame');
    var poster = box.querySelector('.rz-stage-poster');
    var video = box.querySelector('.rz-stage-video');
    var link = box.querySelector('.rz-stage-link');
    var views = box.querySelector('.rz-stage-views');
    var thumbs = box.querySelector('.rz-stage-thumbs');
    video.muted = true; video.defaultMuted = true; video.setAttribute('playsinline', '');
    // Weak stills stay off this row. Saunoa is never a hero.
    var row = REEL.filter(function(item){
      var cover = window.RZ_COVERS && window.RZ_COVERS[item.slug];
      return !(cover && cover.weak) && !/saunoa/i.test(item.slug);
    });
    if (!row.length) return;
    thumbs.innerHTML = row.map(function(item, n){
      var pos = item.slug === 'jsal-rising-phoenix' ? '40% 20%' : 'center';
      return '<button type="button" role="tab" data-i="' + n + '" aria-pressed="' + (n === 0 ? 'true' : 'false') + '" aria-label="' + esc(item.title + ', ' + item.who) + '"><img alt="" style="object-position:' + pos + '" /></button>';
    }).join('');
    function paintPoster(item){ advancePoster(poster, postersOf(item), { n: 0 }); }
    function show(n){
      i = (n + row.length) % row.length;
      var item = row[i];
      // Vertical films get a 9:16 panel. Landscape films stay a wide stage. No side bars either way.
      box.classList.remove('is-tall');
      frame.style.setProperty('--focus', item.slug === 'jsal-rising-phoenix' ? '40% 20%' : 'center');
      paintPoster(item);
      link.href = '/project/' + item.slug;
      link.querySelector('.rz-stage-name').textContent = item.title;
      link.querySelector('.rz-stage-who').textContent = item.who;
      views.textContent = count(item.views);
      views.hidden = !item.views;
      Array.prototype.forEach.call(thumbs.children, function(btn, k){
        btn.setAttribute('aria-pressed', k === i ? 'true' : 'false');
        var img = btn.querySelector('img');
        if (!img.getAttribute('src')) advancePoster(img, postersOf(row[k]), { n: 0 });
      });
      video.onerror = function(){
        var local = item.video;
        if (video.getAttribute('src') !== local && local) { video.src = local; var p = video.play(); if (p && p.catch) p.catch(function(){}); }
        else { video.removeAttribute('src'); video.classList.remove('is-on'); }
      };
      if (still) { video.removeAttribute('src'); video.classList.remove('is-on'); return; }
      video.classList.remove('is-on');
      video.poster = poster.currentSrc || poster.src || '';
      var cover = window.RZ_COVERS && window.RZ_COVERS[item.slug];
      var loop = cover && (cover.loop16x9 || cover.loop);
      video.src = loop || ('/hero/' + item.file + '.mp4');
      var play = video.play(); if (play && play.catch) play.catch(function(){});
    }
    video.addEventListener('playing', function(){ video.classList.add('is-on'); });
    thumbs.addEventListener('click', function(e){
      var btn = e.target.closest('button'); if (!btn) return;
      show(Number(btn.getAttribute('data-i')) || 0);
    });
    box.addEventListener('keydown', function(e){
      if (e.key === 'ArrowRight') { e.preventDefault(); show(i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1); }
    });
    box.tabIndex = 0;
    if ('IntersectionObserver' in window) new IntersectionObserver(function(es){
      alive = es[es.length - 1].isIntersecting;
      if (!alive && !video.paused) video.pause();
      else if (alive && !still && video.src) { var p = video.play(); if (p && p.catch) p.catch(function(){}); }
    }, { threshold: 0.2 }).observe(frame);
    show(0);
  }
  function shopTeaser(){
    var box = document.getElementById('rzShopTeaser'); if (!box || box.querySelector('img')) return;
    fetch('/shop-catalog.json').then(function(r){ return r.ok ? r.json() : null; }).then(function(data){
      var rows = ((data && data.products) || []).filter(function(p){ return p && p.images && p.images[0] && /^https:/.test(String(p.images[0].src)) && !/indol/i.test(p.title + p.handle + (p.collection || '')); }).slice(0, 3);
      if (!rows.length) return;
      box.innerHTML = rows.map(function(p){ var src = String(p.images[0].src); if (!/[?&]width=/.test(src)) src += (src.indexOf('?') >= 0 ? '&' : '?') + 'width=800'; return '<img src="' + esc(src) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async" />'; }).join('');
    }).catch(function(){});
  }
  function start(){
    if (!document.querySelector('.rz-home')) return;
    names(); shopTeaser();
    var os = document.querySelector('[data-rz-rhozeos]'); if (os && window.rzRhozeosUrl) os.href = window.rzRhozeosUrl;
    // Covers load before the hero, so a weak flag can keep a still off the row and the 16:9 file is the one that plays.
    fetch('/covers.json').then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }).then(function(covers){
      window.RZ_COVERS = covers || {};
      reel();
      return fetch('/case-studies.json').then(function(r){ return r.ok ? r.json() : null; });
    }).then(build).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
