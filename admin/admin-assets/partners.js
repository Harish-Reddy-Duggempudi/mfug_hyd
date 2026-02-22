import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

/* 🔐 FIREBASE AUTH */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCM0zPMHk_0Zoe5lgsF0Qvblv6PYkv8Rp8",
  authDomain: "mfugh-admin.firebaseapp.com",
  projectId: "mfugh-admin",
  storageBucket: "mfugh-admin.firebasestorage.app",
  messagingSenderId: "152654681292",
  appId: "1:152654681292:web:45fb55896c70a2d8931e69"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

onAuthStateChanged(auth, user => {
  if (!user) window.location.href = "login.html";
});

/* ================= ELEMENTS ================= */

const form = document.getElementById("partnerForm");
const table = document.getElementById("partnerTable");

const nameInput = document.getElementById("name");
const linkInput = document.getElementById("link");
const eventsInput = document.getElementById("events");
const socialLinkedinInput = document.getElementById("socialLinkedin");
const socialInstagramInput = document.getElementById("socialInstagram");
const socialTwitterInput = document.getElementById("socialTwitter");
const socialWebsiteInput = document.getElementById("socialWebsite");
const saveAllBtn = document.getElementById("saveAllPartners");

// Event selector elements
const eventDropdownBtn = document.getElementById("eventDropdownBtn");
const eventDropdown = document.getElementById("eventDropdown");
const eventsList = document.getElementById("eventsList");
const eventDropdownText = document.getElementById("eventDropdownText");
const selectedEventsContainer = document.getElementById("selectedEventsContainer");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const dropZone = document.getElementById("dropZone");

let partners = [];
let editIndex = null;
let oldImagePath = null;
let selectedEvents = [];
let allEvents = [];

const JSON_FILE = "data/college-partners.json";

/* ================= LOAD EVENTS ================= */
async function loadEvents(){
  try {
    const response = await fetch("../data/events.json");
    allEvents = await response.json();
    renderEventsList();
  } catch(e){
    console.error("Failed to load events:", e);
  }
}

/* ================= RENDER EVENTS DROPDOWN ================= */
function renderEventsList(){
  eventsList.innerHTML = allEvents.map(event => `
    <label class="flex items-center gap-2 p-2 hover:bg-gray-100 cursor-pointer rounded">
      <input type="checkbox" class="event-checkbox" value="${event.title}" 
             ${selectedEvents.includes(event.title) ? "checked" : ""}>
      <span class="text-sm">${event.title}</span>
    </label>
  `).join("");
  
  document.querySelectorAll(".event-checkbox").forEach(checkbox => {
    checkbox.addEventListener("change", updateSelectedEvents);
  });
}

/* ================= UPDATE SELECTED EVENTS ================= */
function updateSelectedEvents(){
  selectedEvents = Array.from(document.querySelectorAll(".event-checkbox:checked"))
    .map(cb => cb.value);
  
  renderSelectedEventsTags();
  updateDropdownText();
  eventsInput.value = selectedEvents.join(", ");
}

/* ================= RENDER SELECTED EVENTS AS TAGS ================= */
function renderSelectedEventsTags(){
  selectedEventsContainer.innerHTML = selectedEvents.map(event => `
    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-500 border border-blue-400/30 text-xs font-medium">
      <span>${event}</span>
      <button type="button" onclick="removePartnerEvent('${event.replace(/'/g, "\\'")}')" class="hover:text-blue-600 ml-1">
        ✕
      </button>
    </div>
  `).join("");
}

/* ================= REMOVE EVENT ================= */
window.removePartnerEvent = function(event){
  selectedEvents = selectedEvents.filter(e => e !== event);
  renderEventsList();
  renderSelectedEventsTags();
  updateDropdownText();
  eventsInput.value = selectedEvents.join(", ");
};

/* ================= UPDATE DROPDOWN TEXT ================= */
function updateDropdownText(){
  if(selectedEvents.length === 0){
    eventDropdownText.textContent = "Click to select events...";
    eventDropdownText.classList.add("text-gray-500");
  } else {
    eventDropdownText.textContent = `${selectedEvents.length} event${selectedEvents.length !== 1 ? "s" : ""} selected`;
    eventDropdownText.classList.remove("text-gray-500");
  }
}

