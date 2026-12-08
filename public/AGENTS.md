# Public static assets
- Share the WebGL hero gradient, scroll reveals and list transitions through `rz-fx.js`/`rz-fx.css` (loaded by shared.js and SiteNav) with a CSS fallback, so static and React pages keep one visual layer.
- Keep design tokens and type classes only in `rz-tokens.css` (imported by site-nav.css and src/index.css), because rhozeland.com and RhozeOS share one spec.
