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

const form = document.getElementById("speakerForm");
const table = document.getElementById("speakerTable");

const nameInput = document.getElementById("name");
const roleInput = document.getElementById("role");
const companyInput = document.getElementById("company");
const bioInput = document.getElementById("bio");
const linkedinInput = document.getElementById("linkedin");
const spokeAtInput = document.getElementById("spokeAt");
const featuredBox = document.getElementById("featured");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const saveAllBtn = document.getElementById("saveAllSpeakers");

const typeBoxes = document.querySelectorAll(".typeBox");

// Event selector elements
const eventDropdownBtn = document.getElementById("eventDropdownBtn");
const eventDropdown = document.getElementById("eventDropdown");
const eventsList = document.getElementById("eventsList");
const eventDropdownText = document.getElementById("eventDropdownText");
const selectedEventsContainer = document.getElementById("selectedEventsContainer");

let speakerData = [];
let editIndex = null;
let selectedImageFile = null;
let selectedEvents = [];
let allEvents = [];

const SPEAKER_FILE = "data/speakers.json";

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
  
  // Add event listeners to checkboxes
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
  spokeAtInput.value = selectedEvents.join(", ");
}

/* ================= RENDER SELECTED EVENTS AS TAGS ================= */
function renderSelectedEventsTags(){
  selectedEventsContainer.innerHTML = selectedEvents.map(event => `
    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-400 border border-blue-400/30 text-xs font-medium">
      <span>${event}</span>
      <button type="button" onclick="removeEvent('${event.replace(/'/g, "\\'")}')" class="hover:text-blue-300 ml-1">
        ✕
      </button>
    </div>
  `).join("");
}

/* ================= REMOVE EVENT ================= */
window.removeEvent = function(event){
  selectedEvents = selectedEvents.filter(e => e !== event);
  renderEventsList();
  renderSelectedEventsTags();
  updateDropdownText();
  spokeAtInput.value = selectedEvents.join(", ");
};