/* ================= TOGGLE DROPDOWN ================= */
eventDropdownBtn.addEventListener("click", () => {
  eventDropdown.classList.toggle("hidden");
});

/* ================= CLOSE DROPDOWN ON OUTSIDE CLICK ================= */
document.addEventListener("click", (e) => {
  if(!eventDropdownBtn.contains(e.target) && !eventDropdown.contains(e.target)){
    eventDropdown.classList.add("hidden");
  }
});

/* ================= GITHUB ================= */

async function github(url, method="GET", body=null){
  const res = await fetch(url,{
    method,
    headers:{
      Authorization:`token ${GITHUB_TOKEN}`,
      "Content-Type":"application/json"
    },
    body: body ? JSON.stringify(body) : null
  });

  if(method === "GET" && res.status === 404) return null;

  if(!res.ok){
    let message = `GitHub ${method} failed (${res.status})`;
    try{
      const err = await res.json();
      if(err?.message) message += `: ${err.message}`;
    }catch{}
    throw new Error(message);
  }

  if(res.status === 204) return {};
  return res.json();
}

function toBase64Utf8(value){
  return btoa(unescape(encodeURIComponent(value)));
}

function fromBase64Utf8(value){
  return decodeURIComponent(escape(atob(value)));
}

function uid(){
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now()+"-"+Math.random().toString(36).slice(2);
}

/* ================= RESIZE IMAGE ================= */

function resizeImage(file, w=300, h=150){
  return new Promise(resolve=>{
    const img = new Image();
    const reader = new FileReader();

    reader.onload = e => img.src = e.target.result;

    img.onload = ()=>{
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img,0,0,w,h);
      resolve(canvas.toDataURL("image/png"));
    };

    reader.readAsDataURL(file);
  });
}

/* ================= SAFE IMAGE DELETE ================= */

async function safeDeleteImage(path){
  if(!path) return;

  try{
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
    const data = await github(url);
    if(data?.sha){
      await github(url,"DELETE",{
        message:"Delete partner logo",
        sha:data.sha,
        branch:BRANCH
      });
    }
  }catch{
    console.warn("Image not found / already deleted");
  }
}

/* ================= UPLOAD IMAGE ================= */

async function uploadImage(base64, path){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

  await github(url,"PUT",{
    message:"Upload college partner logo",
    content: base64.split(",")[1],
    branch: BRANCH
  });
}

/* ================= LOAD JSON ================= */

async function loadJSON(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${JSON_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content){
    partners=[];
    renderTable();
    return;
  }

  partners = JSON.parse(fromBase64Utf8(data.content));
  window.jsonSha = data.sha;
  renderTable();
}

/* ================= SAVE JSON ================= */

