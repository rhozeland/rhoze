// Frames with baked-in side blur zoom to the sharp centre. Interviews stay hidden until a real YouTube id is listed.
(function () {
  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function mark() {
    // Uniform covers already fill the card. The old pillar zoom cropped them a second time.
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
