# Public static assets
- Keep the Spectrum background, `.rv` reveals, `link-quiet`, captions and grid classes in `rz-fx.js`/`rz-fx.css` (loaded by shared.js and SiteNav); other gradients come only from `.rz-spectral` with a named `data-palette`, so colour stays within the approved palettes.
- Keep design tokens and type classes only in `rz-tokens.css` and its v2 layer `rz-tokens-v2.css` (both imported by site-nav.css and src/index.css, v2 second), because rhozeland.com and RhozeOS share one spec and copy the v2 file as is.
- Style the Discover work grid and filter pills in `rz-discover.css`, linked on all three Discover pages, so the mirrored pages cannot drift.
- Play Rhozeland loops (`public/media/rz-*.mp4` + `-poster.jpg`) only through the shared helper: `rzLoopHTML`/`video[data-rz-loop]` in `rz-fx.js`, or `LoopVideo` in React, so lazy start, off-screen pause and poster-only reduced motion hold everywhere.
- Keep page transitions in `rz-tokens.css` (`@view-transition`) with the click fallback in `rz-fx.js`, because cross-document transitions need the rule present at first render on every page.
- Keep every real project in the archive (`RZ_HIDDEN_PUBLIC` stays empty unless the owner hides one) and keep archive-only work out of home, hero, flagship and story spots via `RZ_ARCHIVE_ONLY` in `public/shared.js`, mirrored in `src/lib/hidden-public.ts`, filtering at render time, because records must stay untouched.
- Tag each Discover work card with `data-kind` (music-video, release, brand, event, photography, artwork) on all three Discover pages, because the archive filter pills match on it.
- Submit waitlist signups only through `rzWaitlist.join` in `rz-waitlist.js` (inline home section), and never load `waitlist-popup.js` or open any overlay unprompted, because the owner ruled out popups.
- Render home case studies and the client marquee only from `case-studies.json`, unchanged, because its facts are owner-sourced and must not be reworded or invented.
