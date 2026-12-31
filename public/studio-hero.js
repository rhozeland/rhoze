/* Studio hero. Poster first, then the game. The iframe loads only after the still is up. */
(function () {
  var hero = document.getElementById("studio");
  if (!hero) return;

  var GAME = "https://rhozeland-play.b-cdn.net/?mode=hero";
  var ORIGIN = "https://rhozeland-play.b-cdn.net";
  var poster = hero.querySelector(".studio-poster img");
  var mount = hero.querySelector(".studio-frame-mount");
  var hint = hero.querySelector(".studio-hint");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  var frame = null;
  var ready = false;
  var visible = true;
  var watchdog = 0;

  if (reduce) hero.classList.add("is-reduced");
  if (coarse) hero.classList.add("is-touch");

  function postVisibility(next) {
    visible = next;
    if (!frame || !frame.contentWindow) return;
    // The game's own offscreen check misses phones, so the homepage always sends this.
    frame.contentWindow.postMessage({ type: "rhoze-play-visibility", visible: !!next }, ORIGIN);
  }

  function reveal() {
    if (ready || reduce) return;
    ready = true;
    window.clearTimeout(watchdog);
    hero.classList.add("is-ready");
    hero.classList.remove("is-fallback");
    postVisibility(visible);
  }

  function keepPoster() {
    if (ready) return;
    hero.classList.add("is-fallback");
    if (frame) {
      frame.removeAttribute("src");
      frame.style.pointerEvents = "none";
    }
  }

  function armWatchdog() {
    window.clearTimeout(watchdog);
    // Eight seconds with no first frame: leave the lobby still in place.
    watchdog = window.setTimeout(keepPoster, 8000);
  }

  // Listen before the iframe exists, so the first-frame message cannot arrive unheard.
  window.addEventListener("message", function (event) {
    if (event.origin !== ORIGIN) return;
    var data = event.data;
    if (!data || data.type !== "rhoze-play-ready") return;
    reveal();
  });

  function loadGame() {
    if (reduce || frame || !mount) return;
    frame = document.createElement("iframe");
    frame.className = "studio-frame";
    frame.title = "Rhozeland Virtual Studio";
    frame.setAttribute("allow", "fullscreen; autoplay; xr-spatial-tracking; gyroscope; accelerometer");
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.addEventListener("error", keepPoster);
    mount.appendChild(frame);
    armWatchdog();
    // Direct CDN hero URL. /play on rhozeland.com still has its own Enter gate.
    frame.src = GAME;
  }

  function enableLook() {
    if (!coarse || hero.classList.contains("is-live")) return;
    hero.classList.add("is-live");
    if (hint) hint.hidden = true;
  }
  // One tap on the lobby, not the pills, turns look-around on. Scroll still works until then.
  hero.addEventListener("pointerup", function (event) {
    if (!coarse) return;
    if (event.target.closest && event.target.closest("a, button")) return;
    enableLook();
  });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      var entry = entries[0];
      postVisibility(!!(entry && entry.isIntersecting && entry.intersectionRatio > 0.15));
    }, { threshold: [0, 0.15, 0.4] });
    io.observe(hero);
  }

  function syncNav() {
    var over = hero.getBoundingClientRect().bottom > 72;
    document.documentElement.classList.toggle("rz-reel-over", over);
  }
  window.addEventListener("scroll", syncNav, { passive: true });
  syncNav();

  // Glass card. Present on load, minimizable, and remembered. Sign in lives here, not in the hero row.
  (function heroCard() {
    var card = document.getElementById("studio-card");
    var body = document.getElementById("studio-card-body");
    var min = document.getElementById("studio-card-min");
    var kicker = document.getElementById("studio-card-kicker");
    if (!card || !body || !min) return;
    var KEY = "rz-hero-card";
    var labels = {
      pending_approval: "Waiting", brief: "Waiting", submitted: "Brief received", in_review: "In review",
      proposal_sent: "Estimate ready", accepted: "Ready to pay", deposit_paid: "Paid", paid: "Paid",
      active: "In edit", in_production: "In edit", delivered: "Ready for review", complete: "Complete", completed: "Complete"
    };
    var next = {
      pending_approval: "Rhozeland reviews the brief", brief: "Rhozeland reviews the brief",
      submitted: "Your estimate arrives here", in_review: "Your estimate arrives here",
      proposal_sent: "Approve the estimate", accepted: "Pay in full to start",
      deposit_paid: "Review the next cut when it arrives", paid: "Review the next cut when it arrives",
      active: "Open the workspace", in_production: "Review the next cut when it arrives",
      delivered: "Approve the cut or ask for a change", complete: "Complete", completed: "Complete"
    };
    function setMin(on) {
      card.classList.toggle("is-min", on);
      body.hidden = on;
      min.setAttribute("aria-expanded", on ? "false" : "true");
      min.textContent = on ? "Show" : "Hide";
      try { localStorage.setItem(KEY, on ? "min" : "open"); } catch (e) {}
    }
    var saved = "";
    try { saved = localStorage.getItem(KEY) || ""; } catch (e) {}
    setMin(saved === "min");
    min.addEventListener("click", function () { setMin(!card.classList.contains("is-min")); });

    var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhkbHB2Y3N4eXhpcnl3amtoc3VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0MTAwMzQsImV4cCI6MjA5Mjk4NjAzNH0.mfI7RcFIMUEH3QzxhtYI7Z2gkm-V2VdKAcGaF6p523w";
    var API = "https://hdlpvcsxyxirywjkhsui.supabase.co/rest/v1/";
    function esc(value) {
      return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    }
    function safeHref(href) {
      href = String(href || "").trim();
      // Site paths and https links only. A bare host or javascript: URL never becomes the card link.
      if (href.charAt(0) === "/" && href.charAt(1) !== "/") return href;
      if (/^https:\/\//i.test(href)) return href;
      return "";
    }
    // Visitor copy never keeps an em dash or the old film phrase. A matched release reads "New from Artist: Title".
    function cleanCopy(text) {
      return String(text || "")
        .replace(/\u2014|\u2013/g, ":")
        .replace(/\bmusic\s+videos?\b/gi, "film")
        .replace(/\s+/g, " ")
        .trim();
    }
    function newsLine(row, fallback) {
      if (row && row.artist && row.title) return "New from " + row.artist + ": " + row.title;
      return cleanCopy(fallback);
    }
    function applyNews(text, href) {
      var link = document.getElementById("studio-card-news");
      if (!link || card.classList.contains("is-signed")) return;
      if (text) link.textContent = cleanCopy(text);
      var next = safeHref(href);
      if (!next) return;
      link.setAttribute("href", next);
      if (/^https:/i.test(next)) {
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener");
      } else {
        link.removeAttribute("target");
        link.removeAttribute("rel");
      }
    }
    // Hard-pin the signed-out rotation. The news ticker currently leads with Sefra, which is not Cozal's newest release.
    var NEWS = [
      { text: "New from Cozal: Angels in the Snow", href: "/project/angels-in-the-snow-cozal", slug: "angels-in-the-snow-cozal" },
      { text: "New from Carina: Lucky Charm", href: "/project/lucky-charm-carina", slug: "lucky-charm-carina" }
    ];
    var newsAt = 0;
    var newsTimer = 0;
    var newsPaused = false;
    function showNews(index) {
      var item = NEWS[index];
      var link = document.getElementById("studio-card-news");
      if (!item || !link) return;
      newsAt = index;
      // Crossfade the line. Reduced motion swaps the text with no fade.
      if (reduce) {
        applyNews(item.text, item.href);
        return;
      }
      link.classList.add("is-fading");
      window.setTimeout(function () {
        applyNews(item.text, item.href);
        link.classList.remove("is-fading");
      }, 220);
    }
    function startNews() {
      if (card.classList.contains("is-signed") || !NEWS.length) return;
      applyNews(NEWS[0].text, NEWS[0].href);
      // Reduced motion still rotates, with no fade. One item has nothing to rotate.
      if (NEWS.length < 2) return;
      window.clearInterval(newsTimer);
      newsTimer = window.setInterval(function () {
        if (newsPaused || card.classList.contains("is-signed") || card.classList.contains("is-min")) return;
        showNews((newsAt + 1) % NEWS.length);
      }, 5000);
    }
    // First paint already names Angels in the Snow. Start the rotation before the archive check returns.
    startNews();
    function pauseNews(on) { newsPaused = on; }
    card.addEventListener("pointerenter", function () { pauseNews(true); });
    card.addEventListener("pointerleave", function () { pauseNews(false); });
    card.addEventListener("focusin", function () { pauseNews(true); });
    card.addEventListener("focusout", function (event) {
      if (!card.contains(event.relatedTarget)) pauseNews(false);
    });
    // Keep only pinned items that still exist in the public archive.
    fetch("/portfolio-projects.json").then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      var list = Array.isArray(rows) ? rows : [];
      NEWS = NEWS.filter(function (item) {
        return list.some(function (row) { return row && row.slug === item.slug; });
      });
      if (!NEWS.length) {
        var row = list[0];
        if (row) NEWS = [{ text: newsLine(row), href: "/project/" + row.slug, slug: row.slug }];
      }
      startNews();
    }).catch(startNews);

    function firstName(sess) {
      var meta = sess && sess.user && sess.user.user_metadata || {};
      var raw = meta.display_name || meta.full_name || (sess.user && sess.user.email) || "there";
      return String(raw).split(/\s|@/)[0];
    }
    function asJson(value) {
      if (!value) return null;
      if (typeof value === "string") {
        try { return JSON.parse(value); } catch (e) { return null; }
      }
      return value;
    }
    // Next open date on the brief, if the project already has one. No invented deadline.
    function dueLabel(row) {
      var dates = [];
      var answers = asJson(row.answers) || {};
      if (answers.deadline_at) dates.push(answers.deadline_at);
      if (answers.deadline) dates.push(answers.deadline);
      var marks = asJson(row.milestones) || row.milestones;
      if (Array.isArray(marks)) marks.forEach(function (mark) {
        if (mark && !mark.done && (mark.due_on || mark.due_date)) dates.push(mark.due_on || mark.due_date);
      });
      dates = dates.map(function (day) { return String(day).slice(0, 10); }).filter(function (day) {
        return /^\d{4}-\d{2}-\d{2}$/.test(day);
      }).sort();
      if (!dates.length) return "";
      var today = new Date().toISOString().slice(0, 10);
      var pick = dates.filter(function (day) { return day >= today; })[0] || dates[dates.length - 1];
      var when = new Date(pick + "T00:00:00");
      if (isNaN(when.getTime())) return "";
      return "Due " + when.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
    }
    function paintSigned(sess, projects, points) {
      card.classList.add("is-signed");
      card.setAttribute("aria-label", "Welcome back");
      window.clearInterval(newsTimer);
      if (kicker) kicker.textContent = "Welcome back, " + firstName(sess);
      var html = "";
      // One project line. Phone CSS hides the next-step note so the card stays short over the studio.
      var top = (projects || [])[0];
      if (top) {
        var status = labels[top.client_status] || labels[top.status] || "In progress";
        var step = next[top.client_status] || next[top.status] || "Open the workspace";
        var due = dueLabel(top);
        html += '<p class="studio-card-project"><b>' + esc(top.title || "Project") + "</b> · " + esc(status) + '<span class="studio-card-next">' + esc(step) + (due ? " · " + esc(due) : "") + "</span></p>";
      } else {
        html = '<p class="studio-card-project">No active project yet.</p>';
      }
      html += '<div class="studio-card-actions"><span class="studio-card-points">' + Number(points || 0) + ' Rhoze points</span><a class="studio-card-signin" href="/dashboard">Open my projects</a></div>';
      body.innerHTML = html;
    }
    function loadSigned() {
      if (!window.rzAuthReady) return;
      window.rzAuthReady().then(function (sess) {
        if (!sess || !sess.access_token) return;
        var headers = { apikey: ANON, Authorization: "Bearer " + sess.access_token, "Content-Type": "application/json" };
        Promise.all([
          fetch(API + "rpc/my_releases", { method: "POST", headers: headers, body: "{}" }).then(function (r) { return r.ok ? r.json() : []; }),
          fetch(API + "rpc/my_rewards", { method: "POST", headers: headers, body: "{}" }).then(function (r) { return r.ok ? r.json() : null; })
        ]).then(function (pair) {
          var rows = (Array.isArray(pair[0]) ? pair[0] : []).filter(function (row) {
            return row && row.status !== "archived" && row.status !== "complete" && row.status !== "completed";
          }).sort(function (a, b) { return String(b.updated_at || "").localeCompare(String(a.updated_at || "")); });
          var reward = Array.isArray(pair[1]) ? pair[1][0] : pair[1];
          paintSigned(sess, rows, Number(reward && reward.balance || 0));
        }).catch(function () { paintSigned(sess, [], 0); });
      }).catch(function () {});
    }
    if (window.rzAuthReady) loadSigned();
    else window.addEventListener("load", loadSigned);
  })();

  // Poster is the LCP image. The game starts only after that still has painted.
  if (reduce) return;
  if (poster && !poster.complete) {
    poster.addEventListener("load", loadGame, { once: true });
    poster.addEventListener("error", loadGame, { once: true });
  } else {
    loadGame();
  }
})();
