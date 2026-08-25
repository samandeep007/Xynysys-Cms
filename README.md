# Xynysys CMS

A standalone content and website operations system for Xynysys Corporation.

## Product surface

The CMS has been redesigned as a dedicated enterprise administration product rather than an embedded website admin page. It includes a branded secure login, responsive command navigation, operational dashboard, lead and application pipelines, publishing workspaces for projects/services/jobs/insights/testimonials, discovery-call administration, website settings and an audit trail.

## Design system

- Dark graphite/navy interface aligned with the public Xynysys visual language
- Restrained violet interaction accent rather than decorative color overload
- Manrope display hierarchy + Inter UI typography
- Large readable form controls and consistent density
- Strong surface, border, spacing, state and focus conventions
- Responsive desktop/tablet/mobile navigation
- Purpose-built empty, loading, success and error states
- Brand lockups used intentionally at authentication and navigation touchpoints

## Infrastructure

- MongoDB: content, leads, applications, bookings, analytics, settings and audit records
- Cloudinary: CMS imagery and protected application files
- Resend: website/admin email delivery
- JWT: administrator API authentication

## Development

```bash
npm install
npm run dev
```

## Production

```bash
npm install
npm run build
npm start
```

Copy `.env.example` and configure production secrets before deployment.

## API

See `API_ENDPOINTS.md`. The redesign preserves the existing API contract, so the public website does not need to change when this CMS UI is deployed.


## Xynysys Content Operations v4

The CMS is intentionally scoped to public-site content operations and does not duplicate the internal Xynysys Workspace product.

### Added
- Global `Ctrl/Cmd + K` command palette and cross-CMS search.
- Content workflow states: Draft, In Review, Scheduled, Published, Archived.
- Scheduled publishing support in the public API.
- Revision history and restore.
- Soft archive instead of destructive content deletion.
- Bulk publish/review/draft/archive actions.
- Drag-and-drop display ordering.
- Cloudinary-backed visual media library with metadata and reusable assets.
- Editorial workspace with responsive live website preview.
- Desktop/tablet/mobile preview modes.
- Local autosave and unsaved-change protection.
- SEO/content-quality score and per-field readiness checks.
- Shared taxonomy for industries, technologies, categories, authors and tags.
- Per-content pageview analytics.
- Kanban lead pipeline for public website enquiries.
- GitHub/Linear-inspired CMS activity timeline.
- Responsive data-grid and mobile card behavior.

### Deliberately not duplicated from Xynysys Workspace
The CMS does not add internal messaging, team/organization management, employee work assignment, KPI/performance tracking, coaching/compliance workflows, internal calendars, shared project drives, internal career application workflows, or generic employee notifications. Public job publishing and public discovery-call configuration remain here because they are website responsibilities.


## v4.1 UI correction
- Removed the duplicated content title/subtitle and second create button from Projects, Services, Insights, Testimonials and Public Careers.
- Editors now remain inside the primary CMS application shell, so the sidebar and top command bar stay available while editing.
- Increased the typography floor across navigation, tables, editor controls, SEO inspector, media library, leads and dashboards.
- Rebuilt authentication as a branded Xynysys Content Operations entry screen using transparent PNG logo assets.
- Preserved all v4 API, workflow, revision, media, SEO, analytics and publishing functionality.


## v4.2 Overview reference match
The Overview was rebuilt to match the supplied Xynysys command-center reference: custom greeting/header, five KPI cards, purple website-activity area chart, attention panel, recent content, upcoming scheduled publishing, recent media, quick actions, and the reference-style sidebar information architecture.


## v4.3 — RBAC + real dashboard filters
- Sidebar remains independently scrollable but native scrollbars are hidden.
- Dashboard date range now queries real server data for This week / Last 7 days / Last 30 days.
- Website Activity metric now switches between Page Views, Leads, Applications and Bookings using MongoDB-backed series.
- Added only three CMS roles: Admin, Editor and Viewer.
- Admin has full access and can create, deactivate, reactivate, change roles and reset passwords for CMS employees.
- Editor can create/manage public content, media and taxonomy, but cannot manage employees/security or sensitive operational settings.
- Viewer is read-only.
- Environment ADMIN_EMAIL / ADMIN_PASSWORD bootstraps the first Admin into MongoDB using Node scrypt password hashing.


## v5 final
- Overview KPI cards refresh automatically every 10 seconds and when the tab becomes active.
- Positive changes are green, negative changes are red, and zero/no-change is neutral gray.
- Content Health uses semantic state colors: Excellent (green), Needs attention (amber/violet), Critical (red).
- Added public `GET /api/site-content` and CMS `GET/PUT /api/admin/site-content`.
- Website Content UI manages hero copy, homepage section copy, global CTAs, navigation labels/destinations, footer copy and footer link groups.
- Editors may manage website content; Viewers remain read-only; Admin retains full access.
- Increased typography across dashboard, navigation, tables, editors, media and SEO surfaces.


## v5.1 premium UI
- Rebuilt login with the actual transparent horizontal Xynysys PNG at restrained sizes; removed the oversized lockup/sticker appearance.
- Replaced flat content tables with responsive visual collection cards for Projects, Services, Insights, Testimonials and Public Careers.
- Testimonials now render as customer-proof cards with quote previews.
- Leads keep the useful Kanban workflow but add pipeline summary cards and larger typography.
- Bookings, Applications and Analytics use card-based record surfaces instead of spreadsheet-like tables.
- Increased small text throughout navigation, toolbars, metadata, cards, filters, editor controls and secondary surfaces.


## v5.2 premium tables
- Reverted Projects, Services, Insights, Testimonials, Careers, Leads, Bookings, Applications and Analytics back to tabular/data-grid presentation.
- Redesigned the tables with stronger spacing, thumbnails/avatars, status pills, context metadata, hover states, statistics and cleaner row actions.
- Leads now use a professional CRM-style table while retaining the useful pipeline summary and detail drawer.
- Mobile screens collapse rows into structured cards instead of forcing horizontal scrolling.
