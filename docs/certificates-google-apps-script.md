# MFUGH Auto Certificates (Google Sheets + Apps Script)

This guide sets up automatic certificate generation and email delivery without any backend server.

## Architecture
- Registration data in Google Sheet
- Google Slides template with placeholders
- Apps Script reads rows, generates certificate PDFs, emails participants

## 1) Prepare Google Sheet
Create a sheet named `Participants` with this header row:

| Name | Email | Event Name | Event Date | Certificate Sent |
| ---- | ----- | ---------- | ---------- | ---------------- |

Use `YES` in `Certificate Sent` once mailed.

## 2) Prepare Google Slides template
Create a certificate template in Google Slides and include placeholders like:

- `{{NAME}}`
- `{{EVENT_NAME}}`
- `{{EVENT_DATE}}`

Copy the Slide file ID from URL.

## 3) Create output folder
Create a Google Drive folder where generated certificates will be stored.
Copy the folder ID from URL.

## 4) Add Apps Script
Open your Google Sheet:
- `Extensions` → `Apps Script`
- Paste code from `tools/certificates/generate-certificates.gs`

Update config values:
- `TEMPLATE_ID`
- `OUTPUT_FOLDER_ID`
- `SHEET_NAME` (if needed)

## 5) Run and authorize
- Run `generateCertificates`
- Approve permissions on first run

The script will:
- skip rows already marked `YES`
- generate slide copy per participant
- replace placeholders
- export PDF
- email certificate
- mark row as `YES`

## 6) Optional: schedule automation
In Apps Script:
- `Triggers` → `Add Trigger`
- Function: `generateCertificates`
- Event: Time-driven (for example every 1 hour)

## Notes
- Gmail send quotas apply to Apps Script.
- Keep participant names exactly as needed on certificates.
- If a row fails, check execution logs and rerun; successful rows remain marked `YES`.
