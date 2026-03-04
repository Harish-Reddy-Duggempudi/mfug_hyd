const VERIFY_CONFIG = {
  SHEET_NAME: 'Participants',
  HEADERS: {
    event: ['Event', 'Event Name'],
    name: ['Name', 'Participant Name'],
    email: ['Email', 'Email Address'],
    certificateId: ['Certificate ID', 'CertificateId', 'Cert ID', 'Certificate Number']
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

const PERFORMANCE_CONFIG = {
  ENABLE_DATA_CACHE: true,
  DATA_CACHE_TTL_SECONDS: 300,
  ENABLE_TEMPLATE_MAPPING_CACHE: true,
  TEMPLATE_MAPPING_CACHE_TTL_SECONDS: 600,
  PREFER_CLIENT_PDF_GENERATION: true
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

  if (action === 'validate') {
    const certificateId = String(e?.parameter?.certificateId || '').trim();
    return jsonResponse_(validateCertificateById_(certificateId));
  }

  return jsonResponse_({ ok: true, message: 'Certificate API is running' });
}

function getUniqueEvents_() {
  const participants = getParticipants_();
  const events = [...new Set(participants.map(p => String(p.event || '').trim()).filter(Boolean))]
    .sort((a, b) => b.localeCompare(a));

  return { ok: true, events };
}

function verifyAttendee_(email, eventName) {
  if (!email || !eventName) {
    return { ok: false, allowed: false, message: 'Email and event are required.' };
  }

  const participants = getParticipants_();
  const targetEmail = email.trim().toLowerCase();
  const targetEvent = eventName.trim().toLowerCase();

  const match = participants.find(participant => {
    const rowEmail = String(participant.email || '').trim().toLowerCase();
    const rowEvent = String(participant.event || '').trim().toLowerCase();
    return rowEmail === targetEmail && rowEvent === targetEvent;
  });

  if (!match) {
    return { ok: true, allowed: false, message: 'Attendee not found for selected event.' };
  }

  let certificateId = String(match.certificateId || '').trim();
  if (!certificateId) {
    certificateId = generateCertificateId_(targetEmail, String(match.event || '').trim());
    saveCertificateIdIfMissing_(targetEmail, String(match.event || '').trim(), certificateId);
  }

  return {
    ok: true,
    allowed: true,
    name: String(match.name || '').trim(),
    event: String(match.event || '').trim(),
    certificateId
  };
}

function generateCertificatePdfBase64_(email, eventName) {
  const verified = verifyAttendee_(email, eventName);
  if (!verified.ok || !verified.allowed) {
    return verified;
  }

  if (PERFORMANCE_CONFIG.PREFER_CLIENT_PDF_GENERATION) {
    return {
      ok: true,
      allowed: true,
      name: verified.name,
      event: verified.event,
      certificateId: verified.certificateId,
      useClientFallback: true,
      message: 'Generated via fast mode for high-traffic stability.'
    };
  }

  const templateId = getTemplateIdForEvent_(verified.event || eventName);

  if (!templateId || String(templateId).startsWith('REPLACE_')) {
    return {
      ok: true,
      allowed: true,
      name: verified.name,
      event: verified.event,
      certificateId: verified.certificateId,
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
      certificateId: verified.certificateId,
      fileName,
      pdfBase64
    };
  } catch (error) {
    return {
      ok: true,
      allowed: true,
      name: verified.name,
      event: verified.event,
      certificateId: verified.certificateId,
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
  if (PERFORMANCE_CONFIG.ENABLE_TEMPLATE_MAPPING_CACHE) {
    const cache = CacheService.getScriptCache();
    const cacheKey = `template-map:${normalizedEvent}`;
    const cachedTemplateId = cache.get(cacheKey);
    if (cachedTemplateId) {
      return cachedTemplateId === '__EMPTY__' ? '' : cachedTemplateId;
    }
  }

  let templateId = '';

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

    templateId = String(row[templateIdx] || '').trim();
  } catch (_) {
    templateId = '';
  }

  if (PERFORMANCE_CONFIG.ENABLE_TEMPLATE_MAPPING_CACHE) {
    const cache = CacheService.getScriptCache();
    const cacheKey = `template-map:${normalizedEvent}`;
    cache.put(cacheKey, templateId || '__EMPTY__', PERFORMANCE_CONFIG.TEMPLATE_MAPPING_CACHE_TTL_SECONDS);
  }

  return templateId;
}

function readSheetRows_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VERIFY_CONFIG.SHEET_NAME);
  if (!sheet) {
    throw new Error('Sheet not found: ' + VERIFY_CONFIG.SHEET_NAME);
  }

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) {
    return { rows: [], idx: { event: -1, name: -1, email: -1, certificateId: -1 } };
  }

  const headers = data[0].map(h => String(h).trim());

  const idx = {
    event: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event),
    name: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.name),
    email: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.email),
    certificateId: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.certificateId)
  };

  if (idx.event < 0 || idx.name < 0 || idx.email < 0) {
    throw new Error('Required headers missing. Expected Event, Name, Email.');
  }

  return {
    rows: data.slice(1),
    idx
  };
}

