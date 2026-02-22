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

const form = document.getElementById("testimonialForm");
const table = document.getElementById("testimonialTable");

const nameInput = document.getElementById("name");
const roleInput = document.getElementById("role");
const msgInput = document.getElementById("message");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const saveAllBtn = document.getElementById("saveAllTestimonials");

let testimonialData = [];
let editIndex = null;
let fileSha = null;
let oldImagePath = null;

const FILE = "data/testimonials.json";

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

function uid(){
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now()+"-"+Math.random().toString(36).slice(2);
}

function toBase64(file){
  return new Promise(r=>{
    const fr = new FileReader();
    fr.onload = ()=> r(fr.result);
    fr.readAsDataURL(file);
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
        message:"Delete testimonial image",
        sha:data.sha,
        branch:BRANCH
      });
    }
  }catch{
    console.warn("Image already deleted or not found");
  }
}

/* ================= LOAD ================= */

async function loadTestimonials(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data || !data.content){
    testimonialData = [];
    fileSha = null;
    render();
    return;
  }

  testimonialData = JSON.parse(fromBase64Utf8(data.content));
  fileSha = data.sha;
  render();
}

/* ================= SAVE ================= */

async function save(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}`;

  const payload = {
    message:"Update testimonials",
    content: toBase64Utf8(JSON.stringify(testimonialData,null,2)),
    branch: BRANCH
  };

  if(fileSha) payload.sha = fileSha;

  await github(url,"PUT",payload);
  await loadTestimonials();
}

/* ================= IMAGE UPLOAD ================= */

  imageFile.onchange = async ()=>{

    const file = imageFile.files[0];
    if(!file) return;

    try {
      if(editIndex !== null) oldImagePath = imagePath.value;

      const objectUrl = URL.createObjectURL(file);
      preview.src = objectUrl;
      preview.classList.remove("hidden");
      preview.onload = ()=> URL.revokeObjectURL(objectUrl);

      const name = uid()+"-"+file.name.replace(/\s+/g,"-");
      const path = `images/testimonials/${name}`;
      imagePath.value = path;

      const base64 = await toBase64(file);

      const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

      await github(url,"PUT",{
        message:"Upload testimonial image",
        content: base64.split(",")[1],
        branch: BRANCH
      });

      if(oldImagePath){
        await safeDeleteImage(oldImagePath);
        oldImagePath = null;
      }
    } catch(error){
      console.error("Error uploading image:", error);
      alert("❌ Error uploading image");
    }
  };

/* ================= SUBMIT ================= */

form.onsubmit = async e=>{

  e.preventDefault();

  try {
    if(!nameInput.value.trim()) return alert("❌ Enter name");
    if(!msgInput.value.trim()) return alert("❌ Enter message");

    const item = {
      name: nameInput.value.trim(),
      role: roleInput.value.trim(),
      message: msgInput.value.trim(),
      image: imagePath.value || ""
    };

    editIndex === null
      ? testimonialData.unshift(item)
      : testimonialData[editIndex] = item;

    editIndex = null;
    await save();

    form.reset();
    imagePath.value="";
    imageFile.value="";
    preview.classList.add("hidden");
    alert("✅ Testimonial saved successfully!");
  } catch(error){
    console.error("Error saving testimonial:", error);
    alert("❌ Error saving testimonial: " + error.message);
  }
};

/* ================= RENDER ================= */

function render(){

  table.innerHTML="";

  if(!testimonialData.length){
    table.innerHTML = `
      <tr>
        <td colspan="5" class="py-6 text-gray-400 text-center">
          No testimonials yet
        </td>
      </tr>`;
    return;
  }

  testimonialData.forEach((t,i)=>{
    table.innerHTML += `
      <tr data-testimonial-row data-index="${i}">
        <td class="p-2 align-top">
          ${t.image
            ? `<img src="../${t.image}" class="w-full max-w-xs h-40 rounded-lg object-cover shadow">`
            : "<span class='text-gray-400'>No image</span>"}
          <input class="mt-2 border p-2 rounded w-full text-xs" data-field="image" value="${t.image || ""}">
          <input type="file" class="mt-2 text-xs w-full" data-image-file accept="image/*">
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="name" value="${t.name}">
        </td>
        <td class="align-top">
          <input class="border p-2 rounded w-full text-xs" data-field="role" value="${t.role}">
        </td>
        <td class="align-top">
          <textarea class="border p-2 rounded w-full text-xs min-h-[100px]" data-field="message">${t.message}</textarea>
        </td>
        <td class="text-right space-x-3 align-top">
          <button onclick="deleteItem(${i})" class="text-red-600">Delete</button>
        </td>
      </tr>`;
  });
}

/* ================= ACTIONS ================= */

window.editItem = i=>{
  const t = testimonialData[i];

  nameInput.value = t.name;
  roleInput.value = t.role;
  msgInput.value = t.message;
  imagePath.value = t.image || "";

  if(t.image){
    preview.src = "../"+t.image;
    preview.classList.remove("hidden");
  }

  editIndex = i;
  window.scrollTo({top:0,behavior:"smooth"});
};

saveAllBtn.addEventListener("click", async () => {
  if(!confirm("Save all testimonial changes?")) return;

  const rows = Array.from(document.querySelectorAll("[data-testimonial-row]"));
  const updated = [];
  const uploads = [];

  rows.forEach((row, idx) => {
    const nameValue = row.querySelector("[data-field='name']")?.value.trim() || "";
    const roleValue = row.querySelector("[data-field='role']")?.value.trim() || "";
    const messageValue = row.querySelector("[data-field='message']")?.value.trim() || "";

    const imageInput = row.querySelector("[data-field='image']");
    const fileInput = row.querySelector("[data-image-file]");

    let imagePathValue = imageInput?.value.trim() || testimonialData[idx]?.image || "";
    const file = fileInput?.files?.[0];

    if(file){
      const safeName = file.name.replace(/\s+/g, "-");
      imagePathValue = `images/testimonials/${uid()}-${safeName}`;
      uploads.push({
        file,
        path: imagePathValue,
        oldPath: testimonialData[idx]?.image
      });
    }

    updated.push({
      name: nameValue,
      role: roleValue,
      message: messageValue,
      image: imagePathValue
    });
  });

  for(const task of uploads){
    const base64 = await toBase64(task.file);
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${task.path}`;
    await github(url,"PUT",{
      message:"Upload testimonial image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    if(task.oldPath && task.oldPath !== task.path){
      await safeDeleteImage(task.oldPath);
    }
  }

  testimonialData = updated;
  await save();
});

window.deleteItem = async i=>{

  if(!confirm("🗑️ Delete this testimonial permanently?")) return;

  try {
    await safeDeleteImage(testimonialData[i].image);
    testimonialData.splice(i,1);
    await save();
    alert("✅ Testimonial deleted successfully!");
  } catch(error){
    console.error("Error deleting testimonial:", error);
    alert("❌ Error deleting testimonial");
  }
};

/* ================= INIT ================= */

loadTestimonials();
