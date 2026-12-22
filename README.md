# ITZ Business Studio

## Brand system and complete reviewer archive

The owner-supplied `itz .zip` has been integrated across the public website, reviewer, business workspace, client pages and document exports. The original logo pixels and all 13 supplied variants are preserved; lossless derivatives, a social card, shared colour/type/control tokens and an in-app **Source library → Brand assets** area are included.

- [Branding SOP](ITZ_BRANDING_SOP.md): root-level expert brief, delivered before the secondary implementation work.
- [Brand implementation](branding/IMPLEMENTATION.md): source fidelity, placements, evidence definitions and operational boundaries.
- [Enhanced brand kit](ITZ_ENHANCED_BRAND_KIT.zip): portable artwork, styles, tokens, source guidance and implementation notes.
- [Image placement register](docs/image-placement-register.md): all 36 supplied JPEGs have private previews; 22 reviewed photographs appear in the public gallery. The video remains in the private archive.

`/reviewer` now provides 20 workspace invoices/quotations plus two historical quotation summaries, with filtered viewing, individual and combined redacted PDF downloads and CSV export. Its exact dated snapshot separates invoice values, recorded payments, quotation values and owner-confirmed completed-job values. It does not add overlapping measures together or invent missing prices/dates. Refreshing the public snapshot is an explicit review step using `scripts/prepare-reviewer-snapshot.ts`.

Source image previews remain authenticated and uncached. The brand pass did not change financial records or access controls. Frontend deployment still requires access to the original ITZ Vercel project; the local production preview remains the review target.

The public website is at `/`, the investor overview at `/reviewer`, and the authenticated business workspace at `/admin`. The private **Source library** organises the supplied archive and five owner-confirmed completed jobs. Supporting-document uploads are available on business documents and private client links.

See [MVP handoff](docs/mvp-handoff.md) for the 22 December 2026 implementation, connected database changes, verification and deployment status, and [asset catalogue](docs/asset-catalogue.md) for every supplied source.

A complete Next.js workspace for **ITZ Engineering / I.T.Z Metal Works Ltd**. The original company identity, contacts, blue/orange colours, UGX default and engineering measurement schedules are preserved from `ITZ_INVOICESXYZ_updated.html`. That source file remains unchanged.

## Run locally

Requires Node.js 20.9 or later (Node 24 recommended).

```powershell
npm install
npm run dev
```

Open **http://localhost:3000**. Dependencies are already installed in this workspace. `.env.local` contains the Supabase URL, publishable key and the two administrator email/role mappings; it is excluded from version control. On another computer, copy `.env.example` to `.env.local` and enter the Supabase publishable key. Never put passwords, password hashes, a Supabase secret or service-role key in a `NEXT_PUBLIC_` variable.

For a production build:

```powershell
npm run build
npm start
```

## What you can do

- Create, edit and save draft invoices and quotations; issue documents, edit issued or paid documents, duplicate them, convert quotations to invoices, and void unpaid issued documents.
- Review a post-issue audit trail on each issued document. Every saved edit, payment change or void records its timestamp, actor, changed fields and the complete previous document version; open any entry to inspect that version.
- Assign audit-friendly document numbers automatically: invoices use `I-ITZ-YYYY-NNN`, quotations use `Q-ITZ-YYYY-NNN`. The year and sequence are system-controlled, sequence numbers advance past the highest existing number for that type and year, and existing document numbers are preserved.
- Add real itemised rows with description, specification, quantity, unit, unit price and calculated amount. Reorder rows or reuse saved catalogue items.
- Apply a percentage discount before tax. Set the applicable tax rate explicitly; the default is zero.
- Use UGX, KES, USD, EUR, GBP, JPY or INR. Monetary amounts are rounded in each currency; currencies are never silently converted or summed together.
- Choose Industrial, Forge, Editorial or Blueprint designs and sans, serif or monospace document typography.
- Add multiple measurement schedules with custom column names and rows. Display them before or after the items, or hide them. Measurement schedules are descriptive, not formulas.
- Preview complete documents, print A4 documents and download searchable, paginated PDFs. PDF export uses portable Helvetica, Times or Courier; screen previews use locally hosted Work Sans, Georgia or Courier. Typographic multiplication signs and dashes are normalised in PDF text. Browser print preserves the exact screen template styling.
- Open a prefilled email in your mail application. Download and attach the PDF before sending; the app does not automatically send mail.
- Maintain a client book and reusable item/service library.
- Record partial and full payments, payment methods, dates and references. Correct an incorrect payment entry. This is bookkeeping, not payment processing or a refund service.
- Record paid expenses, view cash received, outstanding/overdue amounts, net cash movement, six-month cash charts and category spending.
- Search/filter documents, search records, export document and expense CSVs, and back up/restore the complete workspace as validated JSON.

