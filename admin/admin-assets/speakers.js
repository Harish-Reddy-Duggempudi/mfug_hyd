import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";   // ✅ same as gallery & team

const form = document.getElementById("speakerForm");
const table = document.getElementById("speakerTable");

const nameInput = document.getElementById("name");
const roleInput = document.getElementById("role");
const companyInput = document.getElementById("company");
const linkedinInput = document.getElementById("linkedin");
const featuredBox = document.getElementById("featured");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

const typeBoxes = document.querySelectorAll(".typeBox");

let speakerData = [];
let editIndex = null;

const SPEAKER_FILE = "data/speakers.json";

/* ================= GITHUB API ================= */

async function github(url, method="GET", body=null){

  const res = await fetch(url,{
    method,
    headers:{
      "Authorization": `token ${GITHUB_TOKEN}`,
      "Content-Type":"application/json"
    },
    body: body ? JSON.stringify(body) : null
  });

  if(!res.ok){
    console.error("GitHub API Error:", res.status);
    return null;
  }

  return res.json();
}

/* ================= LOAD SPEAKERS ================= */

async function loadSpeakers(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPEAKER_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data || !data.content){
    speakerData = [];
    renderSpeakers();
    return;
  }

  speakerData = JSON.parse(atob(data.content));
  window.speakerSha = data.sha;

  renderSpeakers();
}

/* ================= SAVE ================= */

async function saveSpeakers(){

  const content = btoa(JSON.stringify(speakerData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPEAKER_FILE}`;

  await github(url,"PUT",{
    message:"Update speakers via admin",
    content,
    sha: window.speakerSha,
    branch: BRANCH
  });

  await loadSpeakers();
}

/* ================= IMAGE UPLOAD ================= */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/speakers/${name}`;

  // preview
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload speaker image",
    content: base64.split(",")[1],
    branch: BRANCH
  });
});

function toBase64(file){
  return new Promise(resolve=>{
    const reader = new FileReader();
    reader.onload = ()=> resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

/* ================= ADD / EDIT ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const types = [...typeBoxes]
    .filter(b => b.checked)
    .map(b => b.value);

  if(!types.length){
    alert("Please select Speaker or Mentor");
    return;
  }

  const item = {
    name: nameInput.value,
    role: roleInput.value,
    company: companyInput.value || "",
    type: types,
    linkedin: linkedinInput.value,
    image: imagePath.value,
    featured: featuredBox.checked
  };

  if(editIndex === null){
    speakerData.unshift(item);
  } else {
    speakerData[editIndex] = { ...speakerData[editIndex], ...item };
    editIndex = null;
  }

  await saveSpeakers();

  form.reset();
  preview.classList.add("hidden");
});

/* ================= RENDER ================= */

function renderSpeakers(){

  table.innerHTML = "";

  if(!speakerData.length){
    table.innerHTML = `
      <tr>
        <td colspan="6" class="py-4 text-gray-400 text-center">
          No speakers added yet
        </td>
      </tr>`;
    return;
  }

  speakerData.forEach((s,i)=>{

    const tags = s.type.map(t =>
      t === "speaker"
        ? `<span class="px-2 text-xs rounded bg-blue-500/20 text-blue-400">Speaker</span>`
        : `<span class="px-2 text-xs rounded bg-green-500/20 text-green-400">Mentor</span>`
    ).join(" ");

    const row = document.createElement("tr");
    row.className = "border-b border-white/5";

    row.innerHTML = `
      <td>
        <img src="../${s.image}" class="w-14 h-14 rounded object-cover">
      </td>
      <td>${s.name}</td>
      <td>${s.role}</td>
      <td>${tags}</td>
      <td>${s.featured ? "⭐" : ""}</td>
      <td class="space-x-2">
        <button onclick="editSpeaker(${i})" class="text-cyan-400">Edit</button>
        <button onclick="deleteSpeaker(${i})" class="text-red-400">Delete</button>
      </td>
    `;

    table.appendChild(row);
  });
}

/* ================= EDIT ================= */

window.editSpeaker = i =>{

  const s = speakerData[i];

  nameInput.value = s.name;
  roleInput.value = s.role;
  companyInput.value = s.company || "";
  linkedinInput.value = s.linkedin;
  imagePath.value = s.image;
  featuredBox.checked = s.featured;

  typeBoxes.forEach(b=>{
    b.checked = s.type.includes(b.value);
  });

  preview.src = "../" + s.image;
  preview.classList.remove("hidden");

  editIndex = i;
  window.scrollTo({top:0,behavior:"smooth"});
};

/* ================= DELETE ================= */

window.deleteSpeaker = async i =>{

  if(!confirm("Delete speaker?")) return;

  speakerData.splice(i,1);
  await saveSpeakers();
};

/* ================= INIT ================= */

loadSpeakers();
