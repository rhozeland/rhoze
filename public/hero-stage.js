/* Homepage hero film. The poster stays until the shared loop helper starts the muted clip. */
(function () {
  var film = document.querySelector("[data-hero-film] video[data-rz-loop]");
  if (!film) return;
  film.muted = true;
  film.defaultMuted = true;
  film.setAttribute("playsinline", "");
})();
