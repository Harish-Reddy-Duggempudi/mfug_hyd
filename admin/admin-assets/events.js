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
const saveAllBtn = document.getElementById("saveAllEvents");

const title = document.getElementById("title");
const date = document.getElementById("date");
const endDate = document.getElementById("endDate");
const location = document.getElementById("location");
const type = document.getElementById("type");
const register = document.getElementById("register");
const knowMore = document.getElementById("knowMore");
const photos = document.getElementById("photos");
const recording = document.getElementById("recording");
const instagramReel = document.getElementById("instagramReel");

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
  return new Promise(r=>{
    const fr = new FileReader();
    fr.onload = ()=>r(fr.result);
    fr.readAsDataURL(file);
  });
}

function toDateInputValue(value){
  if(!value) return "";
  const str = String(value).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function parseDateSafe(value){
  const dateValue = toDateInputValue(value);
  if(!dateValue) return null;

  const [year, month, day] = dateValue.split("-").map(Number);
  if(!year || !month || !day) return null;

  return new Date(year, month - 1, day);
}

function getDisplayDate(startValue, endValue){
  const start = parseDateSafe(startValue);
  const end = parseDateSafe(endValue);

  if(!start) return "";

  return end
    ? `${start.toDateString()} – ${end.toDateString()}`
    : start.toDateString();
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

  events = JSON.parse(fromBase64Utf8(data.content));
  window.eventsSha = data.sha;
  render();
}

/* ================= SAVE ================= */

async function saveEvents(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}`;

  await github(url,"PUT",{
    message:"Update events",
    content: toBase64Utf8(JSON.stringify(events,null,2)),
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
  const startDateValue = toDateInputValue(date.value);
  const endDateValue = toDateInputValue(endDate.value);
  const start = parseDateSafe(startDateValue);

  if(!start){
    return null;
  }

  return {
    title: title.value.trim(),
    date: startDateValue,
    endDate: endDateValue || null,
    displayDate: getDisplayDate(startDateValue, endDateValue),
    location: location.value.trim() || "TBA",
    type: type.value,
    register: register.value || "",
    knowMore: knowMore.value || "",
    photos: photos.value || "",
    recording: recording.value || "",
    instagramReel: instagramReel.value || "",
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

  const built = buildEvent(status);

  if(!built){
    return alert("Select a valid start date");
  }

  if(editIndex === null){
    events.unshift(built);
  } else {
    events[editIndex] = {
      ...events[editIndex],
      ...built,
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

function renderTypeOptions(selected){
  const types = ["Workshop", "Meetup", "Hands-on", "Webinar", "Hackathon"];
  return types.map(t => `
    <option value="${t}" ${t === selected ? "selected" : ""}>${t}</option>
  `).join("");
}

function buildDisplayDate(startValue, endValue){
  return getDisplayDate(startValue, endValue);
}

/* ================= RENDER ================= */

function render(){
  table.innerHTML="";

  if(!events.length){
    table.innerHTML = `
      <div class="py-6 text-gray-400 text-center">
        No events added yet
      </div>`;
    return;
  }

  events.forEach((e,i)=>{
    table.innerHTML += `
      <div class="border rounded-lg p-4 bg-white shadow-sm" data-event-row data-index="${i}">
        <div class="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4">
          <div>
            <img src="/${e.image}" class="w-full h-48 rounded-lg object-cover shadow">
            <input class="mt-2 border p-2 rounded w-full text-xs" data-field="image" value="${e.image}">
            <input type="file" class="mt-2 text-xs w-full" data-image-file accept="image/*">
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label class="text-xs text-gray-500">Title</label>
              <input class="border p-2 rounded w-full text-xs" data-field="title" value="${e.title}">
            </div>
            <div>
              <label class="text-xs text-gray-500">Location</label>
              <input class="border p-2 rounded w-full text-xs" data-field="location" value="${e.location || ""}">
            </div>
            <div>
              <label class="text-xs text-gray-500">Start Date</label>
              <input type="date" class="border p-2 rounded w-full text-xs" data-field="date" value="${toDateInputValue(e.date)}">
            </div>
            <div>
              <label class="text-xs text-gray-500">End Date</label>
              <input type="date" class="border p-2 rounded w-full text-xs" data-field="endDate" value="${toDateInputValue(e.endDate)}">
            </div>
            <div>
              <label class="text-xs text-gray-500">Type</label>
              <select class="border p-2 rounded w-full text-xs" data-field="type">
                ${renderTypeOptions(e.type)}
              </select>
            </div>
            <div>
              <label class="text-xs text-gray-500">Status</label>
              <select class="border p-2 rounded w-full text-xs" data-field="status">
                <option value="published" ${e.status === "published" ? "selected" : ""}>published</option>
                <option value="draft" ${e.status === "draft" ? "selected" : ""}>draft</option>
              </select>
            </div>
            <div>
              <label class="text-xs text-gray-500">Register</label>
              <input class="border p-2 rounded w-full text-xs" data-field="register" value="${e.register || ""}">
            </div>
            <div>
              <label class="text-xs text-gray-500">Know More</label>
              <input class="border p-2 rounded w-full text-xs" data-field="knowMore" value="${e.knowMore || ""}">
            </div>
            <div>
              <label class="text-xs text-gray-500">Photos</label>
              <input class="border p-2 rounded w-full text-xs" data-field="photos" value="${e.photos || ""}">
            </div>
            <div>
              <label class="text-xs text-gray-500">Recording</label>
              <input class="border p-2 rounded w-full text-xs" data-field="recording" value="${e.recording || ""}">
            </div>
            <div>
              <label class="text-xs text-gray-500">Instagram Reel</label>
              <input class="border p-2 rounded w-full text-xs" data-field="instagramReel" value="${e.instagramReel || e.reel || ""}">
            </div>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap gap-2 justify-end items-center">
          <button onclick="deleteEvent(${i})" class="text-red-600">Delete</button>
          ${(() => {
            const now = new Date();
            const eventDate = new Date(e.date);
            if (!isNaN(eventDate.getTime()) && eventDate > now) {
              return `<button class='bg-emerald-700 text-white px-3 py-1 rounded notify-event-btn' data-event-index='${i}'>Notify Subscribers</button>`;
            }
            return '';
          })()}
        </div>
      </div>`;
  });
}

/* ================= ACTIONS ================= */

window.editEvent = i =>{
  const e = events[i];

  title.value = e.title;
  date.value = toDateInputValue(e.date);
  endDate.value = toDateInputValue(e.endDate);
  location.value = e.location;
  type.value = e.type;
  register.value = e.register;
  knowMore.value = e.knowMore;
  photos.value = e.photos;
  recording.value = e.recording;
  instagramReel.value = e.instagramReel || e.reel || "";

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

saveAllBtn.addEventListener("click", async () => {
  if(!confirm("Save all event changes?")) return;

  const rows = Array.from(document.querySelectorAll("[data-event-row]"));
  const updated = [];
  const uploads = [];

  rows.forEach((row, idx) => {
    const titleValue = row.querySelector("[data-field='title']")?.value.trim() || "";
    const dateValue = toDateInputValue(row.querySelector("[data-field='date']")?.value || "");
    const endDateValue = toDateInputValue(row.querySelector("[data-field='endDate']")?.value || "");
    const locationValue = row.querySelector("[data-field='location']")?.value.trim() || "";
    const typeValue = row.querySelector("[data-field='type']")?.value || "";
    const statusValue = row.querySelector("[data-field='status']")?.value || "draft";
    const registerValue = row.querySelector("[data-field='register']")?.value.trim() || "";
    const knowMoreValue = row.querySelector("[data-field='knowMore']")?.value.trim() || "";
    const photosValue = row.querySelector("[data-field='photos']")?.value.trim() || "";
    const recordingValue = row.querySelector("[data-field='recording']")?.value.trim() || "";
    const instagramReelValue = row.querySelector("[data-field='instagramReel']")?.value.trim() || "";

    const imageInput = row.querySelector("[data-field='image']");
    const fileInput = row.querySelector("[data-image-file]");

    let imagePathValue = imageInput?.value.trim() || events[idx]?.image || DEFAULT_IMAGE;
    const file = fileInput?.files?.[0];

    if(file){
      const safeName = file.name.replace(/\s+/g, "-");
      imagePathValue = `images/events/${Date.now()}-${idx}-${safeName}`;
      uploads.push({
        file,
        path: imagePathValue,
        oldPath: events[idx]?.image
      });
    }

    const displayDate = dateValue
      ? buildDisplayDate(dateValue, endDateValue)
      : (events[idx]?.displayDate || "");

    const yearValue = dateValue
      ? (parseDateSafe(dateValue)?.getFullYear().toString() || "")
      : (events[idx]?.year || "");

    updated.push({
      title: titleValue,
      date: dateValue,
      endDate: endDateValue || null,
      displayDate,
      location: locationValue || "TBA",
      type: typeValue,
      register: registerValue,
      knowMore: knowMoreValue,
      photos: photosValue,
      recording: recordingValue,
      instagramReel: instagramReelValue,
      year: yearValue,
      image: imagePathValue,
      status: statusValue
    });
  });

  for(const task of uploads){
    const base64 = await toBase64(task.file);
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${task.path}`;
    await github(url,"PUT",{
      message:"Upload event image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    if(task.oldPath && task.oldPath !== task.path){
      await safeDeleteImage(task.oldPath);
    }
  }

  events = updated;
  await saveEvents();
});

