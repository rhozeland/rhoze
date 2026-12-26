// Homepage islands: the hero carousel starts at once; the Work grid (React + framer-motion) loads only as it nears the screen.
import { initHeroCarousel } from "./hero-carousel";

initHeroCarousel();

const work = document.getElementById("rzWork");
if (work) {
  const load = () => import("./WorkGrid").then((m) => m.mountWorkGrid(work)).catch(() => {});
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "700px 0px" });
    io.observe(work);
  } else load();
}