async function saveJSON(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${JSON_FILE}`;

  await github(url,"PUT",{
    message:"Update college partners",
    content: toBase64Utf8(JSON.stringify(partners,null,2)),
    sha: window.jsonSha,
    branch: BRANCH
  });

  loadJSON();
}

function parseEvents(value){
  return value
    .split(",")
    .map(v => v.trim())
    .filter(Boolean);
}

function buildSocial(){
  const social = {
    linkedin: socialLinkedinInput.value.trim(),
    instagram: socialInstagramInput.value.trim(),
    twitter: socialTwitterInput.value.trim(),
    website: socialWebsiteInput.value.trim()
  };

  return Object.fromEntries(
    Object.entries(social).filter(([, v]) => v)
  );
}

function buildSocialFromRow(row){
  const social = {
    linkedin: row.querySelector("[data-field='social-linkedin']")?.value.trim() || "",
    instagram: row.querySelector("[data-field='social-instagram']")?.value.trim() || "",
    twitter: row.querySelector("[data-field='social-twitter']")?.value.trim() || "",
    website: row.querySelector("[data-field='social-website']")?.value.trim() || ""
  };

  return Object.fromEntries(
    Object.entries(social).filter(([, v]) => v)
  );
}

function renderEventCheckboxes(selected){
  const selectedSet = new Set(selected || []);
  return allEvents.map(event => `
    <label class="flex items-center gap-2 p-2 hover:bg-gray-100 cursor-pointer rounded">
      <input type="checkbox" class="row-event-checkbox" value="${event.title}" 
             ${selectedSet.has(event.title) ? "checked" : ""}>
      <span class="text-xs">${event.title}</span>
    </label>
  `).join("");
}

function updateRowEventText(row){
  const count = row.querySelectorAll(".row-event-checkbox:checked").length;
  const text = row.querySelector("[data-event-btn-text]");
  const countEl = row.querySelector("[data-event-count]");

  if(text){
    text.textContent = count
      ? `${count} event${count !== 1 ? "s" : ""} selected`
      : "Select events";
  }

  if(countEl){
    countEl.textContent = count
      ? "Click to view or change"
      : "No events selected";
  }
}

/* ================= RENDER ================= */

function renderTable(){

  table.innerHTML="";

  if(!partners.length){
    table.innerHTML = `
      <tr>
        <td colspan="6" class="py-6 text-center text-gray-400">
          No partners added yet
        </td>
      </tr>`;
    return;
  }

  partners.forEach((p,i)=>{

    const imgUrl = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${BRANCH}/${p.image}`;

    table.innerHTML += `
      <tr data-partner-row data-index="${i}">
        <td class="p-3 align-top">
          <img src="${imgUrl}" class="w-full max-w-xs h-40 rounded-lg object-contain bg-white p-2 shadow border">
          <input class="mt-2 border p-2 rounded w-full text-xs" data-field="image" value="${p.image}">
          <input type="file" class="mt-2 text-xs w-full" data-image-file accept="image/*">
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="name" value="${p.name}">
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="link" value="${p.link}">
        </td>
        <td class="align-top">
          <div class="relative">
            <button type="button" class="w-full border p-2 rounded text-left bg-white text-xs flex items-center justify-between" data-event-btn>
              <span data-event-btn-text>Loading...</span>
              <span class="text-gray-400">▾</span>
            </button>
            <div class="hidden absolute top-full left-0 right-0 mt-1 bg-white border rounded shadow-lg z-10 max-h-40 overflow-y-auto" data-event-dropdown>
              ${renderEventCheckboxes(p.events || [])}
            </div>
          </div>
          <div class="text-[10px] text-gray-500 mt-1" data-event-count></div>
        </td>
        <td class="align-top">
          <div class="space-y-2">
            <input class="border p-2 rounded w-full text-xs" data-field="social-linkedin" placeholder="LinkedIn" value="${p.social?.linkedin || ""}">
            <input class="border p-2 rounded w-full text-xs" data-field="social-instagram" placeholder="Instagram" value="${p.social?.instagram || ""}">
            <input class="border p-2 rounded w-full text-xs" data-field="social-twitter" placeholder="Twitter" value="${p.social?.twitter || ""}">
            <input class="border p-2 rounded w-full text-xs" data-field="social-website" placeholder="Website" value="${p.social?.website || ""}">
          </div>
        </td>
        <td class="text-right space-x-2 p-3 align-top">
          <button onclick="deletePartner(${i})" class="text-red-600">Delete</button>
        </td>
      </tr>
    `;
  });

  document.querySelectorAll("[data-partner-row]").forEach(row => {
    updateRowEventText(row);
  });
}

table.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-event-btn]");
  if(!btn) return;

  const dropdown = btn.parentElement?.querySelector("[data-event-dropdown]");
  if(dropdown){
    dropdown.classList.toggle("hidden");
  }
});

table.addEventListener("change", (e) => {
  if(!e.target.classList.contains("row-event-checkbox")) return;
  const row = e.target.closest("[data-partner-row]");
  if(row) updateRowEventText(row);
});

document.addEventListener("click", (e) => {
  if(e.target.closest("[data-event-btn]") || e.target.closest("[data-event-dropdown]")) return;
  document.querySelectorAll("[data-event-dropdown]").forEach(dropdown => {
    dropdown.classList.add("hidden");
  });
});

/* ================= EDIT ================= */

