// Click-opened RhozeOS waitlist. Never opens on a timer. A demo query is only for screenshots.
(function () {
  if (window.__rzOsWait) return;
  window.__rzOsWait = true;

  var API = "https://hdlpvcsxyxirywjkhsui.supabase.co/rest/v1/rhozeos_waitlist";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhkbHB2Y3N4eXhpcnl3amtoc3VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0MTAwMzQsImV4cCI6MjA5Mjk4NjAzNH0.mfI7RcFIMUEH3QzxhtYI7Z2gkm-V2VdKAcGaF6p523w";
  // Three real pitches. Live Run leads, and the backing sheet names its goal only.
  // Bright, centered frames. Live Run uses Cozal's daylight still. The others are cropped to the mark you can actually read.
  var PITCHES = [
    ["Live Run", "Cozal", "/images/cozal-holy-water-thumb.webp", "center"],
    ["Solstalgia Mall", "A night drop in the city.", "/images/waitlist-solstalgia.jpg", "center top"],
    ["Server Incognito", "A record, played in the dark.", "/images/waitlist-server-incognito.jpg", "center top"]
  ];

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function rhozeosLink(a) {
    if (!a || a.hasAttribute("data-rz-skip-waitlist") || a.closest("[data-rz-skip-waitlist]")) return false;
    if (a.hasAttribute("data-rz-rhozeos")) return true;
    var label = (a.getAttribute("aria-label") || "") + " " + (a.getAttribute("data-tip") || "");
    if (/rhozeos/i.test(label)) return true;
    var href = a.getAttribute("href") || "";
    try {
      var host = new URL(href, location.href).hostname;
      return host === "app.rhozeland.com" || host === "rhozeland.app" || host === "www.rhozeland.app";
    } catch (e) { return false; }
  }

  function sourceOf(a) {
    if (!a) return "page";
    if (a.closest("header")) return "header";
    if (a.closest("footer")) return "footer";
    if (a.closest(".rz-sheet")) return "menu";
    return "page";
  }

  function mount(node) {
    // On the body, so the scrim covers the floating header. A filtered page shell would trap a fixed layer underneath it.
    document.body.appendChild(node);
  }

  function phone(showBack) {
    var frame = el("div", { "class": showBack ? "rz-phone is-backed" : "rz-phone" });
    var screen = el("div", { "class": "rz-phone-screen", "aria-hidden": "true" });
    screen.appendChild(el("span", { "class": "rz-phone-tag" }, "Preview"));
    var stack = el("div", { "class": "rz-flow" });
    PITCHES.forEach(function (row, i) {
      var card = el("article", { "class": "rz-pitch", style: "--i:" + i });
      var img = el("img", { src: row[2], alt: "", style: "object-position:" + (row[3] || "center") });
      var copy = el("div", { "class": "rz-pitch-copy" });
      copy.appendChild(el("strong", {}, row[0]));
      copy.appendChild(el("span", {}, row[1]));
      copy.appendChild(el("em", {}, "Back this"));
      card.appendChild(img);
      card.appendChild(copy);
      stack.appendChild(card);
    });
    var cad = el("div", { "class": "rz-cad" });
    cad.appendChild(el("p", {}, "Back this"));
    cad.appendChild(el("strong", {}, "Live Run"));
    cad.appendChild(el("p", {}, "Goal"));
    cad.appendChild(el("b", {}, "CAD 10,000"));
    // Empty track. The preview does not invent how much has been pledged.
    cad.appendChild(el("div", { "class": "rz-cad-bar" }));
    screen.appendChild(stack);
    screen.appendChild(cad);
    frame.appendChild(screen);
    return frame;
  }

  function icon(paths) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    paths.forEach(function (d) {
      var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d);
      s.appendChild(p);
    });
    return s;
  }

  function open(opts) {
    if (document.querySelector(".rz-os-back")) return;
    if (!document.getElementById("rz-os-wait-css")) {
      var link = el("link", { id: "rz-os-wait-css", rel: "stylesheet", href: "/rhozeos-waitlist.css" });
      document.head.appendChild(link);
    }
    var back = el("div", { "class": "rz-os-back" });
    var sheet = el("div", { "class": "rz-os-sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "rz-os-title" });
    var scroll = el("div", { "class": "rz-os-scroll" });
    var close = el("button", { "class": "rz-os-x", type: "button", "aria-label": "Close" }, "\u00d7");
    function shut() {
      document.documentElement.classList.remove("rz-os-open");
      back.remove();
      document.removeEventListener("keydown", onKey);
    }
    document.documentElement.classList.add("rz-os-open");
    function onKey(e) { if (e.key === "Escape") shut(); }
    close.onclick = shut;
    back.addEventListener("click", function (e) { if (e.target === back) shut(); });
    document.addEventListener("keydown", onKey);

    var grid = el("div", { "class": "rz-os-grid" });
    grid.appendChild(phone(opts && opts.frame === "back"));
    var copy = el("div", { "class": "rz-os-copy" });
    copy.appendChild(el("h2", { id: "rz-os-title" }, "Got an idea? Get it backed."));
    copy.appendChild(el("p", {}, "RhozeOS is where artists and brands pitch their projects and people back them. Swipe through what's being made, follow the people behind it, and back what you believe in."));
    var lines = el("ul", { "class": "rz-os-lines" });
    [
      ["Pitch your project", ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"]],
      ["Get backed in Canadian dollars", ["M12 1v22", "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"]],
      ["Make it with Rhozeland", ["m15 10 5 5-5 5", "M4 4v7a4 4 0 0 0 4 4h12"]]
    ].forEach(function (row) {
      var li = el("li");
      li.appendChild(icon(row[1]));
      li.appendChild(document.createTextNode(row[0]));
      lines.appendChild(li);
    });
    copy.appendChild(lines);
    var how = el("ol", { "class": "rz-os-how", "aria-label": "How it works" });
    [
      ["Pitch", "Share your idea, goal and roadmap."],
      ["Back", "People pledge in dollars toward the goal, with a clear agreement."],
      ["Make", "Rhozeland helps produce it, and backers see each milestone get done."]
    ].forEach(function (row) {
      var li = el("li");
      li.appendChild(el("b", {}, row[0]));
      li.appendChild(document.createTextNode(row[1]));
      how.appendChild(li);
    });
    copy.appendChild(how);

    if (opts && opts.done) copy.appendChild(success());
    else copy.appendChild(form(opts && opts.source));

    grid.appendChild(copy);
    scroll.appendChild(close);
    scroll.appendChild(grid);
    sheet.appendChild(scroll);
    back.appendChild(sheet);
    mount(back);
    var first = back.querySelector("input, a, button");
    if (first) first.focus();
  }

  function success() {
    var box = el("div", { "class": "rz-os-done" });
    box.appendChild(el("h3", {}, "You're on the list."));
    box.appendChild(el("p", {}, "We'll reach out when your spot opens."));
    box.appendChild(el("a", { href: "https://rhozeland.app", target: "_blank", rel: "noopener", "data-rz-skip-waitlist": "" }, "Open RhozeOS"));
    return box;
  }

  function form(source) {
    var form = el("form", { "class": "rz-os-form" });
    form.appendChild(el("p", { "class": "rz-os-note wide" }, "We're letting in a first group in Toronto."));
    var name = field("Name", "text", "Your name");
    var email = field("Email", "email", "you@example.com");
    var roleWrap = el("label", {}, "I am");
    var role = el("select", { "aria-label": "I am" });
    [["artist", "An artist"], ["brand", "A brand"], ["backer", "Someone who wants to back projects"]].forEach(function (r) {
      role.appendChild(el("option", { value: r[0] }, r[1]));
    });
    roleWrap.appendChild(role);
    var link = field("A page or profile, if you have one", "url", "Optional");
    var err = el("p", { "class": "rz-os-err", role: "alert" });
    var go = el("button", { type: "submit" }, "Join the waitlist");
    [name.wrap, email.wrap, roleWrap, link.wrap, err, go].forEach(function (n) { form.appendChild(n); });
    name.wrap.classList.add("wide");
    link.wrap.classList.add("wide");
    form.onsubmit = function (e) {
      e.preventDefault();
      err.textContent = "";
      var person = name.input.value.trim();
      var mail = email.input.value.trim().toLowerCase();
      var page = link.input.value.trim();
      if (person.length < 1 || person.length > 80) { err.textContent = "Add your name."; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { err.textContent = "Enter a valid email address."; return; }
      go.disabled = true;
      go.textContent = "Joining...";
      fetch(API, {
        method: "POST",
        headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: person, email: mail, role: role.value, link: page || null, source: source || "page" })
      }).then(function (r) {
        if (r.ok || r.status === 409) {
          form.replaceWith(success());
          return;
        }
        throw new Error("fail");
      }).catch(function () {
        err.textContent = "We couldn't add you right now. Please try again.";
        go.disabled = false;
        go.textContent = "Join the waitlist";
      });
    };
    return form;
  }

  function field(label, type, placeholder) {
    var wrap = el("label", {}, label);
    var input = el("input", { type: type, placeholder: placeholder, maxlength: type === "email" ? "254" : "300", autocomplete: type === "email" ? "email" : "on" });
    wrap.appendChild(input);
    return { wrap: wrap, input: input };
  }

  document.addEventListener("click", function (e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!rhozeosLink(a)) return;
    e.preventDefault();
    e.stopPropagation();
    open({ source: sourceOf(a) });
  }, true);

  function demo() {
    var q = new URLSearchParams(location.search).get("demo");
    if (q === "waitlist" || q === "waitlist-done") open({ source: "demo", done: q === "waitlist-done", frame: new URLSearchParams(location.search).get("frame") });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demo);
  else demo();
  window.rzOpenRhozeosWaitlist = open;
})();