Issued documents retain snapshots of the company, client and prices. Editing your business settings or client book does not rewrite existing invoices. Use **Edit document** to revise an issued or paid invoice or quotation; its status and recorded payments remain in place, and the previous version is added to its audit trail. Drafts can be deleted. An invoice with payments cannot be voided until erroneous entries are corrected. Audit history is stored with workspace data and is not cryptographically tamper-proof.

## One shared cloud workspace

Supabase is the only workspace backend. Both authorised administrators open the same company records on every device. Local, sample and separate link-based workspace modes have been removed. Loading failures block editing with a retry action; failed saves retain the form and never save business records to browser storage. Version checks reject stale concurrent writes. Reopen or refresh the cloud workspace to see another device's latest changes.

Existing browser records are preserved. On each old device, sign in and choose **Settings ? Import legacy device records** to merge them into the cloud explicitly. Conflicting IDs, document numbers or company settings stop the merge without changing either source. There is no automatic import or new local saving. Keep old backups until import is verified. Legacy separate workspace copies remain in the database for administrator recovery, but their APIs and RPC permissions are retired. Document-specific client links remain available.

## Administrator access

The app accepts only the email addresses configured by `BUSINESS_ADMIN_EMAIL` and `TECH_ADMIN_EMAIL`. Public account creation is disabled in the app, and server APIs verify the signed-in Supabase user against this allowlist. Both admins use the same company workspace; the technical admin additionally gets an **Infrastructure** page with sanitized Vercel deployment metadata and a live Supabase workspace-table check. Credentials and business APIs require an authorized session.

Create or invite each user from the Supabase Dashboard's Authentication user management, using the supplied email addresses. Supabase Auth stores password hashes. After both users exist and the migrations are applied, run `npm run setup:shared-admins` locally with a temporary `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`; the script assigns both accounts the business admin's shared-workspace owner claim. The service-role key is only for this one-time setup: never add it to Vercel or commit it. Sign out and back in on each device to refresh the admin sessions.

## Finish the Supabase setup

The app uses project `rmmwkuihqmezwdugttsr`. On 18 November 2026 its Auth endpoint responded and both configured admins had the same shared-owner metadata. The workspace Data API returned HTTP 404 / PGRST205 (table absent from the schema cache); the shared-workspace and client-link tables also returned 404. The available CLI account received HTTP 403 for database queries. **Hosted migration state and live database persistence remain unverified.** The app itself uses only the publishable key; the one-time shared-admin setup script requires a temporary service-role key.

