# Public static assets
- Keep the Spectrum background, `.rv` reveals, `link-quiet`, captions and grid classes in `rz-fx.js`/`rz-fx.css` (loaded by shared.js and SiteNav); sections pick a palette with `data-spectrum`, and no other gradient is allowed.
- Keep design tokens and type classes only in `rz-tokens.css` (imported by site-nav.css and src/index.css), because rhozeland.com and RhozeOS share one spec.
