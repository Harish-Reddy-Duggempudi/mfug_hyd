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
const dropZone = document.getElementById("dropZone");

let galleryData = [];
let eventsData = [];
let selectedFiles = [];
let uploading = false;

const GALLERY_FILE = "data/gallery.json";
const EVENTS_FILE = "data/events.json";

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
  return res.json();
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

  eventsData = JSON.parse(atob(data.content))
    .filter(e=>e.status==="published");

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

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${GALLERY_FILE}`;

  await github(url,"PUT",{
    message:"Update gallery",
    content: btoa(JSON.stringify(galleryData,null,2)),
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
      type: ev?.type || "",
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
      <tr>
        <td><img src="/${g.image}" class="w-20 h-12 rounded object-cover"></td>
        <td>${g.event}</td>
        <td>${g.type}</td>
        <td>${g.year}</td>
        <td>
          <span onclick="toggleFeatured(${i})"
            class="cursor-pointer text-xl ${g.featured?"text-yellow-400":"text-gray-300"}">
            ${g.featured ? "⭐":"☆"}
          </span>
        </td>
        <td>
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

loadEvents();
loadGallery();
