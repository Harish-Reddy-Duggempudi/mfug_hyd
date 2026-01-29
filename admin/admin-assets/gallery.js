import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

const form = document.getElementById("galleryForm");
const table = document.getElementById("galleryTable");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const featuredBox = document.getElementById("featured");
const eventSelect = document.getElementById("eventSelect");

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

/* ================= IMAGE UPLOAD ================= */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/gallery/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload gallery image",
    content: base64.split(",")[1],
    branch: BRANCH
  });
});

function toBase64(file){
  return new Promise(resolve=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

/* ================= ADD / EDIT ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  if(!eventSelect.value || !imagePath.value){
    alert("Select event & upload image");
    return;
  }

  const ev = eventsData.find(x=>x.title===eventSelect.value);

  const item = {
    image: imagePath.value,
    event: eventSelect.value,
    type: ev?.type || "",
    year: ev?.year || "",
    featured: featuredBox.checked
  };

  if(editIndex===null){
    galleryData.unshift(item);
  }else{
    galleryData[editIndex]={...galleryData[editIndex],...item};
    editIndex=null;
  }

  await saveGallery();

  form.reset();
  preview.classList.add("hidden");
});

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
        <!-- ✅ NO leading slash -->
         <img src="/${g.image.replace(/^\/+/,'')}" class="w-20 h-12 rounded object-cover">      </td>
      <td>${g.event}</td>
      <td>${g.type}</td>
      <td>${g.year}</td>
      <td>
        <span onclick="toggleFeatured(${i})"
          class="cursor-pointer text-xl ${g.featured?'text-yellow-400':'text-gray-500'}">
          ⭐
        </span>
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

window.toggleFeatured = async i=>{
  galleryData[i].featured = !galleryData[i].featured;
  await saveGallery();
};

window.editImage = i=>{

  const g = galleryData[i];

  eventSelect.value = g.event;
  featuredBox.checked = g.featured;
  imagePath.value = g.image;

  // ✅ no slash
  preview.src = "/" + g.image.replace(/^\/+/,'');
  preview.classList.remove("hidden");

  editIndex = i;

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
