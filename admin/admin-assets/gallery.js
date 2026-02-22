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

const form = document.getElementById("galleryForm");
const table = document.getElementById("galleryTable");

const imageFile = document.getElementById("imageFile");
const previewBox = document.getElementById("previewBox");
const eventSelect = document.getElementById("eventSelect");
const typeSelect = document.getElementById("typeSelect");
const dropZone = document.getElementById("dropZone");
const saveAllBtn = document.getElementById("saveAllGallery");

let galleryData = [];
let eventsData = [];
let selectedFiles = [];
let uploading = false;

const GALLERY_FILE = "data/gallery.json";
const EVENTS_FILE = "data/events.json";
const TYPE_OPTIONS = ["Workshop", "Meetup", "Hands-on", "Webinar", "Hackathon"];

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

function toBase64(file){
  return new Promise(resolve=>{
    const reader = new FileReader();
    reader.onload = ()=> resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function uid(){
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now()+"-"+Math.random().toString(36).slice(2);
}

/* ================= LOAD EVENTS ================= */

async function loadEvents(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}?ref=${BRANCH}`;
  const data = await github(url);
  if(!data.content) return;

  eventsData = JSON.parse(fromBase64Utf8(data.content))
    .filter(e=>e.status==="published");

  eventSelect.innerHTML = `<option value="">Select Event</option>`;

  eventsData.forEach(e=>{
    const opt = document.createElement("option");
    opt.value = e.title;
    opt.textContent = e.title;
    eventSelect.appendChild(opt);
  });
}

function renderEventOptions(selected){
  const selectedSet = new Set([selected].filter(Boolean));
  const options = eventsData.map(event => `
    <option value="${event.title}" ${selectedSet.has(event.title) ? "selected" : ""}>
      ${event.title}
    </option>
  `);

  if(selected && !eventsData.find(e => e.title === selected)){
    options.unshift(`<option value="${selected}" selected>${selected}</option>`);
  }

  return options.join("");
}

function renderTypeOptions(selected){
  const selectedValue = selected || "";
  const options = TYPE_OPTIONS.map(type => `
    <option value="${type}" ${type === selectedValue ? "selected" : ""}>${type}</option>
  `).join("");

  return `<option value="">Select Type (optional)</option>${options}`;
}

/* ================= LOAD GALLERY ================= */

async function loadGallery(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${GALLERY_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content){
    galleryData = [];
    renderGallery();
    return;
  }

  galleryData = JSON.parse(fromBase64Utf8(data.content));
  window.gallerySha = data.sha;

  renderGallery();
}

/* ================= SAVE JSON ================= */

async function saveGallery(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${GALLERY_FILE}`;

  await github(url,"PUT",{
    message:"Update gallery",
    content: toBase64Utf8(JSON.stringify(galleryData,null,2)),
    sha: window.gallerySha,
    branch: BRANCH
  });

  await loadGallery();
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
    handlePreview(e.dataTransfer.files);
  }
};

imageFile.onchange = ()=>{
  if(imageFile.files.length){
    handlePreview(imageFile.files);
  }
};

eventSelect.onchange = ()=>{
  selectedFiles = [];
  previewBox.innerHTML = "";
  const ev = eventsData.find(x=>x.title===eventSelect.value);
  if(typeSelect){
    typeSelect.value = ev?.type || "";
  }
};

/* ================= PREVIEW ================= */

function handlePreview(files){

  if(!eventSelect.value){
    alert("Please select event first");
    return;
  }

  selectedFiles = [...files];
  previewBox.innerHTML = "";

  for(const file of files){
    const img = document.createElement("img");
    const url = URL.createObjectURL(file);
    img.src = url;
    img.className = "w-full h-28 object-cover rounded-lg shadow";

    img.onload = ()=> URL.revokeObjectURL(url);

    previewBox.appendChild(img);
  }
}

/* ================= SUBMIT ================= */

form.addEventListener("submit", async e=>{
  e.preventDefault();
  if(uploading) return;

  if(!selectedFiles.length){
    alert("Select images first");
    return;
  }

  uploading = true;

  const ev = eventsData.find(x=>x.title===eventSelect.value);
  const selectedType = typeSelect?.value || ev?.type || "";

  for(const file of selectedFiles){

    const name = uid()+"-"+file.name.replace(/\s+/g,"-");
    const path = `images/gallery/${name}`;

    const base64 = await toBase64(file);
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

    await github(url,"PUT",{
      message:"Upload gallery image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    galleryData.unshift({
      image: path,
      event: eventSelect.value,
      type: selectedType,
      year: ev?.year || "",
      featured: false
    });
  }

  await saveGallery();

  selectedFiles = [];
  previewBox.innerHTML = "";
  form.reset();
  uploading = false;
});

/* ================= RENDER ================= */

function renderGallery(){

  table.innerHTML = "";

  if(!galleryData.length){
    table.innerHTML = `
      <tr>
        <td colspan="6" class="py-6 text-gray-400 text-center">
          No images added yet
        </td>
      </tr>`;
    return;
  }

  galleryData.forEach((g,i)=>{
    table.innerHTML += `
      <tr data-gallery-row data-index="${i}">
        <td class="p-3 align-top">
          <img src="/${g.image}" class="w-full max-w-xs h-40 rounded-lg object-cover shadow">
          <input class="mt-2 border p-2 rounded w-full text-xs" data-field="image" value="${g.image}">
          <input type="file" class="mt-2 text-xs w-full" data-image-file accept="image/*">
        </td>
        <td class="align-top">
          <select class="border p-2 rounded w-full text-xs" data-field="event">
            <option value="">Select Event</option>
            ${renderEventOptions(g.event)}
          </select>
        </td>
        <td class="align-top">
          <select class="border p-2 rounded w-full text-xs" data-field="type">
            ${renderTypeOptions(g.type)}
          </select>
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="year" value="${g.year || ""}">
        </td>
        <td class="align-top">
          <select class="border p-2 rounded w-full text-xs" data-field="featured">
            <option value="yes" ${g.featured ? "selected" : ""}>Yes</option>
            <option value="no" ${!g.featured ? "selected" : ""}>No</option>
          </select>
        </td>
        <td class="align-top">
          <button onclick="deleteImage(${i})" class="text-red-500">Delete</button>
        </td>
      </tr>
    `;
  });
}

/* ================= ACTIONS ================= */

window.toggleFeatured = async i=>{
  galleryData[i].featured = !galleryData[i].featured;
  await saveGallery();
};

window.deleteImage = async i=>{

  if(!confirm("Delete image permanently?")) return;

  const imgPath = galleryData[i].image;

  try{
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imgPath}`;
    const data = await github(url);

    if(data?.sha){
      await github(url,"DELETE",{
        message:"Delete gallery image",
        sha:data.sha,
        branch:BRANCH
      });
    }
  }catch{
    console.warn("Image already deleted");
  }

  galleryData.splice(i,1);
  await saveGallery();
};

/* ================= INIT ================= */

saveAllBtn.addEventListener("click", async () => {
  if(!confirm("Save all gallery changes?")) return;

  const rows = Array.from(document.querySelectorAll("[data-gallery-row]"));
  const updated = [];
  const uploads = [];

  rows.forEach((row, idx) => {
    const eventValue = row.querySelector("[data-field='event']")?.value || "";
    const typeValue = row.querySelector("[data-field='type']")?.value || "";
    const yearValue = row.querySelector("[data-field='year']")?.value.trim() || "";
    const featuredValue = row.querySelector("[data-field='featured']")?.value === "yes";

    const imageInput = row.querySelector("[data-field='image']");
    const fileInput = row.querySelector("[data-image-file]");

    let imagePathValue = imageInput?.value.trim() || galleryData[idx]?.image || "";
    const file = fileInput?.files?.[0];

    if(file){
      const safeName = file.name.replace(/\s+/g, "-");
      imagePathValue = `images/gallery/${uid()}-${safeName}`;
      uploads.push({
        file,
        path: imagePathValue,
        oldPath: galleryData[idx]?.image
      });
    }

    const eventData = eventsData.find(x => x.title === eventValue);
    updated.push({
      image: imagePathValue,
      event: eventValue,
      type: typeValue || eventData?.type || "",
      year: yearValue || eventData?.year || "",
      featured: featuredValue
    });
  });

  for(const task of uploads){
    const base64 = await toBase64(task.file);
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${task.path}`;
    await github(url,"PUT",{
      message:"Upload gallery image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    if(task.oldPath && task.oldPath !== task.path){
      try{
        const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${task.oldPath}`;
        const data = await github(url);
        if(data?.sha){
          await github(url,"DELETE",{
            message:"Delete gallery image",
            sha:data.sha,
            branch:BRANCH
          });
        }
      }catch{
        console.warn("Image already deleted");
      }
    }
  }

  galleryData = updated;
  await saveGallery();
});

async function init(){
  await loadEvents();
  await loadGallery();
}

init();
