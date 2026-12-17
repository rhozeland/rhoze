/* Watch showreel. The page ships with no video tag. This file adds one player
   only after the click, then throws it away on close so nothing keeps playing. */
(function () {
  var REEL = "https://vz-4c4059c7-b21.b-cdn.net/c88478f0-5133-4aa6-845c-beb5349ab16d/play_1080p.mp4";
  var openBtn = document.querySelector(".paper-reel-open");
  if (!openBtn) return;

  var dialog = null;
  var opener = null;
  var scrollY = 0;

  function lockPage() {
    scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    document.body.style.position = "fixed";
    document.body.style.top = "-" + scrollY + "px";
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
  }

  function unlockPage() {
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    window.scrollTo(0, scrollY);
  }

  function destroy() {
    if (!dialog) return;
    var video = dialog.querySelector("video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      Array.prototype.forEach.call(video.querySelectorAll("source"), function (node) { node.remove(); });
      video.load();
    }
    if (dialog.open) dialog.close();
    dialog.remove();
    dialog = null;
    unlockPage();
    if (opener && opener.focus) opener.focus();
  }

  function trapTab(event) {
    if (!dialog || event.key !== "Tab") return;
    var items = dialog.querySelectorAll("button, video, a[href]");
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function openReel() {
    if (dialog) return;
    opener = openBtn;
    lockPage();
    dialog = document.createElement("dialog");
    dialog.className = "paper-reel";
    dialog.setAttribute("aria-labelledby", "paper-reel-title");
    dialog.innerHTML = ""
      + '<div class="paper-reel-bar"><h2 id="paper-reel-title">Rhozeland showreel</h2>'
      + '<button type="button" class="paper-reel-close">Close</button></div>'
      + '<video controls playsinline preload="none" aria-describedby="paper-reel-transcript">'
      + '<track kind="captions" src="/captions/rhozeland-showreel.vtt" srclang="en" label="English" default>'
      + '<track kind="descriptions" src="/captions/rhozeland-showreel-ad.vtt" srclang="en" label="English audio description">'
      + "</video>"
      + '<p id="paper-reel-transcript">The reel plays Runner\'s Club, Rising Phoenix, Toronto Blockchain Week, Lucky Charm, and After The Night Ends.</p>'
      + '<p class="paper-reel-status" role="alert" hidden>Showreel unavailable.</p>';
    var video = dialog.querySelector("video");
    video.addEventListener("error", function () {
      var status = dialog.querySelector(".paper-reel-status");
      if (!status) return;
      status.hidden = false;
      status.textContent = "Showreel unavailable.";
    });
    document.body.appendChild(dialog);
    dialog.showModal();
    dialog.querySelector(".paper-reel-close").focus();
    video.src = REEL;
    var play = video.play();
    if (play && play.catch) play.catch(function () {});
    dialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      destroy();
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog || event.target.closest(".paper-reel-close")) destroy();
    });
    dialog.addEventListener("keydown", trapTab);
  }

  openBtn.addEventListener("click", openReel);
})();