function getParticipants_() {
  const cacheKey = 'participants:v1';
  if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch (_) {}
    }
  }

  const { rows, idx } = readSheetRows_();
  const participants = rows
    .map(row => ({
      event: String(row[idx.event] || '').trim(),
      name: String(row[idx.name] || '').trim(),
      email: String(row[idx.email] || '').trim().toLowerCase(),
      certificateId: idx.certificateId >= 0 ? String(row[idx.certificateId] || '').trim() : ''
    }))
    .filter(p => p.event && p.email);

  if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
    try {
      CacheService.getScriptCache().put(
        cacheKey,
        JSON.stringify(participants),
        PERFORMANCE_CONFIG.DATA_CACHE_TTL_SECONDS
      );
    } catch (_) {}
  }

  return participants;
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

function generateCertificateId_(email, eventName) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedEvent = normalizeEvent_(eventName);
  const source = `${normalizedEmail}|${normalizedEvent}`;
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, source);
  const shortHash = digest
    .slice(0, 6)
    .map(function(byte) {
      const value = (byte < 0 ? byte + 256 : byte).toString(16);
      return value.length === 1 ? '0' + value : value;
    })
    .join('')
    .toUpperCase();

  return `MFUGH-${shortHash}`;
}

function saveCertificateIdIfMissing_(email, eventName, certificateId) {
  if (!email || !eventName || !certificateId) return;

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VERIFY_CONFIG.SHEET_NAME);
    if (!sheet) return;

    const data = sheet.getDataRange().getValues();
    if (!data || data.length < 2) return;

    const headers = data[0].map(h => String(h).trim());
    const eventIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event);
    const emailIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.email);
    let certificateIdIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.certificateId);

    if (eventIdx < 0 || emailIdx < 0) return;

    if (certificateIdIdx < 0) {
      certificateIdIdx = headers.length;
      sheet.getRange(1, certificateIdIdx + 1).setValue(VERIFY_CONFIG.HEADERS.certificateId[0]);
    }

    const targetEmail = String(email || '').trim().toLowerCase();
    const targetEvent = String(eventName || '').trim().toLowerCase();

    for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
      const rowEvent = String(data[rowIndex][eventIdx] || '').trim().toLowerCase();
      const rowEmail = String(data[rowIndex][emailIdx] || '').trim().toLowerCase();

      if (rowEvent === targetEvent && rowEmail === targetEmail) {
        const existingCertificateId = String(data[rowIndex][certificateIdIdx] || '').trim();
        if (!existingCertificateId) {
          sheet.getRange(rowIndex + 1, certificateIdIdx + 1).setValue(certificateId);
          if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
            CacheService.getScriptCache().remove('participants:v1');
          }
        }
        return;
      }
    }
  } catch (_) {}
}

function onEdit(e) {
  try {
    upsertCertificateIdForEditedRow_(e);
  } catch (_) {}
}

