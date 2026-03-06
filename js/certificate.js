const CERTIFICATE_API_URL = "https://script.google.com/macros/s/AKfycbwJZ4hNj06p02ykAxHyVs93fjqpO78XcXou99Xiz2CRMqcPwTTW6bbzutoLExS3dmT6/exec";

const form = document.getElementById("certificate-form");
const emailInput = document.getElementById("cert-email");
const eventSelect = document.getElementById("cert-event");
const messageEl = document.getElementById("cert-message");
const submitBtn = document.getElementById("cert-submit");
const copyHashtagsBtn = document.getElementById("copy-hashtags-btn");
const verifyForm = document.getElementById("certificate-verify-form");
const certificateIdInput = document.getElementById("cert-id-input");
const verifySubmitBtn = document.getElementById("cert-verify-submit");
const verifyMessageEl = document.getElementById("cert-verify-message");
const TEMPLATE_IMAGE_CACHE = new Map();
const CERTIFICATE_API_TIMEOUT_MS = 15000;
const CERTIFICATE_API_MAX_RETRIES = 2;
const RETRIABLE_STATUS_CODES = new Set([429, 502, 503, 504]);
let pendingPdfWindow = null;

const CERTIFICATE_TEMPLATES = {
  "getting started with fabric data agents": {
    image: "images/certificates/getting-started-with-fabric-data-agents.png",
    nameX: 421,
    nameY: 258,
    nameSize: 34,
    nameColor: [50, 95, 93],
    nameFont: "times",
    nameStyle: "bold",
    certificateIdX: 780,
    certificateIdY: 565,
    certificateIdSize: 11,
    certificateIdColor: [51, 65, 85],
    certificateIdFont: "helvetica",
    certificateIdStyle: "normal"
  }
};

function setMessage(text, type = "info") {
  const value = String(text || "").trim();
  messageEl.textContent = value;

  if (!value) {
    messageEl.className = "hidden";
    return;
  }

  messageEl.className = "text-sm min-h-[44px] rounded-xl border px-3 py-2 whitespace-pre-line";
  if (type === "error") messageEl.classList.add("border-red-400/40", "bg-red-500/10", "text-red-200");
  if (type === "success") messageEl.classList.add("border-green-400/40", "bg-green-500/10", "text-green-200");
  if (type === "info") messageEl.classList.add("border-slate-600/50", "bg-slate-800/40", "text-gray-200");
}

function setVerifyMessage(text, type = "info") {
  if (!verifyMessageEl) return;
  const value = String(text || "").trim();
  verifyMessageEl.textContent = value;

  if (!value) {
    verifyMessageEl.className = "hidden";
    return;
  }

  verifyMessageEl.className = "text-sm min-h-[44px] rounded-xl border px-3 py-2 whitespace-pre-line";
  if (type === "error") verifyMessageEl.classList.add("border-red-400/40", "bg-red-500/10", "text-red-200");
  if (type === "success") verifyMessageEl.classList.add("border-green-400/40", "bg-green-500/10", "text-green-200");
  if (type === "info") verifyMessageEl.classList.add("border-slate-600/50", "bg-slate-800/40", "text-gray-200");
}

