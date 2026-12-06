(function () {
  function refreshDirection() {
    var home = document.querySelector('.figma-home');
    if (!home) return;
    home.classList.add('fh-network');
    var intro = home.querySelector('.fh-house-intro');
    if (intro) {
      var title = intro.querySelector('h1');
      if (title) title.textContent = 'Artists, brands & original work.';
      var label = intro.querySelector('.fh-house-label');
      if (label) label.textContent = 'TORONTO ROOTS. INDEPENDENT SPIRIT.';
      var copy = intro.querySelector('p');
      if (copy) copy.textContent = 'Find the people behind the work. Share your next project. Make something together.';
      var actions = document.createElement('div');
      actions.className = 'fh-network-actions';
      [['Explore the work', '/discover.html'], ['Start a project', '/create.html']].forEach(function (item) {
        var link = document.createElement('a');
        link.className = 'fh-btn'; link.href = item[1]; link.textContent = item[0];
        actions.appendChild(link);
      });
      intro.appendChild(actions);
    }
    var note = home.querySelector('.fh-work-note');
    if (note) note.textContent = 'THE WORK / MUSIC, FILM, BRANDS & BEYOND';
    var workLink = home.querySelector('.fh-work-head a');
    if (workLink) workLink.textContent = 'Explore all projects';
    var steps = home.querySelector('.fh-steps');
    var updates = home.querySelector('.fh-channel');
    if (steps && updates) {
      home.insertBefore(steps, updates);
      var eyebrow = steps.querySelector('.fh-eyebrow');
      if (eyebrow) eyebrow.textContent = 'YOUR NEXT CONNECTION';
      var heading = steps.querySelector('h2');
      if (heading) heading.textContent = 'Build with Rhozeland';
      var paths = [
        ['For artists', 'Make your work seen.', 'Showcase a project and let the right people find you.', 'Share a project', '/create.html'],
        ['For brands', 'Find your creative people.', 'Explore artists, their work and opportunities to collaborate.', 'Explore the network', '/discover.html?view=people'],
        ['For collaborators', 'Make something together.', 'Find open projects and the people bringing them to life.', 'Find opportunities', '/discover.html?view=open-calls']
      ];
      steps.querySelectorAll('.fh-step').forEach(function (step, i) {
        var path = paths[i];
        if (!path) return;
        step.querySelector('.fh-step-num').textContent = path[0];
        step.querySelector('h3').textContent = path[1];
        step.querySelector('p').textContent = path[2];
        step.querySelector('.fh-step-action').textContent = path[3];
        step.querySelector('a').href = path[4];
      });
    }
    var app = document.createElement('section');
    app.className = 'fh-atlas';
    app.setAttribute('aria-labelledby', 'fh-atlas-title');
    var appCopy = document.createElement('div');
    var kicker = document.createElement('span'); kicker.className = 'fh-atlas-kicker'; kicker.textContent = 'THE NETWORK, NEXT / EARLY ACCESS';
    var appTitle = document.createElement('h2'); appTitle.id = 'fh-atlas-title'; appTitle.textContent = 'Project Atlas';
    var description = document.createElement('p'); description.textContent = 'We’re building a screened creative network for independent artists, brands and backers. Real projects. Meaningful connections. Toronto first.';
    appCopy.append(kicker, appTitle, description);
    var appActions = document.createElement('div'); appActions.className = 'fh-atlas-actions';
    var waitlist = document.createElement('a'); waitlist.className = 'fh-btn'; waitlist.href = '/waitlist?app=atlas'; waitlist.textContent = 'Join the app waitlist';
    waitlist.addEventListener('click', function (event) {
      if (typeof window.rzOpenAppWaitlist === 'function') { event.preventDefault(); window.rzOpenAppWaitlist(); }
    });
    var appLink = document.createElement('a'); appLink.href = 'https://rhozeland-project-atlas.lovable.app'; appLink.target = '_blank'; appLink.rel = 'noopener noreferrer'; appLink.textContent = 'Take a look at Atlas';
    appActions.append(waitlist, appLink); app.append(appCopy, appActions);
    if (updates) home.insertBefore(app, updates);
    else home.appendChild(app);
  }
  async function start() {
    refreshDirection();
    var track = document.querySelector('.fh-marquee-track');
    var spotlight = document.getElementById('fh-project-spotlight');
    if (!track || !spotlight) return;
    var projects = Array.from(track.querySelectorAll('.fh-project'));
    try {
      var response = await fetch('/home-projects.json');
      if (response.ok) {
        var entries = await response.json();
        // Interleave disciplines rather than letting music dominate the opening.
        var music = entries.filter(function (entry) { return /music video|ep|single|album|full release/i.test(entry.tag); });
        var other = entries.filter(function (entry) { return !/music video|ep|single|album|full release/i.test(entry.tag); });
        var disciplineOrder = ['Commercial', 'Art Installation', 'Documentary', 'Photography', 'Rebrand', 'Podcast', 'Artwork', 'Web Series', 'Reel', 'Project'];
        other.sort(function (a, b) { return disciplineOrder.indexOf(a.tag) - disciplineOrder.indexOf(b.tag); });
        entries = [];
        while (music.length || other.length) {
          if (other.length) entries.push(other.shift());
          if (music.length) entries.push(music.shift());
        }
        var expanded = entries.map(function (entry) {
          var link = document.createElement('a');
          link.className = 'fh-project';
          link.href = entry.href;
          if (/^https?:/.test(entry.href)) { link.target = '_blank'; link.rel = 'noopener'; }
          var image = document.createElement('img');
          image.src = entry.image; image.alt = entry.title + ' — ' + entry.artist;
          var tag = document.createElement('span'); tag.className = 'fh-project-tag'; tag.textContent = entry.tag;
          var meta = document.createElement('span'); meta.className = 'fh-project-meta';
          var title = document.createElement('strong'); title.textContent = entry.title;
          var artist = document.createElement('span'); artist.textContent = entry.artist;
          meta.append(title, artist); link.append(image, tag, meta);
          return link;
        });
        if (expanded.length) { projects = expanded; track.replaceChildren(); }
      }
    } catch (_) { /* Keep the existing artwork if the larger selection is unavailable. */ }
    if (!projects.length) return;
    var selected = -1;
    function showProject() {
      var next = Math.floor(Math.random() * projects.length);
      if (next === selected) next = (next + 1) % projects.length;
      selected = next;
      spotlight.replaceChildren(projects[next].cloneNode(true));
    }
    showProject();
    var set = document.createElement('div');
    set.className = 'fh-work-set';
    projects.forEach(function (project) { set.appendChild(project); });
    track.appendChild(set);
    var duplicate = set.cloneNode(true);
    duplicate.setAttribute('aria-hidden', 'true');
    duplicate.querySelectorAll('a').forEach(function (link) { link.tabIndex = -1; });
    track.appendChild(duplicate);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.setInterval(function () {
        if (!document.hidden && !spotlight.matches(':hover') && !spotlight.contains(document.activeElement)) showProject();
      }, 18000);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();