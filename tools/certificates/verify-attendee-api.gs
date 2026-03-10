const VERIFY_CONFIG = {
  SHEET_NAME: 'Participants',
  SHEET_NAMES: ['Participants', 'Speakers', 'Team'],
  HEADERS: {
    event: ['Event', 'Event Name'],
    name: ['Name', 'Participant Name'],
    email: ['Email', 'Email Address'],
    role: ['Role', 'Person Type', 'PersonType', 'Participant Type', 'Type', 'Category'],
    certificateId: ['Certificate ID', 'CertificateId', 'Cert ID', 'Certificate Number']
  }
};

const TEMPLATE_CONFIG = {
  ONLY_NAME_DYNAMIC: true,
  MAPPING_SHEET_NAME: 'Template Mapping',
  MAPPING_HEADERS: {
    event: 'Event Name',
    role: 'Person Type',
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
  PREFER_CLIENT_PDF_GENERATION: false
};

const NEWSLETTER_CONFIG = {
  SHEET_NAME: 'Newsletter',
  HEADERS: {
    email: 'Email',
    source: 'Source',
    subscribedAt: 'Subscribed At',
    updatedAt: 'Updated At',
    status: 'Status'
  },
  ACTIVE_STATUS: 'active'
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

function doPost(e) {
  Logger.log('doPost called');
  Logger.log('Parameters: %s', JSON.stringify(e?.parameter));
  const action = String(e?.parameter?.action || '').toLowerCase();
  Logger.log('Action: %s', action);

  if (action === 'newsletter') {
    const email = String(e?.parameter?.email || '').trim();
    const source = String(e?.parameter?.source || 'website').trim();
    Logger.log('Newsletter subscription: email=%s, source=%s', email, source);
    return jsonResponse_(saveNewsletterSubscription_(email, source));
  }

  // New: Send newsletter to all subscribers
  if (action === 'send_newsletter') {
    const subject = String(e?.parameter?.subject || 'MFUGH Event Update').trim();
    const message = String(e?.parameter?.message || 'A new event has been created! Check the website for details.').trim();
    Logger.log('Send newsletter: subject=%s, message=%s', subject, message);
    const result = sendNewsletterToAllSubscribers(subject, message);
    Logger.log('Newsletter result: %s', result);
    return jsonResponse_({ ok: true, result });
  }

  Logger.log('Unsupported POST action: %s', action);
  return jsonResponse_({ ok: false, message: 'Unsupported POST action.' });
}

function saveNewsletterSubscription_(email, source) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const sourceValue = String(source || 'website').trim() || 'website';

  if (!normalizedEmail) {
    return { ok: false, message: 'Email is required.' };
  }

  if (!isValidEmail_(normalizedEmail)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }

  try {
    const sheet = getOrCreateNewsletterSheet_();
    const lastRow = sheet.getLastRow();
    const now = new Date();

    if (lastRow >= 2) {
      const values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();

      for (let index = 0; index < values.length; index++) {
        const existingEmail = String(values[index][0] || '').trim().toLowerCase();
        if (existingEmail === normalizedEmail) {
          const rowNumber = index + 2;
          sheet.getRange(rowNumber, 2).setValue(sourceValue);
          sheet.getRange(rowNumber, 4).setValue(now);
          sheet.getRange(rowNumber, 5).setValue(NEWSLETTER_CONFIG.ACTIVE_STATUS);

          return {
            ok: true,
            added: false,
            message: 'You are already subscribed.'
          };
        }
      }
    }

    sheet.appendRow([
      normalizedEmail,
      sourceValue,
      now,
      now,
      NEWSLETTER_CONFIG.ACTIVE_STATUS
    ]);

    return {
      ok: true,
      added: true,
      message: 'Thank you for subscribing!'
    };
  } catch (error) {
    return {
      ok: false,
      message: `Unable to save subscription: ${error.message}`
    };
  }
}

function getOrCreateNewsletterSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(NEWSLETTER_CONFIG.SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(NEWSLETTER_CONFIG.SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      NEWSLETTER_CONFIG.HEADERS.email,
      NEWSLETTER_CONFIG.HEADERS.source,
      NEWSLETTER_CONFIG.HEADERS.subscribedAt,
      NEWSLETTER_CONFIG.HEADERS.updatedAt,
      NEWSLETTER_CONFIG.HEADERS.status
    ]);
  }

  return sheet;
}

function isValidEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function getUniqueEvents_() {
  const events = readAllEventNames_()
    .sort((a, b) => b.localeCompare(a));

  return { ok: true, events };
}

function readAllEventNames_() {
  const sheets = getManagedSheets_();
  if (!sheets.length) {
    throw new Error('None of the configured sheets were found: ' + getCandidateSheetNames_().join(', '));
  }

  const events = [];

  sheets.forEach(sheet => {
    const data = sheet.getDataRange().getValues();
    if (!data || data.length < 2) return;

    const headers = data[0].map(h => String(h).trim());
    const eventIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event);
    if (eventIdx < 0) return;

    for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
      const eventName = String(data[rowIndex][eventIdx] || '').trim();
      if (eventName) events.push(eventName);
    }
  });

  return [...new Set(events)];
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
    return { ok: true, allowed: false, message: 'Record not found for selected event. (Attendee/Speaker/Team)' };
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
    role: String(match.role || '').trim(),
    sourceSheet: String(match.sheetName || '').trim(),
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
      role: verified.role,
      certificateId: verified.certificateId,
      useClientFallback: true,
      message: 'Generated via fast mode for high-traffic stability.'
    };
  }

  const templateId = getTemplateIdForRecord_(verified.event || eventName, verified.role);

  if (!templateId || String(templateId).startsWith('REPLACE_')) {
    return {
      ok: true,
      allowed: true,
      name: verified.name,
      event: verified.event,
      role: verified.role,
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
        // Add Certificate ID replacement
        presentation.replaceAllText('{{CERTIFICATE_ID}}', verified.certificateId);
      presentation.saveAndClose();
    } else if (mimeType === MimeType.GOOGLE_DOCS) {
      const doc = DocumentApp.openById(copyFile.getId());
      const body = doc.getBody();
      body.replaceText(escapeForRegex_(TEMPLATE_CONFIG.NAME_PLACEHOLDER), verified.name);
      if (!TEMPLATE_CONFIG.ONLY_NAME_DYNAMIC) {
        body.replaceText(escapeForRegex_(TEMPLATE_CONFIG.EVENT_PLACEHOLDER), verified.event || 'MFUGH Event');
        body.replaceText(escapeForRegex_(TEMPLATE_CONFIG.DATE_PLACEHOLDER), formatEventDate_(verified.event));
      }
        // Add Certificate ID replacement
        body.replaceText(escapeForRegex_('{{CERTIFICATE_ID}}'), verified.certificateId);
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
      role: verified.role,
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
      role: verified.role,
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

function getTemplateIdForRecord_(eventName, roleName) {
  const normalizedEvent = normalizeEvent_(eventName);
  const normalizedRole = normalizeRole_(roleName);

  const fromSheet = readTemplateIdFromSheet_(normalizedEvent, normalizedRole);
  if (fromSheet) return fromSheet;

  const compositeKey = normalizedEvent && normalizedRole ? `${normalizedEvent}|${normalizedRole}` : '';
  if (compositeKey && TEMPLATE_CONFIG.TEMPLATE_IDS[compositeKey]) {
    return TEMPLATE_CONFIG.TEMPLATE_IDS[compositeKey];
  }

  if (normalizedEvent && TEMPLATE_CONFIG.TEMPLATE_IDS[normalizedEvent]) {
    return TEMPLATE_CONFIG.TEMPLATE_IDS[normalizedEvent];
  }

  const roleKey = normalizedRole ? `role:${normalizedRole}` : '';
  if (roleKey && TEMPLATE_CONFIG.TEMPLATE_IDS[roleKey]) {
    return TEMPLATE_CONFIG.TEMPLATE_IDS[roleKey];
  }

  return '';
}

function readTemplateIdFromSheet_(normalizedEvent, normalizedRole) {
  if (PERFORMANCE_CONFIG.ENABLE_TEMPLATE_MAPPING_CACHE) {
    const cache = CacheService.getScriptCache();
    const cacheKey = `template-map:${normalizedEvent}|${normalizedRole || ''}`;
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
    const roleHeader = String(TEMPLATE_CONFIG.MAPPING_HEADERS.role || '').toLowerCase();
    const templateHeader = TEMPLATE_CONFIG.MAPPING_HEADERS.templateId.toLowerCase();

    const eventIdx = headers.indexOf(eventHeader);
    const roleIdx = roleHeader ? headers.indexOf(roleHeader) : -1;
    const templateIdx = headers.indexOf(templateHeader);
    if (eventIdx < 0 || templateIdx < 0) return '';

    const rows = values.slice(1);

    let row = rows.find(r => {
      if (normalizeEvent_(r[eventIdx]) !== normalizedEvent) return false;
      if (roleIdx < 0 || !normalizedRole) return false;
      return normalizeRole_(r[roleIdx]) === normalizedRole;
    });

    if (!row) {
      row = rows.find(r => normalizeEvent_(r[eventIdx]) === normalizedEvent);
    }

    if (!row && roleIdx >= 0 && normalizedRole) {
      row = rows.find(r => {
        const rowEvent = normalizeEvent_(r[eventIdx]);
        const rowRole = normalizeRole_(r[roleIdx]);
        return !rowEvent && rowRole === normalizedRole;
      });
    }

    if (!row) return '';

    templateId = String(row[templateIdx] || '').trim();
  } catch (_) {
    templateId = '';
  }

  if (PERFORMANCE_CONFIG.ENABLE_TEMPLATE_MAPPING_CACHE) {
    const cache = CacheService.getScriptCache();
    const cacheKey = `template-map:${normalizedEvent}|${normalizedRole || ''}`;
    cache.put(cacheKey, templateId || '__EMPTY__', PERFORMANCE_CONFIG.TEMPLATE_MAPPING_CACHE_TTL_SECONDS);
  }

  return templateId;
}

function readSheetRows_() {
  return { rows: readAllParticipantRows_() };
}

function getParticipants_() {
  const cacheKey = 'participants:v2';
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

  const participants = readAllParticipantRows_();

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

function getCandidateSheetNames_() {
  const names = [];

  if (Array.isArray(VERIFY_CONFIG.SHEET_NAMES)) {
    VERIFY_CONFIG.SHEET_NAMES.forEach(name => {
      const value = String(name || '').trim();
      if (value) names.push(value);
    });
  }

  const legacyName = String(VERIFY_CONFIG.SHEET_NAME || '').trim();
  if (legacyName) names.push(legacyName);

  return [...new Set(names)];
}

function isManagedCertificateSheet_(sheetName) {
  const normalized = String(sheetName || '').trim().toLowerCase();
  if (!normalized) return false;
  const managed = getCandidateSheetNames_().map(name => String(name).toLowerCase());
  return managed.indexOf(normalized) >= 0;
}

function getManagedSheets_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const names = getCandidateSheetNames_();

  return names
    .map(name => spreadsheet.getSheetByName(name))
    .filter(Boolean);
}

function readAllParticipantRows_() {
  const sheets = getManagedSheets_();
  if (!sheets.length) {
    throw new Error('None of the configured sheets were found: ' + getCandidateSheetNames_().join(', '));
  }

  const rows = [];

  sheets.forEach(sheet => {
    const data = sheet.getDataRange().getValues();
    if (!data || data.length < 2) return;

    const headers = data[0].map(h => String(h).trim());
    const idx = {
      event: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event),
      name: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.name),
      email: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.email),
      role: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.role),
      certificateId: findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.certificateId)
    };

    if (idx.event < 0 || idx.name < 0 || idx.email < 0) return;

    for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
      const row = data[rowIndex];
      const event = String(row[idx.event] || '').trim();
      const name = String(row[idx.name] || '').trim();
      const email = String(row[idx.email] || '').trim().toLowerCase();

      if (!event || !email) continue;

      const rawRole = idx.role >= 0 ? String(row[idx.role] || '').trim() : '';
      const fallbackRole = normalizeRoleFromSheetName_(sheet.getName());
      const resolvedRole = canonicalizeRoleLabel_(rawRole || fallbackRole);

      rows.push({
        event,
        name,
        email,
        role: resolvedRole,
        certificateId: idx.certificateId >= 0 ? String(row[idx.certificateId] || '').trim() : '',
        sheetName: sheet.getName(),
        rowNumber: rowIndex + 1
      });
    }
  });

  return rows;
}

