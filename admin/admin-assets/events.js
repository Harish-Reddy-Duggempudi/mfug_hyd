import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

const form = document.getElementById("eventForm");
const table = document.getElementById("eventTable");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

const saveDraftBtn = document.getElementById("saveDraft");
const publishBtn = document.getElementById("publishEvent");

/* REQUIRED FIELDS */
const title = document.getElementById("title");
const date = document.getElementById("date");
const location = document.getElementById("location");
const type = document.getElementById("type");
const register = document.getElementById("register");
const knowMore = document.getElementById("knowMore");
const photos = document.getElementById("photos");
const recording = document.getElementById("recording");

let events = [];
let editIndex = null;

const EVENTS_FILE = "data/events.json";


/* ---------------- TOAST SYSTEM ---------------- */

function showToast(message, type="success", duration=4500){


  const box = document.getElementById("toastBox");
  if(!box) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;

  box.appendChild(toast);

  setTimeout(()=>{
    toast.style.opacity="0";
    toast.style.transform="translateX(120%)";
    setTimeout(()=>toast.remove(),400);
  }, duration - 500);
}

function showLoading(){
  showToast("⏳ Updating repository... please wait 1–2 mins", "loading", 2500);
}


/* ---------------- GitHub Helper ---------------- */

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


/* ---------------- Load Events ---------------- */

async function loadEvents(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  events = JSON.parse(atob(data.content));
  window.eventsSha = data.sha;

  render();
}


/* ---------------- Save Events ---------------- */