function sanitizeFileName(value) {
  return String(value || "certificate")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

function normalizeEventKey(eventName) {
  return String(eventName || "")
    .toLowerCase()
    .replace(/[“”"']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeRoleKey(roleName) {
  return String(roleName || "")
    .toLowerCase()
    .replace(/[“”"']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getCertificateTemplate(eventName, roleName) {
  const eventKey = normalizeEventKey(eventName);
  const roleKey = normalizeRoleKey(roleName);

  const compositeKey = eventKey && roleKey ? `${eventKey}|${roleKey}` : "";
  if (compositeKey && CERTIFICATE_TEMPLATES[compositeKey]) {
    return CERTIFICATE_TEMPLATES[compositeKey];
  }

  if (eventKey && CERTIFICATE_TEMPLATES[eventKey]) {
    return CERTIFICATE_TEMPLATES[eventKey];
  }

  if (roleKey && CERTIFICATE_TEMPLATES[`role:${roleKey}`]) {
    return CERTIFICATE_TEMPLATES[`role:${roleKey}`];
  }

  return null;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function resolveTemplateLayout(template, pageWidth, pageHeight) {
  const safeTemplate = template || {};

  const rawX = Number(safeTemplate.nameX);
  const rawY = Number(safeTemplate.nameY);
  const rawSize = Number(safeTemplate.nameSize);

  const nameX = clamp(Number.isFinite(rawX) ? rawX : pageWidth / 2, 40, pageWidth - 40);
  const nameY = clamp(Number.isFinite(rawY) ? rawY : 235, 70, pageHeight - 50);
  const nameSize = clamp(Number.isFinite(rawSize) ? rawSize : 34, 18, 72);

  const rawColor = Array.isArray(safeTemplate.nameColor) ? safeTemplate.nameColor : [];
  const color = rawColor.length === 3 && rawColor.every(v => Number.isFinite(Number(v)))
    ? rawColor.map(v => clamp(Number(v), 0, 255))
    : [8, 47, 73];

  const rawCertificateIdX = Number(safeTemplate.certificateIdX);
  const rawCertificateIdY = Number(safeTemplate.certificateIdY);
  const rawCertificateIdSize = Number(safeTemplate.certificateIdSize);

  const certificateIdX = clamp(
    Number.isFinite(rawCertificateIdX) ? rawCertificateIdX : pageWidth - 36,
    40,
    pageWidth - 20
  );
  const certificateIdY = clamp(
    Number.isFinite(rawCertificateIdY) ? rawCertificateIdY : pageHeight - 28,
    40,
    pageHeight - 20
  );
  const certificateIdSize = clamp(Number.isFinite(rawCertificateIdSize) ? rawCertificateIdSize : 11, 8, 24);

  const rawCertificateIdColor = Array.isArray(safeTemplate.certificateIdColor) ? safeTemplate.certificateIdColor : [];
  const certificateIdColor = rawCertificateIdColor.length === 3 && rawCertificateIdColor.every(v => Number.isFinite(Number(v)))
    ? rawCertificateIdColor.map(v => clamp(Number(v), 0, 255))
    : [51, 65, 85];

  const allowedFonts = new Set(["helvetica", "times", "courier"]);
  const allowedStyles = new Set(["normal", "bold", "italic", "bolditalic"]);

  const nameFont = allowedFonts.has(String(safeTemplate.nameFont || "").toLowerCase())
    ? String(safeTemplate.nameFont).toLowerCase()
    : "times";

  const nameStyle = allowedStyles.has(String(safeTemplate.nameStyle || "").toLowerCase())
    ? String(safeTemplate.nameStyle).toLowerCase()
    : "bold";

  const certificateIdFont = allowedFonts.has(String(safeTemplate.certificateIdFont || "").toLowerCase())
    ? String(safeTemplate.certificateIdFont).toLowerCase()
    : "helvetica";

  const certificateIdStyle = allowedStyles.has(String(safeTemplate.certificateIdStyle || "").toLowerCase())
    ? String(safeTemplate.certificateIdStyle).toLowerCase()
    : "normal";

  const image = String(safeTemplate.image || "").trim();

  return {
    image,
    nameX,
    nameY,
    nameSize,
    color,
    nameFont,
    nameStyle,
    certificateIdX,
    certificateIdY,
    certificateIdSize,
    certificateIdColor,
    certificateIdFont,
    certificateIdStyle
  };
}

function loadImageAsDataUrl(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("Failed to load certificate template image"));
    img.src = src;
  });
}

async function loadEvents() {
  if (!CERTIFICATE_API_URL) {
    try {
      const res = await fetch("data/events.json");
      const events = await res.json();

      const titles = [...new Set(
        (events || [])
          .filter(e => e?.title)
          .map(e => e.title.trim())
          .filter(Boolean)
      )];

      if (!titles.length) {
        eventSelect.innerHTML = `<option value="">No events available</option>`;
      } else {
        eventSelect.innerHTML = `<option value="">Select an event</option>`;
        titles.forEach(eventName => {
          const option = document.createElement("option");
          option.value = eventName;
          option.textContent = eventName;
          eventSelect.appendChild(option);
        });
      }

      setMessage("Events loaded from local data. Configure CERTIFICATE_API_URL to enable verification + download.", "info");
    } catch {
      setMessage("Certificate API not configured and local events load failed.", "error");
      eventSelect.innerHTML = `<option value="">Failed to load events</option>`;
    }
    return;
  }

  try {
    const url = `${CERTIFICATE_API_URL}?action=events`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data.ok || !Array.isArray(data.events) || data.events.length === 0) {
      eventSelect.innerHTML = `<option value="">No events available</option>`;
      return;
    }

    eventSelect.innerHTML = `<option value="">Select an event</option>`;
    data.events.forEach(eventName => {
      const option = document.createElement("option");
      option.value = eventName;
      option.textContent = eventName;
      eventSelect.appendChild(option);
    });
  } catch (error) {
    setMessage("Unable to load events. Please try again later.", "error");
    eventSelect.innerHTML = `<option value="">Failed to load</option>`;
  }
}

async function generateCertificatePdf({ name, eventName, role, certificateId }) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const template = getCertificateTemplate(eventName, role);

  if (template) {
    try {
      const layout = resolveTemplateLayout(template, pageWidth, pageHeight);
      if (!layout.image) {
        throw new Error("Missing template image path");
      }

      let imageDataPromise = TEMPLATE_IMAGE_CACHE.get(layout.image);
      if (!imageDataPromise) {
        imageDataPromise = loadImageAsDataUrl(layout.image);
        TEMPLATE_IMAGE_CACHE.set(layout.image, imageDataPromise);
      }

      const imageData = await imageDataPromise;
      pdf.addImage(imageData, "PNG", 0, 0, pageWidth, pageHeight);

      pdf.setFont(layout.nameFont, layout.nameStyle);
      pdf.setFontSize(layout.nameSize);
      const color = layout.color;
      pdf.setTextColor(color[0], color[1], color[2]);
      pdf.text(name, layout.nameX, layout.nameY, { align: "center" });

      if (certificateId) {
        const idColor = layout.certificateIdColor;
        pdf.setFont(layout.certificateIdFont, layout.certificateIdStyle);
        pdf.setFontSize(layout.certificateIdSize);
        pdf.setTextColor(idColor[0], idColor[1], idColor[2]);
        pdf.text(`Certificate ID: ${certificateId}`, layout.certificateIdX, layout.certificateIdY, { align: "right" });
      }

      const fileName = `${sanitizeFileName(name)}-${sanitizeFileName(eventName)}-certificate.pdf`;
      const pdfBlob = pdf.output("blob");
      await downloadPdfBlob(pdfBlob, fileName);
      return;
    } catch {
      setMessage("Template not found for this event. Downloading with default certificate design.", "info");
    }
  }

  pdf.setDrawColor(14, 165, 233);
  pdf.setLineWidth(3);
  pdf.rect(24, 24, pageWidth - 48, pageHeight - 48);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(34);
  pdf.setTextColor(15, 23, 42);
  pdf.text("Certificate of Participation", pageWidth / 2, 110, { align: "center" });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(16);
  pdf.setTextColor(51, 65, 85);
  pdf.text("This is to certify that", pageWidth / 2, 170, { align: "center" });

  pdf.setFont("times", "bold");
  pdf.setFontSize(40);
  pdf.setTextColor(8, 47, 73);
  pdf.text(name, pageWidth / 2, 235, { align: "center" });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(16);
  pdf.setTextColor(51, 65, 85);
  pdf.text("has successfully participated in", pageWidth / 2, 285, { align: "center" });

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(24);
  pdf.setTextColor(8, 47, 73);
  pdf.text(eventName, pageWidth / 2, 330, { align: "center", maxWidth: pageWidth - 120 });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(14);
  pdf.setTextColor(71, 85, 105);
  pdf.text("Organized by Microsoft Fabric User Group Hyderabad (MFUGH)", pageWidth / 2, 380, { align: "center" });
  pdf.text(`Generated on ${new Date().toLocaleDateString("en-IN")}`, pageWidth / 2, 410, { align: "center" });

  if (certificateId) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Certificate ID: ${certificateId}`, pageWidth - 36, pageHeight - 28, { align: "right" });
  }

  const fileName = `${sanitizeFileName(name)}-${sanitizeFileName(eventName)}-certificate.pdf`;
  const pdfBlob = pdf.output("blob");
  await downloadPdfBlob(pdfBlob, fileName);
}

async function verifyAttendee(email, eventName) {
  const params = new URLSearchParams({ action: "verify", email, event: eventName });
  const res = await fetch(`${CERTIFICATE_API_URL}?${params.toString()}`);
  return res.json();
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isIOSDevice() {
  const userAgent = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function preparePdfWindowForIOS() {
  if (!isIOSDevice()) return;
  if (pendingPdfWindow && !pendingPdfWindow.closed) return;

  pendingPdfWindow = window.open("about:blank", "_blank");
}

function openPdfDataUrl(blob, targetWindow = null) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onloadend = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:application/pdf")) {
        reject(new Error("Unable to prepare PDF data URL"));
        return;
      }

      if (targetWindow && !targetWindow.closed) {
        targetWindow.location.href = dataUrl;
      } else {
        window.location.href = dataUrl;
      }
      resolve();
    };

    reader.onerror = () => reject(new Error("Unable to read PDF blob"));
    reader.readAsDataURL(blob);
  });
}

async function downloadPdfBlob(blob, fileName) {
  if (!blob) {
    throw new Error("Missing PDF blob");
  }

  const safeFileName = fileName || "certificate.pdf";
  const blobUrl = URL.createObjectURL(blob);
  const isIOS = isIOSDevice();
  const supportsDownloadAttribute = typeof HTMLAnchorElement !== "undefined" && "download" in HTMLAnchorElement.prototype;

  // Use anchor download for Android, Windows, desktop, and all except iOS
  if (supportsDownloadAttribute && !isIOS) {
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = safeFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
    return;
  }

  // On iOS: defer button creation until after success message
  if (isIOS) {
    // Store blobUrl and fileName for later button creation
    window._iosCertificateBlobUrl = blobUrl;
    window._iosCertificateFileName = safeFileName;
    return;
  }

  // Fallback for other devices
  try {
    if (pendingPdfWindow && !pendingPdfWindow.closed) {
      pendingPdfWindow.location.href = blobUrl;
      pendingPdfWindow = null;
    } else {
      const opened = window.open(blobUrl, "_blank");
      if (!opened) {
        window.location.href = blobUrl;
      }
    }
  } catch {
    if (pendingPdfWindow && pendingPdfWindow.closed) {
      pendingPdfWindow = null;
    }
    window.location.href = blobUrl;
  }

  setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
}

async function fetchJsonWithTimeoutAndRetry(url, options = {}) {
  let lastError = null;
  const onRetry = typeof options.onRetry === "function" ? options.onRetry : null;
  const fetchOptions = { ...options };
  delete fetchOptions.onRetry;

  for (let attempt = 0; attempt <= CERTIFICATE_API_MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CERTIFICATE_API_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal
      });

      if (!response.ok) {
        const httpError = new Error(`HTTP ${response.status}`);
        httpError.status = response.status;
        throw httpError;
      }

      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < CERTIFICATE_API_MAX_RETRIES) {
        if (onRetry) {
          onRetry({
            attempt: attempt + 1,
            maxRetries: CERTIFICATE_API_MAX_RETRIES,
            error
          });
        }
        await delay(300 * Math.pow(2, attempt));
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError || new Error("Request failed");
}

async function requestServerCertificate(email, eventName) {
  const params = new URLSearchParams({ action: "certificate", email, event: eventName });
  return fetchJsonWithTimeoutAndRetry(`${CERTIFICATE_API_URL}?${params.toString()}`, {
    onRetry: ({ attempt }) => {
      setMessage(`Your friends and co-participants are also downloading certificates right now 😄 Please wait a moment... (retry ${attempt}/${CERTIFICATE_API_MAX_RETRIES})`, "info");
    }
  });
}

async function validateCertificateById(certificateId) {
  const params = new URLSearchParams({ action: "validate", certificateId });
  return fetchJsonWithTimeoutAndRetry(`${CERTIFICATE_API_URL}?${params.toString()}`);
}

async function downloadBase64Pdf(pdfBase64, fileName) {
  const bytes = atob(pdfBase64);
  const array = new Uint8Array(bytes.length);

  for (let index = 0; index < bytes.length; index++) {
    array[index] = bytes.charCodeAt(index);
  }

  const blob = new Blob([array], { type: "application/pdf" });
  await downloadPdfBlob(blob, fileName);
}

async function copyHashtags() {
  if (!copyHashtagsBtn) return;

  const hashtags = String(copyHashtagsBtn.dataset.hashtags || "").trim();
  const defaultLabel = copyHashtagsBtn.dataset.defaultLabel || copyHashtagsBtn.textContent || "Copy Hashtags";
  copyHashtagsBtn.dataset.defaultLabel = defaultLabel;
  if (!hashtags) {
    setMessage("No hashtags available to copy.", "error");
    return;
  }

  try {
    await navigator.clipboard.writeText(hashtags);
    copyHashtagsBtn.textContent = "Copied!";
    setMessage("Hashtags copied. Paste on LinkedIn post.", "success");
    window.setTimeout(() => {
      copyHashtagsBtn.textContent = defaultLabel;
    }, 1800);
  } catch {
    setMessage("Unable to copy hashtags. Please copy manually.", "error");
  }
}

if (copyHashtagsBtn) {
  copyHashtagsBtn.addEventListener("click", copyHashtags);
}

if (verifyForm && certificateIdInput) {
  certificateIdInput.addEventListener("input", () => {
    certificateIdInput.value = certificateIdInput.value.toUpperCase();
  });

  verifyForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const certificateId = certificateIdInput.value.trim().toUpperCase();
    if (!certificateId) {
      setVerifyMessage("Please enter a Certificate ID.", "error");
      return;
    }

    if (!CERTIFICATE_API_URL) {
      setVerifyMessage("Certificate API is not configured.", "error");
      return;
    }

    try {
      verifySubmitBtn.disabled = true;
      setVerifyMessage("Checking certificate ID...", "info");

      const result = await validateCertificateById(certificateId);
      if (!result?.ok) {
        setVerifyMessage(result?.message || "Unable to verify right now.", "error");
        return;
      }

      if (!result?.valid) {
        setVerifyMessage("😅 Oops! This looks like a fake/invalid Certificate ID. Please check and try again.", "error");
        return;
      }

      const roleLine = result?.role ? `\n🏷️ Role: ${result.role}` : "";
      setVerifyMessage(`🎉 Boom! This certificate is 100% valid.\n👤 Name: ${result.name}${roleLine}\n📌 Event: ${result.event}\n🆔 Certificate ID: ${result.certificateId}`, "success");
    } catch {
      setVerifyMessage("Unable to verify certificate right now. Please try again.", "error");
    } finally {
      verifySubmitBtn.disabled = false;
    }
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim().toLowerCase();
  const eventName = eventSelect.value.trim();

  if (!email || !eventName) {
    setMessage("Please enter email and select event.", "error");
    return;
  }

  if (!CERTIFICATE_API_URL) {
    setMessage("Please configure CERTIFICATE_API_URL in js/certificate.js to verify participants/speakers/team and download certificates.", "error");
    return;
  }

  try {
    preparePdfWindowForIOS();
    submitBtn.disabled = true;
    setMessage("Generating your certificate...", "info");

    const serverCertificate = await requestServerCertificate(email, eventName);

    if (!serverCertificate?.ok) {
      setMessage(serverCertificate?.message || "Verification failed.", "error");
      return;
    }

    if (!serverCertificate?.allowed) {
      setMessage("Oops! No matching record found for this event 😅 Please use your registered email and correct event (Attendee/Speaker/Team), then try again.", "error");
      return;
    }

    let isIOS = isIOSDevice();
    let iosBtnCreated = false;
    if (serverCertificate?.pdfBase64) {
      const downloadedFileName = serverCertificate.fileName
        || `${sanitizeFileName(serverCertificate.name)}-${sanitizeFileName(serverCertificate.event || eventName)}-certificate.pdf`;
      await downloadBase64Pdf(serverCertificate.pdfBase64, downloadedFileName);
      const roleText = serverCertificate?.role ? ` | Role: ${serverCertificate.role}` : "";
      const idText = serverCertificate?.certificateId ? ` | ID: ${serverCertificate.certificateId}` : "";
      const iosHint = isIOS ? " | iPhone: Share → Save to Files" : "";
      setMessage(`Boom! ${serverCertificate.name}, your certificate landed at rocket speed 🚀😎${roleText}${idText}${iosHint}`, "success");
      // After message, show iOS button if needed
      if (isIOS && window._iosCertificateBlobUrl) {
        let iosBtn = document.getElementById("ios-view-certificate-btn");
        if (iosBtn) iosBtn.remove();
        iosBtn = document.createElement("button");
        iosBtn.id = "ios-view-certificate-btn";
        iosBtn.textContent = "View/Save Certificate ";
        iosBtn.className = "ios-certificate-btn mt-3 px-4 py-2 rounded font-bold";
        iosBtn.style.display = "block";
        iosBtn.onclick = () => {
          const pdfWindow = window.open(window._iosCertificateBlobUrl, "_blank");
          if (!pdfWindow) {
            window.location.href = window._iosCertificateBlobUrl;
          }
          setTimeout(() => URL.revokeObjectURL(window._iosCertificateBlobUrl), 120000);
          iosBtn.disabled = true;
          iosBtn.textContent = "Opened";
        };
        messageEl.parentNode.insertBefore(iosBtn, messageEl.nextSibling);
        iosBtnCreated = true;
      // Add custom CSS for iOS certificate button
      const iosBtnStyle = document.createElement("style");
      iosBtnStyle.textContent = `
      .ios-certificate-btn {
        background: linear-gradient(90deg, #007aff 0%, #34c759 100%);
        color: #fff;
        border: none;
        box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        font-size: 1.1rem;
        letter-spacing: 0.02em;
        transition: background 0.2s;
        position: relative;
      }
      .ios-certificate-btn:after {
        content: " ";
        font-size: 1.2em;
        position: absolute;
        right: 12px;
        top: 50%;
        transform: translateY(-50%);
        color: #fff;
      }
      .ios-certificate-btn:active {
        background: #0051a8;
      }
      `;
      document.head.appendChild(iosBtnStyle);
      }
    } else {
      await generateCertificatePdf({
        name: serverCertificate.name,
        eventName: serverCertificate.event || eventName,
        role: serverCertificate.role,
        certificateId: serverCertificate.certificateId
      });

      const extraMessage = serverCertificate?.message ? ` (${serverCertificate.message})` : "";
      const roleText = serverCertificate?.role ? ` | Role: ${serverCertificate.role}` : "";
      const idText = serverCertificate?.certificateId ? ` | ID: ${serverCertificate.certificateId}` : "";
      const iosHint = isIOS ? " | iPhone: Share → Save to Files" : "";
      setMessage(`Yay ${serverCertificate.name}! Your certificate is ready 🎉${roleText}${idText}${extraMessage}${iosHint}`, "success");
      // After message, show iOS button if needed
      if (isIOS && window._iosCertificateBlobUrl) {
        let iosBtn = document.getElementById("ios-view-certificate-btn");
        if (iosBtn) iosBtn.remove();
        iosBtn = document.createElement("button");
        iosBtn.id = "ios-view-certificate-btn";
        iosBtn.textContent = "View/Save Certificate";
        iosBtn.className = "mt-3 px-4 py-2 rounded bg-blue-600 text-white font-bold";
        iosBtn.style.display = "block";
        iosBtn.onclick = () => {
          const pdfWindow = window.open(window._iosCertificateBlobUrl, "_blank");
          if (!pdfWindow) {
            window.location.href = window._iosCertificateBlobUrl;
          }
          setTimeout(() => URL.revokeObjectURL(window._iosCertificateBlobUrl), 120000);
          iosBtn.disabled = true;
          iosBtn.textContent = "Opened";
        };
        messageEl.parentNode.insertBefore(iosBtn, messageEl.nextSibling);
        iosBtnCreated = true;
      }
    }

    if (typeof window.gtag === "function") {
      window.gtag("event", "certificate_download", {
        event_category: "certificate",
        event_label: eventName
      });
    }
  } catch (error) {
    const status = Number(error?.status);
    if (error?.name === "AbortError" || RETRIABLE_STATUS_CODES.has(status)) {
      setMessage("Server is a little busy—your friends and co-participants are downloading certificates now 😄 Please wait 10-20 seconds and try again.", "error");
    } else {
      setMessage("Something went wrong while verifying. Please try again.", "error");
    }
  } finally {
    if (pendingPdfWindow && pendingPdfWindow.closed) {
      pendingPdfWindow = null;
    }
    submitBtn.disabled = false;
  }
});

loadEvents();
