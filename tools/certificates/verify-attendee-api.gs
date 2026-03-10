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
  TEMPLATE_IDS: {}
};

const PERFORMANCE_CONFIG = {
  ENABLE_DATA_CACHE: true,
  DATA_CACHE_TTL_SECONDS: 300,
  ENABLE_TEMPLATE_MAPPING_CACHE: true,
  TEMPLATE_MAPPING_CACHE_TTL_SECONDS: 600,
  PREFER_CLIENT_PDF_GENERATION: false
};

// ...existing code...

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

  if (action === 'unsubscribe') {
    const email = String(e?.parameter?.email || '').trim().toLowerCase();
    return jsonResponse_(handleUnsubscribe_(email));
  }
  return jsonResponse_({ ok: true, message: 'Certificate API is running' });
}
// ...existing code...

function doPost(e) {
  const action = String(e?.parameter?.action || '').toLowerCase();

  if (action === 'newsletter') {
    const email = String(e?.parameter?.email || '').trim();
    const source = String(e?.parameter?.source || 'website').trim();
    return jsonResponse_(saveNewsletterSubscription_(email, source));
  }

  return jsonResponse_({ ok: false, message: 'Unsupported POST action.' });
// ...existing code...

function saveNewsletterSubscription_(email, source) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  // Prevent spam bots with overly long emails
  if (normalizedEmail.length > 100) {
    return { ok: false, message: "Invalid email." };
  }
  const sourceValue = String(source || 'website').trim() || 'website';

  if (!normalizedEmail) {
    return { ok: false, message: 'Email is required.' };
  }

  if (!isValidEmail_(normalizedEmail)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }

  try {
    const sheet = getOrCreateNewsletterSheet_();
    const lastRow = Math.max(sheet.getLastRow(), 1);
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
              message: "👍 You're already part of the MFUGH newsletter!"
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

      // Send welcome email only for new subscriptions
      sendWelcomeEmail_(normalizedEmail);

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

function handleUnsubscribe_(email) {
  if (!email) {
    return { ok: false, message: 'Email is required for unsubscribe.' };
  }
  try {
    const sheet = getOrCreateNewsletterSheet_();
    const lastRow = Math.max(sheet.getLastRow(), 1);
    if (lastRow < 2) {
      return { ok: false, message: 'No subscriptions found.' };
    }
    const values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let index = 0; index < values.length; index++) {
      const existingEmail = String(values[index][0] || '').trim().toLowerCase();
      if (existingEmail === email) {
        const rowNumber = index + 2;
        sheet.getRange(rowNumber, 5).setValue('inactive');
        sheet.getRange(rowNumber, 4).setValue(new Date());
        return { ok: true, message: 'You have been unsubscribed.' };
      }
    }
    return { ok: false, message: 'Email not found in newsletter.' };
  } catch (error) {
    return { ok: false, message: `Unable to unsubscribe: ${error.message}` };
  }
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

// ...existing code...

// Sends a welcome email to new newsletter subscribers
function sendWelcomeEmail_(email) {
  const subject = "Welcome to MFUGH Community";
  const logoUrl = "https://www.mfughyd.in/images/mfugh-logo.png";
  const whatsappUrl = "https://chat.whatsapp.com/CBnBl1Dc3SGFvL6ZAxBx5T";
  const websiteUrl = "https://www.mfughyd.in";
  const linkedinUrl = "https://linkedin.com/company/microsoft-fabric-user-group-hyderabad";
  const instagramUrl = "https://instagram.com/msftfabricughyd";
  // ...existing code...
  const unsubscribeUrl = `${websiteUrl}/?action=unsubscribe&email=${encodeURIComponent(email)}`;
  const htmlBody = `
    <div style="max-width:480px;margin:auto;background:#fff;padding:40px 24px;font-family:Segoe UI,Arial,sans-serif;color:#222">
      <div style="text-align:center;margin-bottom:32px">
        <img src="${logoUrl}" alt="MFUGH Logo" style="width:80px;height:auto;margin-bottom:20px">
        <h1 style="color:#0078d4;margin:0;font-size:2.2em;font-weight:700">Welcome to MFUGH</h1>
        <p style="margin:10px 0 0;font-size:1.1em;color:#555">Microsoft Fabric User Group Hyderabad</p>
      </div>
      <p style="font-size:1.1em;margin-bottom:24px;text-align:center">Thank you for joining our community.<br>Get ready for exclusive updates, events, and learning opportunities!</p>
      <div style="text-align:center;margin-bottom:24px">
        <a href="${linkedinUrl}" style="display:inline-block;margin:0 8px;width:40px;height:40px;background:#0078d4;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.12);text-align:center;vertical-align:middle;transition:box-shadow .2s;" target="_blank">
          <img src="https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/linkedin.svg" alt="LinkedIn" style="width:28px;height:28px;margin-top:6px;filter:invert(1) drop-shadow(0 0 2px #fff);">
        </a>
        <a href="${instagramUrl}" style="display:inline-block;margin:0 8px;width:40px;height:40px;background:#e1306c;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.12);text-align:center;vertical-align:middle;transition:box-shadow .2s;" target="_blank">
          <img src="https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/instagram.svg" alt="Instagram" style="width:28px;height:28px;margin-top:6px;filter:invert(1) drop-shadow(0 0 2px #fff);">
        </a>
      </div>
      <p style="text-align:center;font-size:1em;color:#444;margin-bottom:24px">See you at the next MFUGH event!</p>
      <div style="margin-bottom:32px">
        <a href="${whatsappUrl}" style="display:block;background:#25d366;color:#fff;font-weight:600;padding:12px 0;border-radius:8px;text-decoration:none;font-size:1em;transition:background .2s;text-align:center;margin-bottom:12px;">Join WhatsApp</a>
        <a href="${websiteUrl}" style="display:block;background:#0078d4;color:#fff;font-weight:600;padding:12px 0;border-radius:8px;text-decoration:none;font-size:1em;transition:background .2s;text-align:center;">Visit Website</a>
      </div>
      <p style="text-align:center;font-weight:600;color:#0078d4">— MFUGH Team</p>
      <p style="font-size:0.9em;color:#888;text-align:center;margin-top:24px">To unsubscribe, reply to this email.</p>
    </div>
  `;
  try {
    GmailApp.sendEmail(
      email,
      subject,
      "Welcome to MFUGH",
      { htmlBody: htmlBody }
    );
  } catch (err) {
    Logger.log("Email sending failed: " + err.message);
  }

  // Log email send (console and Sheet)
  try {
    Logger.log(`Welcome email sent to: ${email}`);
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    let logSheet = spreadsheet.getSheetByName('Newsletter Logs');
    if (!logSheet) {
      logSheet = spreadsheet.insertSheet('Newsletter Logs');
      logSheet.appendRow(['Email', 'Sent At', 'Status']);
    }
    logSheet.appendRow([email, new Date(), 'Welcome Email Sent']);
  } catch (logErr) {
    Logger.log(`Log error for ${email}: ${logErr.message}`);
  }
}

// ...existing code...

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
 * Add a custom menu to the Google Sheets UI for sending newsletters.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Newsletter Tools')
    .addToUi();
  // debugSheetHeaders_(); // Log headers for troubleshooting (function not defined, so commented out)
}

/**
 * Show a prompt to enter subject and message, then send the newsletter.
 */
