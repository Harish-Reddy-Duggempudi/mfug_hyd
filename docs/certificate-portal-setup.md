# MFUGH Certificate Portal Setup

This sets up a public certificate page at `certificate.html` with this flow:

1. User enters email
2. User selects event
3. Google Apps Script verifies attendance from Sheet
4. Browser generates and downloads certificate PDF

## Files added
- `certificate.html`
- `js/certificate.js`
- `tools/certificates/verify-attendee-api.gs`

## 1) Prepare Google Sheet
Create a sheet named `Participants` with columns:

| Event | Name | Email |
| ----- | ---- | ----- |

You can also use `Event Name` and `Email Address`; script supports both.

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
- If attendee not found, download is blocked.
- If you update Apps Script code later, redeploy new version.
