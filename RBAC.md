# CMS Role Authorization — v5.2

## Admin
Full access to all CMS areas and all read/write operations, including:
- Website content and publishing
- Leads, bookings and applications
- Media and taxonomy
- Website and booking settings
- Imports
- Employee/role administration
- Audit log

## Editor
Can manage public website content:
- Projects, services, insights, testimonials and jobs
- Website Content
- Media Library
- Taxonomy
- Dashboard and content analytics

Cannot access:
- Leads
- Bookings
- Applications
- Website/system settings
- Employees/security
- Audit log

## Viewer
Read-only access to:
- Dashboard
- Projects, services, insights, testimonials and jobs
- Leads, bookings and applications
- Media Library and taxonomy
- Website Content
- Content analytics

Cannot change any data and cannot access:
- Website/system settings
- Employee/security administration
- Audit log

Authorization is enforced server-side. Hiding navigation in the UI is only a usability layer; direct API requests are also denied with HTTP 403.
