# Microsoft Fabric User Group Hyderabad (MFUGH)

[![Website](https://img.shields.io/badge/Website-Live-blue)](https://www.mfughyd.in/)

MFUGH is a community website for Microsoft Fabric learners and professionals in Hyderabad. It showcases events, speakers, team members, gallery highlights, sponsors/partners, testimonials, blogs, and community stats.

## Live Site
- https://www.mfughyd.in/

## Tech Stack
- HTML + Tailwind CSS (via CDN)
- Vanilla JavaScript (data-driven rendering)
- Firebase Authentication (admin login protection)
- GitHub Contents API (admin create/edit/delete and JSON updates)
- Formspree (contact/newsletter forms)

## Project Structure
- `index.html` — main website page
- `gallery.html`, `join.html` — additional public pages
- `data/*.json` — source-of-truth content data
- `admin/*.html` — admin pages by section
- `admin/admin-assets/*.js` — admin CRUD logic for each section
- `events/*/event.html` — event microsite pages
- `images/*` — all public assets and uploads
- `config.js` — GitHub repo/token configuration for admin API calls

## Data-Driven Sections
The homepage renders content from JSON files in `data/`:
- `events.json`
- `gallery.json`
- `speakers.json`
- `team.json`
- `sponsors.json`
- `college-partners.json`
- `testimonials.json`
- `blogs.json`
- `stats.json`

## Admin Panel
Admin pages allow create, edit, upload, delete, and bulk-save operations.

### URLs
- `admin/login.html`
- `admin/dashboard.html`
- Section pages: events, gallery, speakers, team, blogs, sponsors, partners, testimonials, stats

### How it works
1. Login is protected by Firebase Auth.
2. Each admin script reads/writes JSON using GitHub API.
3. Uploaded images are pushed to relevant `images/*` folders.
4. JSON updates are committed to the configured branch.

## Recent Improvements
- Fixed admin save reliability across modules:
	- strict GitHub API error handling
	- UTF-8 safe JSON encoding/decoding for create/edit/save
- Updated homepage gallery behavior:
	- featured images are now ordered event-wise by most recent event first

## Local Development
Because this is a static site, run it with a local server (recommended).

Example using VS Code Live Server:
1. Open project folder.
2. Start Live Server on `index.html`.
3. Open `admin/login.html` for admin testing.

## Deployment
Deploy to GitHub Pages (or any static hosting provider) with root as site source.

## Certificate Automation (No Backend)
For high-volume events, use Google Sheets + Apps Script to auto-generate and email participation certificates.

- Setup guide: `docs/certificates-google-apps-script.md`
- Script template: `tools/certificates/generate-certificates.gs`

## Certificate Self-Service Portal
Participants can verify attendance and download certificate from a public page.

- Page: `certificate.html`
- Frontend logic: `js/certificate.js`
- Verify API script: `tools/certificates/verify-attendee-api.gs`
- Setup guide: `docs/certificate-portal-setup.md`

## Notes
- Keep `data/*.json` valid JSON at all times.
- If admin updates fail, verify:
	- GitHub token permissions
	- correct repo/branch in `config.js`
	- Firebase project config and authorized domain

## Credits
- Developed by Harish Reddy Duggempudi
- Managed by Student Nexus
- Community: Microsoft Fabric User Group Hyderabad

