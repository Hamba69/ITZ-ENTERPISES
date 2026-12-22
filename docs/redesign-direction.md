# ITZ design direction — 22 December 2026

## Subject and job
A Kampala metal fabricator presenting real work to prospective clients, with a protected studio for managing quotations, projects and records. The public site should make the work tangible and lead to a useful enquiry; the studio must remain legible and preserve existing access and data boundaries.

## Direction: fabricated light
Use the geometry of steel frames, welds and translucent canopy roofs: offset structural lines, framed photography, a cut-metal silhouette and controlled pools of coloured light. Real supplied work leads; project authorship and completion are not invented.

## Tokens
- Base `#07111f`; raised `#101f30`; border `#41576b`; text `#f3f5f4`; secondary `#bdcbd2`.
- Three material palettes: Forge (copper `#ffad77`, cyan `#8ddedb`), Cobalt (sky `#9bc9ff`, amber `#ffd18f`), Patina (mint `#a9e7cb`, coral `#ffb49c`). Each remains dark.
- Work Sans body and data, Orbitron sparingly for technical identity; large responsive headlines use deliberate tight tracking and line breaks. Spacing scale 4/8/12/16/24/32/48/64/96px. Photography is framed and cropped according to subject; data stays on solid surfaces.
- Buttons: visible borders, 44px minimum targets, unambiguous hover/focus/pressed/disabled states. Tables: aligned figures, strong row separators and horizontal scrolling. Forms and dialogs retain explicit labels and status messages.
- Motion: shared easing, short control feedback, gentle image movement and progressive scroll enhancement. Reduced motion disables nonessential effects. Moving media must have pause controls and remain still under reduced motion. Content is visible without animation support.
- Page structure: identity/navigation → craft-led hero → services → selected work and filterable archive → process → connected studio → contact. On mobile stack content, preserve reading order and avoid horizontal page overflow.

## Asset placement and rights
The existing `docs/image-placement-register.md` maps all 36 original photos individually: 22 reviewed photos to the public archive, all 36 to the authenticated source library. The portfolio uses canopy-detail, pedestrian-gate, facade-windows, balcony-railings, steel-door and labelled wash-table-study. Workshop-frame illustrates the process; original brand assets identify the site and documents. The 4.93s source-046 video remains authenticated: its existing classification is private, audio is unreviewed, and ownership/location are unverified. Public release requires a separate review; do not move it to `public/` merely to make a hero.

## Research and implementation checks
Local metalwork competitors show specific product categories and actual work (https://trustandsmartmetals.com/, https://weldrodsteel.com/). Figma's 2026 overview notes saturated colour, large type and layered motion (https://www.figma.com/resource-library/web-design-trends/). MDN records animation-timeline as newly baseline in October 2026, so older browsers need visible static content (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-timeline). W3C requires usable controls for moving content (https://www.w3.org/WAI/tips/designing/). Performance budgets are measured on real field data where available; local lab runs alone cannot certify them.

## Critique before implementation
Rich colour must not compromise contrast or make financial data decorative. Avoid guessed project claims, unlicensed reference imagery, automatic carousel movement and neon-on-black sameness. Existing private client links and studio authorisation must remain untouched. A public demo requires a separately isolated sample-data account; no existing administrator can be repurposed.