function normalizeRoleFromSheetName_(sheetName) {
  const value = String(sheetName || '').trim().toLowerCase();
  if (value === 'participants') return 'Attendee';
  if (value === 'speakers') return 'Speaker';
  if (value === 'team') return 'Team';
  return '';
}

function canonicalizeRoleLabel_(roleName) {
  const normalized = normalizeRole_(roleName);
  if (!normalized) return '';

  if (['speaker', 'speakers', 'mentor', 'panelist', 'keynote speaker'].indexOf(normalized) >= 0) {
    return 'Speaker';
  }

  if (['attendee', 'attendees', 'participant', 'participants', 'student'].indexOf(normalized) >= 0) {
    return 'Attendee';
  }

  if (
    ['team', 'team member', 'organizer', 'organiser', 'core team', 'volunteer', 'staff'].indexOf(normalized) >= 0
  ) {
    return 'Team';
  }

  return String(roleName || '').trim();
}

function normalizeEvent_(eventName) {
  return String(eventName || '')
    .toLowerCase()
    .replace(/[“”"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRole_(roleName) {
  return String(roleName || '')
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
    const sheets = getManagedSheets_();
    if (!sheets.length) return;

    const targetEmail = String(email || '').trim().toLowerCase();
    const targetEvent = String(eventName || '').trim().toLowerCase();

    for (let sheetIndex = 0; sheetIndex < sheets.length; sheetIndex++) {
      const sheet = sheets[sheetIndex];
      const data = sheet.getDataRange().getValues();
      if (!data || data.length < 2) continue;

      const headers = data[0].map(h => String(h).trim());
      const eventIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event);
      const emailIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.email);
      let certificateIdIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.certificateId);

      if (eventIdx < 0 || emailIdx < 0) continue;

      if (certificateIdIdx < 0) {
        certificateIdIdx = headers.length;
        sheet.getRange(1, certificateIdIdx + 1).setValue(VERIFY_CONFIG.HEADERS.certificateId[0]);
      }

      for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
        const rowEvent = String(data[rowIndex][eventIdx] || '').trim().toLowerCase();
        const rowEmail = String(data[rowIndex][emailIdx] || '').trim().toLowerCase();

        if (rowEvent === targetEvent && rowEmail === targetEmail) {
          const existingCertificateId = String(data[rowIndex][certificateIdIdx] || '').trim();
          if (!existingCertificateId) {
            sheet.getRange(rowIndex + 1, certificateIdIdx + 1).setValue(certificateId);
            if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
              CacheService.getScriptCache().remove('participants:v1');
              CacheService.getScriptCache().remove('participants:v2');
            }
          }
          return;
        }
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
  if (!sheet || !isManagedCertificateSheet_(sheet.getName())) return;

  const startRow = range.getRow();
  const rowCount = range.getNumRows();
  if (startRow <= 1 && rowCount <= 1) return;

  const headerValues = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(h => String(h).trim());

  const eventIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.event);
  const nameIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.name);
  const emailIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.email);
  const roleIdx = findHeaderIndex_(headerValues, VERIFY_CONFIG.HEADERS.role);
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
    const role = roleIdx >= 0 ? String(rowValues[roleIdx] || '').trim() : '';
    if (!eventName || !participantName || !email || !role || existingCertificateId) continue;
    const certificateId = generateCertificateIdForRow_(eventName, participantName, email, role);
    sheet.getRange(rowIndex, certificateIdIdx + 1).setValue(certificateId);
  }

  if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
   
    CacheService.getScriptCache().remove('participants:v2');
  }
}

