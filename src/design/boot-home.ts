// The inline loader selects one continuous reel before the app bundle arrives.
// Chapters share that player's clock, including after a seek or a loop.
const SEGMENT = 5.5;

export function bootHome() {
  const film = document.querySelector<HTMLVideoElement>(".rz-home .cine-video");
  const toggle = document.querySelector<HTMLButtonElement>(".cine-toggle");
  if (!film || !toggle) return;
  const tabs = [...document.querySelectorAll<HTMLButtonElement>(".cine-flux [data-reel]")];
  const touch = matchMedia("(hover: none), (pointer: coarse)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reduced.matches;
  let chapter = 0;
  let pending: number | undefined;

  function select(index: number, progress: number) {
    if (chapter !== index) {
      tabs[chapter].setAttribute("aria-selected", "false");
      chapter = index;
      tabs[chapter].setAttribute("aria-selected", "true");
    }
    tabs[chapter].style.setProperty("--progress", String(Math.min(1, progress)));
  }
  film.addEventListener("timeupdate", () => {
    if (pending !== undefined) return;
    const position = film.currentTime / SEGMENT;
    const index = Math.min(tabs.length - 1, Math.floor(position));
    select(index, position - index);
  });
  const seek = () => {
    if (pending === undefined || !film.readyState) return;
    film.currentTime = pending * SEGMENT;
    pending = undefined;
  };
  film.addEventListener("loadedmetadata", seek);
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      pending = index;
      select(index, 0);
      seek();
    });
    tab.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const step = event.key === "ArrowLeft" ? -1 : 1;
      const next = tabs[(index + step + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });

  // Autoplay handles first paint only. From here on, visibility and the user's
  // pause choice apply even when a slow request finishes after scrolling away.
  film.autoplay = false;
  const visibility = new Map<Element, number>();
  const visible = (element: Element, minimum = 0.001) => (visibility.get(element) ?? 0) >= minimum;
  let lastInteraction: HTMLAnchorElement | undefined;
  const cards = [...document.querySelectorAll<HTMLAnchorElement>(".rz-home .cine-glass-card[data-src]")];
  const previews = cards.map(card => {
    const video = card.querySelector("video")!;
    video.muted = true;
    video.addEventListener("playing", () => {
      if (!video.paused) card.classList.add("is-playing");
    });
    return { card, video };
  });

  const selectPreviews = () => {
    if (document.hidden || reduced.matches) return [];
    if (touch.matches) {
      return visible(film) ? [] : previews.filter(({ card }) => visible(card, 0.55)).slice(0, 2);
    }

    // Focus can stay on one card while the pointer enters another. Latest intent wins.
    const candidates = previews.filter(({ card }) => visible(card) && card.matches(":hover, :focus-within"));
    const active = candidates.find(({ card }) => card === lastInteraction) ?? candidates[0];
    return active ? [active] : [];
  };

  const sync = () => {
    const playing = visible(film) && !paused && !document.hidden;
    const next = selectPreviews();

    // Stop in-flight play requests before starting any new previews.
    for (const preview of previews) {
      if (next.includes(preview)) continue;
      preview.video.pause();
      preview.card.classList.remove("is-playing");
    }
    if (!playing) film.pause();
    else if (film.paused) void film.play().catch(() => {
      if (visible(film) && !document.hidden && film.paused) {
        paused = true;
        toggle.setAttribute("aria-label", "Play reel");
      }
    });
    toggle.setAttribute("aria-label", paused ? "Play reel" : "Pause reel");
    for (const { card, video } of next) {
      if (!video.src) video.src = (touch.matches && card.dataset.srcMobile) || card.dataset.src!;
      if (video.paused) void video.play().catch(() => card.classList.remove("is-playing"));
    }
  };

  const observer = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      visibility.set(target, intersectionRatio);
    }
    sync();
  }, { threshold: [0, 0.001, 0.55] });
  observer.observe(film);
  for (const card of cards) {
    observer.observe(card);
    const activate = () => { lastInteraction = card; sync(); };
    card.addEventListener("mouseenter", activate);
    card.addEventListener("focus", activate);
    card.addEventListener("mouseleave", sync);
    card.addEventListener("blur", sync);
  }
  toggle.addEventListener("click", () => { paused = !paused; sync(); });
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", () => { paused = reduced.matches; sync(); });
  touch.addEventListener("change", sync);
}
