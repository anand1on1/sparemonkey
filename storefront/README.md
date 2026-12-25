# SpareBucket storefront preview

This folder builds the public buyer preview. The live shop receives all real orders and enquiries. This Worker has no domain bindings, database or staff routes.

## Updating the preview

1. Edit the buyer interface in [src/main.jsx](src/main.jsx), [src/look.css](src/look.css), [src/workshop.jsx](src/workshop.jsx) or [src/journal.jsx](src/journal.jsx). Public category photos live in [public/sb-store](public/sb-store). Keep [credits.json](src/credits.json) in sync.
2. From this folder on Node 24, run `npm ci --ignore-scripts`, then `npm run verify`. Use `npm run dev` to try the result locally.
3. Merge into `main`. [Storefront preview](https://github.com/anand1on1/sparemonkey/actions/workflows/storefront.yml) builds, tests, deploys and verifies the preview. The last job summary contains the verified URL. Pull requests only run checks.
4. Revert a storefront change on `main` to publish the earlier UI. A manual run from `main` rebuilds the current preview.

## Scope

- Search, suggestions and part details use anonymous, read-only public catalogue requests. [server.mjs](server.mjs) limits the query and selects public product fields. No login, user session, supplier rates, uploads or database are needed. If that service is unavailable, the frontend shows a small set of featured examples and a link to the live shop.
- Product photos illustrate a category. Brand counts may use the last public totals. Any displayed offers are all-India estimates. The state selector saves a local preference. Check the applicable state price on the live shop.
- Saved parts, garage preferences, comparison, recent searches and cart belong to this browser. Enquiries and orders require confirmation on the live shop. A preview cart does not transfer automatically.
- Job card rates and drafts are temporary. The buyer chooses whether to print or open a WhatsApp draft. Blog and news stories are public bilingual content bundled from [stories.json](src/stories.json).
- Keep the preview out of search results. Publish only cleared public content here. Never add customer exports, source price sheets, staff data, configuration secrets or database files.
- A production launch needs a separate plan for the catalogue, regional offers, buyer sessions, order handling, SEO, redirects, DNS and rollback. This workflow only publishes to the preview Worker.
