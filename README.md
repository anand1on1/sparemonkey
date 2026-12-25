# SpareBucket Finder

An English and Hindi search tool for a trusted parts team. It supports part numbers, cross-references, original page text, a file importer and one-step recovery. This repository contains the application code and an empty catalogue.

## First release

1. Use [anand1on1/sparemonkey](https://github.com/anand1on1/sparemonkey) on the `main` branch. If starting from the source ZIP, extract it into a clean folder first. Upload only its contents, keeping every folder in place. Check that `package.json`, `wrangler.json`, `.gitignore` and `.github/workflows/checks.yml` are at the expected paths. Keep the offline Finder, backups, Drive links, supplier material, user records and secrets outside the repository. Public commits can be copied even if visibility changes later.
2. This project deploys through GitHub Actions. Keep the Cloudflare Workers Builds trigger disconnected to avoid duplicate releases. In the repository's **Settings → Secrets and variables → Actions**, use the repository secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Use a dedicated user token with just **Workers Scripts → Edit** on the intended Cloudflare account. That permission can edit all Worker scripts on that account. Keep access to workflow edits limited to trusted maintainers. Never paste a credential into a commit, issue or build log.
3. Push a reviewed change to `main` or start **Private finder checks** on `main` under **Actions**. Check that verification and deployment both pass. The Worker is named `sparebucket-finder` and uses the assigned `workers.dev` URL. This configuration makes no changes to DNS or custom-domain routes. The first release denies all access until the next two steps are complete.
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
- GitHub Actions runs verification on pushes to main and on pull requests. Only a verified main revision from this repository can enter the deployment job. Pull requests skip deployment. Keep the workflow under review because changes merged to main can use the deployment credentials and deployed code can access the catalogue.
- The Worker uses separate SQLite-backed Durable Objects for supplier data and shop data. Keep its binding, class name and migrations intact across deployments. Rolling back code and restoring catalogue data are separate operations. The public storefront reads through the named BuyerAPI binding. Its release instructions are in [storefront/README.md](storefront/README.md).

## Shop administration

Open **My catalogue → Shop admin** in the protected finder. The `/shop` page requires the administrator identity. Changes to the private finder and the shop catalogue are separate. Use the shop import centre to edit buyer-facing product information. Check visibility and state eligibility in the storefront preview.

The admin-only `/migration` page stages and verifies snapshots. The shop starts from its verified base and one verified store snapshot. Staging another snapshot later does not merge or replace active records. Before changing the public domain, reconcile any activity since export. Do not publish database files, supplier terms, shopper information or Access credentials.

## Development

Use Node 24 and run `npm ci`, then `npm run verify`. This builds the empty interface, checks the policy rules and performs a Wrangler dry run. `npm run dev` binds to localhost and will deny access without a configured test identity. Never commit a development identity or local storage. The browser uses SheetJS from `vendor/` and package-locked dependencies. Licence notices are included in the build.

[GitHub Actions deployment](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) · [Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) · [Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [Runtime secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
