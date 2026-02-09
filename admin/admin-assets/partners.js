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

const form = document.getElementById("partnerForm");
const table = document.getElementById("partnerTable");

const nameInput = document.getElementById("name");
const linkInput = document.getElementById("link");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const dropZone = document.getElementById("dropZone");

let partners = [];
let editIndex = null;
let oldImagePath = null;

const JSON_FILE = "data/college-partners.json";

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

function uid(){
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now()+"-"+Math.random().toString(36).slice(2);
}

/* ================= RESIZE IMAGE ================= */

function resizeImage(file, w=300, h=150){
  return new Promise(resolve=>{
    const img = new Image();
    const reader = new FileReader();

    reader.onload = e => img.src = e.target.result;

    img.onload = ()=>{
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img,0,0,w,h);
      resolve(canvas.toDataURL("image/png"));
    };

    reader.readAsDataURL(file);
  });
}

/* ================= SAFE IMAGE DELETE ================= */

async function safeDeleteImage(path){
  if(!path) return;

  try{
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
    const data = await github(url);
    if(data?.sha){
      await github(url,"DELETE",{
        message:"Delete partner logo",
        sha:data.sha,
        branch:BRANCH
      });
    }
  }catch{
    console.warn("Image not found / already deleted");
  }
}

/* ================= UPLOAD IMAGE ================= */

async function uploadImage(base64, path){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

  await github(url,"PUT",{
    message:"Upload college partner logo",
    content: base64.split(",")[1],
    branch: BRANCH
  });
}

/* ================= LOAD JSON ================= */

async function loadJSON(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${JSON_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content){
    partners=[];
    renderTable();
    return;
  }

  partners = JSON.parse(atob(data.content));
  window.jsonSha = data.sha;
  renderTable();
}

/* ================= SAVE JSON ================= */

async function saveJSON(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${JSON_FILE}`;

  await github(url,"PUT",{
    message:"Update college partners",
    content: btoa(JSON.stringify(partners,null,2)),
    sha: window.jsonSha,
    branch: BRANCH
  });

  loadJSON();
}

/* ================= RENDER ================= */

function renderTable(){

  table.innerHTML="";

  if(!partners.length){
    table.innerHTML = `
      <tr>
        <td colspan="4" class="py-6 text-center text-gray-400">
          No partners added yet
        </td>
      </tr>`;
    return;
  }

  partners.forEach((p,i)=>{

    const imgUrl = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${BRANCH}/${p.image}`;

    table.innerHTML += `
      <tr>
        <td class="p-3">
          <img src="${imgUrl}" class="h-12 object-contain">
        </td>
        <td>${p.name}</td>
        <td>
          <a href="${p.link}" target="_blank" class="text-blue-600 underline">
            ${p.link}
          </a>
        </td>
        <td class="text-right space-x-2 p-3">
          <button onclick="editPartner(${i})" class="text-indigo-600">Edit</button>
          <button onclick="deletePartner(${i})" class="text-red-600">Delete</button>
        </td>
      </tr>
    `;
  });
}

/* ================= EDIT ================= */

window.editPartner = i =>{
  const p = partners[i];

  nameInput.value = p.name;
  linkInput.value = p.link;
  imagePath.value = p.image;

  const imgUrl = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${BRANCH}/${p.image}`;
  preview.src = imgUrl;
  preview.classList.remove("hidden");

  editIndex = i;
};

/* ================= DELETE ================= */

window.deletePartner = async i =>{

  if(!confirm("Delete partner & logo?")) return;

  await safeDeleteImage(partners[i].image);
  partners.splice(i,1);
  await saveJSON();
};

/* ================= UPLOAD HANDLER ================= */

async function handleUpload(file){

  const objectUrl = URL.createObjectURL(file);
  preview.src = objectUrl;
  preview.classList.remove("hidden");
  preview.onload = ()=> URL.revokeObjectURL(objectUrl);

  if(editIndex !== null) oldImagePath = imagePath.value;

  const resized = await resizeImage(file);
  const path = `images/partners/${uid()}-${file.name.replace(/\s+/g,"-")}`;
  imagePath.value = path;

  await uploadImage(resized, path);

  if(oldImagePath){
    await safeDeleteImage(oldImagePath);
    oldImagePath = null;
  }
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
    handleUpload(e.dataTransfer.files[0]);
  }
};

imageFile.onchange = ()=>{
  if(imageFile.files.length){
    handleUpload(imageFile.files[0]);
  }
};

/* ================= SUBMIT ================= */

form.onsubmit = async e=>{
  e.preventDefault();

  if(!nameInput.value.trim()) return alert("Enter partner name");
  if(!linkInput.value.trim()) return alert("Enter partner link");
  if(!imagePath.value) return alert("Upload logo");

  const obj = {
    name: nameInput.value.trim(),
    link: linkInput.value.trim(),
    image: imagePath.value
  };

  editIndex === null
    ? partners.push(obj)
    : partners[editIndex] = obj;

  editIndex = null;
  await saveJSON();

  form.reset();
  imagePath.value="";
  preview.classList.add("hidden");
};

/* ================= INIT ================= */

loadJSON();