loadEvents();

// NOTIFY SUBSCRIBERS BUTTON HANDLER
document.addEventListener("click", async (e) => {
  if (e.target.classList.contains("notify-event-btn")) {
    const idx = e.target.getAttribute("data-event-index");
    const event = events[idx];
    if (!event) return alert("Event not found");
    e.target.disabled = true;
    e.target.textContent = "Notifying...";
    try {
      // Actual deployed Google Apps Script Web App URL
      const WEB_APP_URL = "https://www.mfughyd.in/api/send-newsletter";
      const subject = `MFUGH: New Event - ${event.title} (${event.type}) on ${event.displayDate}`;
      // Send the event object as JSON string for rich HTML email
      const message = JSON.stringify({
        title: event.title,
        date: event.date,
        endDate: event.endDate,
        displayDate: event.displayDate,
        location: event.location,
        type: event.type,
        register: event.register,
        knowMore: event.knowMore,
        image: event.image,
        photos: event.photos,
        recording: event.recording,
        instagramReel: event.instagramReel
      });
      const params = new URLSearchParams({
        action: "send_newsletter",
        subject,
        message
      });
      const response = await fetch(WEB_APP_URL, {
        method: "POST",
        body: params
      });
      const data = await response.json();
      if (data.ok) {
        alert("Notification sent to all subscribers!");
      } else {
        alert("Failed to send notification: " + data.message);
      }
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      e.target.disabled = false;
      e.target.textContent = "Notify Subscribers";
    }
  }
});
