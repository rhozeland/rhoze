# Shopify shop
- Use Shopify Storefront API 2025-07 for live products and cart mutations, because stock, prices and checkout must remain Shopify-authoritative.
- Persist cart responses in Zustand and refresh on visibility changes; checkout uses only API-issued URLs with channel=online_store in a new tab, because embedded checkout is unsupported.
- Keep `/shop` (ShopPage) a lookbook plus a category rack that links out to rhozeland.shop. Prices and sold-out state start from the committed catalog and refresh from Shopify's public product list when it answers. Each wearing still is used once. Never spend ledger balances or issue discount codes client-side, because redemption needs trusted accounting.
- Keep Indoléstic off the rack, including the plaid color-block shirt whose title never says the brand. `banned()` in `lookbook.ts` drops that name, handle, badge file, and any live Shopify row that carries them, because a refresh must not put the line back.
- Serve Shop from both `shop.html` (its own Vite entry) and the `/shop` branch in `homepage-workspace-main.tsx`, so clean and `.html` addresses show the same page whichever file the host serves.
