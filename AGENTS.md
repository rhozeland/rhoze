- Keep the public talent marketplace in `creator_directory`, separate from private account `profiles`, because visitors must never gain access to payroll or account details through discovery.
- Use a shared profile-project section for creator and brand pages, resolving owner drafts separately from public projects so draft-only profiles retain access without empty public sections.
- Store project likes and liked-list preferences separately with database-enforced owner writes and public visibility checks, because list privacy must hold beyond the browser.
- Route Discover/home cards to local records; use project-view.js for other pop-ups, preserving source and owner checks.
- Mirror community.html and community/index.html; link to /community.html, because clean and direct URLs must match.

- Share header, sheet, tab bar, footer and frame via site-nav.css, with matching markup in shared.js and SiteNav/SiteFooter; CTA to `/start`. The menu is Work, Shop, About, Play, Start a project, then Sign in or the account. Create is gone from the menu. Use PortalShell for standalone portals; embedded portals inherit the parent header to prevent duplication.
- Pair button surface and foreground tokens at the shared control level; public shells map UI tokens to their editorial palette so host themes cannot make outline controls unreadable. Dark mode darkens every public shell too: hardcoded light tokens (create.css `.rz-flow`, discover hub/explorer, messages dialog, homepage `.figma-home`) must ship a matching muted-dark `.dark` override; light mode keeps the bright peach/yellow/aqua palette.
- Mirror both About URLs with story.css/story.js; use public Discover records and indexed trades, inheriting parent navigation when embedded to avoid duplicates.
- Derive brand URLs from creator-name slugs (`rz_slugify`/`slugify`); optional details live in `brand_profiles`.
- Route profile edits through owner-checked database functions rather than direct table updates, so owners can never change approval, rating, or tier fields.
- Decide release ownership by the signed-in account (`releases.user_id`) through owner-checked database functions; the browser token only covers signed-out drafts until `release_claim` attaches them at sign-in, so owners can manage projects from any device.
- Keep explicit draft-to-profile handoffs separate from workspace/call confirmation; claim ownership and read back through my_releases before redirecting, so saving never books a call or publishes.
- Route profile messaging through the `dm_open` database function, which resolves the profile owner server-side and sends unclaimed profiles to the team inbox, so visitors never pick a recipient account directly.
- Keep the three-tab Messages inbox in a dedicated module and read applications through a caller-scoped function with authenticated submission identity, because applications must never be attributed by display name or exposed to unrelated accounts.
- Mark explicitly initiated conversations server-side in `dm_threads.personal_started`, because application-only threads must not appear as personal chats until a participant starts a conversation.
- Portal inbox dialogs into the page's active React mount, because release-mode hides other direct children of the document body.
- Use only public cover artwork for locked Exclusive preview cards; keep post text and private media behind existing owner/wallet checks so visual teasers never expose protected content.
- Render ExclusiveFeed inside ReleasePage using its wallet provider and public release record; redirect legacy Exclusive URLs to the release tab, preserving signature-gated reads without duplicate shells.
- Store per-project workspace choices (makers, timeline, public section switches) inside the release `answers` JSON saved via `release_save`, because the owner-checked save path already protects them and no schema change is needed.
- Read scoped rules in `src/create/AGENTS.md` and `src/shop/AGENTS.md` before editing those directories.
- Award public-account Rhoze points only through database triggers or server/admin functions into `user_rewards_ledger` (unique per user/kind/reference, amounts in `rz_reward_amount`), because clients must never mint rewards and repeated actions must not farm them. Rhoze points have no cash value. `$RHOZE` is only the on-chain token.
- Keep the slide deck in its own Vite entry so it never alters the website.
- Deck screenshots use the published host on localhost (no asset CDN in Vite).

- Create releases as private workspaces through release_save; publish only through a separate confirmed owner action, because planning must not expose projects automatically.
- Keep collaborator email shortlists in owner-only release_team_members, never release answers, because published answers are publicly readable.
- Build Discover as a Vite entry mirrored to static URLs; resolve only unique public account-backed creators and preserve source links. The public Work page does not mount Globe or Flow.
- Use /workspace/:id for account-owned private release management and owner-scoped my_releases for reads, because private projects have no public slug requirement.

- Rank verified XP alongside labeled historical identities without merging ownership; weekly stats are caller-scoped and project totals public-only, to protect private activity.

- Read discussion through published-project-only functions with server-resolved public authors and owner writes, because private accounts must stay hidden. Comments award no rewards to avoid farming.
- Keep rz-home.js fed by Discover registries; portfolio-projects preserves sources and admin-write portfolio_details stores lore/tokens, never inferred ownership.
- Scope toolbar styles in discover-toolbar.css, mirrored on both Discover pages, to preserve shared navigation.
- Keep Discover a single Work page: DiscoverDirectory holds only search, category chips and layout, bridged to the preserved Work grid; no People or Open Calls views, because the owner wants one focused page of work.

- Flow uses public registries and ProjectMedia's allowlisted embeds/native playback, never private Board/Exclusive files; bookmarks stay owner-only and views/bookmarks earn no rewards.

- Read portal roles from the database, never cache; preserve permissions and read-only XP. Share destinations via portalRouting; team-entry denial stays visible. Scope phone editors in admin-mobile.css.
- Link wallets only via signed-message proof (wallet-replace-external), trigger-guarded, because addresses alone prove nothing; credits only from confirmed payments.

- Project calls are booked only through owner-checked `book_project_call` (slot, credit spend and release link in one transaction), because clients must never pick times or spend credits directly.
- Keep waitlist submission/referral resolution in validated database functions, with admin-only list/export and thresholded public counts; duplicates never disclose share codes, because anonymous visitors must not access signup identities or referral ownership.
- Share related-project recommendations across public archive, release and Exclusive pages using public Discover records only, with the committed archive as an outage fallback, so private work and protected posts never enter recommendations.
- Keep workspace Board items in owner-only release_board_items with files in the private board-media bucket (paths prefixed by release id), never release answers, because published answers are publicly readable; holders receive only holders_visible items through the signature-verified release-exclusive function.
- Show a subtle On-chain pill, linking to RhozeOS, only when that card's own record carries a mint (`releases.coin_mint` / `portfolio_details.coin_mint`) via `public/coin-badges.js`. Never match by artist or title, never put a ticker in the title, and never add a coin search or filter tab.
- Share PublicProjectCanvas across archive and release presentation using existing public records only; private ProjectBoard remains owner-only and holder sharing stays signature-gated, so matching layouts cannot expose private workspace content.
- Keep the Create team roster in RhozelandTeam with contact links addressed through the official team inbox, because individual private contact addresses must never be inferred.
- Keep payroll tax tables year-keyed in `src/team/lib/taxYears.ts` (code wins over `payroll_tax_years`) and read the employer name and CRA account from `payroll_settings`, because rates change yearly and the legal entity may change; never hardcode either.
- Keep the project description limit in `src/lib/description-limit.ts` (with the backend copy in `supabase/functions/_shared/project-description.ts`) and never cap those inputs with `maxLength`, because a cap silently cuts pasted text.
