# SpareBucket Finder

An English and Hindi search tool for a trusted parts team. It supports part numbers, cross-references, original page text, a file importer and one-step recovery. This repository contains the application code and an empty catalogue.

## First release

1. Use [anand1on1/sparemonkey](https://github.com/anand1on1/sparemonkey) on the `main` branch. If starting from the source ZIP, extract it into a clean folder first. Upload only its contents, keeping every folder in place. Check that `package.json`, `wrangler.json`, `.gitignore` and `.github/workflows/checks.yml` are at the expected paths. Keep the offline Finder, backups, Drive links, supplier material, user records and secrets outside the repository. Public commits can be copied even if visibility changes later.
2. In the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Workers & Pages → Create application → GitHub**. Install and authorise the Cloudflare Workers & Pages app for **only** this repository. Choose a Worker. The existing PHP storefront and DNS can remain on GoDaddy.
3. Use the settings below and select **Save and Deploy**. Keep preview deployments and builds from other branches disabled. The first release should deny access until the next two steps are complete.

| Setting | Value |
| --- | --- |
| Worker name | `sparebucket-finder` |
| Repository | `anand1on1/sparemonkey` |
| Production branch | `main` |
| Root | Repository root |
| Node | 24, set in the repository |
| Build command | `npm test` |
| Deploy command | `npm run deploy` |
| Address | Use the provided `workers.dev` URL |

4. Enable Zero Trust in the account if needed. Open this Worker's **Access** tab. Select **Protect this Worker behind Access → All traffic**. Create an Allow policy for the administrator's exact verified email. Exclude everyone else. Apply the policy to this Worker only. Use email one-time PIN or an existing identity provider.
5. Under the Worker's **Settings → Variables and Secrets**, add a runtime **Secret** named `ADMIN_EMAIL`. Set its value to the same sign-in address as in the Access policy. Select **Deploy**. Leave `READER_EMAILS` unset initially. The app uses the Cloudflare Access identity and requires a matching runtime role.
6. In a private browser window, confirm that both the home page and `/api/catalogue` require sign-in. After signing in as the admin, confirm the empty catalogue screen. Stop if a signed-out visitor sees the catalogue or if the admin gets a 403. Check the Access policy, the email and the deployed runtime secret.

## Bring in the catalogue

On a trusted device, use **Choose finder or backup** inside the protected app. Choose the earlier offline `SpareBucket-Finder.html` or a private `.sbc` file. Review the counts and select **Save to Cloudflare**. Reload, search for a known part and compare it to the original source page. Keep the original file as a separate backup.

The Worker receives the packed data, including extracted prices, page text, example searches, the Drive link and the cover photo. The original PDF and Excel documents stay with the operator. Review the sharing permissions on the original Drive folder separately. Cloudflare Access only controls this app.

To invite trusted staff, allow their exact emails in the Access policy and add them to the `READER_EMAILS` Worker secret as a comma-separated list. Readers can see and copy all downloaded data, including historical supplier prices. Only the administrator can change the shared version. Remove both grants when access ends.

## Ongoing use

- Select files, a folder or a ZIP in the importer. Review the extracted matches and then save. Scanned images need OCR. Verify fitment, price and stock with the supplier before quoting.
- **Watch folder** checks a selected local or Drive for desktop folder every minute while the tab is active on a supported browser. An administrator reviews and saves updates. There is no scheduled Google Drive service.
- Before a large update, use **My catalogue → Private backup**. A backup contains sensitive data. Store it privately. **Restore previous version** switches back one save. Refresh other open devices to see updates.
- If a save conflicts, keep a private backup of pending edits and reload the latest version before reapplying changes. The whole encoded snapshot must fit in **12 MiB**. Measure growth before adding more catalogues. Larger datasets will require partitioned storage and search.
- GitHub Actions checks changes to main and pull requests. Workers Builds runs separately and deploys from main. The deploy script repeats the tests before publishing. Only merge reviewed changes, since deployed code can access the private catalogue. Keep production credentials out of GitHub. Check the Workers build log after each release.
- The Worker uses one SQLite-backed Durable Object. Keep its binding, class name and migrations intact across deployments. Rolling back code and restoring catalogue data are separate operations. This release leaves the public shop, checkout and GoDaddy database unchanged.

## Development

Use Node 24 and run `npm ci`, then `npm run verify`. This builds the empty interface, checks the policy rules and performs a Wrangler dry run. `npm run dev` binds to localhost and will deny access without a configured test identity. Never commit a development identity or local storage. The browser uses SheetJS from `vendor/` and package-locked dependencies. Licence notices are included in the build.

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) · [GitHub permissions](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/) · [Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [Runtime secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
