// Frames with baked-in side blur zoom to the sharp centre. Interviews stay hidden until a real YouTube id is listed.
(function () {
  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  // These exports are a portrait (or a wide shot) sitting inside a blurred 16:9 plate.
  var PILLAR = [
    /jsal-rising-phoenix\/0[1-4]\./,
    /ebay-live\/0[3-5]\./,
    /haunted-harbour\/0[3-5]\./,
    /palapa-tours\/0[4-5]\./,
    /emote-temple-2\//,
    /solana-summit-canada\//,
    /vero-media\//,
    /cafe-drambuie\//,
    /saunoa\/02\./,
    /luckz-(?:night-come|forthedot|on-my-own|3561|60-seconds|envy)/,
    /bet-the-house|lisa-cozal|indigo-son/
  ];
  function mark(img) {
    if (!img || img.closest('.rz-cs-light')) return;
    var src = img.getAttribute('src') || '';
    var href = (img.closest('a') && img.closest('a').getAttribute('href')) || '';
    if (!PILLAR.some(function (re) { return re.test(src) || re.test(href); })) return;
    img.classList.add('rz-pillar');
  }
  function scan() { document.querySelectorAll('img').forEach(mark); }
  // Project pages paint their photos after this file loads, so keep watching.
  function boot() {
    scan();
    if (!document.body || !window.MutationObserver) return;
    var queued = false;
    new MutationObserver(function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; scan(); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  // Needed before this section can show: YouTube ids for Artist Spotlight
  // (JSAL, Lex Carter, Dubzy and Celly, Chose2, Nicole Haber, Tittor)
  // and Live Performances (Eli Waves, Faz Plays, Nicole Haber, Lex Carter).
  fetch('/interviews.json').then(function (r) { return r.ok ? r.json() : { items: [] }; }).then(function (data) {
    var items = ((data && data.items) || []).filter(function (it) { return it && /^[\w-]{11}$/.test(it.youtube); });
    var host = document.getElementById('discoverWorkSection');
    if (!items.length || !host) return;
    var sec = document.createElement('section');
    sec.className = 'rz-live';
    sec.innerHTML = '<h2 id="rz-live-title">Interviews & live</h2><div class="rz-live-grid">' + items.map(function (it) {
      return '<figure><iframe src="https://www.youtube-nocookie.com/embed/' + it.youtube + '?rel=0" title="' + esc(it.title || 'Film') + '" loading="lazy" allowfullscreen></iframe><figcaption><b>' + esc(it.title) + '</b><span>' + esc(it.who) + '</span></figcaption></figure>';
    }).join('') + '</div>';
    host.appendChild(sec);
  }).catch(function () {});
})();
