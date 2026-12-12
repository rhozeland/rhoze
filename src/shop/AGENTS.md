# Shopify shop
- Use Shopify Storefront API 2025-07 for live products and cart mutations, because stock, prices and checkout must remain Shopify-authoritative.
- Persist cart responses in Zustand and refresh on visibility changes; checkout uses only API-issued URLs with channel=online_store in a new tab, because embedded checkout is unsupported.
- Keep `/shop` (ShopPage) a price-free grid that links out to the store, with local product pages inside Shell; never spend ledger balances or issue discount codes client-side, because redemption needs trusted accounting.
- Serve Shop from both `shop.html` (its own Vite entry) and the `/shop` branch in `homepage-workspace-main.tsx`, so clean and `.html` addresses show the same page whichever file the host serves.
