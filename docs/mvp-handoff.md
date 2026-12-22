# ITZ public website and business MVP

Prepared 22 December 2026.

## Delivered routes and workflows

- `/`: responsive public website, supplied project imagery, category filters, service/process content, telephone links and an email enquiry draft. The form opens the visitor's email application; it does not claim to send mail.
- `/reviewer`: investor introduction using the supplied business context and the owner's confirmation that five quotation jobs are completed and paid. Unconfirmed financial forecasts, margins, valuation, project-image matches and transaction details are omitted.
- `/admin`: existing authenticated business studio. Callback/recovery routes now return here. Client and Lab routes are retained.
- **Admin > Source library**: private catalogue of all 46 original files, a five-job completed register, original downloads and generated completion/payment PDFs. The newly supplied brand logo is also used in the public header.
- **Invoice/quotation > Supporting documents** and **client link > Supporting documents**: PDF/JPG/PNG/WebP uploads, 3 MB limit, pending review, administrator review notes/status, and authorised downloads. Administrator uploads default to internal visibility. Client uploads are visible only for their valid bound document link. Uploads never modify payment balances.

## Source handling and reconstruction

The original `Public` directory was moved intact to `source-materials`, outside Next.js static serving. All 46 original SHA-256 hashes matched before/after. The original files are gitignored deliberately. `public/site` contains only reviewed derivatives; EXIF is not copied. Next file tracing includes the private originals when present on the build host. A Git-only deployment must provision that private directory separately; never copy it into `public`.

The source set contains 36 JPEG images, seven PDFs (14 pages), two identical HTML design files and a 4.93-second video. All images and PDF pages were inspected; video frames at 0–4 seconds were reviewed, without audio. The motor-insurance certificate remains admin-only and is excluded from business evidence. Reference imagery is not presented as completed ITZ work. See `asset-catalogue.md` for item-by-item coverage. The separate, newly supplied root PNG is the brand artwork, not an additional project photograph.

Owner confirmation: all five quotation jobs are complete and paid; payments used bank/mobile money, with allocation and references unavailable. Payment dates are three days after the quotation/invoice. The gazebo settled amount is the printed UGX 12,058,200. This confirmation does not create bank-issued evidence or a client signature.

- Q-ITZ-2026-010: payment date 15 December 2026.
- Q-ITZ-2026-014 and Q-ITZ-2026-015: payment dates 17 December 2026.
- Gazebo and Namanve sources have no quotation dates. Their payment dates remain blank. The Namanve client's name is also absent. Both stay in the completed register until those fields are supplied.

Completion/payment PDFs are newly prepared owner-confirmation records with source provenance. All five were generated, rendered and visually inspected as single-page PDFs.

## Connected database changes

The linked project is `rmmwkuihqmezwdugttsr`. The additive `20261222095945_itz_document_attachments.sql` migration was applied and its migration-history entry recorded. Existing migration history did not list the earlier manually installed migrations; do not run a bulk migration push without first reconciling that history.

Verified on the hosted database: private bucket, 3 MB limit, four permitted MIME types, attachment-table RLS, no anonymous table SELECT and no anonymous review execution. Existing Storage policies were scoped to the separate project-media bucket. Anonymous bearer functions intentionally use security-definer entry points with explicit current-document/recipient checks. Files are treated as untrusted attachments; direct Storage clients can bypass the application's signature sniffing, but cannot bypass bucket limits or access policies. No service-role runtime key was introduced.

Direct hosted Data API checks also verified that an anonymous request without a valid client link cannot reserve an upload or read the attachment table, and receives an empty attachment list.

Three newly reconstructed paid invoices were added using the original numbered quotations' line items. Their issue dates are the reconstruction date, and their payment dates follow the owner's rule. Source references and reconstruction provenance are recorded in notes. Three existing quotation client snapshots were restored into the previously empty client book. The workspace moved from version 14 to 15 and from 17 to 20 documents. A fresh read verified all 17 original documents, company settings, expenses and products remained unchanged. No existing client records were overwritten.

Security Advisors still flag intentional bearer RPC security-definer functions and disabled leaked-password protection. Authentication configuration was not changed. A signed-in, hosted Storage upload/download round trip remains to be verified; database checks and mocked browser tests do not establish that HTTP integration. Expired reservations are excluded from the per-document capacity limit; abandoned object cleanup is an administrator maintenance task.

## Validation and presentation

- Production Next build and TypeScript passed.
- 41 serial unit/database tests passed. Serial execution avoids the observed concurrent PGlite/V8 crash on this Windows runtime.
- 44 original/new browser scenarios passed across the full run and focused rerun; a further source-register/PDF/idempotent-posting scenario passed, for 45 covered browser scenarios. Responsive public checks include 320, 375, 768 and 1024 pixels.
- Original static file paths return 404; anonymous admin source/attachment API requests return 401.
- Browser checks cover filters, mobile navigation, admin login/callbacks, client upload feedback, document printing, reports, cross-device updates, stale-write protection and reconstructed-record posting.

The website is available in the local production preview. It has not been deployed to the existing public Vercel site: the available Vercel account exposes only the `12p` team and no ITZ project. Deployment requires access to the existing ITZ Vercel project and provisioning the private source archive on its build host. The database changes above are already applied and are separate from frontend deployment.

Pre-existing edits to README, metalwork-preview and report-centre were preserved. No commit or push was made.

The user requested that Computer Use MCP not be used. No further Computer Use calls were made after that instruction. The local presentation server runs without client fixtures enabled. Both public routes returned HTTP 200. Automatic approval policy blocked the separate shell command to launch a browser; use the local preview links manually.
