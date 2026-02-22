import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";


// 🔐 FIREBASE AUTH PROTECTION

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
  getAuth, 
  onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";


// ✅ SAME CONFIG YOU USED IN firebase.js
const firebaseConfig = {
  apiKey: "AIzaSyCM0zPMHk_0Zoe5lgsF0Qvblv6PYkv8Rp8",
  authDomain: "mfugh-admin.firebaseapp.com",
  projectId: "mfugh-admin",
  storageBucket: "mfugh-admin.firebasestorage.app",
  messagingSenderId: "152654681292",
  appId: "1:152654681292:web:45fb55896c70a2d8931e69"
};


// 🔥 Init Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);


// 🔒 Protect page
onAuthStateChanged(auth, user => {
  if (!user) {
    window.location.href = "login.html";
  }
});

const form = document.getElementById("sponsorForm");
const table = document.getElementById("sponsorTable");

const nameInput = document.getElementById("name");
const linkInput = document.getElementById("link");
const eventsInput = document.getElementById("events");
const socialLinkedinInput = document.getElementById("socialLinkedin");
const socialInstagramInput = document.getElementById("socialInstagram");
const socialTwitterInput = document.getElementById("socialTwitter");
const socialWebsiteInput = document.getElementById("socialWebsite");
const saveAllBtn = document.getElementById("saveAllSponsors");

// Event selector elements
const eventDropdownBtn = document.getElementById("eventDropdownBtn");
const eventDropdown = document.getElementById("eventDropdown");
const eventsList = document.getElementById("eventsList");
const eventDropdownText = document.getElementById("eventDropdownText");
const selectedEventsContainer = document.getElementById("selectedEventsContainer");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

let sponsorData = [];
let editIndex = null;
let selectedImageFile = null;
let selectedEvents = [];
let allEvents = [];

const SPONSOR_FILE = "data/sponsors.json";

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
      <button type="button" onclick="removeSponsorEvent('${event.replace(/'/g, "\\'")}')" class="hover:text-blue-600 ml-1">
        ✕
      </button>
    </div>
  `).join("");
}

/* ================= REMOVE EVENT ================= */
window.removeSponsorEvent = function(event){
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

/* ================= GitHub Helper ================= */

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

/* ================= Base64 ================= */

function toBase64(file){
  return new Promise(resolve=>{
    const reader = new FileReader();
    reader.onload = ()=> resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

/* ================= Load ================= */

async function loadSponsors(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPONSOR_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data.content){
    sponsorData=[];
    renderSponsors();
    return;
  }

  sponsorData = JSON.parse(fromBase64Utf8(data.content));
  window.sponsorSha = data.sha;

  renderSponsors();
}

/* ================= Save ================= */

async function saveSponsors(){

  const content = toBase64Utf8(JSON.stringify(sponsorData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPONSOR_FILE}`;

  await github(url,"PUT",{
    message:"Update sponsors",
    content,
    sha: window.sponsorSha,
    branch: BRANCH
  });

  await loadSponsors();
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

/* ================= Preview Only ================= */

imageFile.addEventListener("change", ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  selectedImageFile = file;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/sponsors/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");
});

/* ================= Upload Image ================= */

async function uploadImage(){

  if(!selectedImageFile) return;

  const base64 = await toBase64(selectedImageFile);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload sponsor logo",
    content: base64.split(",")[1],
    branch: BRANCH
  });

  selectedImageFile = null;
}

/* ================= Delete Old Image ================= */

async function deleteImage(path){

  const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
  const imgData = await github(imgURL);

  if(!imgData?.sha) return;

  await github(imgURL,"DELETE",{
    message:"Delete old sponsor image",
    sha: imgData.sha,
    branch: BRANCH
  });
}

/* ================= Submit ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  eventsInput.value = selectedEvents.join(", ");

  const sponsor = {
    name: nameInput.value,
    link: linkInput.value,
    image: imagePath.value,
    events: parseEvents(eventsInput.value),
    social: buildSocial()
  };

  // ✏ Edit
  if(editIndex !== null){

    const oldImage = sponsorData[editIndex].image;

    if(oldImage !== sponsor.image && selectedImageFile){
      await deleteImage(oldImage);
    }

    if(selectedImageFile){
      await uploadImage();
    }

    sponsorData[editIndex] = sponsor;
    editIndex = null;

  } 
  // ➕ New sponsor
  else {

    if(selectedImageFile){
      await uploadImage();
    }

    sponsorData.unshift(sponsor);
  }

  await saveSponsors();

  form.reset();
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
});

/* ================= Render ================= */

