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

let events = [];
let editIndex = null;

const EVENTS_FILE = "data/events.json";

/* ---------------- GitHub helper ---------------- */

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

/* ---------------- Load ---------------- */

async function loadEvents(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${EVENTS_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  events = JSON.parse(atob(data.content));
  window.eventsSha = data.sha;

  render();
}

/* ---------------- Save ---------------- */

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

/* ---------------- Image upload ---------------- */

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

/* ---------------- Build event ---------------- */

function buildEvent(status){

  const d = new Date(date.value);

  return {
    title:title.value,
    date:date.value,
    displayDate:d.toDateString(),
    location:location.value,
    type:type.value,
    register:register.value,
    knowMore:knowMore.value,
    photos:"",
    recording:"",
    year:d.getFullYear().toString(),
    image:imagePath.value || "images/default-event.jpg",
    status
  };
}

/* ---------------- Save Draft / Publish ---------------- */

async function saveWithStatus(status){

  if(editIndex === null){
    events.unshift(buildEvent(status));
  }else{
    events[editIndex] = {
      ...events[editIndex],
      ...buildEvent(status),
      status
    };
    editIndex=null;
  }

  await saveEvents();
  form.reset();
  preview.classList.add("hidden");
}

/* ---------------- Render ---------------- */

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
      <td class="space-x-2">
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
  events[i].status="published";
  await saveEvents();
};

window.editEvent = i=>{

  const e = events[i];

  title.value = e.title;
  date.value = e.date;
  location.value = e.location;
  type.value = e.type;
  register.value = e.register || "";
  knowMore.value = e.knowMore || "";

  imagePath.value = e.image;
  preview.src = "/"+e.image;
  preview.classList.remove("hidden");

  editIndex = i;
};

window.deleteEvent = async i=>{
  if(!confirm("Delete event?")) return;
  events.splice(i,1);
  await saveEvents();
};

/* ---------------- Buttons ---------------- */

saveDraftBtn.onclick = ()=> saveWithStatus("draft");
publishBtn.onclick = ()=> saveWithStatus("published");

/* ---------------- Init ---------------- */

loadEvents();
