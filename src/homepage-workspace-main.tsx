// Thin entry. The homepage must not download the project app.
// Every other address loads that app in its own chunk.
const path = location.pathname.replace(/\/+$/, "") || "/";
// The paper homepage is already in the HTML. Loading the old reel player here would put a film back on the first paint.
if (path !== "/" && path !== "/index.html") {
  void import("./homepage-routes");
  void import("./home-workflow-previews");
} else {
  // Concept B stays HTML. This island paints the real PlayEntry card in the slot above the footer.
  void import("./play-entry-main");
}
