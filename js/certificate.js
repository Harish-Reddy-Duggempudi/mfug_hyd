const CERTIFICATE_API_URL = "https://script.google.com/macros/s/AKfycbwJZ4hNj06p02ykAxHyVs93fjqpO78XcXou99Xiz2CRMqcPwTTW6bbzutoLExS3dmT6/exec";

const form = document.getElementById("certificate-form");
const emailInput = document.getElementById("cert-email");
const eventSelect = document.getElementById("cert-event");
const messageEl = document.getElementById("cert-message");
const submitBtn = document.getElementById("cert-submit");
const copyHashtagsBtn = document.getElementById("copy-hashtags-btn");

const CERTIFICATE_TEMPLATES = {
  "getting started with fabric data agents": {
    image: "images/certificates/getting-started-with-fabric-data-agents.png",
    nameX: 421,
    nameY: 258,
    nameSize: 34,
    nameColor: [50, 95, 93],
    nameFont: "times",
    nameStyle: "bold"
  }
};

function setMessage(text, type = "info") {
  messageEl.textContent = text;
  messageEl.className = "text-sm";
  if (type === "error") messageEl.classList.add("text-red-400");
  if (type === "success") messageEl.classList.add("text-green-400");
  if (type === "info") messageEl.classList.add("text-gray-300");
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

  const allowedFonts = new Set(["helvetica", "times", "courier"]);
  const allowedStyles = new Set(["normal", "bold", "italic", "bolditalic"]);

  const nameFont = allowedFonts.has(String(safeTemplate.nameFont || "").toLowerCase())
    ? String(safeTemplate.nameFont).toLowerCase()
    : "times";

  const nameStyle = allowedStyles.has(String(safeTemplate.nameStyle || "").toLowerCase())
    ? String(safeTemplate.nameStyle).toLowerCase()
    : "bold";

  const image = String(safeTemplate.image || "").trim();

  return {
    image,
    nameX,
    nameY,
    nameSize,
    color,
    nameFont,
    nameStyle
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

async function generateCertificatePdf({ name, eventName }) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const template = CERTIFICATE_TEMPLATES[normalizeEventKey(eventName)];

  if (template) {
    try {
      const layout = resolveTemplateLayout(template, pageWidth, pageHeight);
      if (!layout.image) {
        throw new Error("Missing template image path");
      }

      const imageData = await loadImageAsDataUrl(layout.image);
      pdf.addImage(imageData, "PNG", 0, 0, pageWidth, pageHeight);

      pdf.setFont(layout.nameFont, layout.nameStyle);
      pdf.setFontSize(layout.nameSize);
      const color = layout.color;
      pdf.setTextColor(color[0], color[1], color[2]);
      pdf.text(name, layout.nameX, layout.nameY, { align: "center" });

      const fileName = `${sanitizeFileName(name)}-${sanitizeFileName(eventName)}-certificate.pdf`;
      pdf.save(fileName);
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

  const fileName = `${sanitizeFileName(name)}-${sanitizeFileName(eventName)}-certificate.pdf`;
  pdf.save(fileName);
}

async function verifyAttendee(email, eventName) {
  const params = new URLSearchParams({ action: "verify", email, event: eventName });
  const res = await fetch(`${CERTIFICATE_API_URL}?${params.toString()}`);
  return res.json();
}

async function requestServerCertificate(email, eventName) {
  const params = new URLSearchParams({ action: "certificate", email, event: eventName });
  const res = await fetch(`${CERTIFICATE_API_URL}?${params.toString()}`);
  return res.json();
}

function downloadBase64Pdf(pdfBase64, fileName) {
  const bytes = atob(pdfBase64);
  const array = new Uint8Array(bytes.length);

  for (let index = 0; index < bytes.length; index++) {
    array[index] = bytes.charCodeAt(index);
  }

  const blob = new Blob([array], { type: "application/pdf" });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = fileName || "certificate.pdf";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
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

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim().toLowerCase();
  const eventName = eventSelect.value.trim();

  if (!email || !eventName) {
    setMessage("Please enter email and select event.", "error");
    return;
  }

  if (!CERTIFICATE_API_URL) {
    setMessage("Please configure CERTIFICATE_API_URL in js/certificate.js to verify attendees and download certificates.", "error");
    return;
  }

  try {
    submitBtn.disabled = true;
    setMessage("Verifying your attendance...", "info");

    const result = await verifyAttendee(email, eventName);

    if (!result.ok) {
      setMessage(result.message || "Verification failed.", "error");
      return;
    }

    if (!result.allowed) {
      setMessage("You are not found for this event. Please use registered email.", "error");
      return;
    }

    const serverCertificate = await requestServerCertificate(email, eventName);

    if (serverCertificate?.ok && serverCertificate?.allowed && serverCertificate?.pdfBase64) {
      const downloadedFileName = serverCertificate.fileName
        || `${sanitizeFileName(result.name)}-${sanitizeFileName(result.event || eventName)}-certificate.pdf`;
      downloadBase64Pdf(serverCertificate.pdfBase64, downloadedFileName);
      setMessage(`Certificate generated for ${result.name}.`, "success");
    } else {
      await generateCertificatePdf({
        name: result.name,
        eventName: result.event || eventName
      });

      const extraMessage = serverCertificate?.message ? ` (${serverCertificate.message})` : "";
      setMessage(`Certificate generated for ${result.name}.${extraMessage}`, "success");
    }

    if (typeof window.gtag === "function") {
      window.gtag("event", "certificate_download", {
        event_category: "certificate",
        event_label: eventName
      });
    }
  } catch (error) {
    setMessage("Something went wrong while verifying. Please try again.", "error");
  } finally {
    submitBtn.disabled = false;
  }
});

loadEvents();