async function saveEvents(){

  const content = btoa(JSON.stringify(events,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}`;

  await github(url,"PUT",{
    message:"Update events",
    content,
    sha:window.eventsSha,
    branch:BRANCH
  });

  await loadEvents();
}


/* ---------------- Image Upload ---------------- */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/events/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload event image",
    content:base64.split(",")[1],
    branch:BRANCH
  });
});

function toBase64(file){
  return new Promise(r=>{
    const fr=new FileReader();
    fr.onload=()=>r(fr.result);
    fr.readAsDataURL(file);
  });
}


/* ---------------- Build Event ---------------- */

function buildEvent(status){

  const d = new Date(date.value);

  return {
    title: title.value.trim(),
    date: date.value,
    displayDate: d.toDateString(),
    location: location.value.trim() || "TBA",
    type: type.value,
    register: register.value,
    knowMore: knowMore.value,
    photos: photos.value,
    recording: recording.value,
    year: d.getFullYear().toString(),
    image: imagePath.value || "images/default-event.jpg",
    status
  };
}


/* ---------------- Save Draft / Publish ---------------- */

async function saveWithStatus(status){

  // ✅ Validation with toast

  if(!title.value.trim()){
    showToast("⚠ Please enter Event Title","delete");
    title.focus();
    return;
  }

  if(!date.value){
    showToast("⚠ Please select Event Date","delete");
    return;
  }

  if(!type.value){
    showToast("⚠ Please select Event Type","delete");
    return;
  }

  showLoading();

  if(editIndex === null){
    events.unshift(buildEvent(status));
  }else{
    events[editIndex] = {
      ...events[editIndex],
      ...buildEvent(status),
      status
    };
    editIndex = null;
  }

  await saveEvents();

  form.reset();
  preview.classList.add("hidden");
  imagePath.value="";

  if(editIndex === null){
    showToast("✅ Event added successfully","success");
  }else{
    showToast("✏️ Event updated successfully","update");
  }
}


/* ---------------- Render Table ---------------- */

function render(){

  table.innerHTML="";

  events.forEach((e,i)=>{

    const badge = e.status==="published"
      ? `<span class="text-green-400">Published</span>`
      : `<span class="text-yellow-400">Draft</span>`;

    const publishBtn = e.status==="draft"
      ? `<button onclick="quickPublish(${i})" class="text-green-400">Publish</button>`
      : "";

    const row = document.createElement("tr");
    row.className="border-b border-white/5";

    row.innerHTML=`
      <td class="py-2">${e.title}</td>
      <td>${e.displayDate}</td>
      <td>${e.type}</td>
      <td>${badge}</td>
      <td class="space-x-2 text-right">
        ${publishBtn}
        <button onclick="editEvent(${i})" class="text-cyan-400">Edit</button>
        <button onclick="deleteEvent(${i})" class="text-red-400">Delete</button>
      </td>
    `;

    table.appendChild(row);
  });
}


/* ---------------- Actions ---------------- */

window.quickPublish = async i=>{

  showLoading();

  events[i].status="published";
  await saveEvents();

  showToast("✅ Event published successfully","success");
};

window.editEvent = i=>{

  const e = events[i];

  title.value = e.title;
  date.value = e.date;
  location.value = e.location;
  type.value = e.type;
  register.value = e.register || "";
  knowMore.value = e.knowMore || "";
  photos.value = e.photos || "";
  recording.value = e.recording || "";

  imagePath.value = e.image;
  preview.src = "/"+e.image;
  preview.classList.remove("hidden");

  editIndex = i;
};

window.deleteEvent = async i=>{

  if(!confirm("Delete this event?")) return;

  showLoading();

  events.splice(i,1);
  await saveEvents();

  showToast("🗑 Event deleted successfully","delete");
};


/* ---------------- Buttons ---------------- */

saveDraftBtn.onclick = ()=> saveWithStatus("draft");
publishBtn.onclick = ()=> saveWithStatus("published");


/* ---------------- Init ---------------- */

loadEvents();

/* Auto open calendar */

window.addEventListener("load", () => {

  const dateInput = document.getElementById("date");

  setTimeout(() => {
    if(dateInput.showPicker){
      dateInput.showPicker();
    }
    dateInput.focus();
  }, 400);
});


const dropZone = document.getElementById("dropZone");
const imageSizeText = document.getElementById("imageSize");

/* CLICK */
dropZone.addEventListener("click", () => imageFile.click());

/* DRAG */
dropZone.addEventListener("dragover", e => {
  e.preventDefault();
  dropZone.classList.add("bg-gray-100");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("bg-gray-100");
});

dropZone.addEventListener("drop", e => {
  e.preventDefault();
  dropZone.classList.remove("bg-gray-100");

  const file = e.dataTransfer.files[0];
  if(file){
    imageFile.files = e.dataTransfer.files;
    handleImage(file);
  }
});

/* FILE PICK */
imageFile.addEventListener("change", ()=>{
  const file = imageFile.files[0];
  if(file) handleImage(file);
});

/* MAIN HANDLER */
async function handleImage(file){

  // SHOW SIZE + DIMENSIONS
  const sizeKB = (file.size / 1024).toFixed(1);
  const sizeMB = (file.size / (1024*1024)).toFixed(2);

  const tempImg = new Image();
  tempImg.onload = () => {

    const w = tempImg.width;
    const h = tempImg.height;

    imageSizeText.classList.remove("hidden");

    imageSizeText.innerHTML = `
      📐 ${w} × ${h}px | 
      📦 ${file.size > 1024*1024 ? sizeMB + " MB" : sizeKB + " KB"}
    `;

    // 🎯 Recommended check (1200x600 ideal)
    if(w >= 1000 && w <= 1400 && h >= 500 && h <= 700 && file.size < 600*1024){
      imageSizeText.classList.remove("text-red-500");
      imageSizeText.classList.add("text-green-600");
      imageSizeText.innerHTML += " ✅ Perfect size";
    } else {
      imageSizeText.classList.remove("text-green-600");
      imageSizeText.classList.add("text-red-500");
      imageSizeText.innerHTML += " ⚠ Optimize recommended (ideal: 1200×600)";
    }
  };

  tempImg.src = URL.createObjectURL(file);


  // PREVIEW SAME AS EVENT CARD
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  // AUTO PATH
  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/events/${name}`;

  // UPLOAD TO GITHUB
  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload event image",
    content:base64.split(",")[1],
    branch:BRANCH
  });
}
