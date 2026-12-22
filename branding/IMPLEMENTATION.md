# ITZ brand infrastructure — implementation record

22 December 2026. Source: owner-supplied `itz .zip` containing a 24-page brand guide and a nested asset kit. Original archives and artwork are preserved.

## Adopted system

- Navy `#010A45`, royal `#0B2384`, steel `#C9CFD9`, weld orange `#B9431D` and cool surfaces `#F4F5F7` / white.
- Work Sans hierarchy, compact control corners, restrained panel radii, tabular financial numerals and clear semantic status colours.
- Original helmet for headers, application identity and icons; original welder emblem for larger identity placements and the mono emblem for document headers.
- A shared product stylesheet maps the existing studio variables to the new system without changing business data or authentication behaviour.

The request to implement the supplied kit authorises this application of its visual direction. The guide's sample clients, figures, project dimensions and sample records were not imported. Existing confirmed business contacts and company names are retained from the actual application sources, rather than the guide's unanswered placeholders.

## Asset quality and provenance

The kit's 1024 × 1024 master is pixel-identical to `ITZ FABRICATIONS  FINAL.png`. All 13 supplied PNG variants are copied unchanged into `public/brand/logo/`; corresponding WebP derivatives use lossless encoding. Native source widths range from 32 px favicon to 1875 px horizontal lock-up. Dimensions, original file hashes and usage paths are in `asset-manifest.json`.

No new lettering, facial detail or welding geometry was generated. No raster file is represented as a vector redraw. The supplied high-resolution variants serve appropriate screen/print sizes; the 1024 px master remains the detail ceiling of the original artwork. Large-format production still requires a faithful vector master or higher-resolution source from the owner/designer. The social-card SVG is a scalable layout containing the original raster emblem, not a vectorised logo.

## Implemented placements

| Surface | Implementation |
|---|---|
| Global | `src/app/brand-system.css`, metadata icons, shared colour/type/control roles |
| Public site | Helmet identity, navy hero, cool surfaces, clearer portfolio hierarchy, full approved workshop gallery and mono footer emblem |
| Reviewer | Shared brand treatment, defined figures, 22 redacted financial copies, searchable register, CSV and combined PDF pack |
| Workspace | Helmet identity, navy/royal navigation, orange primary actions, readable controls, consistent panels/tables/statuses |
| Source library | Completed jobs, all live invoices/quotations, images/video, original files and a Brand assets tab |
| Client pages | Original helmet identity, Work Sans headings, brand colours and preserved payment/evidence separation |
| PDFs | Original mono emblem and brand colours in invoices, payment receipts, completion records and reviewer copies |
| Asset library | 13 native PNG downloads, 13 lossless WebP downloads, original asset-kit ZIP, colour swatches |
| Social artwork | `public/brand/social-card.svg`, using the supplied emblem and public brand name |

## Reviewer figures and source handling

The public snapshot was read from the connected workspace at version 15 on 22 December 2026. It contains 3 invoices and 17 quotations, plus 2 separately supplied historical quotation summaries. Public data is rebuilt through an explicit allowlist; client identities, addresses, contacts, payment references, banking details and internal notes are omitted. Public titles are reviewed, and unreviewed document references stop snapshot generation.

Owner-reported figures shown separately on the overview: completed work, UGX 100 million; workspace jobs complete, 85%. Exact document-derived values: five owner-confirmed completed jobs, UGX 30,637,920; recorded invoice payments, UGX 15,199,720; workspace quotation face value, UGX 55,008,720. These are separate, overlapping measures and are not added together. One quotation is an unpriced schedule; its displayed value is left blank. The two historical sources remain undated. No additional live financial records were created in this branding/reviewer pass.

Refresh snapshots deliberately with `npx tsx scripts/prepare-reviewer-snapshot.ts <private-query-json> <YYYY-MM-DD>`, after reviewing changed public text. This creates the same public record set used for totals, tables and PDF copies. The page is dated; it is not an automatically public mirror of private ledger changes.

## Image coverage

All 36 supplied JPEGs have authorised workspace previews, and the video has an authorised player. The public workshop gallery uses 22 reviewed photographs. Reference/watermarked and other private-context images remain in the private visual archive. The separate brand artwork and design-study image retain their own roles. `docs/image-placement-register.md` maps every source. Original source files are unchanged.

Private preview routes authenticate before file access and return `private, no-store`. They use native images/video rather than a public image-optimiser cache. Original HTML sources remain downloads and are not executed in the application. Keep the gitignored source archive and private previews on the deployment build host, outside `public`.

## Operational boundaries

The existing no-Computer-Use-MCP instruction remains in force. Validation uses source checks, terminal scripts, API requests, PDF rendering and Playwright. Existing Vercel access limitations remain: the available account does not expose the original ITZ project. Frontend publication is separate from the previously applied Supabase migration and invoice reconstruction.
