// Shared waitlist join (existing waitlist_join function) for the home "RhozeOS early access" section and the click-opened popup.
(function(){
  if (window.rzWaitlist) return;
  var KEY = 'rz-waitlist-popup';
  var URL_ = 'https://hdlpvcsxyxirywjkhsui.supabase.co/rest/v1/rpc/waitlist_join';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhkbHB2Y3N4eXhpcnl3amtoc3VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0MTAwMzQsImV4cCI6MjA5Mjk4NjAzNH0.mfI7RcFIMUEH3QzxhtYI7Z2gkm-V2VdKAcGaF6p523w';
  var ROLES = [['artist','Artist'],['brand','Brand'],['creative','Creative for hire'],['fan','Fan']];
  var LINE = 'RhozeOS early access';
  function remember(joined){ try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), joined: !!joined })); } catch(e) {} }
  // Resolves { status: 'joined', link } or { status: 'duplicate' }; rejects with a message to show.
  function join(email, role, line){
    var v = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.length > 254) return Promise.reject(new Error('Enter a valid email address.'));
    if (!role) return Promise.reject(new Error('Choose how you create.'));
    var ref = (new URLSearchParams(location.search).get('ref') || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 64);
    return fetch(URL_, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_email: v, p_role: role, p_project_line: line == null ? LINE : line, p_referrer: ref }) })
      .then(function(r){ return r.ok ? r.json() : Promise.reject(); })
      .then(function(d){
        if (d && d.status === 'duplicate') { remember(true); return { status: 'duplicate' }; }
        if (!d || !d.share_code) throw new Error('Please try again in a moment.');
        remember(true); return { status: 'joined', link: location.origin + '/waitlist?ref=' + d.share_code };
      }, function(){ throw new Error('We couldn’t add you right now. Please try again.'); });
  }
  window.rzWaitlist = { ROLES: ROLES, LINE: LINE, join: join, remember: remember };

  function wire(form){
    if (form.__rzWired) return; form.__rzWired = true;
    var rolesBox = form.querySelector('[data-roles]'), email = form.querySelector('input[type=email]'), go = form.querySelector('button[type=submit]'), msg = form.querySelector('[data-msg]'), label = go.textContent, role = '';
    ROLES.forEach(function(r){
      var b = document.createElement('button'); b.type = 'button'; b.textContent = r[1]; b.setAttribute('aria-pressed', 'false');
      b.onclick = function(){ role = r[0]; rolesBox.querySelectorAll('button').forEach(function(o){ o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); }); };
      rolesBox.appendChild(b);
    });
    function say(text, isErr){ msg.textContent = text; if (isErr) msg.setAttribute('data-err', ''); else msg.removeAttribute('data-err'); }
    form.addEventListener('submit', function(e){
      e.preventDefault(); say('');
      go.disabled = true; go.textContent = 'Joining…';
      join(email.value, role, form.getAttribute('data-line')).then(function(res){
        if (res.status === 'duplicate') { say('You’re already on the list.'); return; }
        form.classList.add('is-joined'); say('You’re on the list. Share your link with creators you’d want to work with.');
        var inp = document.createElement('input'); inp.readOnly = true; inp.value = res.link; inp.setAttribute('aria-label', 'Your share link'); inp.className = 'rz-wl-share'; inp.onfocus = function(){ inp.select(); };
        form.appendChild(inp);
      }, function(err){ say(err.message, true); }).then(function(){ go.disabled = false; go.textContent = label; });
    });
  }
  function target(){ return /^\/(?:index\.html)?$/.test(location.pathname) ? document.getElementById('rhozeos-waitlist') : null; }
  // The page above keeps growing while lazy images load, so stay aligned for a few seconds unless the visitor takes over.
  function hold(sec, delay){
    var until = Date.now() + 4500, stop = false, started = false;
    function cancel(){ stop = true; }
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function(t){ window.addEventListener(t, cancel, { once: true, passive: true }); });
    function start(){ started = true; }
    window.addEventListener('scrollend', start, { once: true }); setTimeout(start, delay);
    var iv = setInterval(function(){
      if (stop || Date.now() > until) { clearInterval(iv); return; }
      var off = sec.getBoundingClientRect().top - 88;
      if (started && Math.abs(off) > 4) window.scrollBy({ top: off, behavior: 'auto' });
    }, 200);
  }
  function go(focus, instant){
    var sec = target(); if (!sec) return false;
    var calm = instant || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    sec.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    hold(sec, calm ? 0 : 1400);
    var input = sec.querySelector('input[type=email]'); if (focus && input) input.focus({ preventScroll: true });
    return true;
  }
  // "Join waitlist" links scroll to the section on the home page; elsewhere they navigate to /#rhozeos-waitlist.
  document.addEventListener('click', function(e){
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href$="#rhozeos-waitlist"]');
    if (a && go(true)) { e.preventDefault(); history.replaceState(null, '', '#rhozeos-waitlist'); }
  }, true);
  function init(){ document.querySelectorAll('form[data-rz-waitlist]').forEach(wire); if (location.hash === '#rhozeos-waitlist') go(false, true); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