function renderSponsors(){

  table.innerHTML="";

  if(!sponsorData.length){
    table.innerHTML=`
      <tr>
        <td colspan="6" class="py-6 text-gray-400 text-center">
          No sponsors added yet
        </td>
      </tr>`;
    return;
  }

  sponsorData.forEach((s,i)=>{

    table.innerHTML+=`
      <tr data-sponsor-row data-index="${i}">
        <td class="p-3 align-top">
          <img src="../${s.image}" 
               class="w-full max-w-xs h-40 rounded-lg object-contain bg-white p-2 shadow border">
          <input class="mt-2 border p-2 rounded w-full text-xs" data-field="image" value="${s.image}">
          <input type="file" class="mt-2 text-xs w-full" data-image-file accept="image/*">
        </td>

        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="name" value="${s.name}">
        </td>

        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="link" value="${s.link}">
        </td>

        <td class="align-top">
          <div class="relative">
            <button type="button" class="w-full border p-2 rounded text-left bg-white text-xs flex items-center justify-between" data-event-btn>
              <span data-event-btn-text>Loading...</span>
              <span class="text-gray-400">▾</span>
            </button>
            <div class="hidden absolute top-full left-0 right-0 mt-1 bg-white border rounded shadow-lg z-10 max-h-40 overflow-y-auto" data-event-dropdown>
              ${renderEventCheckboxes(s.events || [])}
            </div>
          </div>
          <div class="text-[10px] text-gray-500 mt-1" data-event-count></div>
        </td>

        <td class="align-top">
          <div class="space-y-1">
            <input class="border p-1 rounded w-full text-[10px] leading-tight" data-field="social-linkedin" placeholder="LinkedIn" value="${s.social?.linkedin || ""}">
            <input class="border p-1 rounded w-full text-[10px] leading-tight" data-field="social-instagram" placeholder="Instagram" value="${s.social?.instagram || ""}">
            <input class="border p-1 rounded w-full text-[10px] leading-tight" data-field="social-twitter" placeholder="Twitter" value="${s.social?.twitter || ""}">
            <input class="border p-1 rounded w-full text-[10px] leading-tight" data-field="social-website" placeholder="Website" value="${s.social?.website || ""}">
          </div>
        </td>

        <td class="text-right space-x-3 p-3 align-top">
          <button onclick="deleteSponsor(${i})" class="text-red-600">Delete</button>
        </td>
      </tr>
    `;
  });

  document.querySelectorAll("[data-sponsor-row]").forEach(row => {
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
  const row = e.target.closest("[data-sponsor-row]");
  if(row) updateRowEventText(row);
});

document.addEventListener("click", (e) => {
  if(e.target.closest("[data-event-btn]") || e.target.closest("[data-event-dropdown]")) return;
  document.querySelectorAll("[data-event-dropdown]").forEach(dropdown => {
    dropdown.classList.add("hidden");
  });
});

/* ================= Edit ================= */

window.editSponsor = i =>{

  const s = sponsorData[i];

  nameInput.value = s.name;
  linkInput.value = s.link;
  imagePath.value = s.image;
  selectedEvents = s.events || [];
  eventsInput.value = selectedEvents.join(", ");
  renderEventsList();
  renderSelectedEventsTags();
  updateDropdownText();

  socialLinkedinInput.value = s.social?.linkedin || "";
  socialInstagramInput.value = s.social?.instagram || "";
  socialTwitterInput.value = s.social?.twitter || "";
  socialWebsiteInput.value = s.social?.website || "";

  preview.src = "../" + s.image;
  preview.classList.remove("hidden");

  editIndex=i;
  window.scrollTo({top:0,behavior:"smooth"});
};

/* ================= Delete ================= */

window.deleteSponsor = async i =>{

  if(!confirm("Delete sponsor?")) return;

  const img = sponsorData[i].image;

  await deleteImage(img);

  sponsorData.splice(i,1);
  await saveSponsors();
};

/* ================= Init ================= */

saveAllBtn.addEventListener("click", async () => {
  if(!confirm("Save all sponsor changes?")) return;

  const rows = Array.from(document.querySelectorAll("[data-sponsor-row]"));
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
      imagePathValue = `images/sponsors/${Date.now()}-${idx}-${safeName}`;
      uploads.push({
        file,
        path: imagePathValue,
        oldPath: sponsorData[idx]?.image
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
    const base64 = await toBase64(task.file);
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${task.path}`;

    await github(url,"PUT",{
      message:"Upload sponsor logo",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    if(task.oldPath && task.oldPath !== task.path){
      await deleteImage(task.oldPath);
    }
  }

  sponsorData = updated;
  await saveSponsors();
});

async function init(){
  await loadEvents();
  await loadSponsors();
}

init();
