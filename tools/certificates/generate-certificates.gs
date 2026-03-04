const CERT_CONFIG = {
  SHEET_NAME: 'Participants',
  TEMPLATE_ID: 'REPLACE_WITH_GOOGLE_SLIDES_TEMPLATE_ID',
  OUTPUT_FOLDER_ID: 'REPLACE_WITH_GOOGLE_DRIVE_FOLDER_ID',
  EMAIL_SUBJECT: 'Your MFUGH Event Certificate',
  EMAIL_BODY:
`Hello {{NAME}},

Thank you for attending {{EVENT_NAME}} organized by MFUGH.

Your participation certificate is attached.

Regards,
MFUGH Team`
};

function generateCertificates() {
  validateConfig_();

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CERT_CONFIG.SHEET_NAME);
  if (!sheet) {
    throw new Error('Sheet not found: ' + CERT_CONFIG.SHEET_NAME);
  }

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return;

  const headers = values[0].map(String);
  const col = indexColumns_(headers);

  const templateFile = DriveApp.getFileById(CERT_CONFIG.TEMPLATE_ID);
  const outputFolder = DriveApp.getFolderById(CERT_CONFIG.OUTPUT_FOLDER_ID);

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const name = safeCell_(row[col.name]);
    const email = safeCell_(row[col.email]);
    const eventName = safeCell_(row[col.eventName]);
    const eventDate = safeCell_(row[col.eventDate]);
    const sent = safeCell_(row[col.sent]).toUpperCase();

    if (!name || !email || sent === 'YES') continue;

    const copyName = `${name} - ${eventName || 'MFUGH Event'} Certificate`;
    const copyFile = templateFile.makeCopy(copyName, outputFolder);
    const presentation = SlidesApp.openById(copyFile.getId());

    presentation.replaceAllText('{{NAME}}', name);
    presentation.replaceAllText('{{EVENT_NAME}}', eventName || 'MFUGH Event');
    presentation.replaceAllText('{{EVENT_DATE}}', eventDate || '');
    presentation.saveAndClose();

    const pdf = copyFile.getBlob().setName(`${copyName}.pdf`);

    MailApp.sendEmail({
      to: email,
      subject: CERT_CONFIG.EMAIL_SUBJECT,
      body: CERT_CONFIG.EMAIL_BODY
        .replace('{{NAME}}', name)
        .replace('{{EVENT_NAME}}', eventName || 'MFUGH Event'),
      attachments: [pdf]
    });

    sheet.getRange(r + 1, col.sent + 1).setValue('YES');
  }
}

function indexColumns_(headers) {
  const find = (label) => headers.findIndex(h => h.trim().toLowerCase() === label.toLowerCase());

  const col = {
    name: find('Name'),
    email: find('Email'),
    eventName: find('Event Name'),
    eventDate: find('Event Date'),
    sent: find('Certificate Sent')
  };

  if (Object.values(col).some(i => i < 0)) {
    throw new Error('Missing required headers. Expected: Name, Email, Event Name, Event Date, Certificate Sent');
  }

  return col;
}

function validateConfig_() {
  if (!CERT_CONFIG.TEMPLATE_ID || CERT_CONFIG.TEMPLATE_ID.startsWith('REPLACE_')) {
    throw new Error('Set CERT_CONFIG.TEMPLATE_ID before running.');
  }
  if (!CERT_CONFIG.OUTPUT_FOLDER_ID || CERT_CONFIG.OUTPUT_FOLDER_ID.startsWith('REPLACE_')) {
    throw new Error('Set CERT_CONFIG.OUTPUT_FOLDER_ID before running.');
  }
}

function safeCell_(value) {
  return value == null ? '' : String(value).trim();
}