1. Open the SQL Editor for the supplied Supabase project.
2. Run, once each and in this order, the complete contents of [`supabase/migrations/20261101160933_itz_business_workspace.sql`](supabase/migrations/20261101160933_itz_business_workspace.sql), [`supabase/migrations/20261103100000_itz_shared_link_workspaces.sql`](supabase/migrations/20261103100000_itz_shared_link_workspaces.sql), [`supabase/migrations/20261118031149_itz_client_links.sql`](supabase/migrations/20261118031149_itz_client_links.sql), [`supabase/migrations/20261118035044_itz_client_isolation.sql`](supabase/migrations/20261118035044_itz_client_isolation.sql), [`supabase/migrations/20261118071120_itz_shared_workspace_owner_isolation.sql`](supabase/migrations/20261118071120_itz_shared_workspace_owner_isolation.sql), and [`supabase/migrations/20261118091714_itz_cloud_only.sql`](supabase/migrations/20261118091714_itz_cloud_only.sql). The workspace migration enables the shared owner claim for both admins; the later migrations keep links, comments, galleries, receipts and media under that same owner. The storage migration creates a private bucket. These scripts do not touch unrelated business tables.
3. Enable email/password sign-in and disable public sign-ups. Create or invite both configured admins. Configure SMTP for invitations and password resets.
4. With the temporary service-role key available locally, run `npm run setup:shared-admins`. Remove the key from `.env.local` afterward, then sign out and back in for both accounts.
5. Set `BUSINESS_ADMIN_EMAIL` and `TECH_ADMIN_EMAIL` in the Vercel Production environment (and Preview/Development if used), then redeploy. Set the Supabase Auth Site URL and callback URLs for local and deployed origins.
6. Open the app once on each device and sign in. The device's local records are merged into the shared cloud workspace. Check the visible sync notice; resolve any reported conflicts and keep the local backup until successful.
7. Check Supabase's Security Advisors after applying the SQL. Local migration tests do not establish the hosted project's complete configuration.

These SQL scripts are one-time migrations; do not rerun a script that has already been applied. If using the Supabase CLI later, link the correct project and align migration history before applying further migrations.

## Deploy on Vercel

The repository is configured for Vercel's standard Next.js build; no custom output mode or deployment command is needed. Import the Git repository as a Next.js project and keep the defaults:

- Framework preset: **Next.js**
- Build command: `npm run build`
- Install command: `npm install` (uses the committed `package-lock.json`)
- Node.js: **24.x** (the version used for verification)

Add these environment variables to the Vercel project's **Development**, **Preview** and **Production** environments as appropriate:

| Variable                               | Value                                                               |
| -------------------------------------- | ------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | The Supabase project URL                                            |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The project's publishable key (legacy `anon` key is also supported) |
| `BUSINESS_ADMIN_EMAIL`                 | `mulumbakacm@gmail.com`                                             |
| `BUSINESS_ADMIN_NAME`                  | `Mulumba Kasim E`                                                   |
| `TECH_ADMIN_EMAIL`                     | `shabehamba@gmail.com`                                              |
| `TECH_ADMIN_NAME`                      | `Hamba Shabil E`                                                    |

The Supabase URL and publishable key are public client configuration values; the allowlist and display names are server-side configuration. The application runtime must not have a service-role key. Use one only for the local bootstrap script, then remove it from `.env.local`; never commit `.env.local`. `NEXT_PUBLIC_` values are included in the browser bundle, so they must never contain a private key. Do not deploy password or password-hash variables.

Before relying on cloud accounts in the deployed app:

