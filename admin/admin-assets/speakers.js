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
let selectedImageFile = null;

const SPEAKER_FILE = "data/speakers.json";

/* ================= GitHub Helper ================= */

async function github(url, method="GET", body=null){
  return fetch(url,{
    method,
    headers:{
      Authorization:`token ${GITHUB_TOKEN}`,
      "Content-Type":"application/json"
    },
    body: body ? JSON.stringify(body) : null
  }).then(r=>r.json());
}

/* ================= Base64 ================= */

function toBase64(file){
  return new Promise(resolve=>{
    const reader = new FileReader();
    reader.onload = ()=> resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

/* ================= Load ================= */

async function loadSpeakers(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPEAKER_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data.content){
    speakerData=[];
    renderSpeakers();
    return;
  }

  speakerData = JSON.parse(atob(data.content));
  window.speakerSha = data.sha;

  renderSpeakers();
}

/* ================= Save ================= */

async function saveSpeakers(){

  const content = btoa(JSON.stringify(speakerData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPEAKER_FILE}`;

  await github(url,"PUT",{
    message:"Update speakers",
    content,
    sha: window.speakerSha,
    branch: BRANCH
  });

  await loadSpeakers();
}

/* ================= Image Preview Only ================= */

imageFile.addEventListener("change", ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  selectedImageFile = file;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/speakers/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");
});

/* ================= Upload Image ================= */

async function uploadImage(){

  if(!selectedImageFile) return;

  const base64 = await toBase64(selectedImageFile);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload speaker image",
    content: base64.split(",")[1],
    branch: BRANCH
  });

  selectedImageFile = null;
}

/* ================= Delete Old Image ================= */

async function deleteImage(path){

  const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
  const imgData = await github(imgURL);

  if(!imgData?.sha) return;

  await github(imgURL,"DELETE",{
    message:"Delete old speaker image",
    sha: imgData.sha,
    branch: BRANCH
  });
}

/* ================= Submit ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const types = [...typeBoxes]
    .filter(b=>b.checked)
    .map(b=>b.value);

  if(!types.length){
    alert("Select Speaker or Mentor");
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

  // 🔥 Editing
  if(editIndex !== null){

    const oldImage = speakerData[editIndex].image;

    if(oldImage !== item.image && selectedImageFile){
      await deleteImage(oldImage);
    }

    if(selectedImageFile){
      await uploadImage();
    }

    speakerData[editIndex] = item;
    editIndex = null;

  } 
  // ➕ New speaker
  else {

    if(selectedImageFile){
      await uploadImage();
    }

    speakerData.unshift(item);
  }

  await saveSpeakers();

  form.reset();
  preview.classList.add("hidden");
});

/* ================= Render ================= */

function renderSpeakers(){

  table.innerHTML="";

  if(!speakerData.length){
    table.innerHTML=`
      <tr>
        <td colspan="6" class="py-4 text-center text-gray-400">
          No speakers added yet
        </td>
      </tr>`;
    return;
  }

  speakerData.forEach((s,i)=>{

    const tags = s.type.map(t =>
      t==="speaker"
        ? `<span class="px-2 text-xs rounded bg-blue-500/20 text-blue-400">Speaker</span>`
        : `<span class="px-2 text-xs rounded bg-green-500/20 text-green-400">Mentor</span>`
    ).join(" ");

    table.innerHTML+=`
      <tr>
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
      </tr>
    `;
  });
}

/* ================= Edit ================= */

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

  preview.src = "../"+s.image;
  preview.classList.remove("hidden");

  editIndex=i;
  window.scrollTo({top:0,behavior:"smooth"});
};

/* ================= Delete ================= */

window.deleteSpeaker = async i=>{

  if(!confirm("Delete speaker?")) return;

  const img = speakerData[i].image;

  await deleteImage(img);

  speakerData.splice(i,1);
  await saveSpeakers();
};

/* ================= Init ================= */

loadSpeakers();
