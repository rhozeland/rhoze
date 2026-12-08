# Public static assets
- Keep the Spectrum background, `.rv` reveals, `link-quiet`, captions and grid classes in `rz-fx.js`/`rz-fx.css` (loaded by shared.js and SiteNav); sections pick a palette with `data-spectrum`, and no other gradient is allowed.
- Keep design tokens and type classes only in `rz-tokens.css` (imported by site-nav.css and src/index.css), because rhozeland.com and RhozeOS share one spec.
- Style the Discover work grid and filter pills in `rz-discover.css`, linked on all three Discover pages, so the mirrored pages cannot drift.
- Play Rhozeland loops (`public/media/rz-*.mp4` + `-poster.jpg`) only through the shared helper: `rzLoopHTML`/`video[data-rz-loop]` in `rz-fx.js`, or `LoopVideo` in React, so lazy start, off-screen pause and poster-only reduced motion hold everywhere.
- Keep page transitions in `rz-tokens.css` (`@view-transition`) with the click fallback in `rz-fx.js`, because cross-document transitions need the rule present at first render on every page.
- Hide projects from public lists only via the shared exclusion list (`RZ_HIDDEN_PUBLIC` in `public/shared.js`, mirrored in `src/lib/hidden-public.ts`), filtering at render time, because records must stay untouched.
- Submit waitlist signups only through `rzWaitlist.join` in `rz-waitlist.js` (home section form and the click-opened `waitlist-popup.js`), and never auto-open the popup, because signup rules and messages must stay in one place and visitors must choose to open it.