1. Apply the migration and complete the Supabase Auth setup in [Finish the Supabase setup](#finish-the-supabase-setup). Remote migration state has not been verified.
2. Set Supabase Auth **Site URL** to the production HTTPS origin.
3. Add `https://your-production-domain/auth/callback` and `https://your-production-domain/auth/callback?recovery=1` to Supabase's allowed redirect URLs. Add the exact Vercel preview callback URLs you intend to use as well.
4. Set all six environment variables above in Vercel's **Development**, **Preview** and **Production** environments as appropriate, then redeploy.
5. Confirm both admin users have the shared-workspace app metadata by running `npm run setup:shared-admins` locally, then sign in on two devices and verify local import, shared save/reload and access by both admins. Verify that the business admin receives 403 from `/api/admin/infrastructure` and that the technical admin can view deployment metadata and database health.

Cloud access requires all six migrations. Vercel deployment does not apply them. Browser-local data cannot be read remotely; use the explicit legacy import action on each old device after cloud setup.

## Data design and boundaries

- Next.js App Router, TypeScript, React, Supabase SSR clients, Zod validation, Decimal.js calculations, jsPDF and AutoTable.
- The database stores a JSONB business aggregate under the shared owner assigned to both administrators. This is a deliberate small-workspace design: related changes save atomically and exports use the same validated format. It is not a high-volume accounting database.
- `owner_id` is a primary key and foreign key to Auth users. All access uses the authenticated user's session. RLS restricts SELECT/INSERT/UPDATE to that owner. Anonymous access and TRUNCATE privileges are explicitly revoked.
- `itz_save_workspace` is security-invoker, uses an empty search path and compares the expected version before updating. The retired workspace-copy RPCs have no application-role execution grants. Missing shared-owner claims fail closed instead of creating a personal workspace. No service-role key is used.
- Application/API validation covers required fields, finite bounded numbers, unique document numbers/IDs, valid dates, currency precision, rectangular schedules and overpayments. The API additionally checks request origin and size. Database constraints enforce ownership, basic aggregate format, version and payload size; the full business schema is validated by the application.
- A workspace is limited to approximately 5 MB. The JSON format is versioned. For high-volume use, evolve to normalised, paginated records and a migration/import process.
- Reports describe recorded cash movement, not statutory accounts, tax filing or inventory stock levels. Quotes, drafts and void documents are excluded from receivables.
- No invoice emails, payment-provider charges, bank reconciliation, automated recurring billing or team invitations are performed.
- Legacy HTML changes were not stored as a browser database and cannot be automatically imported from that file. The new studio uses its own documented backup format.

## Checks

```powershell
npm run typecheck
npm test
npx playwright install chromium --only-shell
npm run build
npm run test:e2e
```

The browser suite starts the production server if one is not already running. After changing source, rebuild before running it. PostgreSQL tests use PGlite to run the actual migrations and exercise owner isolation, blocked direct table access and stale-version handling. They do not connect to the hosted database.

Screenshots and downloaded test PDFs are written under ignored `test-results/`. The complete verification results and known limits are recorded in [VERIFICATION.md](VERIFICATION.md).

## Private client document links

**Client isolation hardening:** after the three migrations below, apply `supabase/migrations/20261118035044_itz_client_isolation.sql`. This fourth migration permanently retires pre-existing client links and galleries because they have no proven recipient binding. It preserves their owner-only records. Create a fresh document/link and gallery to share again; legacy links cannot be regenerated.

New links are bound to the document's complete client snapshot. A change to client details, deletion of the document or workspace, or moving the document back to draft permanently retires its link. Restoring the old document does not reactivate it. Ordinary document/item/payment edits remain live. Galleries may be attached to multiple documents **only for the same client ID**; the picker and database reject cross-client reuse. Internal RPCs are not anonymously callable, and public data uses nested field allowlists.

These remain private **bearer links**, not verified client identities: anyone possessing a valid URL (including someone it is forwarded to) can read that document. Only share the URL with the intended recipient and put client-appropriate content in that document/gallery. Requiring proof of identity would require changing the agreed no-login design. Already downloaded information cannot be recalled; already-issued Storage URLs remain valid until expiry.

In **cloud mode**, open an issued invoice or quotation and choose **Client link**. The first click creates one private URL and opens the client page; subsequent clicks open its management dialog. Draft documents cannot publish links. The dialog includes copy/open, WhatsApp, an email draft, expiry, view statistics, regeneration, revocation, receipts synchronisation, comments and gallery management. Email/WhatsApp actions only open drafts; this app does not send messages.

Apply all six migrations in filename order as listed in **Finish the Supabase setup**. The initial client-link dependencies are:

1. `supabase/migrations/20261101160933_itz_business_workspace.sql`
2. `supabase/migrations/20261103100000_itz_shared_link_workspaces.sql`
3. `supabase/migrations/20261118031149_itz_client_links.sql`

The third migration includes the private `itz-project-media` bucket and its Storage policies. Run the entire file, including the Storage section, against Supabase. Do not create a public bucket or grant anonymous table access. Before applying, check Storage Settings: the **actual global upload limit must be at least 30,000,000 bytes**, and this bucket's limit is 30,000,000 bytes. Supabase's [published Free-plan ceiling is 50 MB](https://supabase.com/docs/guides/storage/uploads/file-limits), so the bucket limit fits all published plans, but the hosted project's configured global limit has **not** been checked. Authenticated upload/delete paths begin with the owner's ID and gallery ID, followed by a random UUID. The insert policy requires a matching reservation; files are not overwritten in place.

Photos accept up to 15 MB of raw input and are resized locally to JPEG, maximum 1600 px long edge, quality 0.82. Undecodable photos show an export-as-JPEG error. Videos accept MP4, WebM and MOV up to 30 MB and 90 seconds; the browser must decode them to capture a JPEG poster. There is no transcoding. Galleries hold at most 40 photos, 6 videos and 150 MB **including posters and incomplete reservations**. Limits are checked in the browser and in serialised database capacity checks; the bucket enforces MIME types and per-object size. Delete incomplete entries to release a failed upload's reservation. Deletion and caption/order changes affect every document attached to that gallery. The first ordered media item is the gallery hero; use Move up to select it.

Links are bearer credentials: anyone with a URL can read its document and comment without an account. Tokens use 32 cryptographically random bytes; RPC lookups use SHA-256. The raw token is also stored in the owner-only link row so staff can copy it later. **Trade-off:** anyone who compromises the owner's database/session access can recover these URLs. Anonymous users cannot read that table. Regenerate invalidates the old token; revoke/expire blocks future requests. View counts are approximate, limited to one increment per link per ten minutes, not unique visitors.

Public pages return a single live document without audit history, with only a revised date. Deleted/draft/missing/revoked/expired links use the same unavailable page. Void documents retain a VOID notice and have no download/print actions or gallery access. Receipt snapshots are created on link generation and after successful cloud saves, never on public views. Numbers increase without reuse; corrections/removals supersede the old receipt, preserving it with a note. Later document/company edits do not change existing receipts. A failed receipt sync is non-fatal to the workspace save and displays a warning; use **Retry receipt sync** before sharing. Receipts follow payment array order when calculating balance-after using Decimal helpers.

Storage stays private. The public page delivers media through a **same-origin streaming endpoint**, which checks the token again and uses the anon key to create a 60-second signed URL server-side. The Storage SELECT helper additionally requires the matching token hash in `x-client-link-hash`. No service-role key, public bucket fallback, analytics or third-party browser requests are used on `/c/`. This differs from exposing signed URLs directly: it prevents third-party browser requests and permits link checks on each media request. Already downloaded files cannot be recalled, and an already-issued Storage signed URL remains valid until expiry. Staff preview URLs expire after one hour. Hosting access logs must redact `/c/*` and `/api/client-*/` bearer paths; application code never logs tokens.

**Links, receipt snapshots, comments, galleries and uploaded media are outside workspace JSON backups.** Restoring a workspace does not restore or remove those records. A removed document permanently retires its link after the isolation migration; restoring the same document ID does not revive it. Revoke unwanted links before replacing a workspace. Back up these database tables and Storage separately if retention is required. There are no email notifications: badges show owner-only unread counts, refreshed on cloud connection, saves and link actions.

For browser fixtures, Playwright starts the local production server with runtime `ITZ_CLIENT_FIXTURES=1`; `/c/fixture` otherwise returns 404. It is also blocked when `VERCEL` is set or `ITZ_DEPLOYMENT=production`. **Never set `ITZ_CLIENT_FIXTURES` on a hosted/public deployment.** Set `ITZ_DEPLOYMENT=production` on non-Vercel production hosts. Stop any existing localhost server before `npm run test:e2e`, so Playwright starts the fixture-enabled server. Fixture illustrations and sample documents are test-only and are never published to Supabase.

Hosted acceptance still required: apply all six migrations, then use both admin accounts to verify shared access and an unauthorised account to verify isolation, receipt correction/backfill, cross-device comments/unread badges, upload limits, image resizing/video posters, attach a gallery to two documents, and remove it again. Check anonymous direct Storage/table access, signing without a hash and with another link's hash, and media fetches after revocation, expiry, regeneration, voiding and document deletion. Verify video range requests, especially MOV playback in each supported browser. Run Supabase Security Advisors after setup. No hosted persistence, Storage access or email delivery is claimed by the local test results.

## Shared records across administrators and devices

Both configured administrator accounts use the **same canonical business workspace** through trusted Supabase `app_metadata`. Documents, client records, catalogue items, expenses, company settings, payments and document audit history have no creator-specific visibility filter. Client links, receipts, comments, galleries/media and Client Lab spaces/revisions/submissions use the same shared-owner boundary. Public client links retain their individual recipient/design restrictions; this sharing applies to the authorised administrators.

Open, online devices automatically check for saved changes every **three seconds**, and immediately on focus, reconnect and becoming visible. Conditional responses avoid downloading unchanged workspaces or repeatedly signing unchanged gallery media. After the shared-updates migration, an owner-scoped Realtime revision row also prompts immediate refresh; business documents, comments, drafts and bearer tokens are not published over that channel. Polling remains available when Realtime is unavailable or not configured. Hidden/offline devices catch up when resumed. This is connected-device refresh, not a promise of instantaneous or offline consistency.

Incoming changes preserve open document, record, payment, company-settings and Lab forms. A notice shows that another device saved. Financial forms keep their original workspace revision; stale saves are rejected instead of replacing another administrator's changes. Close/reload the form to use the new shared revision. Lab submissions/history can refresh while an administrator retains an unsaved draft or review. Settings shows the last successful check and workspace revision. Delayed/offline checks retain the last loaded records and show a notice; no new local business-data store is created.

**Database upgrade:** apply `20261218102209_itz_client_lab.sql` if not already applied, followed by `supabase/migrations/20261218130005_itz_shared_updates.sql`. The latter adds a private revision table, change triggers on the nine business tables and publication of only that small revision table. It does not reassign owners, replace documents or delete historical data. The existing financial workspace still refreshes through conditional checks before Realtime is enabled.

**Historical records:** use Settings → **Import legacy device records** on a device holding older local data, or **Merge JSON backup** for an exported workspace. These merge into the current shared workspace and stop on conflicting IDs/document numbers/settings. The source backup is preserved. **Restore JSON backup** remains a separately labelled replacement action with confirmation. Records that were never uploaded or included in a backup cannot be recovered from the server. A client snapshot inside a quotation/invoice remains part of that document; it does not by itself mean a separate client-library entry was registered.

For a read-only hosted inventory, run `npm run workspace:audit`. This maintenance script uses the existing server-only Supabase credential, checks both account mappings, reports workspace/table counts and flags unavailable tables; it prints neither credentials nor document contents. The application does not use this maintenance credential. `npm run setup:shared-admins` now checks for records belonging to earlier owners before changing either account's mapping, to avoid hiding historical business data. It intentionally stops for reconciliation when another owner still holds records. Do not run the first-time setup bundle over an established database or move Storage paths/client-link ownership blindly.

`tests/shared-updates.test.ts` verifies complete shared reads, private revision isolation, change triggers and reads beyond the API row limit. `tests/e2e/shared-updates.spec.ts` uses two separate browser contexts for automatic refresh, reconnect, stale-form protection, settings preservation and Lab updates. Browser HTTP fixtures and local database checks are separate from actual hosted, signed-in acceptance. After deploying, verify an already-open device receives another administrator's save, then exercise a concurrent edit and an offline/reconnect cycle with both real accounts.

## Client Lab

Open **Client Lab** in the workspace navigation. It is a shared cloud design workspace for the configured administrators, separate from invoices and quotations. The supplied `Sliding window 5x4 ft.html` is retained unchanged as a reference. Lab pages render structured specifications through app-owned SVG, without executing imported HTML, scripts or third-party embeds.

**Database setup:** apply `supabase/migrations/20261218102209_itz_client_lab.sql` after the existing six migrations. It adds `itz_lab_designs`, `itz_lab_revisions` and `itz_lab_submissions`, private validation helpers and narrowly scoped RPCs. Do not replace the existing workspace or rerun the original setup bundle on an established database. Local PGlite verification is separate from applying and verifying the hosted migration. A missing Lab migration produces a setup error; there is no local persistence fallback.

1. **Prepare:** choose a sliding/casement window, hinged door, double/sliding gate or custom framed panel. Name its intended recipient; this name is fixed for the life of the space. Configure overall dimensions in millimetres, depth, panels, material, finish, glass, infill, grille and mesh. Set client-editable fields and width/height limits. Keep internal notes separate from the public brief.
2. **Publish:** save the working draft, then publish a revision. Every publication is preserved in history. Saving a draft alone does not update the client view. A previous revision can be loaded into a draft and published again.
3. **Share:** create a private link valid for 7, 30 or 90 days. Replacing it invalidates the old URL; revoking or archiving blocks future reads and submissions. These are bearer links, without client login or verified identity: anyone holding a URL can use it. Raw tokens remain owner-readable for link recovery; their hashes are also bearer credentials. Hosting logs must redact `/lab/*` and `/api/client-lab/*` paths.
4. **Explore:** clients can rotate and tilt a 3D concept, switch between front, plan and side views, and try illustrative sliding/hinged opening movement. They can adjust permitted specifications, compare changes, name an option and send notes/addition requests. Unsent changes stay in the tab. Network retries reuse an idempotency key; a newer baseline requires explicit comparison and rebase. Submissions return a reference and receipt time. Download the current concept as a multi-view PDF, SVG drawing or OBJ mesh in millimetres. Exports are labelled as the current concept option, including unsent changes; they do not publish a revision or constitute an approval. The design page can also be printed.
5. **Review:** inspect each option against its exact original baseline, record private notes, mark it reviewed/shortlisted, or load it into the working draft. Save and publish deliberately to share the next revision. Refresh submissions to collect responses; there is no notification or message delivery service.

Drawings are **concept schematics**, including opening movement. They are not CAD, cutting lists, structural/security certification, prices or fabrication approval. The workshop must check actual openings, profiles, tracks, hinges, clearances, fixings and safety. A submission does not place an order or modify financial documents. Custom panels use the framed-panel model; other geometry can be described in notes for workshop review.

Limits: 200 active spaces per shared owner, 1,000 publications and 500 submissions per space, with at least 15 seconds between new submissions on one link. These bound storage and basic abuse; they are not per-person rate limits. Supported ranges are width 200–12,000 mm, height 200–6,000 mm, depth 20–500 mm and 1–6 panels. Staff can narrow client width/height limits. Template geometry remains conceptual, so technically incompatible combinations require workshop review. Database RPCs independently validate specifications, permitted fields and limits. Direct table writes are denied; RLS protects owner reads. Public output excludes internal notes, other submissions and owner/token information.

**Retention:** Lab data is outside workspace JSON backups and is not tied to the lifecycle of a client record or invoice. Deleting/reassigning a client or restoring the financial workspace does not withdraw a Lab link. Revoke/archive its design space explicitly. Archiving retains design, revision and submission records. Back up these three database tables separately. The recipient cannot be reassigned; create another space for another client.

**Verification:** `tests/client-lab.test.ts` runs actual migrations and tests shared ownership, isolation, publication, permitted changes, immutable snapshots, idempotency and link lifecycle. `tests/e2e/client-lab.spec.ts` uses mocked HTTP responses for the admin workflow and local-only `/lab/fixture` for the client experience, including mobile, retry and revision conflicts. The fixture uses `ITZ_CLIENT_FIXTURES` and is forbidden on Vercel or `ITZ_DEPLOYMENT=production`; never enable fixtures on a public host. Browser mocks are not hosted-persistence evidence. Hosted acceptance must verify both administrators, another account's denial, anonymous table denial, real cross-device submissions, conflicts, expiry/revocation/replacement and security advisors.

## Source guide

### Client profiles and reporting (22 December 2026)

The implementation extends the existing client ID, issued-document and published-design boundaries. No new database migration or dependency is required for this extension; the existing workspace and Client Lab migrations must already be installed.

1. **Clients:** the setup panel offers **All fix** and **Mr Jesse** as name-only profiles requested by the owner. Their contact details are deliberately blank. Choose **Add all listed profiles**, or add names individually, to save through the normal shared-cloud version check. These names were not found in repository documentation; the legacy HTML's Acme Corporation and the test/demo clients are not imported. Clients referenced in saved documents can be recovered using their original IDs and latest saved snapshot. Conflicting names under one ID require review; names never merge client identities. Existing profiles and issued document snapshots are preserved.
2. **Client dossier:** open a client's name to see their contact details and document history, start an invoice, open their work/payment reports, or prepare a Client Lab space with the recipient name prefilled. The Lab retains its existing immutable recipient-name boundary; this convenience does not turn names into authorisation IDs or make existing Lab links follow renamed/deleted client records.
3. **Reports:** filter by client ID, currency and inclusive date range. Issued invoice/quotation values follow issue dates; received payments follow payment dates, including payments against earlier invoices. Receivables and ageing include earlier issued invoices and exclude payments after the selected cut-off. Business reports include paid expenses and net recorded cash movement; client reports omit expenses because they are not client-attributed. Follow-up notes identify overdue invoices and missing payment references. Amounts are calculated with Decimal arithmetic and are never converted or combined across currencies.
4. **Downloads:** administrators can export a complete PDF and summary, work, payment, balance and expense CSVs. Each existing private document page offers a full report PDF, separate work/payment PDFs, and scoped CSVs for that document only. PDFs include visible measurement schedules and document notes. These exports use the already authorised payload and do not fetch another client's data, audit history, internal design notes or the full workspace. Share additional issued documents through their own private links.

Reports use **current document revisions**, not reconstructed historical accounting. A date cut-off does not undo later document edits or voiding. Work scope means the items quoted or invoiced; it does not certify completed fabrication or delivery. The existing receipts remain the individual payment records. Report exports do not reconcile a bank account or make a statutory profit-and-loss statement.

The profile setup is an authenticated in-app action: implementing this extension does not insert records into the hosted database by itself. Deployment, live profile creation and real client sharing must be verified in the authorised hosted workspace.

Implementation modules: `client-profiles.ts` derives recoverable/starter profiles; `reports.ts` supplies the shared dated projections; `report-pdf.ts` renders paginated financial/work reports; `metalwork-geometry.ts` supplies bounded 3D meshes and projections; `design-pdf.ts` renders multi-view concept sheets. The corresponding components are `client-profiles.tsx`, `report-centre.tsx` and `metalwork-preview.tsx`.

- `src/components/studio.tsx`: workspace navigation, records, reports and persistence.
- `src/components/client-lab.tsx`: admin design preparation, sharing, revision history and review.
- `src/components/lab-client.tsx`, `lab-design.tsx`: client exploration, safe SVG preview and comparison.
- `src/lib/client-lab.ts`: Lab specifications, starters, validation and change summaries.
- `src/components/document-editor.tsx`: document composition and measurement editor.
- `src/components/document-view.tsx`: invoice/quotation screen and print templates.
- `src/components/record-forms.tsx`: client, catalogue, expense and company forms.
- `src/lib/business.ts`: validation, calculation, statuses and sample fixtures.
- `src/lib/pdf.ts`: paginated PDF generation.
- `src/lib/supabase/`, `src/proxy.ts`, `src/app/auth/`: SSR authentication and refresh.
- `src/app/api/workspace/route.ts`: authenticated cloud persistence.
- `src/app/globals.css`: responsive studio and document design.

Implementation references: [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [password authentication](https://supabase.com/docs/guides/auth/passwords), [Next.js installation](https://nextjs.org/docs/app/getting-started/installation).
