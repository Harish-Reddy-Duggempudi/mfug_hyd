import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

const form = document.getElementById("galleryForm");
const table = document.getElementById("galleryTable");

const imageFile = document.getElementById("imageFile");
const previewBox = document.getElementById("previewBox");
const featuredBox = document.getElementById("featured");
const eventSelect = document.getElementById("eventSelect");
const dropZone = document.getElementById("dropZone");

let galleryData = [];
let eventsData = [];
let editIndex = null;

const GALLERY_FILE = "data/gallery.json";
const EVENTS_FILE = "data/events.json";

/* ================= GitHub helper ================= */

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
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

/* ================= LOAD EVENTS ================= */

async function loadEvents(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content){
    eventsData=[];
    return;
  }

  eventsData = JSON.parse(atob(data.content));

  eventSelect.innerHTML = `<option value="">Select Event</option>`;

  eventsData.forEach(e=>{
    const opt=document.createElement("option");
    opt.value=e.title;
    opt.textContent=e.title;
    eventSelect.appendChild(opt);
  });
}

/* ================= LOAD GALLERY ================= */

async function loadGallery(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${GALLERY_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content){
    galleryData=[];
    renderGallery();
    return;
  }

  galleryData = JSON.parse(atob(data.content));
  window.gallerySha = data.sha;

  renderGallery();
}

/* ================= SAVE ================= */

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
    handleMultipleImages(e.dataTransfer.files);
  }
});

imageFile.addEventListener("change", ()=>{
  if(imageFile.files.length){
    handleMultipleImages(imageFile.files);
  }
});

/* ================= MULTI IMAGE UPLOAD ================= */

async function handleMultipleImages(files){

  if(!eventSelect.value){
    alert("Please select event first");
    return;
  }

  previewBox.innerHTML="";

  const ev = eventsData.find(x=>x.title===eventSelect.value);

  for(const file of files){

    const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
    const path = `images/gallery/${name}`;

    // PREVIEW GRID
    const img=document.createElement("img");
    img.src=URL.createObjectURL(file);
    img.className="w-full h-28 object-cover rounded-lg shadow";
    previewBox.appendChild(img);

    // UPLOAD TO GITHUB
    const base64 = await toBase64(file);

    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

    await github(url,"PUT",{
      message:"Upload gallery image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    // PUSH TO JSON (always false initially)
    galleryData.unshift({
      image: path,
      event: eventSelect.value,
      type: ev?.type || "",
      year: ev?.year || "",
      featured:false
    });
  }

  await saveGallery();

  previewBox.innerHTML="";
  form.reset();
}

/* ================= RENDER ================= */

function renderGallery(){

  table.innerHTML="";

  if(!galleryData.length){
    table.innerHTML=`
      <tr>
        <td colspan="6" class="py-6 text-gray-400 text-center">
          No images added yet
        </td>
      </tr>`;
    return;
  }

  galleryData.forEach((g,i)=>{

    const row=document.createElement("tr");
    row.className="border-b border-white/5";

    row.innerHTML=`
      <td>
        <img src="/${g.image.replace(/^\/+/,'')}" 
             class="w-20 h-12 rounded object-cover">
      </td>
      <td>${g.event}</td>
      <td>${g.type}</td>
      <td>${g.year}</td>
      <td>
        ${g.featured
          ? `<span onclick="toggleFeatured(${i})" class="cursor-pointer text-xl text-yellow-400">⭐</span>`
          : `<span onclick="toggleFeatured(${i})" class="cursor-pointer text-xl text-gray-300">☆</span>`
        }
      </td>
      <td class="space-x-2">
        <button onclick="editImage(${i})" class="text-cyan-400">Edit</button>
        <button onclick="deleteImage(${i})" class="text-red-400">Delete</button>
      </td>
    `;

    table.appendChild(row);
  });
}

/* ================= ACTIONS ================= */

/* ⭐ ONLY ONE FEATURED PER EVENT */

window.toggleFeatured = async i=>{

  const selectedEvent = galleryData[i].event;

  // remove featured from same event images
  galleryData.forEach(img=>{
    if(img.event === selectedEvent){
      img.featured = false;
    }
  });

  // set clicked one as featured
  galleryData[i].featured = true;

  await saveGallery();
};

window.editImage = i=>{

  const g = galleryData[i];

  eventSelect.value = g.event;
  featuredBox.checked = g.featured;

  previewBox.innerHTML=`
    <img src="/${g.image.replace(/^\/+/,'')}"
         class="w-full h-32 object-cover rounded-lg shadow">
  `;

  editIndex=i;
  window.scrollTo({top:0,behavior:"smooth"});
};

window.deleteImage = async i=>{
  if(!confirm("Delete image?")) return;

  galleryData.splice(i,1);
  await saveGallery();
};

/* ================= INIT ================= */

loadEvents();
loadGallery();
