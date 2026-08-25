# Xynysys CMS API

Set the website environment variable to `VITE_CMS_API_URL=https://cms-api-or-cms-domain.example.com`.

## Public read endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API health |
| GET | `/api/site-settings` | Social links, welcome content, analytics IDs |
| GET | `/api/site-content` | Current v235 website copy, navigation, footer, page copy and legal copy |
| GET | `/api/taxonomy` | Public industries/technologies/categories taxonomy |
| GET | `/api/services` | Published services |
| GET | `/api/services/:slug` | One published service |
| GET | `/api/projects` | Published case studies/projects |
| GET | `/api/projects/:slug` | One published case study |
| GET | `/api/featured` | Published featured work |
| GET | `/api/jobs` | Published jobs |
| GET | `/api/jobs/:slug` | One job |
| GET | `/api/insights` | Published insights |
| GET | `/api/insights?limit=3` | Latest N insights |
| GET | `/api/insights/:slug` | One insight |
| GET | `/api/testimonials` | Published testimonials |
| GET | `/api/booking/settings` | Public booking configuration |
| GET | `/api/booking/availability?date=YYYY-MM-DD` | Available discovery-call slots |

## Public write endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/contact` | Save lead + Resend notification |
| POST | `/api/newsletter` | Newsletter subscription |
| POST | `/api/booking` | Create booking + Resend confirmation |
| GET | `/api/booking/manage/:token` | Read booking by secure management token |
| PUT | `/api/booking/manage/:token` | Reschedule booking |
| DELETE | `/api/booking/manage/:token` | Cancel booking |
| POST | `/api/applications` | Submit job application; multipart field `resume` uploads to Cloudinary |
| POST | `/api/analytics/pageview` | Record pageview |
| POST | `/api/analytics/event` | Record website event |

## Admin endpoints

All endpoints except login require `Authorization: Bearer <JWT>`.

- `POST /api/admin/login`
- `GET /api/admin/dashboard`
- CRUD: `/api/admin/jobs`, `/api/admin/featured`, `/api/admin/services`, `/api/admin/insights`, `/api/admin/testimonials`
- `GET/PUT /api/admin/leads/:id`
- `GET/PUT /api/admin/applications/:id`
- `GET /api/admin/applications/:id/resume`
- `GET/PUT /api/admin/booking-settings`
- `GET /api/admin/bookings` and `PUT /api/admin/bookings/:id`
- `GET/POST /api/admin/booking-blocks`, `DELETE /api/admin/booking-blocks/:id`
- `GET/PUT /api/admin/site-settings`
- `POST /api/admin/media` — multipart `image`, stored in Cloudinary
- `GET /api/admin/audit`
- JSON imports: `/api/admin/import/:key`, `/api/admin/import/site`, `/api/admin/import/booking`


### Public website copy
- `GET /api/site-content` — complete current-site copy tree for Hero, Capabilities, Approach, Industries, Why Xynysys, Selected Work, System Builder, Insights, Testimonials, Location, Contact, secondary page heroes, legal pages, navigation and footer.

### CMS website copy
- `GET /api/admin/site-content`
- `PUT /api/admin/site-content`

### Homepage gradient headline contract
Homepage sections returned by `GET /api/site-content` support an optional `accent` string beside `title`.
The public frontend renders `accent` inside the same `<em>` gradient treatment used by hard-coded fallback headings.

Supported homepage keys: `hero`, `growth`, `solutions`, `process`, `systems`, `contact`.
`growth` already used a separate accent line; the other headline sections now use the same explicit contract.

For production CORS, configure `PUBLIC_SITE_ORIGIN` with the public website origins. Comma-separated origins are supported, and the API also derives the apex/`www` counterpart of configured production domains.
