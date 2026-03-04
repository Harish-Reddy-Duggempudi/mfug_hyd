const VERIFY_CONFIG = {
  SHEET_NAME: 'Participants',
  HEADERS: {
    event: ['Event', 'Event Name'],
    name: ['Name', 'Participant Name'],
    email: ['Email', 'Email Address']
  }
};

const TEMPLATE_CONFIG = {
  ONLY_NAME_DYNAMIC: true,
  MAPPING_SHEET_NAME: 'Template Mapping',
  MAPPING_HEADERS: {
    event: 'Event Name',
    templateId: 'Template ID'
  },
  NAME_PLACEHOLDER: '{{NAME}}',
  EVENT_PLACEHOLDER: '{{EVENT_NAME}}',
  DATE_PLACEHOLDER: '{{EVENT_DATE}}',
  TEMPLATE_IDS: {
    'getting started with fabric data agents': 'REPLACE_WITH_GOOGLE_SLIDES_OR_DOC_TEMPLATE_ID'
  }
};

function doGet(e) {
  const action = (e?.parameter?.action || '').toLowerCase();

  if (action === 'events') {
    return jsonResponse_(getUniqueEvents_());
  }

  if (action === 'verify') {
    const email = String(e?.parameter?.email || '').trim();
    const eventName = String(e?.parameter?.event || '').trim();
    return jsonResponse_(verifyAttendee_(email, eventName));
  }

  if (action === 'certificate') {
    const email = String(e?.parameter?.email || '').trim();
    const eventName = String(e?.parameter?.event || '').trim();
    return jsonResponse_(generateCertificatePdfBase64_(email, eventName));
  }

  return jsonResponse_({ ok: true, message: 'Certificate API is running' });
}

function getUniqueEvents_() {
  const { rows, idx } = readSheetRows_();
  const events = [...new Set(rows.map(r => String(r[idx.event] || '').trim()).filter(Boolean))]
    .sort((a, b) => b.localeCompare(a));

  return { ok: true, events };
}

function verifyAttendee_(email, eventName) {
  if (!email || !eventName) {
    return { ok: false, allowed: false, message: 'Email and event are required.' };
  }

  const { rows, idx } = readSheetRows_();
  const targetEmail = email.trim().toLowerCase();
  const targetEvent = eventName.trim().toLowerCase();

  const match = rows.find(row => {
    const rowEmail = String(row[idx.email] || '').trim().toLowerCase();
    const rowEvent = String(row[idx.event] || '').trim().toLowerCase();
    return rowEmail === targetEmail && rowEvent === targetEvent;
  });

  if (!match) {
    return { ok: true, allowed: false, message: 'Attendee not found for selected event.' };
  }

  return {
    ok: true,
    allowed: true,
    name: String(match[idx.name] || '').trim(),
    event: String(match[idx.event] || '').trim()
  };
}

function generateCertificatePdfBase64_(email, eventName) {
  const verified = verifyAttendee_(email, eventName);
  if (!verified.ok || !verified.allowed) {
    return verified;
  }

  const templateId = getTemplateIdForEvent_(verified.event || eventName);

  if (!templateId || String(templateId).startsWith('REPLACE_')) {
    return {
      ok: true,
      allowed: true,
      name: verified.name,
      event: verified.event,
      useClientFallback: true,
      message: 'Server template not configured for this event.'
    };
  }

  const fileName = `${sanitizeFileName_(verified.name)}-${sanitizeFileName_(verified.event)}-certificate.pdf`;

  let copyFile;
  try {
    const templateFile = DriveApp.getFileById(templateId);
    copyFile = templateFile.makeCopy(`tmp-cert-${Date.now()}-${verified.name}`);

    const mimeType = copyFile.getMimeType();
    if (mimeType === MimeType.GOOGLE_SLIDES) {
      const presentation = SlidesApp.openById(copyFile.getId());
      presentation.replaceAllText(TEMPLATE_CONFIG.NAME_PLACEHOLDER, verified.name);
      if (!TEMPLATE_CONFIG.ONLY_NAME_DYNAMIC) {
        presentation.replaceAllText(TEMPLATE_CONFIG.EVENT_PLACEHOLDER, verified.event || 'MFUGH Event');
        presentation.replaceAllText(TEMPLATE_CONFIG.DATE_PLACEHOLDER, formatEventDate_(verified.event));
      }
      presentation.saveAndClose();
    } else if (mimeType === MimeType.GOOGLE_DOCS) {
      const doc = DocumentApp.openById(copyFile.getId());
      const body = doc.getBody();
      body.replaceText(escapeForRegex_(TEMPLATE_CONFIG.NAME_PLACEHOLDER), verified.name);
      if (!TEMPLATE_CONFIG.ONLY_NAME_DYNAMIC) {
        body.replaceText(escapeForRegex_(TEMPLATE_CONFIG.EVENT_PLACEHOLDER), verified.event || 'MFUGH Event');
        body.replaceText(escapeForRegex_(TEMPLATE_CONFIG.DATE_PLACEHOLDER), formatEventDate_(verified.event));
      }
      doc.saveAndClose();
    } else {
      throw new Error('Template must be Google Slides or Google Docs');
    }

    const pdfBlob = copyFile.getAs(MimeType.PDF).setName(fileName);
    const pdfBase64 = Utilities.base64Encode(pdfBlob.getBytes());

    return {
      ok: true,
      allowed: true,
      name: verified.name,
      event: verified.event,
      fileName,
      pdfBase64
    };
  } catch (error) {
    return {
      ok: true,
      allowed: true,
      name: verified.name,
      event: verified.event,
      useClientFallback: true,
      message: `Template generation failed: ${error.message}`
    };
  } finally {
    if (copyFile) {
      try { copyFile.setTrashed(true); } catch (_) {}
    }
  }
}

