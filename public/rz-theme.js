/* Apply the saved theme, or the OS theme, before the page paints. ?theme=dark and ?theme=light still work for review, and they save so the next page does not flash the other look. */
(function () {
  function readSaved() {
    try { return localStorage.getItem("theme-override"); } catch (e) { return null; }
  }
  function writeSaved(value) {
    try { localStorage.setItem("theme-override", value); } catch (e) {}
  }
  function wantsDark() {
    var query = location.search || "";
    // A review URL wins for this visit and is stored, so opening a project from a dark homepage stays dark.
    if (/(?:^|[?&])theme=dark(?:&|$)/.test(query)) {
      writeSaved("dark");
      return true;
    }
    if (/(?:^|[?&])theme=light(?:&|$)/.test(query)) {
      writeSaved("light");
      return false;
    }
    var saved = readSaved();
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function applyTheme() {
    document.documentElement.classList.toggle("dark", wantsDark());
  }
  applyTheme();
  window.rzApplyTheme = applyTheme;
  if (window.matchMedia) {
    var media = matchMedia("(prefers-color-scheme: dark)");
    var onChange = function () {
      // A saved choice stays put. Only an unset preference follows the OS.
      var saved = readSaved();
      if (saved !== "dark" && saved !== "light") applyTheme();
    };
    if (media.addEventListener) media.addEventListener("change", onChange);
    else if (media.addListener) media.addListener(onChange);
  }
})();
