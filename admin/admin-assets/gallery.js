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

const form = document.getElementById("galleryForm");
const table = document.getElementById("galleryTable");

const imageFile = document.getElementById("imageFile");
const previewBox = document.getElementById("previewBox");
const eventSelect = document.getElementById("eventSelect");
const dropZone = document.getElementById("dropZone");

let galleryData = [];
let eventsData = [];
let selectedFiles = [];

const GALLERY_FILE = "data/gallery.json";
const EVENTS_FILE = "data/events.json";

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
  return res.json();
}

function toBase64(file){
  return new Promise(resolve=>{
    const reader = new FileReader();
    reader.onload = ()=> resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

/* ================= LOAD EVENTS ================= */

async function loadEvents(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content) return;

  eventsData = JSON.parse(atob(data.content));

  eventSelect.innerHTML = `<option value="">Select Event</option>`;

  eventsData.forEach(e=>{
    const opt = document.createElement("option");
    opt.value = e.title;
    opt.textContent = e.title;
    eventSelect.appendChild(opt);
  });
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

  galleryData = JSON.parse(atob(data.content));
  window.gallerySha = data.sha;

  renderGallery();
}

/* ================= SAVE JSON ================= */

async function saveGallery(){

  const content = btoa(JSON.stringify(galleryData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${GALLERY_FILE}`;

  await github(url,"PUT",{
    message:"Update gallery",
    content,
    sha: window.gallerySha,
    branch: BRANCH
  });

  await loadGallery();
}

/* ================= DRAG & DROP ================= */

dropZone.addEventListener("click", ()=> imageFile.click());

dropZone.addEventListener("dragover", e=>{
  e.preventDefault();
  dropZone.classList.add("bg-gray-100");
});

dropZone.addEventListener("dragleave", ()=>{
  dropZone.classList.remove("bg-gray-100");
});

dropZone.addEventListener("drop", e=>{
  e.preventDefault();
  dropZone.classList.remove("bg-gray-100");

  if(e.dataTransfer.files.length){
    handlePreview(e.dataTransfer.files);
  }
});

imageFile.addEventListener("change", ()=>{
  if(imageFile.files.length){
    handlePreview(imageFile.files);
  }
});

/* ================= PREVIEW ONLY ================= */

function handlePreview(files){

  if(!eventSelect.value){
    alert("Please select event first");
    return;
  }

  selectedFiles = [...files];
  previewBox.innerHTML = "";

  for(const file of files){

    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.className = "w-full h-28 object-cover rounded-lg shadow";

    previewBox.appendChild(img);
  }
}

/* ================= UPLOAD AFTER SUBMIT ================= */

form.addEventListener("submit", async e=>{
  e.preventDefault();

  if(!selectedFiles.length){
    alert("Select images first");
    return;
  }

  const ev = eventsData.find(x=>x.title===eventSelect.value);

  for(const file of selectedFiles){

    const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
    const path = `images/gallery/${name}`;

    // Upload image
    const base64 = await toBase64(file);

    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

    await github(url,"PUT",{
      message:"Upload gallery image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    // Save JSON
    galleryData.unshift({
      image: path,
      event: eventSelect.value,
      type: ev?.type || "",
      year: ev?.year || "",
      featured: false
    });
  }

  await saveGallery();

  selectedFiles = [];
  previewBox.innerHTML = "";
  form.reset();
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

    const row = document.createElement("tr");

    row.innerHTML = `
      <td>
        <img src="/${g.image}" class="w-20 h-12 rounded object-cover">
      </td>
      <td>${g.event}</td>
      <td>${g.type}</td>
      <td>${g.year}</td>
      <td>
        <span onclick="toggleFeatured(${i})"
          class="cursor-pointer text-xl ${g.featured ? "text-yellow-400":"text-gray-300"}">
          ${g.featured ? "⭐":"☆"}
        </span>
      </td>
      <td>
        <button onclick="deleteImage(${i})" class="text-red-400">Delete</button>
      </td>
    `;

    table.appendChild(row);
  });
}

/* ================= FEATURE TOGGLE ================= */

window.toggleFeatured = async i=>{
  galleryData[i].featured = !galleryData[i].featured;
  await saveGallery();
};

/* ================= DELETE IMAGE + JSON ================= */

window.deleteImage = async i => {

  if(!confirm("Delete image permanently?")) return;

  const imgPath = galleryData[i].image;

  try{

    const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imgPath}`;
    const imgData = await github(imgURL);

    if(imgData && imgData.sha){

      await github(imgURL,"DELETE",{
        message:"Delete gallery image",
        sha: imgData.sha,
        branch: BRANCH
      });
    }

  }catch(err){
    console.warn("Image delete issue:", err);
  }

  galleryData.splice(i,1);
  await saveGallery();
};

/* ================= INIT ================= */

loadEvents();
loadGallery();