window.editPartner = i =>{
  const p = partners[i];

  nameInput.value = p.name;
  linkInput.value = p.link;
  imagePath.value = p.image;
  selectedEvents = p.events || [];
  eventsInput.value = selectedEvents.join(", ");
  renderEventsList();
  renderSelectedEventsTags();
  updateDropdownText();

  socialLinkedinInput.value = p.social?.linkedin || "";
  socialInstagramInput.value = p.social?.instagram || "";
  socialTwitterInput.value = p.social?.twitter || "";
  socialWebsiteInput.value = p.social?.website || "";

  const imgUrl = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${BRANCH}/${p.image}`;
  preview.src = imgUrl;
  preview.classList.remove("hidden");

  editIndex = i;
};

/* ================= DELETE ================= */

window.deletePartner = async i =>{

  if(!confirm("Delete partner & logo?")) return;

  await safeDeleteImage(partners[i].image);
  partners.splice(i,1);
  await saveJSON();
};

/* ================= UPLOAD HANDLER ================= */

async function handleUpload(file){

  const objectUrl = URL.createObjectURL(file);
  preview.src = objectUrl;
  preview.classList.remove("hidden");
  preview.onload = ()=> URL.revokeObjectURL(objectUrl);

  if(editIndex !== null) oldImagePath = imagePath.value;

  const resized = await resizeImage(file);
  const path = `images/partners/${uid()}-${file.name.replace(/\s+/g,"-")}`;
  imagePath.value = path;

  await uploadImage(resized, path);

  if(oldImagePath){
    await safeDeleteImage(oldImagePath);
    oldImagePath = null;
  }
}

/* ================= DRAG & DROP ================= */

dropZone.onclick = ()=> imageFile.click();

dropZone.ondragover = e=>{
  e.preventDefault();
  dropZone.classList.add("bg-gray-100");
};

dropZone.ondragleave = ()=> dropZone.classList.remove("bg-gray-100");

dropZone.ondrop = e=>{
  e.preventDefault();
  dropZone.classList.remove("bg-gray-100");
  if(e.dataTransfer.files.length){
    handleUpload(e.dataTransfer.files[0]);
  }
};

imageFile.onchange = ()=>{
  if(imageFile.files.length){
    handleUpload(imageFile.files[0]);
  }
};

/* ================= SUBMIT ================= */

form.onsubmit = async e=>{
  e.preventDefault();

  if(!nameInput.value.trim()) return alert("Enter partner name");
  if(!linkInput.value.trim()) return alert("Enter partner link");
  if(!imagePath.value) return alert("Upload logo");

  eventsInput.value = selectedEvents.join(", ");

  const obj = {
    name: nameInput.value.trim(),
    link: linkInput.value.trim(),
    image: imagePath.value,
    events: parseEvents(eventsInput.value),
    social: buildSocial()
  };

  editIndex === null
    ? partners.push(obj)
    : partners[editIndex] = obj;

  editIndex = null;
  await saveJSON();

  form.reset();
  imagePath.value="";
  eventsInput.value = "";
  socialLinkedinInput.value = "";
  socialInstagramInput.value = "";
  socialTwitterInput.value = "";
  socialWebsiteInput.value = "";
  selectedEvents = [];
  renderEventsList();
  renderSelectedEventsTags();
  updateDropdownText();
  preview.classList.add("hidden");
};

/* ================= INIT ================= */

saveAllBtn.addEventListener("click", async () => {
  if(!confirm("Save all partner changes?")) return;

  const rows = Array.from(document.querySelectorAll("[data-partner-row]"));
  const updated = [];
  const uploads = [];

  rows.forEach((row, idx) => {
    const name = row.querySelector("[data-field='name']")?.value.trim() || "";
    const link = row.querySelector("[data-field='link']")?.value.trim() || "";
    const imageInput = row.querySelector("[data-field='image']");
    const fileInput = row.querySelector("[data-image-file]");
    const selected = Array.from(row.querySelectorAll(".row-event-checkbox:checked"))
      .map(cb => cb.value);

    let imagePathValue = imageInput?.value.trim() || "";
    const file = fileInput?.files?.[0];

    if(file){
      const safeName = file.name.replace(/\s+/g, "-");
      imagePathValue = `images/partners/${Date.now()}-${idx}-${safeName}`;
      uploads.push({
        file,
        path: imagePathValue,
        oldPath: partners[idx]?.image
      });
    }

    updated.push({
      name,
      link,
      image: imagePathValue,
      events: selected,
      social: buildSocialFromRow(row)
    });
  });

  for(const task of uploads){
    const resized = await resizeImage(task.file);
    await uploadImage(resized, task.path);

    if(task.oldPath && task.oldPath !== task.path){
      await safeDeleteImage(task.oldPath);
    }
  }

  partners = updated;
  await saveJSON();
});

async function init(){
  await loadEvents();
  await loadJSON();
}

init();
