# CMS 5.11 — Current public site integration

This CMS version is aligned to the current Xynysys v235 public website.

Changes are backend/CMS-only:
- Website Content editor now mirrors every current homepage section.
- Added secondary-page and legal-page copy controls.
- Added public `/api/taxonomy` for Industries.
- Projects now expose editable `outcomeMetric` and `outcomeLabel` for the current Selected Work cards.
- Services now expose editable FAQ rich content.
- Existing Services, Projects, Insights, Testimonials, Jobs, Leads, Bookings, Applications, MongoDB, Resend and Cloudinary workflows are preserved.

Set `PUBLIC_SITE_ORIGIN=https://xynysys.com,https://www.xynysys.com` in the deployed CMS environment so the public site can call this CMS directly.
