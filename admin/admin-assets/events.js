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

const form = document.getElementById("eventForm");
const table = document.getElementById("eventTable");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

const saveDraftBtn = document.getElementById("saveDraft");
const publishBtn = document.getElementById("publishEvent");

const title = document.getElementById("title");
const date = document.getElementById("date");
const endDate = document.getElementById("endDate");
const location = document.getElementById("location");
const type = document.getElementById("type");
const register = document.getElementById("register");
const knowMore = document.getElementById("knowMore");
const photos = document.getElementById("photos");
const recording = document.getElementById("recording");

let events = [];
let editIndex = null;
let oldImagePath = null;

const EVENTS_FILE = "data/events.json";
const DEFAULT_IMAGE = "images/default-event.jpg";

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
  return new Promise(r=>{
    const fr = new FileReader();
    fr.onload = ()=>r(fr.result);
    fr.readAsDataURL(file);
  });
}

/* ================= SAFE IMAGE DELETE ================= */

async function safeDeleteImage(path){
  if(!path || path === DEFAULT_IMAGE) return;

  try{
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
    const data = await github(url);
    if(data?.sha){
      await github(url,"DELETE",{
        message:"Delete event image",
        sha:data.sha,
        branch:BRANCH
      });
    }
  }catch{
    console.warn("Image not found / already deleted");
  }
}

/* ================= LOAD ================= */

async function loadEvents(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content){
    events=[];
    render();
    return;
  }

  events = JSON.parse(atob(data.content));
  window.eventsSha = data.sha;
  render();
}

/* ================= SAVE ================= */

async function saveEvents(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}`;

  await github(url,"PUT",{
    message:"Update events",
    content: btoa(JSON.stringify(events,null,2)),
    sha: window.eventsSha,
    branch: BRANCH
  });

  loadEvents();
}

/* ================= IMAGE UPLOAD ================= */

imageFile.addEventListener("change", async ()=>{
  const file = imageFile.files[0];
  if(!file) return;

  if(editIndex !== null) oldImagePath = imagePath.value;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/events/${name}`;

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;
  await github(url,"PUT",{
    message:"Upload event image",
    content: base64.split(",")[1],
    branch: BRANCH
  });

  if(oldImagePath){
    await safeDeleteImage(oldImagePath);
    oldImagePath = null;
  }
});

/* ================= BUILD EVENT ================= */

function buildEvent(status){
  const start = new Date(date.value);
  const end = endDate.value ? new Date(endDate.value) : null;

  return {
    title: title.value.trim(),
    date: date.value,
    endDate: endDate.value || null,
    displayDate: end
      ? `${start.toDateString()} – ${end.toDateString()}`
      : start.toDateString(),
    location: location.value.trim() || "TBA",
    type: type.value,
    register: register.value || "",
    knowMore: knowMore.value || "",
    photos: photos.value || "",
    recording: recording.value || "",
    year: start.getFullYear().toString(),
    image: imagePath.value || DEFAULT_IMAGE,
    status
  };
}

/* ================= SAVE HANDLER ================= */

async function saveWithStatus(status){

  if(!title.value.trim()) return alert("Enter title");
  if(!date.value) return alert("Select start date");
  if(!type.value) return alert("Select event type");

  if(endDate.value && endDate.value < date.value){
    return alert("End date cannot be before start date");
  }

  if(editIndex === null){
    events.unshift(buildEvent(status));
  } else {
    events[editIndex] = {
      ...events[editIndex],
      ...buildEvent(status),
      status
    };
    editIndex = null;
  }

  await saveEvents();

  form.reset();
  imagePath.value="";
  preview.classList.add("hidden");
}

saveDraftBtn.onclick = ()=> saveWithStatus("draft");
publishBtn.onclick = ()=> saveWithStatus("published");

/* ================= BADGE ================= */

function getTypeBadge(type){
  const map = {
    "Workshop":"bg-blue-100 text-blue-600",
    "Meetup":"bg-green-100 text-green-600",
    "Hands-on":"bg-purple-100 text-purple-600",
    "Webinar":"bg-yellow-100 text-yellow-700",
    "Hackathon":"bg-red-100 text-red-600"
  };
  return `<span class="px-2 py-1 text-xs rounded ${map[type]||"bg-gray-100"}">${type}</span>`;
}

/* ================= RENDER ================= */

function render(){
  table.innerHTML="";

  if(!events.length){
    table.innerHTML = `
      <tr>
        <td colspan="6" class="py-6 text-gray-400 text-center">
          No events added yet
        </td>
      </tr>`;
    return;
  }

  events.forEach((e,i)=>{
    table.innerHTML += `
      <tr>
        <td class="p-3"><img src="/${e.image}" class="w-20 h-12 rounded object-cover"></td>
        <td class="p-3 font-semibold">${e.title}</td>
        <td class="p-3 text-gray-600">${e.displayDate}</td>
        <td class="p-3">${getTypeBadge(e.type)}</td>
        <td class="p-3">
          <span class="px-2 py-1 text-xs rounded ${
            e.status==="published"
              ? "bg-green-100 text-green-600"
              : "bg-yellow-100 text-yellow-600"
          }">${e.status}</span>
        </td>
        <td class="p-3 text-right space-x-3">
          <button onclick="editEvent(${i})" class="text-cyan-600">Edit</button>
          <button onclick="deleteEvent(${i})" class="text-red-600">Delete</button>
        </td>
      </tr>`;
  });
}

/* ================= ACTIONS ================= */

window.editEvent = i =>{
  const e = events[i];

  title.value = e.title;
  date.value = e.date;
  endDate.value = e.endDate || "";
  location.value = e.location;
  type.value = e.type;
  register.value = e.register;
  knowMore.value = e.knowMore;
  photos.value = e.photos;
  recording.value = e.recording;

  imagePath.value = e.image;
  preview.src = "/"+e.image;
  preview.classList.remove("hidden");

  editIndex = i;
};

window.deleteEvent = async i =>{
  if(!confirm("Delete event?")) return;

  await safeDeleteImage(events[i].image);
  events.splice(i,1);
  await saveEvents();
};

/* ================= INIT ================= */

loadEvents();