function getTemplateIdForEvent_(eventName) {
  const normalizedEvent = normalizeEvent_(eventName);

  const fromSheet = readTemplateIdFromSheet_(normalizedEvent);
  if (fromSheet) return fromSheet;

  return TEMPLATE_CONFIG.TEMPLATE_IDS[normalizedEvent] || '';
}

function readTemplateIdFromSheet_(normalizedEvent) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(TEMPLATE_CONFIG.MAPPING_SHEET_NAME);
    if (!sheet) return '';

    const values = sheet.getDataRange().getValues();
    if (!values || values.length < 2) return '';

    const headers = values[0].map(h => String(h).trim().toLowerCase());
    const eventHeader = TEMPLATE_CONFIG.MAPPING_HEADERS.event.toLowerCase();
    const templateHeader = TEMPLATE_CONFIG.MAPPING_HEADERS.templateId.toLowerCase();

    const eventIdx = headers.indexOf(eventHeader);
    const templateIdx = headers.indexOf(templateHeader);
    if (eventIdx < 0 || templateIdx < 0) return '';

    const row = values.slice(1).find(r => normalizeEvent_(r[eventIdx]) === normalizedEvent);
    if (!row) return '';

    return String(row[templateIdx] || '').trim();
  } catch (_) {
    return '';
  }
}

function readSheetRows_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VERIFY_CONFIG.SHEET_NAME);
  if (!sheet) {
    throw new Error('Sheet not found: ' + VERIFY_CONFIG.SHEET_NAME);
  }

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) {
    return { rows: [], idx: { event: -1, name: -1, email: -1 } };
  }

  const headers = data[0].map(h => String(h).trim());

  const idx = {
    event: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event),
    name: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.name),
    email: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.email)
  };

  if (idx.event < 0 || idx.name < 0 || idx.email < 0) {
    throw new Error('Required headers missing. Expected Event, Name, Email.');
  }

  return {
    rows: data.slice(1),
    idx
  };
}

function findHeaderIndex_(headers, candidates) {
  const normalized = headers.map(h => h.toLowerCase());
  for (const candidate of candidates) {
    const i = normalized.indexOf(candidate.toLowerCase());
    if (i >= 0) return i;
  }
  return -1;
}

function normalizeEvent_(eventName) {
  return String(eventName || '')
    .toLowerCase()
    .replace(/[“”"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeFileName_(value) {
  return String(value || 'certificate')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .toLowerCase();
}

function formatEventDate_(eventName) {
  const { rows, idx } = readSheetRows_();
  const targetEvent = String(eventName || '').trim().toLowerCase();
  const row = rows.find(r => String(r[idx.event] || '').trim().toLowerCase() === targetEvent);
  if (!row) return '';

  const headerRow = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName(VERIFY_CONFIG.SHEET_NAME)
    .getDataRange()
    .getValues()[0]
    .map(h => String(h).trim().toLowerCase());
  const eventDateIdx = headerRow.indexOf('event date');
  if (eventDateIdx < 0) return '';

  const rawDate = row[eventDateIdx];
  if (!rawDate) return '';
  if (Object.prototype.toString.call(rawDate) === '[object Date]' && !isNaN(rawDate.getTime())) {
    return Utilities.formatDate(rawDate, Session.getScriptTimeZone(), 'dd MMMM yyyy');
  }
  return String(rawDate).trim();
}

function escapeForRegex_(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