/* ================= UPDATE DROPDOWN TEXT ================= */
function updateDropdownText(){
  if(selectedEvents.length === 0){
    eventDropdownText.textContent = "Click to select events...";
    eventDropdownText.classList.add("text-gray-500");
  } else {
    eventDropdownText.textContent = `${selectedEvents.length} event${selectedEvents.length !== 1 ? 's' : ''} selected`;
    eventDropdownText.classList.remove("text-gray-500");
  }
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

function renderTypeCheckboxes(selected){
  const selectedSet = new Set(selected || []);
  const types = ["speaker", "mentor"];
  return types.map(type => `
    <label class="flex items-center gap-2 p-2 hover:bg-gray-100 cursor-pointer rounded">
      <input type="checkbox" class="row-type-checkbox" value="${type}" 
             ${selectedSet.has(type) ? "checked" : ""}>
      <span class="text-xs">${type}</span>
    </label>
  `).join("");
}

function updateRowEventText(row){
  const count = row.querySelectorAll(".row-event-checkbox:checked").length;
  const text = row.querySelector("[data-event-btn-text]");

  if(text){
    text.textContent = count
      ? `${count} event${count !== 1 ? "s" : ""} selected`
      : "Select events";
  }
}

function updateRowTypeText(row){
  const count = row.querySelectorAll(".row-type-checkbox:checked").length;
  const text = row.querySelector("[data-type-btn-text]");

  if(text){
    text.textContent = count
      ? `${count} type${count !== 1 ? "s" : ""} selected`
      : "Select type";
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

async function loadSpeakers(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPEAKER_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data.content){
    speakerData=[];
    renderSpeakers();
    return;
  }

  speakerData = JSON.parse(fromBase64Utf8(data.content));
  window.speakerSha = data.sha;

  renderSpeakers();
}

/* ================= Save ================= */

async function saveSpeakers(){

  const content = toBase64Utf8(JSON.stringify(speakerData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPEAKER_FILE}`;

  await github(url,"PUT",{
    message:"Update speakers",
    content,
    sha: window.speakerSha,
    branch: BRANCH
  });

  await loadSpeakers();
}

/* ================= Image Preview Only ================= */

imageFile.addEventListener("change", ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  selectedImageFile = file;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/speakers/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");
});

/* ================= Upload Image ================= */

async function uploadImage(){

  if(!selectedImageFile) return;

  const base64 = await toBase64(selectedImageFile);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload speaker image",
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
    message:"Delete old speaker image",
    sha: imgData.sha,
    branch: BRANCH
  });
}

/* ================= Submit ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  try {
    const types = [...typeBoxes]
      .filter(b=>b.checked)
      .map(b=>b.value);

    if(!types.length){
      alert("❌ Select Speaker or Mentor");
      return;
    }

    if(!imagePath.value){
      alert("❌ Please upload a speaker image");
      return;
    }

    if(!nameInput.value || !roleInput.value){
      alert("❌ Name and Role are required");
      return;
    }

    const item = {
      name: nameInput.value,
      role: roleInput.value,
      company: companyInput.value || "",
      bio: bioInput.value || "",
      type: types,
      linkedin: linkedinInput.value,
      spokeAt: selectedEvents.length > 0 ? selectedEvents : [],
      image: imagePath.value,
      featured: featuredBox.checked
    };

    // 🔥 Editing
    if(editIndex !== null){

      const oldImage = speakerData[editIndex].image;

      if(oldImage !== item.image && selectedImageFile){
        await deleteImage(oldImage);
      }

      if(selectedImageFile){
        await uploadImage();
      }

      speakerData[editIndex] = item;
      editIndex = null;

    } 
    // ➕ New speaker
    else {

      if(selectedImageFile){
        await uploadImage();
      }

      speakerData.unshift(item);
    }

    await saveSpeakers();

    form.reset();
    selectedEvents = [];
    selectedImageFile = null;
    imagePath.value = "";
    imageFile.value = "";
    renderEventsList();
    renderSelectedEventsTags();
    updateDropdownText();
    preview.classList.add("hidden");
    editIndex = null;
    alert("✅ Speaker saved successfully!");
  } catch(error){
    console.error("Error saving speaker:", error);
    alert("❌ Error saving speaker: " + error.message);
  }
});

/* ================= Render ================= */

function renderSpeakers(){

  table.innerHTML="";

  if(!speakerData.length){
    table.innerHTML=`
      <tr>
        <td colspan="10" class="py-4 text-center text-gray-400">
          No speakers added yet
        </td>
      </tr>`;
    return;
  }

  speakerData.forEach((s,i)=>{
    table.innerHTML+=`
      <tr data-speaker-row data-index="${i}">
        <td class="p-3 align-top">
          <img src="../${s.image}" class="w-16 h-16 rounded-full object-contain bg-white p-1 border border-gray-100">
          <input class="mt-2 border p-2 rounded w-full text-xs" data-field="image" value="${s.image}">
          <input type="file" class="mt-2 text-xs w-full" data-image-file accept="image/*">
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="name" value="${s.name}">
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="role" value="${s.role}">
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="company" value="${s.company || ""}">
        </td>
        <td class="align-top">
          <textarea class="border p-2 rounded w-full text-xs" rows="3" data-field="bio">${s.bio || ""}</textarea>
        </td>
        <td class="align-top">
          <div class="relative">
            <button type="button" class="w-full border p-2 rounded text-left bg-white text-xs flex items-center justify-between" data-type-btn>
              <span data-type-btn-text>Loading...</span>
              <span class="text-gray-400">▾</span>
            </button>
            <div class="hidden absolute top-full left-0 right-0 mt-1 bg-white border rounded shadow-lg z-10 max-h-40 overflow-y-auto" data-type-dropdown>
              ${renderTypeCheckboxes(s.type || [])}
            </div>
          </div>
        </td>
        <td class="align-top">
          <div class="relative">
            <button type="button" class="w-full border p-2 rounded text-left bg-white text-xs flex items-center justify-between" data-event-btn>
              <span data-event-btn-text>Loading...</span>
              <span class="text-gray-400">▾</span>
            </button>
            <div class="hidden absolute top-full left-0 right-0 mt-1 bg-white border rounded shadow-lg z-10 max-h-40 overflow-y-auto" data-event-dropdown>
              ${renderEventCheckboxes(s.spokeAt || [])}
            </div>
          </div>
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="linkedin" value="${s.linkedin || ""}">
        </td>
        <td class="align-top">
          <select class="border p-2 rounded w-full text-xs" data-field="featured">
            <option value="yes" ${s.featured ? "selected" : ""}>Yes</option>
            <option value="no" ${!s.featured ? "selected" : ""}>No</option>
          </select>
        </td>
        <td class="space-x-2 align-top">
          <button onclick="deleteSpeaker(${i})" class="text-red-400">Delete</button>
        </td>
      </tr>
    `;
  });

  document.querySelectorAll("[data-speaker-row]").forEach(row => {
    updateRowTypeText(row);
    updateRowEventText(row);
  });
}

table.addEventListener("click", (e) => {
  const eventBtn = e.target.closest("[data-event-btn]");
  const typeBtn = e.target.closest("[data-type-btn]");

  if(eventBtn){
    const dropdown = eventBtn.parentElement?.querySelector("[data-event-dropdown]");
    if(dropdown){
      dropdown.classList.toggle("hidden");
    }
  }

  if(typeBtn){
    const dropdown = typeBtn.parentElement?.querySelector("[data-type-dropdown]");
    if(dropdown){
      dropdown.classList.toggle("hidden");
    }
  }
});

table.addEventListener("change", (e) => {
  if(e.target.classList.contains("row-event-checkbox")){
    const row = e.target.closest("[data-speaker-row]");
    if(row) updateRowEventText(row);
  }

  if(e.target.classList.contains("row-type-checkbox")){
    const row = e.target.closest("[data-speaker-row]");
    if(row) updateRowTypeText(row);
  }
});

document.addEventListener("click", (e) => {
  if(e.target.closest("[data-event-btn]") || e.target.closest("[data-event-dropdown]") ||
     e.target.closest("[data-type-btn]") || e.target.closest("[data-type-dropdown]")){
    return;
  }

  document.querySelectorAll("[data-event-dropdown]").forEach(dropdown => {
    dropdown.classList.add("hidden");
  });

  document.querySelectorAll("[data-type-dropdown]").forEach(dropdown => {
    dropdown.classList.add("hidden");
  });
});

/* ================= Edit ================= */

window.editSpeaker = i =>{

  const s = speakerData[i];

  nameInput.value = s.name;
  roleInput.value = s.role;
  companyInput.value = s.company || "";
  bioInput.value = s.bio || "";
  linkedinInput.value = s.linkedin;
  
  // Load selected events
  selectedEvents = (s.spokeAt && Array.isArray(s.spokeAt)) ? s.spokeAt : [];
  renderEventsList();
  renderSelectedEventsTags();
  updateDropdownText();
  spokeAtInput.value = selectedEvents.join(", ");
  
  imagePath.value = s.image;
  featuredBox.checked = s.featured;

  typeBoxes.forEach(b=>{
    b.checked = s.type.includes(b.value);
  });

  preview.src = "../"+s.image;
  preview.classList.remove("hidden");
  selectedImageFile = null;

  editIndex=i;
  window.scrollTo({top:0,behavior:"smooth"});
};

/* ================= Delete ================= */

window.deleteSpeaker = async i=>{

  if(!confirm("🗑️ Delete this speaker permanently?")) return;

  try {
    const img = speakerData[i].image;

    await deleteImage(img);

    speakerData.splice(i,1);
    await saveSpeakers();
    alert("✅ Speaker deleted successfully!");
  } catch(e){
    console.error("Error deleting speaker:", e);
    alert("❌ Error deleting speaker");
  }
};

/* ================= Init ================= */

saveAllBtn.addEventListener("click", async () => {
  if(!confirm("Save all speaker changes?")) return;

  const rows = Array.from(document.querySelectorAll("[data-speaker-row]"));
  const updated = [];
  const uploads = [];

  rows.forEach((row, idx) => {
    const name = row.querySelector("[data-field='name']")?.value.trim() || "";
    const role = row.querySelector("[data-field='role']")?.value.trim() || "";
    const company = row.querySelector("[data-field='company']")?.value.trim() || "";
    const bio = row.querySelector("[data-field='bio']")?.value.trim() || "";
    const linkedin = row.querySelector("[data-field='linkedin']")?.value.trim() || "";
    const imageInput = row.querySelector("[data-field='image']");
    const fileInput = row.querySelector("[data-image-file]");
    const featuredSelect = row.querySelector("[data-field='featured']");

    const selectedEvents = Array.from(row.querySelectorAll(".row-event-checkbox:checked"))
      .map(cb => cb.value);

    const selectedTypes = Array.from(row.querySelectorAll(".row-type-checkbox:checked"))
      .map(cb => cb.value);

    let imagePathValue = imageInput?.value.trim() || speakerData[idx]?.image || "";
    const file = fileInput?.files?.[0];

    if(file){
      const safeName = file.name.replace(/\s+/g, "-");
      imagePathValue = `images/speakers/${Date.now()}-${idx}-${safeName}`;
      uploads.push({
        file,
        path: imagePathValue,
        oldPath: speakerData[idx]?.image
      });
    }

    updated.push({
      name,
      role,
      company,
      bio,
      linkedin,
      type: selectedTypes.length ? selectedTypes : (speakerData[idx]?.type || []),
      spokeAt: selectedEvents,
      image: imagePathValue,
      featured: featuredSelect?.value === "yes"
    });
  });

  for(const task of uploads){
    const base64 = await toBase64(task.file);
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${task.path}`;

    await github(url,"PUT",{
      message:"Upload speaker image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    if(task.oldPath && task.oldPath !== task.path){
      await deleteImage(task.oldPath);
    }
  }

  speakerData = updated;
  await saveSpeakers();
});

async function init(){
  await loadEvents();
  await loadSpeakers();
}

init();

/* ================= Clear Form Button ================= */
document.getElementById("clearForm").addEventListener("click", () => {
  form.reset();
  selectedEvents = [];
  selectedImageFile = null;
  imagePath.value = "";
  imageFile.value = "";
  renderEventsList();
  renderSelectedEventsTags();
  updateDropdownText();
  preview.classList.add("hidden");
  editIndex = null;
  window.scrollTo({top: 0, behavior: "smooth"});
});
