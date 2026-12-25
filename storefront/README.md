# SpareBucket storefront

The same Worker serves a public, read-only preview on workers.dev and the shop when attached to the custom domain. GitHub Actions updates the Worker. The workflow does not attach domains or edit DNS.

## Release

1. Use Node 24. From this directory run `npm ci --ignore-scripts` and `npm run verify`. Run the root checks too when changing shared code under `client/shop`.
2. Merge the reviewed change to `main`. Check [Storefront preview](https://github.com/anand1on1/sparemonkey/actions/workflows/storefront.yml) for the published revision, product link, real catalogue results and preview access checks.
3. Verify a part number, a regional brand offer and a direct part link. Check the latest shop activity against the source before switching domains. Save the old DNS settings and keep the original host available for rollback.
4. The Cloudflare zone must be active for the shop domain. Attach only the shop apex and www to the storefront Worker. Keep other hostnames and domains separate. Check HTTPS, www redirection, admin sign-in, pricing, enquiry tracking, robots.txt and sitemap.xml.
5. To undo a code change, revert that revision in Git. To undo a domain switch, detach the two custom domains and restore their old records. Reconcile any requests taken by either shop before resuming writes.

## Boundaries

- The named BuyerAPI service exposes public catalogue reads, plus buyer-specific operations on the shop domain. Only the protected finder exposes shop management. The public Worker has no database binding.
- Preview selections live in the browser. The preview is excluded from search indexing. Enquiries and orders are handed off to the live shop.
- On the shop domain the Worker uses a secure visitor cookie for the cart, garage, delivery state and enquiry history. Staff sign in via Cloudflare Access. Payments, fulfilment and direct vendor contact are handled separately.
- Production product pages have canonical URLs and structured metadata. Sitemaps use public part IDs. Supplier documents, customer data, backups and secrets must stay out of Git.
- Category photos are representative. Job cards remain local to the browser until the buyer chooses to share or print them. Blog and news content is in [stories.json](src/stories.json).
