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

const form = document.getElementById("testimonialForm");
const table = document.getElementById("testimonialTable");

const nameInput = document.getElementById("name");
const roleInput = document.getElementById("role");
const msgInput = document.getElementById("message");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

let testimonialData = [];
let editIndex = null;
let fileSha = null;

const FILE = "data/testimonials.json";

/* ================= GitHub Helper ================= */

async function github(url, method="GET", body=null){

  const res = await fetch(url,{
    method,
    headers:{
      Authorization:`token ${GITHUB_TOKEN}`,
      "Content-Type":"application/json"
    },
    body: body ? JSON.stringify(body) : null
  });

  if(!res.ok) return null;
  return res.json();
}

/* ================= Load ================= */

async function loadTestimonials(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data || !data.content){
    testimonialData = [];
    fileSha = null;
    render();
    return;
  }

  testimonialData = JSON.parse(atob(data.content));
  fileSha = data.sha;

  render();
}

/* ================= Save ================= */

async function save(){

  const content = btoa(JSON.stringify(testimonialData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}`;

  const payload = {
    message:"Update testimonials",
    content,
    branch: BRANCH
  };

  if(fileSha) payload.sha = fileSha;

  await github(url,"PUT",payload);

  await loadTestimonials();
}

/* ================= Image Upload ================= */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  const path = `images/testimonials/${name}`;

  imagePath.value = path;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

  await github(url,"PUT",{
    message:"Upload testimonial image",
    content: base64.split(",")[1],
    branch: BRANCH
  });
});

function toBase64(file){
  return new Promise(r=>{
    const fr = new FileReader();
    fr.onload = ()=> r(fr.result);
    fr.readAsDataURL(file);
  });
}

/* ================= Submit ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const item = {
    name: nameInput.value.trim(),
    role: roleInput.value.trim(),
    message: msgInput.value.trim(),
    image: imagePath.value
  };

  if(!item.name || !item.message){
    alert("⚠ Name and message required");
    return;
  }

  // 🧹 delete old image if editing & changed
  if(editIndex !== null){

    const oldImage = testimonialData[editIndex].image;

    if(oldImage && oldImage !== item.image){

      const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${oldImage}`;
      const imgData = await github(imgURL);

      if(imgData){
        await github(imgURL,"DELETE",{
          message:"Delete old testimonial image",
          sha: imgData.sha,
          branch: BRANCH
        });
      }
    }

    testimonialData[editIndex] = item;
    editIndex = null;

  } else {

    testimonialData.unshift(item);
  }

  await save();

  form.reset();
  preview.classList.add("hidden");
  imagePath.value="";
});

/* ================= Render ================= */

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

    const row = document.createElement("tr");

    row.innerHTML = `
      <td class="p-2">
        <img src="../${t.image}" class="w-12 h-12 rounded-full object-cover">
      </td>
      <td>${t.name}</td>
      <td>${t.role}</td>
      <td class="max-w-xs truncate">${t.message}</td>
      <td class="text-right space-x-3">
        <button onclick="editItem(${i})" class="text-cyan-600">Edit</button>
        <button onclick="deleteItem(${i})" class="text-red-600">Delete</button>
      </td>
    `;

    table.appendChild(row);
  });
}

/* ================= Actions ================= */

window.editItem = i =>{

  const t = testimonialData[i];

  nameInput.value = t.name;
  roleInput.value = t.role;
  msgInput.value = t.message;
  imagePath.value = t.image;

  preview.src = "../" + t.image;
  preview.classList.remove("hidden");

  editIndex = i;

  window.scrollTo({top:0,behavior:"smooth"});
};

window.deleteItem = async i =>{

  if(!confirm("Delete testimonial and image?")) return;

  const imgPath = testimonialData[i].image;

  if(imgPath){

    const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imgPath}`;
    const imgData = await github(imgURL);

    if(imgData){
      await github(imgURL,"DELETE",{
        message:"Delete testimonial image",
        sha: imgData.sha,
        branch: BRANCH
      });
    }
  }

  testimonialData.splice(i,1);
  await save();
};

/* ================= Init ================= */

loadTestimonials();
