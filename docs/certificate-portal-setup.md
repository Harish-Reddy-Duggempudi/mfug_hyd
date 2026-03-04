# MFUGH Certificate Portal Setup

This sets up a public certificate page at `certificate.html` with this flow:

1. User enters email
2. User selects event
3. Google Apps Script verifies record from Sheet (Attendee / Speaker / Team)
4. Browser generates and downloads certificate PDF

## Files added
- `certificate.html`
- `js/certificate.js`
- `tools/certificates/verify-attendee-api.gs`

## 1) Prepare Google Sheet
Create these sheets (recommended):

- `Participants`
- `Speakers`
- `Team`

Each sheet should contain columns:

| Event | Name | Email |
| ----- | ---- | ----- |

Optional columns:

| Person Type | Certificate ID |
| ----------- | -------------- |

You can also use `Event Name` and `Email Address`; script supports both.
For role/type, use any of: `Person Type`, `Role`, `Participant Type`, `Type`, `Category`.

## 2) Deploy verify API (Apps Script)
1. Open your Google Sheet
2. `Extensions` → `Apps Script`
3. Paste `tools/certificates/verify-attendee-api.gs`
4. Save
5. `Deploy` → `New deployment` → `Web app`
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy Web App URL

## 3) Configure website
Open `js/certificate.js` and set:

```js
const CERTIFICATE_API_URL = "YOUR_APPS_SCRIPT_WEB_APP_URL";
```

## 4) Publish
Deploy your website update.

Certificate page URL becomes:

- `https://www.mfughyd.in/certificate.html`

## Notes
- Verification is case-insensitive for email/event matching.
- Script checks `Participants`, `Speakers`, and `Team` sheets (configurable in `VERIFY_CONFIG.SHEET_NAMES`).
- If record is not found in any configured sheet, download is blocked.
- Different certificate templates for `Attendee` / `Speaker` / `Team` are supported via role-aware mapping.
- If you update Apps Script code later, redeploy new version.

## Role-based templates (Attendee/Speaker/Team)
In Apps Script `Template Mapping` sheet, keep columns like:

| Event Name | Person Type | Template ID |
| ---------- | ----------- | ----------- |

Priority used by API:
1. Exact match: `Event Name + Person Type`
2. Event-only fallback: `Event Name`
3. Role-only fallback: empty `Event Name` + `Person Type`

Client-side templates in `js/certificate.js` also support keys:
- `event-name`
- `event-name|speaker` (event + role)
- `role:team` (role fallback)

## High traffic mode (1000+ users)
The latest `verify-attendee-api.gs` includes `PERFORMANCE_CONFIG`:

- `PREFER_CLIENT_PDF_GENERATION: true` (recommended)  
   Skips heavy server-side PDF export and returns verified attendee details quickly. Browser generates the PDF.
- `ENABLE_DATA_CACHE: true` and `DATA_CACHE_TTL_SECONDS: 300`  
   Reduces Google Sheet reads during spikes.
- `ENABLE_TEMPLATE_MAPPING_CACHE: true`  
   Reduces template mapping sheet lookups.

After updating Apps Script code:

1. `Deploy` → `Manage deployments`
2. Edit existing web app deployment
3. Select latest version and deploy

Without redeploying, production URL will keep using old script code.
