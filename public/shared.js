// Shared JS for all Rhozeland pages
// Public exclusion lists (owner ruling Dec 12 2026), mirrored for React in src/lib/hidden-public.ts.
// RZ_HIDDEN_PUBLIC matches as a substring; RZ_HIDDEN_PUBLIC_EXACT matches a whole slug only, so short slugs never hide other work.
window.RZ_HIDDEN_PUBLIC = ["teelo", "steelo", "songwriting camp", "annabelle", "pump.fun", "pumpfun", "1st spliff", "1st-spliff", "toronto academy", "toronto-academy", "toronto emc", "toronto-emc"];
// Names that never appear in public credits: an entry credited only to them is hidden, and they are dropped from shared credits.
window.RZ_HIDDEN_NAMES = ["indoléstic", "indolestic", "annabelle"];
window.rzPublicArtists = function(artist){ return String(artist == null ? '' : artist).split(',').map(function(n){ return n.trim(); }).filter(function(n){ return n && window.RZ_HIDDEN_NAMES.indexOf(n.toLowerCase()) < 0; }); };
window.RZ_HIDDEN_PUBLIC_EXACT = ["d", "lala", "fefe", "jean-collection-1e8a", "winter", "winter-blues", "rhozeland-01de", "rc-runner-s-club", "u-outta-know-young-teelo", "sofina-young-teelo", "photoshoot-young-teelo", "photoshoot-young-teelo-2", "my-love-young-teelo", "angry-mortgage-podcast-indolestic-marv", "who-runs-the-world-runner-s-club", "true-north-transparency-true-north-transparency", "server-incognito-indolestic", "privilege-jevy", "lost-straightdizzy", "collection-2-straightdizzy-indolestic", "89-32-rhozeland-roosevelth-straightdizzy-indolestic", "indo-lelonglegs-indolestic", "hacking-the-tower-indolestic"];
window.rzIsHiddenPublic = function(){
  var args = Array.prototype.slice.call(arguments);
  var last = function(h){ return typeof h === 'string' ? h.split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop().toLowerCase() : ''; };
  var text = args.map(function(v){ return v && typeof v === 'object' ? [v.title, v.name, v.slug, v.href, v.artist].join(' ') : String(v == null ? '' : v); }).join(' ').toLowerCase();
  if (window.RZ_HIDDEN_PUBLIC.some(function(k){ return text.indexOf(k) >= 0; })) return true;
  if (args.some(function(v){ return v && typeof v === 'object' && [v.artist, v.name, v.client].some(function(f){ return typeof f === 'string' && f.trim() && !window.rzPublicArtists(f).length; }); })) return true;
  return args.some(function(v){ return v && typeof v === 'object' && [String(v.slug || '').toLowerCase(), String(v.id || '').toLowerCase(), last(v.href)].some(function(s){ return s && window.RZ_HIDDEN_PUBLIC_EXACT.indexOf(s) >= 0; }); });
};
// Test, QA, preview and sample accounts stay off public lists. Direct profile URLs still open.
window.RZ_PUBLIC_CREATOR_QS = '&display_name=not.ilike.%25preview%25&display_name=not.ilike.%25(sample)%25&display_name=not.ilike.%25%40%25&slug=not.ilike.%25preview%25&slug=not.ilike.%25sample%25&display_name=not.ilike.test&display_name=not.ilike.test%20%25&display_name=not.ilike.%25%20test&display_name=not.ilike.%25%20test%20%25&display_name=not.ilike.qa&display_name=not.ilike.qa%20%25&display_name=not.ilike.%25%20qa&display_name=not.ilike.%25%20qa%20%25&slug=not.ilike.test&slug=not.ilike.test-%25&slug=not.ilike.%25-test&slug=not.ilike.%25-test-%25&slug=not.ilike.qa&slug=not.ilike.qa-%25&slug=not.ilike.%25-qa&slug=not.ilike.%25-qa-%25';
window.rzIsHiddenProfile = function(name, slug){
  var label = String(name || ''), handle = String(slug || '');
  if (/\(sample\)|@/i.test(label) || /preview|sample/i.test(label) || /preview|sample/i.test(handle)) return true;
  if (/(^|[^a-z0-9])(test|qa|preview|sample)([^a-z0-9]|$)/i.test(label) || /(^|[^a-z0-9])(test|qa|preview|sample)([^a-z0-9]|$)/i.test(handle)) return true;
  return window.RZ_HIDDEN_NAMES.indexOf(label.trim().toLowerCase()) >= 0;
};
// Archive-only work: real projects that stay in the archive but never take a home, hero, flagship or story spot.
window.RZ_ARCHIVE_ONLY = ["toronto academy of emc", "toronto-academy-of-emc", "teelo", "steelo", "indoléstic", "indolestic", "flaundy", "summer daydream", "summer-daydream"];
// Old public addresses that still name someone who is off the site.
(function () {
  if (!/indolestic/i.test(location.pathname)) return;
  var slug = decodeURIComponent((location.pathname.split("/").filter(Boolean).pop() || "")).toLowerCase();
  var map = {
    "fus-rhozeland-indolestic-straightdizzy-roosevelth-marv": "fus",
    "iceland-pickups-yeriim-straightdizzy-indolestic": "iceland-pickups",
    "server-incognito-indolestic": "server-incognito"
  };
  var dest = map[slug] ? location.pathname.replace(/[^/]*indolestic[^/]*/i, map[slug]) : (/angry-mortgage|^89-32/.test(slug) ? "/podcast" : "/discover.html");
  if (dest !== location.pathname) location.replace(dest + location.search + location.hash);
})();
window.rzIsArchiveOnly = function(){
  var text = Array.prototype.slice.call(arguments).map(function(v){ return v && typeof v === 'object' ? [v.title, v.name, v.slug, v.href, v.artist, v.client].join(' ') : String(v == null ? '' : v); }).join(' ').toLowerCase();
  return window.RZ_ARCHIVE_ONLY.some(function(k){ return text.indexOf(k) >= 0; });
};
(function(){
  function sweep(){
    document.querySelectorAll('a[href],.work-card,[data-project-title]').forEach(function(el){
      var probe = (el.getAttribute('href') || '') + ' ' + (el.getAttribute('data-project-title') || '') + ' ' + (el.classList.contains('work-card') ? el.textContent : '');
      var href = el.getAttribute('href') || '';
      if (!window.rzIsHiddenPublic(probe) && !(/^\/(project|release)\//.test(href) && window.rzIsHiddenPublic({ href: href }))) return;
      var card = el.closest('.work-card,figure,li') || el; card.remove();
    });
  }
  sweep();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sweep);
  window.rzSweepHidden = sweep;
})();
(function(){var s=document.createElement('script');s.src='/project-view.js';document.head.appendChild(s);})();
(function(){var s=document.createElement('script');s.src='/rz-frames.js';document.head.appendChild(s);})();
// Embedded sections inherit the outer homepage frame instead of adding a second gutter.
(function(){
  var embedded = new URLSearchParams(location.search).get('embed') === '1';
  try { embedded = embedded || window.self !== window.top; } catch(e) { embedded = true; }
  document.documentElement.classList.toggle('site-embedded', embedded);
})();

// Create modal — injected once on every page
(function(){
  // Pool of recent projects — 3 random are picked each time the modal opens
  var producePool = [
    { img: '/images/fingaz-mansa-musa-thumb.webp', tag: 'Music', title: 'Mansa Musa', artist: 'MONEE FINGAZ' },
    { img: '/images/rhozeland-fus-thumb.webp', tag: 'EP', title: 'FUS', artist: 'Rhozeland' },
    { img: '/images/holy-water-thumb.webp', tag: 'Music', title: 'Holy Water', artist: 'Cozal' },
    { img: '/images/vampurp-2027-thumb.webp', tag: 'Music', title: '2027', artist: 'Vampurp' },
    { img: '/images/fingaz-superhero-thumb.webp', tag: 'Music', title: 'Feel Like A Superhero', artist: 'MONEE FINGAZ' },
    { img: '/images/carina-lucky-charm-thumb.webp', tag: 'Reel', title: 'Lucky Charm', artist: 'Carina' },
    { img: '/images/straightdizzy-the-only-reason-thumb.webp', tag: 'Music', title: 'The Only Reason', artist: 'Straightdizzy' },
    { img: '/images/bk-whiskey-mma-thumb.webp', tag: 'Campaign', title: 'United MMA', artist: 'BK Whiskey' }
  ];
  var produceSlides = pickRandom(producePool, 3);
  function pickRandom(arr, n){
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy.slice(0, n);
  }
  function reshuffleProduce(){ produceSlides = pickRandom(producePool, 3); }

  // Distribute card — Creator OS preview rotates through content types
  var EQ_HTML = (function(){
    var bars = '';
    for (var i = 0; i < 10; i++) {
      bars += '<span></span>';
    }
    return bars;
  })();
  var ICON = {
    music: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    drop: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M7 7h10v10"/></svg>',
    space: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>',
    event: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    rewards: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.5h-4a1.5 1.5 0 0 0 0 3h3a1.5 1.5 0 0 1 0 3h-4M12 7.5V9M12 15v1.5"/></svg>'
  };
  var INDICATOR = {
    music: EQ_HTML,
    drop: '<span style="font-size:0.5rem;font-weight:500;letter-spacing:0.14em;text-transform:uppercase;color:rgba(255,255,255,0.85)">Out now · Album</span>',
    space: '<span style="display:inline-flex;align-items:center;gap:4px;font-size:0.5rem;font-weight:500;color:rgba(255,255,255,0.85)"><span style="width:6px;height:6px;border-radius:50%;background:hsl(135 80% 55%);animation:cm-eq 1.4s ease-in-out infinite"></span>12 in space</span>',
    event: '<span style="font-size:0.5rem;font-weight:500;letter-spacing:0.14em;text-transform:uppercase;color:rgba(255,255,255,0.85)">Sat · 8 PM · RSVP</span>',
    rewards: '<span style="position:relative;display:block;height:5px;width:100%;border-radius:999px;background:rgba(255,255,255,0.15);overflow:hidden"><span style="position:absolute;inset:0;width:62%;border-radius:999px;background:var(--rhoze-accent-gradient)"></span></span>'
  };
  var distSlides = [
    { kind:'music',   tag: 'Now Playing',     title: 'FUS: Rhozeland',         cover: '#231F20' },
    { kind:'drop',    tag: 'New Drop',        title: 'Saint Flair West', cover: '#231F20' },
    { kind:'space',   tag: 'Live Space',      title: 'Creator Roundtable · 12', cover: '#231F20' },
    { kind:'event',   tag: 'Upcoming Event',  title: 'Land Sessions · LA',      cover: '#231F20' },
    { kind:'rewards', tag: '$Rhoze Rewards',  title: 'Tier 3 · Citizen +250',   cover: '#231F20' }
  ];
  var distIdx = 0;
  var distTimer = null;
  function applyDistSlide(i){
    var modal = document.getElementById('createModal');
    if (!modal) return;
    var cover = modal.querySelector('.cm-app__cover');
    var tag = modal.querySelector('.cm-app__tag');
    var title = modal.querySelector('.cm-app__drop-title');
    var meta = modal.querySelector('.cm-app__player-meta');
    var eq = modal.querySelector('.cm-app__eq');
    var play = modal.querySelector('.cm-app__play');
    if (!cover || !tag || !title || !meta) return;
    var s = distSlides[i % distSlides.length];
    meta.style.transition = 'opacity .28s ease, transform .28s ease';
    cover.style.transition = 'opacity .35s ease';
    if (play) play.style.transition = 'opacity .28s ease';
    meta.style.opacity = '0';
    meta.style.transform = 'translateY(-3px)';
    cover.style.opacity = '0';
    if (play) play.style.opacity = '0';
    setTimeout(function(){
      tag.textContent = s.tag;
      title.textContent = s.title;
      cover.style.background = s.cover;
      if (eq) {
        // Swap class so non-music slides don't inherit `.cm-app__eq span` height animation
        eq.className = s.kind === 'music' ? 'cm-app__eq' : 'cm-app__indicator';
        if (s.kind !== 'music') {
          eq.style.cssText = 'display:flex;align-items:center;gap:6px;height:10px;margin-top:1px';
        } else {
          eq.style.cssText = '';
        }
        eq.innerHTML = INDICATOR[s.kind] || '';
      }
      if (play) play.innerHTML = ICON[s.kind] || ICON.music;
      meta.style.opacity = '1';
      meta.style.transform = 'translateY(0)';
      cover.style.opacity = '1';
      if (play) play.style.opacity = '1';
    }, 200);
  }
  function startDistAuto(){
    stopDistAuto();
    distIdx = 0;
    applyDistSlide(0);
    distTimer = setInterval(function(){ distIdx = (distIdx + 1) % distSlides.length; applyDistSlide(distIdx); }, 2800);
  }
  function stopDistAuto(){ if (distTimer) { clearInterval(distTimer); distTimer = null; } }

  function ensureModal(){
    var existing = document.getElementById('createModal');
    if (existing) existing.parentNode.removeChild(existing);
    var arrow = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M7 7h10v10"/></svg>';
    var slidesHtml = produceSlides.map(function(s, i){
      return '<div class="cm-slide' + (i===0?' is-active':'') + '" data-cm-slide="' + i + '">'
        + '<img src="' + s.img + '" alt="' + s.title + ': ' + s.artist + '" loading="lazy" />'
        + '<div class="cm-slide__meta">'
        +   '<span class="cm-slide__tag">' + s.tag + '</span>'
        +   '<div class="cm-slide__title">' + s.title + '</div>'
        +   '<div class="cm-slide__artist">' + s.artist + '</div>'
        + '</div>'
        + '</div>';
    }).join('');
    var dotsHtml = produceSlides.map(function(_, i){
      return '<button type="button" class="cm-dot' + (i===0?' is-active':'') + '" data-cm-dot="' + i + '" aria-label="Slide ' + (i+1) + '"></button>';
    }).join('');

    var html = ''
      + '<div class="create-modal" id="createModal" role="dialog" aria-modal="true" aria-labelledby="createModalTitle" hidden>'
      +   '<div class="create-modal__overlay" data-create-close></div>'
      +   '<div class="create-modal__panel">'
      +     '<div class="create-modal__rainbow" aria-hidden="true"></div>'
      +     '<div class="create-modal__inner">'
      +       '<div class="create-modal__head" style="justify-content:flex-end">'
      +         '<button type="button" class="create-modal__close" aria-label="Close" data-create-close>'
      +           '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
      +         '</button>'
      +       '</div>'
      +       '<h2 id="createModalTitle" class="create-modal__title">What are we building next?</h2>'
      +       '<div class="create-modal__grid">'
      +         '<a class="create-card create-card--visual" href="/start.html">'
      +           '<div class="cm-visual cm-visual--produce">'
      +             '<div class="cm-slides" id="cmProduceSlides">' + slidesHtml + '</div>'
      +             '<div class="cm-dots">' + dotsHtml + '</div>'
      +           '</div>'
      +           '<div class="create-card__body create-card__body--compact">'
      +             '<span class="create-card__arrow" aria-hidden="true">' + arrow + '</span>'
      +             '<h3 class="create-card__title">Produce</h3>'
      +             '<p class="create-card__desc create-card__desc--hover">Sessions, visuals, rollout, launch planning.</p>'
      +           '</div>'
      +         '</a>'
      +         '<a class="create-card create-card--visual" href="https://rhozeland.app/" target="_blank" rel="noopener noreferrer">'
      +           '<div class="cm-visual cm-visual--distribute">'
      +             '<div class="cm-app">'
      +               '<div class="cm-app__bar">'
      +                 '<span class="cm-app__brand"><span class="cm-app__logo"></span><span class="cm-app__brand-text">Creator OS</span></span>'
      +                 '<span class="cm-app__live"><span class="cm-app__live-dot"></span>LIVE</span>'
      +               '</div>'
      +               '<div class="cm-app__body">'
      +                 '<div class="cm-app__player">'
      +                   '<div class="cm-app__cover"></div>'
      +                   '<div class="cm-app__player-meta">'
      +                     '<span class="cm-app__tag">Now Playing</span>'
      +                     '<div class="cm-app__drop-title">FUS: Rhozeland</div>'
      +                     '<div class="cm-app__eq" aria-hidden="true">'
      +                       '<span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>'
      +                     '</div>'
      +                   '</div>'
      +                   '<button type="button" class="cm-app__play" tabindex="-1" aria-hidden="true">'
      +                     '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>'
      +                   '</button>'
      +                 '</div>'
      +               '</div>'
      +             '</div>'
      +           '</div>'
      +           '<div class="create-card__body create-card__body--compact">'
      +             '<span class="create-card__arrow" aria-hidden="true">' + arrow + '</span>'
      +             '<h3 class="create-card__title">Distribute</h3>'
      +             '<p class="create-card__desc create-card__desc--hover">Publish, connect, and keep your release moving.</p>'
      +           '</div>'
      +         '</a>'
      +       '</div>'
      +     '</div>'
      +   '</div>'
      + '</div>';
    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    document.body.appendChild(wrap.firstChild);
    var modal = document.getElementById('createModal');
    modal.addEventListener('click', function(e){
      var dot = e.target.closest('[data-cm-dot]');
      if (dot) { e.preventDefault(); setProduceSlide(parseInt(dot.getAttribute('data-cm-dot'), 10)); return; }
      if (e.target.closest('[data-create-close]')) closeCreateModal();
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape') closeCreateModal();
    });
  }

  var produceIdx = 0;
  var produceTimer = null;
  function setProduceSlide(i){
    var slides = document.querySelectorAll('#cmProduceSlides .cm-slide');
    var dots = document.querySelectorAll('#createModal .cm-dot');
    if (!slides.length) return;
    produceIdx = ((i % slides.length) + slides.length) % slides.length;
    slides.forEach(function(el, idx){ el.classList.toggle('is-active', idx === produceIdx); });
    dots.forEach(function(el, idx){ el.classList.toggle('is-active', idx === produceIdx); });
  }
  function startProduceAuto(){
    stopProduceAuto();
    produceTimer = setInterval(function(){ setProduceSlide(produceIdx + 1); }, 3200);
  }
  function stopProduceAuto(){
    if (produceTimer) { clearInterval(produceTimer); produceTimer = null; }
  }

  function open(){
    reshuffleProduce();
    ensureModal();
    var m = document.getElementById('createModal');
    if (!m) return;
    m.hidden = false;
    requestAnimationFrame(function(){ m.classList.add('is-open'); });
    document.documentElement.style.overflow = 'hidden';
    produceIdx = 0;
    setProduceSlide(0);
    startProduceAuto();
    startDistAuto();
  }
  function close(){
    var m = document.getElementById('createModal');
    if (!m) return;
    m.classList.remove('is-open');
    document.documentElement.style.overflow = '';
    stopProduceAuto();
    stopDistAuto();
    setTimeout(function(){ if (!m.classList.contains('is-open')) m.hidden = true; }, 220);
  }
  window.openCreateModal = open;
  window.closeCreateModal = close;
  if (document.readyState !== 'loading') ensureModal();
  else document.addEventListener('DOMContentLoaded', ensureModal);
})();


// One bright look for everyone (owner ruling Dec 13 2026): public pages have no light/dark switch. Only the team portal keeps one.
(function() {
  function applyTheme() {
    // Review URL keeps dark on public pages so contrast can be checked. There is still no public switch.
    var reviewDark = /(?:^|[?&])theme=dark(?:&|$)/.test(location.search);
    document.documentElement.classList.toggle('dark', reviewDark);
  }
  applyTheme();
  window.applyTheme = applyTheme;
})();

// Theme toggle
function toggleTheme() {
  var newMode = 'light'; // kept only so old footer buttons never throw; they are hidden
  document.documentElement.classList.remove('dark');
  // Update toggle button icon
  var btn = document.getElementById('themeToggle');
  if (btn) {
    btn.innerHTML = newMode === 'dark'
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg> <span>Light</span>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg> <span>Dark</span>';
  }
}

// Mobile menu
function toggleMenu() {
  var menu = document.getElementById('mobileMenu');
  var button = document.querySelector('.menu-toggle');
  var isOpen = menu.classList.toggle('open');
  if (button) button.setAttribute('aria-expanded', String(isOpen));
}

function closeMenu() {
  var menu = document.getElementById('mobileMenu');
  var button = document.querySelector('.menu-toggle');
  menu.classList.remove('open');
  if (button) button.setAttribute('aria-expanded', 'false');
}

function closeMobile() {
  closeMenu();
}

// Copy address
function copyAddress(btn, text) {
  navigator.clipboard.writeText(text).then(function() {
    var icon = btn.querySelector('svg');
    if (icon) {
      var original = icon.innerHTML;
      icon.innerHTML = '<polyline points="20 6 9 17 4 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
      setTimeout(function() { icon.innerHTML = original; }, 2000);
    }
  });
}

// Scroll-triggered fade-in animations
var observer = new IntersectionObserver(function(entries) {
  entries.forEach(function(entry) {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, { threshold: 0.1, rootMargin: '-50px' });

document.querySelectorAll('.fade-in').forEach(function(el) {
  observer.observe(el);
});

// Count-up animation
function animateCountUp(el) {
  var target = parseInt(el.getAttribute('data-target'));
  var duration = 2000;
  var startTime = null;

  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    var progress = Math.min((timestamp - startTime) / duration, 1);
    var eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(eased * target);
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = target;
  }
  requestAnimationFrame(step);
}

window.setupHoverVideos = function setupHoverVideos() {
  document.querySelectorAll('[data-hover-video]').forEach(function(card) {
    if (card.dataset.hoverVideoBound === 'true') return;
    // A montage card brings its own 720p and 360p files. The old hover clip stays out of its way.
    if (card.dataset.src) return;

    var video = card.querySelector('.work-video');
    if (!video) return;

    card.dataset.hoverVideoBound = 'true';
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    var wantsPreview = false;

    function startPreview() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      wantsPreview = true;
      if (video.readyState > 0) video.currentTime = 0;
      var playPromise = video.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(function() {
          // Keep the cover in place until a real frame is playing.
          if (wantsPreview) card.classList.add('is-hover-preview');
        }).catch(function() {
          card.classList.remove('is-hover-preview');
        });
      }
    }

    function stopPreview() {
      wantsPreview = false;
      card.classList.remove('is-hover-preview');
      video.pause();
      if (video.readyState > 0) video.currentTime = 0;
    }

    video.addEventListener('playing', function() {
      if (wantsPreview) card.classList.add('is-hover-preview');
    });
    card.addEventListener('mouseenter', startPreview);
    card.addEventListener('mouseleave', stopPreview);
    card.addEventListener('focusin', startPreview);
    card.addEventListener('focusout', stopPreview);
  });
}

var countObserver = new IntersectionObserver(function(entries) {
  entries.forEach(function(entry) {
    if (entry.isIntersecting) {
      animateCountUp(entry.target);
      countObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.5 });

document.querySelectorAll('.count-up').forEach(function(el) {
  countObserver.observe(el);
});

// Update theme toggle button on load
document.addEventListener('DOMContentLoaded', function() {
  var isDark = document.documentElement.classList.contains('dark');
  var btn = document.getElementById('themeToggle');
  if (btn) {
    btn.innerHTML = isDark
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg> <span>Light</span>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg> <span>Dark</span>';
  }

  setupHoverVideos();
});

setupHoverVideos();
// Paper home keeps its first paint still; only intentional card hover/focus loads a preview.
var rzCinemaHome = document.documentElement.matches('html.rz-home-page.rz-cinema, html.rz-paper');
// Montage loops. data-src is the 720p file, data-src-mobile the 360p file, data-poster the still.
// A desktop plays on hover. A phone plays muted while the card is on screen. Less motion keeps the poster.
window.rzArmMontages = function rzArmMontages() {
  // boot-home coordinates the reel and its previews with a single observer.
  if (rzCinemaHome) return;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = window.matchMedia('(max-width: 720px)').matches;
  document.querySelectorAll('.cine-glass-card[data-src], .cine-row[data-src], .work-card[data-src]').forEach(function (card) {
    if (!card.dataset.src || card.dataset.montageBound === '1') return;
    var video = card.querySelector('video');
    if (!video) return;
    card.dataset.montageBound = '1';
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('referrerpolicy', 'no-referrer');
    video.referrerPolicy = 'no-referrer';
    if (card.dataset.poster) video.poster = card.dataset.poster;
    if (reduced) return;
    var wantsPreview = false;
    video.addEventListener('playing', function () {
      if (wantsPreview) card.classList.add('is-playing', 'is-hover-preview');
    });
    function url() {
      return (phone && card.dataset.srcMobile) || card.dataset.src;
    }
    function play() {
      var next = url();
      if (!next) return;
      wantsPreview = true;
      // data-start keeps a card on the face frame instead of whatever the file opens on.
      var start = Number(card.dataset.start || 0);
      var kick = function () {
        if (!wantsPreview) return;
        if (card.dataset.start != null) {
          try { video.currentTime = start; } catch (err) { /* seek waits until metadata */ }
        }
        var pending = video.play();
        if (pending && pending.catch) pending.catch(function () { card.classList.remove('is-playing', 'is-hover-preview'); });
      };
      if (video.getAttribute('src') !== next) {
        video.src = next;
        video.addEventListener('loadeddata', kick, { once: true });
        // preload="none" otherwise waits forever: kick cannot run before a load is requested.
        video.load();
      } else kick();
    }
    function stop() {
      wantsPreview = false;
      card.classList.remove('is-playing', 'is-hover-preview');
      video.pause();
    }
    if (phone) {
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (ents) {
          ents.forEach(function (e) { if (e.isIntersecting) play(); else stop(); });
        }, { threshold: 0.55 });
        io.observe(card);
      }
    } else {
      card.addEventListener('mouseenter', play);
      card.addEventListener('mouseleave', stop);
      card.addEventListener('focusin', play);
      card.addEventListener('focusout', stop);
    }
  });
};
window.rzArmMontages();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.rzArmMontages);
// Shared header, mobile sheet, tab bar and footer for static pages (design spec sections 4-6).
// Mirrors src/components/SiteNav.tsx and SiteFooter.tsx: same classes, labels, icons and order.
(function(){
  var KEY = 'sb-hdlpvcsxyxirywjkhsui-auth-token';
  var API = 'https://hdlpvcsxyxirywjkhsui.supabase.co/rest/v1/';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhkbHB2Y3N4eXhpcnl3amtoc3VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0MTAwMzQsImV4cCI6MjA5Mjk4NjAzNH0.mfI7RcFIMUEH3QzxhtYI7Z2gkm-V2VdKAcGaF6p523w';
  // Same address as RHOZEOS_APP_BASE in src/create/distribution.ts.
  var RHOZEOS = String(window.RHOZEOS_APP_BASE || 'https://rhozeland.app').replace(/\/+$/, '');
  if (/lovable\.app|atlas/i.test(RHOZEOS)) RHOZEOS = 'https://rhozeland.app'; // Public links always open the live RhozeOS app.
  window.rzRhozeosUrl = RHOZEOS;
  var boot = document.createElement('script');
  boot.type = 'module';
  boot.textContent = "import { applyCoinBadges, indexCoinPairs } from '/coin-badges.js';\n"
    + "var API = " + JSON.stringify(API) + ", ANON = " + JSON.stringify(ANON) + ", BASE = " + JSON.stringify(RHOZEOS) + ", pairs = null;\n"
    + "function paint(){ if (!pairs) return; document.querySelectorAll('#projectsGrid, #rzCases').forEach(function(grid){ applyCoinBadges(grid, pairs, BASE); }); }\n"
    + "window.rzPaintOnChain = paint;\n"
    + "window.addEventListener('rz-work-painted', paint);\n"
    + "fetch(API + 'rpc/portfolio_coin_pairs', { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }, body: '{}' })\n"
    + ".then(function(r){ return r.ok ? r.json() : []; }).then(function(rows){ pairs = indexCoinPairs(rows); paint(); }).catch(function(){});";
  if (!rzCinemaHome) document.head.appendChild(boot);
  // Homepage footer stays quiet. Chain and token details do not belong in the main page.
  // Lucide icon paths (stroke 1.75 is set in site-nav.css).
  var I = {"play":"<polygon points=\"6 3 20 12 6 21 6 3\"/>","podcast":"<path d=\"M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z\"/><path d=\"M19 10v2a7 7 0 0 1-14 0v-2\"/><path d=\"M12 19v3\"/>","shop":"<path d=\"M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z\"/><path d=\"M3 6h18\"/><path d=\"M16 10a4 4 0 0 1-8 0\"/>","bell":"<path d=\"M19.3 14.8C20.1 16.4 21 17 21 17H3s3-2 3-9c0-3.3 2.7-6 6-6 1 0 1.9.2 2.8.7\"/><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\"/><path d=\"M15 8h6\"/><path d=\"M18 5v6\"/>","work":"<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>","projects":"<path d=\"M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z\"/><path d=\"M8 10v4\"/><path d=\"M12 10v2\"/><path d=\"M16 10v6\"/>","people":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><path d=\"M16 3.13a4 4 0 0 1 0 7.75\"/>","rewards":"<rect x=\"3\" y=\"8\" width=\"18\" height=\"4\" rx=\"1\"/><path d=\"M12 8v13\"/><path d=\"M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7\"/><path d=\"M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5\"/>","about":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>","create":"<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>","search":"<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>","messages":"<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\"/>","profile":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/><path d=\"M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662\"/>","rhozeos":"<circle cx=\"12\" cy=\"12\" r=\"3\"/><circle cx=\"19\" cy=\"5\" r=\"2\"/><circle cx=\"5\" cy=\"19\" r=\"2\"/><path d=\"M10.4 21.9a10 10 0 0 0 9.941-15.416\"/><path d=\"M13.5 2.1a10 10 0 0 0-9.841 15.416\"/>","theme":"<path d=\"M12 8a2.83 2.83 0 0 0 4 4 4 4 0 1 1-4-4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.9 4.9 1.4 1.4\"/><path d=\"m17.7 17.7 1.4 1.4\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.3 17.7-1.4 1.4\"/><path d=\"m19.1 4.9-1.4 1.4\"/>","external":"<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>","menu":"<line x1=\"4\" x2=\"20\" y1=\"12\" y2=\"12\"/><line x1=\"4\" x2=\"20\" y1=\"6\" y2=\"6\"/><line x1=\"4\" x2=\"20\" y1=\"18\" y2=\"18\"/>","close":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","instagram":"<rect width=\"20\" height=\"20\" x=\"2\" y=\"2\" rx=\"5\" ry=\"5\"/><path d=\"M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z\"/><line x1=\"17.5\" x2=\"17.51\" y1=\"6.5\" y2=\"6.5\"/>","youtube":"<path d=\"M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17\"/><path d=\"m10 15 5-3-5-3z\"/>","music":"<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>","signout":"<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><polyline points=\"16 17 21 12 16 7\"/><line x1=\"21\" x2=\"9\" y1=\"12\" y2=\"12\"/>"};
  function ic(name, size){ return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true">' + I[name] + '</svg>'; }
  function esc(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  // Header essentials. The podcast lives on the About page. RhozeOS stays a quiet footer link, not a nav item.
  var NAV = [['work', 'Work', '/discover.html'], ['shop', 'Shop', '/shop'], ['about', 'About', '/about.html']];
  // Play stays off the pill. The menu and footer carry a quiet text link to /play.
  var FOOT = NAV.slice();
  function isActive(href){
    var t = new URL(href, location.origin), p = location.pathname.replace(/\/index\.html$/, '').replace(/\/$/, '').replace(/\.html$/, '');
    var view = new URLSearchParams(location.search).get('view');
    if (t.pathname === '/podcast' && (p === '/podcast' || p.indexOf('/podcast/') === 0)) return true;
    // /work and /discover.html are the same page, so Work stays the solid item on both.
    if ((t.pathname === '/discover.html' || t.pathname === '/discover') && (p === '/work' || p === '/discover')) return (view || null) === t.searchParams.get('view');
    return p === t.pathname.replace(/\.html$/, '') && (view || null) === t.searchParams.get('view');
  }
  function cur(href){ return isActive(href) ? ' aria-current="page"' : ''; }
  function session(){ try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.access_token ? s : null; } catch(e) { return null; } }
  function tokenFresh(s){ if (!s || !s.access_token) return false; var exp = Number(s.expires_at || 0); return !exp || exp * 1000 > Date.now() + 15000; }
  function sleep(ms){ return new Promise(function(resolve){ setTimeout(resolve, ms); }); }
  // One shared wait: restore the saved session and refresh it before any signed-in request.
  window.rzAuthReady = window.rzAuthReady || function(){
    if (window.__rzAuthReadyPromise) return window.__rzAuthReadyPromise;
    window.__rzAuthReadyPromise = (async function(){
      var s = session();
      if (!s) return null;
      if (tokenFresh(s)) return s;
      var react = !!document.querySelector('script[type="module"]');
      if (react) {
        // React pages load supabase-js, which refreshes on boot. Wait for that write.
        var t0 = Date.now();
        while (Date.now() - t0 < 2500) {
          await sleep(40);
          s = session();
          if (!s) return null;
          if (tokenFresh(s)) return s;
        }
        s = session();
        return tokenFresh(s) ? s : null;
      }
      if (!s.refresh_token) return null;
      try {
        var res = await fetch('https://hdlpvcsxyxirywjkhsui.supabase.co/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: s.refresh_token })
        });
        if (!res.ok) return tokenFresh(session()) ? session() : null;
        var next = await res.json();
        if (!next || !next.access_token) return null;
        var stored = Object.assign({}, s, next);
        if (!stored.expires_at) stored.expires_at = Math.floor(Date.now() / 1000) + Number(next.expires_in || 3600);
        try { localStorage.setItem(KEY, JSON.stringify(stored)); } catch (e) {}
        return stored;
      } catch (e) {
        return tokenFresh(session()) ? session() : null;
      }
    })();
    return window.__rzAuthReadyPromise;
  };
  window.rzAuthReady();
  function get(path, sess){
    // Never send a stale or missing user token. Wait for the refreshed session first.
    return window.rzAuthReady().then(function(fresh){
      var use = fresh && tokenFresh(fresh) ? fresh : null;
      if (!use) return [];
      return fetch(API + path, { headers: { apikey: ANON, Authorization: 'Bearer ' + use.access_token } }).then(function(r){ return r.ok ? r.json() : []; });
    });
  }

  function header(sess){
    var old = document.querySelector('nav.site-nav:not(.rz-hd)');
    if (!old || document.querySelector('header.rz-hd')) return;
    var pill = NAV.map(function(n){
      return '<a class="rz-ib rz-ib-text" href="' + n[2] + '"' + cur(n[2]) + '>' + ic(n[0], 16) + '<span class="rz-nav-label">' + n[1] + '</span></a>';
    }).join('');
    var projectStart = rzCinemaHome ? '/start' : '/create.html?new=1';
    var cachedPhoto = '';
    var cachedName = '';
    try { cachedPhoto = sessionStorage.getItem('rz-nav-avatar') || ''; cachedName = sessionStorage.getItem('rz-nav-name') || ''; } catch (e) {}
    var initial = String((sess && sess.user && (sess.user.user_metadata && (sess.user.user_metadata.display_name || sess.user.user_metadata.full_name) || sess.user.email)) || cachedName || 'You').charAt(0).toUpperCase();
    var signedAvatar = cachedPhoto
      ? '<img src="' + esc(cachedPhoto) + '" alt="" />'
      : '<span class="rz-avatar-fallback" aria-hidden="true">' + esc(initial) + '</span>';
    var account = sess
      ? '<div class="rz-acct"><a class="rz-ib" href="/me" aria-label="Profile" data-rz-avatar>' + signedAvatar + '</a>'
        + '<div class="rz-acct-menu"><div data-rz-acct-menu><a href="/me">' + ic('profile', 16) + 'My profile</a><a href="' + projectStart + '">' + ic('create', 16) + 'Start a project</a><a href="/messages">' + ic('messages', 16) + 'Messages</a><a href="/submissions">' + ic('projects', 16) + 'My submissions</a><button type="button" data-rz-signout>' + ic('signout', 16) + 'Sign out</button></div></div></div>'
      : '<div class="rz-acct"><a class="rz-ib" href="/me" aria-label="Sign in">' + ic('profile', 20) + '</a></div>';
    var h = document.createElement('header');
    h.className = 'site-nav rz-hd';
    h.innerHTML = '<a class="rz-brand" href="/" aria-label="Rhozeland home"><img class="rz-logo-l" src="/images/logo-black.webp" width="1099" height="1049" alt="" /><img class="rz-logo-d" src="/images/logo-white.webp" width="1099" height="1049" alt="" /><span>Rhozeland</span></a>'
      + '<nav class="rz-hd-pill" aria-label="Primary">' + pill + '</nav>'
      + '<div class="rz-hd-right">'
      + account
      + '<a class="rz-cta" href="/start" aria-label="Start a project">' + ic('create', 20) + '<span>Start a project</span></a>'
      + '<button type="button" class="rz-ib rz-hd-menu" aria-label="Open menu" aria-expanded="false" data-rz-menu>' + ic('menu', 20) + '</button></div>';
    old.parentNode.insertBefore(h, old);
    old.classList.remove('site-nav'); old.classList.add('rz-legacy-nav'); old.setAttribute('aria-hidden', 'true');

    var rows = NAV.map(function(n){ return [n[0], n[1], n[2], false]; });
    // Quiet Play row. The walkable house stays a menu link, not a homepage card.
    rows.push(['play', 'Play', '/play', false]);
    rows.push(['create', 'Start a project', '/start', false]);
    rows.push(['projects', 'My submissions', '/submissions', false]);
    // The homepage sheet lists the project button, then Create, and stops there. No second bar at the bottom.
    if (document.documentElement.classList.contains('rz-paper')) rows.push(['projects', 'Create', '/create.html', false]);
    if (sess) rows.push(['profile', 'Profile', '/me', false]);
    var sheet = document.createElement('div');
    sheet.className = 'rz-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'Menu');
    var i = 0;
    sheet.innerHTML = '<button type="button" class="rz-sheet-bg" aria-label="Close menu" data-rz-close></button><div class="rz-sheet-panel">'
      + '<div class="rz-sheet-top"><a class="rz-brand" href="/"><img class="rz-logo-l" src="/images/logo-black.webp" width="1099" height="1049" alt="" /><img class="rz-logo-d" src="/images/logo-white.webp" width="1099" height="1049" alt="" /><span>Rhozeland</span></a><button type="button" class="rz-ib" aria-label="Close menu" data-rz-close>' + ic('close', 20) + '</button></div>'
      + rows.map(function(r){ return '<a class="rz-sheet-row" style="--i:' + (i++) + '" href="' + r[2] + '"' + (r[3] ? ' target="_blank" rel="noopener"' : cur(r[2])) + '>' + ic(r[0], 24) + r[1] + '</a>'; }).join('')
      + (sess ? '<button type="button" class="rz-sheet-row" style="--i:' + (i++) + '" data-rz-signout>' + ic('signout', 24) + 'Sign out</button>'
              : '<a class="rz-sheet-row" style="--i:' + (i++) + '" href="/me">' + ic('profile', 24) + 'Sign in</a>')
      + '</div>';
    document.body.appendChild(sheet); // fixed layers sit on the body so page frames cannot contain them
    var menuBtn = h.querySelector('[data-rz-menu]');
    function setOpen(open){
      var wasOpen = sheet.classList.contains('open');
      sheet.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      document.documentElement.style.overflow = open ? 'hidden' : '';
      // Closing the sheet puts the keyboard back on the button that opened it.
      if (wasOpen && !open) menuBtn.focus();
    }
    menuBtn.addEventListener('click', function(){ setOpen(true); });
    sheet.addEventListener('click', function(e){ if (e.target.closest('[data-rz-close], a')) setOpen(false); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && sheet.classList.contains('open')) setOpen(false); });
    document.addEventListener('click', function(e){
      if (e.target.closest('[data-rz-theme]')) { toggleTheme(); window.dispatchEvent(new Event('theme-changed')); }
      if (e.target.closest('[data-rz-signout]')) { localStorage.removeItem(KEY); location.reload(); }
    });
    // Glass while the bar is still on the opening picture. A solid pill once that picture is gone.
    function stuck(){
      var hero = document.querySelector('.pub-hero');
      var past = hero ? window.scrollY > hero.offsetHeight - 80 : window.scrollY > 24;
      h.classList.toggle('is-stuck', past);
    }
    window.addEventListener('scroll', stuck, { passive: true }); stuck();

    if (!sess) return;
    // The paper homepage already has a menu. A second bar along the bottom would repeat it.
    if (document.documentElement.classList.contains('rz-paper')) return;
    var tabs = [['work', 'Work', '/discover.html'], ['about', 'Story', '/about.html'], ['create', 'Create', '/create.html?new=1'], ['messages', 'Messages', '/messages'], ['profile', 'Profile', '/me']];
    var bar = document.createElement('nav');
    bar.className = 'rz-tabbar'; bar.setAttribute('aria-label', 'Quick navigation');
    bar.innerHTML = tabs.map(function(t){ return '<a href="' + t[2] + '"' + cur(t[2]) + '>' + ic(t[0], 20) + '<span>' + t[1] + '</span></a>'; }).join('');
    document.body.appendChild(bar);
    document.documentElement.classList.add('rz-has-tabbar');
    // Team members get the portal link; the portal itself re-checks access.
    // Header chrome can paint from the saved session, but role and avatar reads wait for a fresh token.
    window.rzAuthReady().then(function(fresh){
      if (!fresh || !fresh.user || !fresh.user.id) return;
      get('user_roles?select=role&user_id=eq.' + encodeURIComponent(fresh.user.id), fresh).then(function(rows){
        var roles = (rows || []).map(function(x){ return x.role; });
        if (roles.indexOf('admin') < 0 && roles.indexOf('employee') < 0 && roles.indexOf('marketing') < 0) return;
        var t = document.createElement('a'); t.href = '/team.html#/'; t.innerHTML = ic('people', 16) + (roles.indexOf('admin') >= 0 ? 'Admin' : 'Team portal');
        var menu = h.querySelector('[data-rz-acct-menu]'); if (menu) menu.insertBefore(t, menu.lastChild);
      }).catch(function(){});
      // Directory photo: a failed read or a missing row must keep the cached picture, not the initial.
      window.rzAuthReady().then(function(ready){
        var use = ready && tokenFresh(ready) ? ready : null;
        if (!use) return;
        return fetch(API + 'creator_directory?select=photo_url,display_name&user_id=eq.' + encodeURIComponent(fresh.user.id), { headers: { apikey: ANON, Authorization: 'Bearer ' + use.access_token } }).then(function(r){
          if (!r.ok) return;
          return r.json().then(function(rows){
            var row = rows && rows[0];
            var avatar = h.querySelector('[data-rz-avatar]'); if (!avatar) return;
            if (!row) return; // no row yet: keep the cached photo
            if (row.photo_url) {
              avatar.innerHTML = '<img src="' + esc(row.photo_url) + '" alt="" />';
              try { sessionStorage.setItem('rz-nav-avatar', row.photo_url); } catch (e) {}
            } else {
              // The row is here and photo_url is empty, so the initial is the confirmed face.
              var letter = String(row.display_name || initial).charAt(0).toUpperCase();
              avatar.innerHTML = '<span class="rz-avatar-fallback" aria-hidden="true">' + esc(letter) + '</span>';
              try { sessionStorage.removeItem('rz-nav-avatar'); } catch (e) {}
            }
            if (row.display_name) try { sessionStorage.setItem('rz-nav-name', row.display_name); } catch (e) {}
          });
        });
      }).catch(function(){});
    });
  }

  function footer(){
    // Homepage uses the same footer as Work, Shop and About, including the page links.
    document.querySelectorAll('footer.footer').forEach(function(old){
      var f = document.createElement('footer');
      f.className = 'rz-ft';
      f.innerHTML = '<div class="rz-ft-cols">'
        + '<div><a class="rz-brand" href="/" aria-label="Rhozeland home"><img class="rz-logo-l" src="/images/logo-black.webp" width="1099" height="1049" alt="" /><img class="rz-logo-d" src="/images/logo-white.webp" width="1099" height="1049" alt="" /><span>Rhozeland</span></a><p class="rz-ft-mission">Toronto content house. Video and content for brands, artists and culture.</p></div>'
        + '<nav class="rz-ft-links" aria-label="Footer">' + FOOT.map(function(n){ return '<a href="' + n[2] + '">' + ic(n[0], 20) + n[1] + '</a>'; }).join('')
        + '<a href="/play">Play</a>'
        + '<a href="https://rhozeland.app" target="_blank" rel="noopener">RhozeOS</a></nav>'
        + '<div class="rz-ft-contact"><div class="rz-ft-social"><a class="rz-ib" href="https://www.instagram.com/rhozeland/" target="_blank" rel="noopener" aria-label="Instagram">' + ic('instagram', 20) + '</a><a class="rz-ib" href="https://www.youtube.com/@Rhozeland" target="_blank" rel="noopener" aria-label="YouTube">' + ic('youtube', 20) + '</a><a class="rz-ib" href="https://www.tiktok.com/@rhozeland" target="_blank" rel="noopener" aria-label="TikTok">' + ic('music', 20) + '</a></div>'
        + '<a class="rz-ft-mail" href="mailto:collab@rhozeland.com">collab@rhozeland.com</a></div></div>'
        + '<div class="rz-ft-bottom"><span class="rz-ft-copy">\u00a9 2026 Rhozeland</span><a class="rz-ft-team" href="/team.html#/portal">Team</a></div>';
      old.replaceWith(f);
    });
  }
  function focusSearch(){
    if (new URLSearchParams(location.search).get('focus') !== 'search') return;
    var tries = 0;
    (function look(){
      var el = document.querySelector('input[type="search"], input[placeholder*="Search" i]');
      if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } else if (tries++ < 20) setTimeout(look, 250);
    })();
  }
  function mount(){
    if (!document.querySelector('link[href="/site-nav.css"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/site-nav.css'; document.head.appendChild(l); }
    // The light moving mesh in rz-fx.js is the public ground. The old dark ink field stays off.
    header(session()); footer(); focusSearch();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();

// One public project destination, shared by static public pages and React navigation.
(function(){
  function normalize(){
    if (/^\/projects\/?$/.test(location.pathname)) { location.replace('/discover.html' + location.search); return; }
    if (/^\/work\/?$/.test(location.pathname) && !document.getElementById('projectsGrid')) { location.replace('/discover.html' + location.search); return; } // /work alias when the host serves the home page for it
    document.querySelectorAll('a[href="/projects.html"]').forEach(function(a){ a.href='/discover.html'; if (/^(Featured Projects|Projects|Work)$/.test(a.textContent.trim())) a.textContent='Discover'; });
    // A leftover nav label is pointed at the intake form and renamed on screen.
    document.querySelectorAll('a').forEach(function(a){ if (/^Book a project$/i.test(a.textContent.trim())) { a.href='/create.html?new=1'; a.textContent='Start a project'; } });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',normalize); else normalize();
})();
(function(){ if (document.querySelector('script[data-rz-fx]')) return; var s = document.createElement('script'); s.src = '/rz-fx.js'; s.defer = true; s.setAttribute('data-rz-fx', ''); document.head.appendChild(s); })();
(function(){ if (document.querySelector('script[src="/rz-liquid.js"]')) return; var s = document.createElement('script'); s.src = '/rz-liquid.js'; s.defer = true; s.setAttribute('data-rz-liquid', ''); document.head.appendChild(s); })();
// Work buckets: All, Videos, Experiences, Design & Brand, Music. Mirrors src/lib/work-buckets.ts.
window.rzWorkLabel = function(item){
  item = item || {};
  var disc = (item.discipline || []).map(function(s){ return String(s || '').trim(); }).filter(Boolean);
  var blob = [item.title, item.category, item.tag, item.kind].concat(disc).join(' ').toLowerCase();
  if (blob.indexOf('podcast') >= 0) return 'Podcast';
  // A stored film-category label must never reach the screen under that old name.
  function shown(s){ return /music\s*video|musicvideo/i.test(s) ? 'Music' : s; }
  if (disc.length) return shown(disc[0]);
  var tag = String(item.tag || '').trim();
  if (tag && !/^project$/i.test(tag)) return shown(tag);
  var kind = String(item.kind || '').toLowerCase();
  if (kind.indexOf('event') >= 0) return 'Event';
  if (kind.indexOf('music') >= 0) return 'Music';
  if (kind === 'photography') return 'Photography';
  if (kind.indexOf('artwork') >= 0) return 'Artwork';
  if (kind === 'release') return 'Release';
  if (kind === 'brand') return 'Brand film';
  return tag;
};
window.rzWorkBuckets = function(item){
  item = item || {};
  var label = window.rzWorkLabel(item).toLowerCase();
  var kind = String(item.kind || '').toLowerCase();
  var cat = String(item.category || '').toLowerCase();
  var blob = [label, cat, item.tag, kind].concat(item.discipline || []).concat([item.title]).join(' ').toLowerCase();
  var out = [];
  function add(b){ if (out.indexOf(b) < 0) out.push(b); }
  var podcast = blob.indexOf('podcast') >= 0;
  if (podcast || /\bmusic\b|film|promo reel|\breel\b|commercial|brand film|\bfilm\b|visualizer|documentary|web series|sizzle|\bvideo\b/.test(blob)) add('videos');
  if (cat === 'event' || /\bevent\b|experience|live performance/.test(blob)) add('experiences');
  if (/rebrand|artwork|photography|\bdesign\b|development/.test(blob) || kind.indexOf('artwork') >= 0 || kind === 'photography') add('design');
  if (!podcast && !/promo reel|\breel\b/.test(blob) && /\bmusic\b|full release|\bsingle\b|\balbum\b|\bep\b|song & artwork|\brelease\b/.test(blob)) add('music');
  if (!podcast && cat === 'music' && !/promo reel|\breel\b|podcast/.test(blob)) add('music');
  if (cat === 'commercial' || /commercial|brand film/.test(blob)) add('videos');
  if (kind === 'brand') { if (cat.indexOf('development') >= 0 || /rebrand|design/.test(blob)) add('design'); else add('videos'); }
  if ((kind === 'music' || kind.indexOf('music-video') >= 0) && !podcast) { add('videos'); add('music'); }
  if (kind.indexOf('event') >= 0) add('experiences');
  if (kind === 'photography' || kind.indexOf('artwork') >= 0) add('design');
  if (kind === 'release' || kind.indexOf('release') >= 0) { add('music'); if (cat.indexOf('visual') >= 0 && !podcast) add('videos'); }
  if (cat.indexOf('visual') >= 0 && !podcast && kind.indexOf('event') < 0 && kind !== 'photography' && kind.indexOf('artwork') < 0) add('videos');
  return out;
};
window.rzMatchesWork = function(card, filter){
  if (!filter || filter === 'portfolio' || filter === 'newest' || filter === 'all') return true;
  if (filter === 'commercials') filter = 'videos';
  if (filter === 'music-videos') filter = 'music';
  if (filter === 'events') filter = 'experiences';
  var stored = (card.getAttribute('data-buckets') || '').split(',').filter(Boolean);
  if (stored.length) return stored.indexOf(filter) >= 0;
  var bits = {
    title: (card.querySelector('h3') || {}).textContent || '',
    tag: (card.querySelector('.work-type-tag') || {}).textContent || card.getAttribute('data-label') || '',
    kind: card.getAttribute('data-kind') || '',
    category: card.getAttribute('data-category') || '',
    discipline: (card.getAttribute('data-discipline') || '').split('|')
  };
  return window.rzWorkBuckets(bits).indexOf(filter) >= 0;
};
// Case studies with photo sets join the Work grid if they are not already a card.
(function(){
  var grid = document.getElementById('projectsGrid');
  if (!grid) return;
  fetch('/case-studies.json').then(function(r){ return r.ok ? r.json() : null; }).then(function(data){
    var studies = (data && data.caseStudies) || [];
    var have = {};
    Array.prototype.forEach.call(grid.querySelectorAll('a[href]'), function(a){ have[a.getAttribute('href')] = 1; });
    studies.forEach(function(c){
      // No empty cards, and no pages we have taken off the work grid.
      if (!c || !c.slug || !c.cover || /palapa/i.test(c.slug + ' ' + (c.title || '') + ' ' + (c.cover || ''))) return;
      if (/^(the-mask-ooak|saint-flair-west-ooak|saunoa|toronto-wholesale-meats|the-catacombs|true-north-transparency-true-north-transparency)$/.test(c.slug)) return;
      if (window.rzIsArchiveOnly && window.rzIsArchiveOnly(c)) return;
      var href = '/project/' + encodeURIComponent(c.slug);
      if (have[href]) return;
      var label = window.rzWorkLabel(c);
      var buckets = window.rzWorkBuckets(c);
      var kind = /podcast/i.test(label) ? 'podcast' : buckets.indexOf('music') >= 0 && /film/i.test(label) ? 'music' : buckets.indexOf('experiences') >= 0 ? 'event' : buckets.indexOf('design') >= 0 ? 'artwork' : 'brand';
      var a = document.createElement('a');
      a.href = href; a.className = 'work-card fade-in visible'; a.setAttribute('data-kind', kind); a.setAttribute('data-category', c.category || '');
      // Keep injected case studies behind the curated Cozal-first row unless the case names its own order.
      a.setAttribute('data-order', c.home ? '0.9' : '40');
      a.setAttribute('data-label', label); a.setAttribute('data-buckets', buckets.join(',')); a.setAttribute('data-discipline', (c.discipline || []).join('|'));
      var safe = function(s){ return String(s || '').replace(/[&<>"]/g, function(ch){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]); }); };
      var known = window.RZ_COVERS && window.RZ_COVERS[c.slug];
      var src = (known && (known.cover || known.poster)) || c.cover;
      if (known && known.focus) a.setAttribute('data-focus', '1');
      var img = src ? '<img src="' + String(src).replace(/"/g, '') + '" alt="' + safe(c.title) + '" loading="lazy" />' : '';
      a.innerHTML = img
        + '<span class="work-type-tag">' + safe(label) + '</span>'
        + '<div class="work-body"><h3>' + safe(c.title) + '</h3><p>' + safe(c.client) + '</p></div>';
      grid.appendChild(a);
    });
    rzDedupeWork();
    if (window.__rzRenderGrid) window.__rzRenderGrid();
    if (window.setupHoverVideos) window.setupHoverVideos();
    window.dispatchEvent(new Event('rz-work-painted'));
  }).catch(function(){});
})();
// Work cards use the 16:9 hero still. The Discover frame is 16:9, so the taller 16:10 poster would crop the subject.
function rzDedupeWork(){
  var grid = document.getElementById('projectsGrid');
  if (!grid) return;
  var seenHref = {}, seenImg = {};
  Array.prototype.forEach.call(grid.querySelectorAll('a.work-card'), function(card){
    var href = (card.getAttribute('href') || '').replace(/\/+$/, '');
    var img = card.querySelector('img');
    var src = img ? String(img.getAttribute('src') || '').split('?')[0] : '';
    var text = (card.textContent || '');
    if (/palapa/i.test(href + ' ' + text + ' ' + src)) { card.remove(); return; }
    if ((href && seenHref[href]) || (src && seenImg[src])) { card.remove(); return; }
    if (href) seenHref[href] = 1;
    if (src) seenImg[src] = 1;
  });
}
function rzApplyCovers(){
  if (!window.RZ_COVERS) return;
  document.querySelectorAll('a.work-card[href*="/project/"]').forEach(function(card){
    var slug = (card.getAttribute('href') || '').split('/project/')[1] || '';
    slug = decodeURIComponent(slug.split(/[?#]/)[0].replace(/\/$/, ''));
    var cover = window.RZ_COVERS[slug];
    if (!cover) return;
    // Prefer the 16:9 hero so a wide card never slices the top and bottom off a 16:10 poster.
    var still = cover.cover || cover.hero || cover.poster;
    if (!still) return;
    var img = card.querySelector('img');
    // A montage card already has its own still. Leave that picture in place.
    if (img && !card.dataset.poster) {
      img.src = still;
      img.loading = 'eager';
    }
    // Apply the focal point even when the card already named its still. The crop still has to hold the face.
    if (img) {
      var spot = cover.focal || cover.focus;
      if (spot) { card.setAttribute('data-focus', '1'); img.style.objectPosition = spot; }
    }
    var video = card.querySelector('video');
    // Keep the hover clip. A cover loop only fills a preview that does not already have one.
    if (video && !card.dataset.src) { video.poster = still; if (cover.loop && !video.getAttribute('src')) video.src = cover.loop; }
  });
  rzDedupeWork();
  rzApplyHoverClips();
}
// One clip list for every card. A project with no file here keeps its still and the slow scale.
function rzApplyHoverClips() {
  var clips = window.RZ_HOVER_CLIPS;
  if (!clips) return;
  document.querySelectorAll('.work-card[href*="/project/"], .paper-plate[href*="/project/"], .hero-reel-card[href*="/project/"], .rz-picks-grid a[href*="/project/"], .rz-plain-row a[href*="/project/"]').forEach(function(card) {
    var slug = decodeURIComponent((card.getAttribute('href') || '').split('/project/')[1] || '').split(/[?#]/)[0].replace(/\/$/, '');
    // The card hook already names the film. Do not swap in an older local clip.
    if (card.dataset.src) return;
    var src = clips[slug];
    if (!src) return;
    var video = card.querySelector('video.work-video');
    if (!video) {
      video = document.createElement('video');
      video.className = 'work-video';
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'none';
      video.setAttribute('aria-hidden', 'true');
      var picture = card.querySelector('picture');
      var img = card.querySelector('img');
      if (card.classList.contains('paper-plate') && picture) picture.insertAdjacentElement('afterend', video);
      else if (img) img.insertAdjacentElement('afterend', video);
      else card.insertBefore(video, card.firstChild);
    }
    if (!video.getAttribute('src')) video.src = src;
    card.setAttribute('data-hover-video', '');
  });
  if (window.setupHoverVideos) window.setupHoverVideos();
}
if (!rzCinemaHome) {
  fetch('/covers.json').then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }).then(function(covers){
    window.RZ_COVERS = Object.assign(window.RZ_COVERS || {}, covers || {});
    rzApplyCovers();
  });
  window.addEventListener('rz-work-painted', rzApplyCovers);
}
// Paper cards stay still in the first document; their existing clip loads only for this interaction layer.
fetch('/hover-clips.json').then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }).then(function(clips){
  window.RZ_HOVER_CLIPS = clips || {};
  rzApplyHoverClips();
});
// A spectral chip on every work card, from the kind already on the card.
function rzPaintGems(){
  document.querySelectorAll('.work-card').forEach(function(card){
    if (card.querySelector('.cine-gem')) return;
    var kind = (card.getAttribute('data-kind') || '').toLowerCase();
    // LIVE used to mark music cards and read like a livestream. The chip now names the kind of work.
    var label = kind.indexOf('event') >= 0 ? 'Event' : (kind.indexOf('music') >= 0 || kind.indexOf('release') >= 0 ? 'Music' : 'Campaign');
    var gem = document.createElement('span');
    gem.className = 'cine-gem';
    gem.textContent = label;
    card.appendChild(gem);
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', rzPaintGems); else rzPaintGems();
window.addEventListener('rz-work-painted', rzPaintGems);
// RhozeOS links leave this site. No waitlist sheet on rhozeland.com.