function upsertCertificateIdForEditedRow_(e) {
  const range = e && e.range;
  if (!range) return;

  const sheet = range.getSheet();
  if (!sheet || sheet.getName() !== VERIFY_CONFIG.SHEET_NAME) return;

  const startRow = range.getRow();
  const rowCount = range.getNumRows();
  if (startRow <= 1 && rowCount <= 1) return;

  const headerValues = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(h => String(h).trim());

  const eventIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.event);
  const nameIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.name);
  const emailIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.email);
  let certificateIdIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.certificateId);

  if (eventIdx < 0 || nameIdx < 0) return;

  if (certificateIdIdx < 0) {
    certificateIdIdx = headerValues.length;
    sheet.getRange(1, certificateIdIdx + 1).setValue(VERIFY_CONFIG.HEADERS.certificateId[0]);
  }

  const lastColumn = Math.max(sheet.getLastColumn(), certificateIdIdx + 1);
  const firstDataRow = Math.max(2, startRow);
  const lastDataRow = startRow + rowCount - 1;

  for (let rowIndex = firstDataRow; rowIndex <= lastDataRow; rowIndex++) {
    const rowValues = sheet.getRange(rowIndex, 1, 1, lastColumn).getValues()[0];
    const eventName = String(rowValues[eventIdx] || '').trim();
    const participantName = String(rowValues[nameIdx] || '').trim();
    const email = emailIdx >= 0 ? String(rowValues[emailIdx] || '').trim().toLowerCase() : '';
    const existingCertificateId = String(rowValues[certificateIdIdx] || '').trim();

    if (!eventName || !participantName || existingCertificateId) continue;

    const certificateId = generateCertificateIdForRow_(eventName, participantName, email, rowIndex);
    sheet.getRange(rowIndex, certificateIdIdx + 1).setValue(certificateId);
  }

  if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
    CacheService.getScriptCache().remove('participants:v1');
  }
}

function backfillCertificateIds() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VERIFY_CONFIG.SHEET_NAME);
  if (!sheet) return;

  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return;

  const headers = data[0].map(h => String(h).trim());
  const eventIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event);
  const nameIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.name);
  const emailIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.email);
  let certificateIdIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.certificateId);

  if (eventIdx < 0 || nameIdx < 0) return;

  if (certificateIdIdx < 0) {
    certificateIdIdx = headers.length;
    sheet.getRange(1, certificateIdIdx + 1).setValue(VERIFY_CONFIG.HEADERS.certificateId[0]);
  }

  for (let rowIndex = 2; rowIndex <= data.length; rowIndex++) {
    const row = data[rowIndex - 1];
    const eventName = String(row[eventIdx] || '').trim();
    const participantName = String(row[nameIdx] || '').trim();
    const email = emailIdx >= 0 ? String(row[emailIdx] || '').trim().toLowerCase() : '';
    const existingCertificateId = String(row[certificateIdIdx] || '').trim();

    if (!eventName || !participantName || existingCertificateId) continue;

    const certificateId = generateCertificateIdForRow_(eventName, participantName, email, rowIndex);
    sheet.getRange(rowIndex, certificateIdIdx + 1).setValue(certificateId);
  }

  if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
    CacheService.getScriptCache().remove('participants:v1');
  }
}

function generateCertificateIdForRow_(eventName, participantName, email, rowIndex) {
  const normalizedEvent = normalizeEvent_(eventName);
  const normalizedName = String(participantName || '').trim().toLowerCase();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const source = `${normalizedEvent}|${normalizedName}|${normalizedEmail}|${rowIndex}`;
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, source);
  const shortHash = digest
    .slice(0, 6)
    .map(function(byte) {
      const value = (byte < 0 ? byte + 256 : byte).toString(16);
      return value.length === 1 ? '0' + value : value;
    })
    .join('')
    .toUpperCase();

  return `MFUGH-${shortHash}`;
}

function validateCertificateById_(certificateId) {
  const normalizedCertificateId = normalizeCertificateId_(certificateId);
  if (!normalizedCertificateId) {
    return { ok: false, valid: false, message: 'Certificate ID is required.' };
  }

  const { rows, idx } = readSheetRows_();
  if (idx.certificateId < 0) {
    return {
      ok: true,
      valid: false,
      message: 'Certificate ID column not found in sheet.'
    };
  }

  const match = rows.find(row => {
    const rowCertificateId = normalizeCertificateId_(row[idx.certificateId]);
    return rowCertificateId && rowCertificateId === normalizedCertificateId;
  });

  if (!match) {
    return {
      ok: true,
      valid: false,
      message: 'Certificate ID not found. Please check and try again.'
    };
  }

  return {
    ok: true,
    valid: true,
    certificateId: normalizedCertificateId,
    name: String(match[idx.name] || '').trim(),
    event: String(match[idx.event] || '').trim(),
    verifiedAt: new Date().toISOString()
  };
}

function normalizeCertificateId_(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim();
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