function backfillCertificateIds() {
  const sheets = getManagedSheets_();
  if (!sheets.length) return;

  sheets.forEach(sheet => {
    const data = sheet.getDataRange().getValues();
    if (!data || data.length < 2) return;

    const headers = data[0].map(h => String(h).trim());
    const eventIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.event);
    const nameIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.name);
    const emailIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.email);
    const roleIdx = findHeaderIndex_(headers, VERIFY_CONFIG.HEADERS.role);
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
      const role = roleIdx >= 0 ? String(row[roleIdx] || '').trim() : '';
      if (!eventName || !participantName || !email || !role || existingCertificateId) continue;
      const certificateId = generateCertificateIdForRow_(eventName, participantName, email, role);
      sheet.getRange(rowIndex, certificateIdIdx + 1).setValue(certificateId);
    }
  });

  if (PERFORMANCE_CONFIG.ENABLE_DATA_CACHE) {
    CacheService.getScriptCache().remove('participants:v1');
    CacheService.getScriptCache().remove('participants:v2');
  }
}

function generateCertificateIdForRow_(eventName, participantName, email, role) {
  const normalizedEvent = normalizeEvent_(eventName);
  const normalizedName = String(participantName || '').trim().toLowerCase();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedRole = String(role || '').trim().toLowerCase();
  const source = `${normalizedEvent}|${normalizedName}|${normalizedEmail}|${normalizedRole}`;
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

  const participants = getParticipants_();
  const match = participants.find(participant => {
    const rowCertificateId = normalizeCertificateId_(participant.certificateId);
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
    name: String(match.name || '').trim(),
    event: String(match.event || '').trim(),
    role: String(match.role || '').trim(),
    sourceSheet: String(match.sheetName || '').trim(),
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
  return '';
}

function escapeForRegex_(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Send a newsletter email to all active subscribers in the Newsletter sheet.
 * @param {string} subject - The subject of the email.
 * @param {string} message - The message body of the email.
 * @returns {string} - Result message.
 */
function sendNewsletterToAllSubscribers(subject, message) {
  const sheet = getOrCreateNewsletterSheet_();
  const data = sheet.getDataRange().getValues();
  const emailIdx = 0; // Email is the first column
  const statusIdx = 4; // Status is the fifth column
  let sentCount = 0;

  // Try to parse message as JSON for event details, fallback to plain text
  let event = null;
  try {
    event = JSON.parse(message);
  } catch (e) {}

  // Social media links (customize as needed)
  const socials = [
    { name: 'Instagram', url: 'https://instagram.com/mfugh', icon: 'https://cdn-icons-png.flaticon.com/512/2111/2111463.png' },
    { name: 'Twitter', url: 'https://twitter.com/mfugh', icon: 'https://cdn-icons-png.flaticon.com/512/733/733579.png' },
    { name: 'LinkedIn', url: 'https://linkedin.com/company/mfugh', icon: 'https://cdn-icons-png.flaticon.com/512/174/174857.png' }
  ];

  // Build HTML body
  let htmlBody = '';
  if (event && event.title) {
    htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 2px 8px #eee;">
        <img src="${event.image || 'https://mfugh.com/images/default-event.jpg'}" alt="Event Poster" style="width:100%;max-height:250px;object-fit:cover;">
        <div style="padding:24px;">
          <h2 style="margin:0 0 8px 0;color:#1a202c;">${event.title}</h2>
          <p style="margin:0 0 8px 0;color:#444;font-size:15px;"><b>Date:</b> ${event.displayDate || event.date || ''}</p>
          <p style="margin:0 0 8px 0;color:#444;font-size:15px;"><b>Location:</b> ${event.location || 'TBA'}</p>
          <p style="margin:0 0 16px 0;color:#444;font-size:15px;"><b>Type:</b> ${event.type || ''}</p>
          <div style="margin:16px 0;">
            ${event.register ? `<a href="${event.register}" style="background:#10b981;color:#fff;padding:10px 22px;border-radius:6px;text-decoration:none;font-weight:bold;margin-right:8px;">Register Now</a>` : ''}
            ${event.knowMore ? `<a href="${event.knowMore}" style="background:#2563eb;color:#fff;padding:10px 22px;border-radius:6px;text-decoration:none;font-weight:bold;">Know More</a>` : ''}
          </div>
          <hr style="margin:24px 0;">
          <div style="text-align:center;">
            <p style="margin:0 0 8px 0;color:#666;font-size:14px;">Follow us on social media:</p>
            <div style="display:flex;justify-content:center;gap:16px;">
              ${socials.map(s => `<a href="${s.url}" target="_blank" style="display:inline-block;"><img src="${s.icon}" alt="${s.name}" width="32" height="32" style="vertical-align:middle;"></a>`).join('')}
            </div>
          </div>
          <p style="margin:24px 0 0 0;color:#888;font-size:13px;text-align:center;">Thank you for being a part of MFUGH!</p>
        </div>
      </div>
    `;
  } else {
    // Fallback to plain text message in HTML
    htmlBody = `<div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 2px 8px #eee;padding:24px;">
      <p style="font-size:16px;color:#222;">${message.replace(/\n/g, '<br>')}</p>
      <hr style="margin:24px 0;">
      <div style="text-align:center;">
        <p style="margin:0 0 8px 0;color:#666;font-size:14px;">Follow us on social media:</p>
        <div style="display:flex;justify-content:center;gap:16px;">
          ${socials.map(s => `<a href="${s.url}" target="_blank" style="display:inline-block;"><img src="${s.icon}" alt="${s.name}" width="32" height="32" style="vertical-align:middle;"></a>`).join('')}
        </div>
      </div>
      <p style="margin:24px 0 0 0;color:#888;font-size:13px;text-align:center;">Thank you for being a part of MFUGH!</p>
    </div>`;
  }

  // Skip header row, only send to active subscribers
  for (let i = 1; i < data.length; i++) {
    const email = String(data[i][emailIdx] || '').trim();
    const status = String(data[i][statusIdx] || '').trim().toLowerCase();
    if (email && status === NEWSLETTER_CONFIG.ACTIVE_STATUS) {
      MailApp.sendEmail({
        to: email,
        subject: subject,
        htmlBody: htmlBody,
        body: message // fallback plain text
      });
      sentCount++;
    }
  }
  return `Newsletter sent to ${sentCount} active subscribers.`;
}

/**
 * Add a custom menu to the Google Sheets UI for sending newsletters.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Newsletter Tools')
    .addItem('Send Newsletter', 'showNewsletterPrompt')
    .addToUi();
}

/**
 * Show a prompt to enter subject and message, then send the newsletter.
 */
function showNewsletterPrompt() {
  const ui = SpreadsheetApp.getUi();
  const subjectPrompt = ui.prompt('Newsletter Subject', 'Enter the subject for your newsletter:', ui.ButtonSet.OK_CANCEL);
  if (subjectPrompt.getSelectedButton() !== ui.Button.OK) return;
  const subject = subjectPrompt.getResponseText();

  const messagePrompt = ui.prompt('Newsletter Message', 'Enter the message to send:', ui.ButtonSet.OK_CANCEL);
  if (messagePrompt.getSelectedButton() !== ui.Button.OK) return;
  const message = messagePrompt.getResponseText();

  const result = sendNewsletterToAllSubscribers(subject, message);
  ui.alert(result);
}
