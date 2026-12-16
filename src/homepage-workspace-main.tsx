// Thin entry. The homepage must not download the project app.
// Every other address loads that app in its own chunk.
const path = location.pathname.replace(/\/+$/, "") || "/";
if (path === "/" || path === "/index.html") {
  void import("@/design/boot-home").then((m) => m.bootHome());
} else {
  void import("./homepage-routes");
}
