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

const form = document.getElementById("sponsorForm");
const table = document.getElementById("sponsorTable");

const nameInput = document.getElementById("name");
const linkInput = document.getElementById("link");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

let sponsorData = [];
let editIndex = null;
let selectedImageFile = null;

const SPONSOR_FILE = "data/sponsors.json";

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

async function loadSponsors(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPONSOR_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data.content){
    sponsorData=[];
    renderSponsors();
    return;
  }

  sponsorData = JSON.parse(atob(data.content));
  window.sponsorSha = data.sha;

  renderSponsors();
}

/* ================= Save ================= */

async function saveSponsors(){

  const content = btoa(JSON.stringify(sponsorData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${SPONSOR_FILE}`;

  await github(url,"PUT",{
    message:"Update sponsors",
    content,
    sha: window.sponsorSha,
    branch: BRANCH
  });

  await loadSponsors();
}

/* ================= Preview Only ================= */

imageFile.addEventListener("change", ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  selectedImageFile = file;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/sponsors/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");
});

/* ================= Upload Image ================= */

async function uploadImage(){

  if(!selectedImageFile) return;

  const base64 = await toBase64(selectedImageFile);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload sponsor logo",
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
    message:"Delete old sponsor image",
    sha: imgData.sha,
    branch: BRANCH
  });
}

/* ================= Submit ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const sponsor = {
    name: nameInput.value,
    link: linkInput.value,
    image: imagePath.value
  };

  // ✏ Edit
  if(editIndex !== null){

    const oldImage = sponsorData[editIndex].image;

    if(oldImage !== sponsor.image && selectedImageFile){
      await deleteImage(oldImage);
    }

    if(selectedImageFile){
      await uploadImage();
    }

    sponsorData[editIndex] = sponsor;
    editIndex = null;

  } 
  // ➕ New sponsor
  else {

    if(selectedImageFile){
      await uploadImage();
    }

    sponsorData.unshift(sponsor);
  }

  await saveSponsors();

  form.reset();
  preview.classList.add("hidden");
});

/* ================= Render ================= */

function renderSponsors(){

  table.innerHTML="";

  if(!sponsorData.length){
    table.innerHTML=`
      <tr>
        <td colspan="4" class="py-6 text-gray-400 text-center">
          No sponsors added yet
        </td>
      </tr>`;
    return;
  }

  sponsorData.forEach((s,i)=>{

    table.innerHTML+=`
      <tr>
        <td class="p-3">
          <img src="../${s.image}" 
               class="w-20 h-12 object-contain rounded">
        </td>

        <td>${s.name}</td>

        <td>
          <a href="${s.link}" target="_blank"
             class="text-blue-600 hover:underline">
             Visit
          </a>
        </td>

        <td class="text-right space-x-3 p-3">
          <button onclick="editSponsor(${i})" class="text-cyan-600">Edit</button>
          <button onclick="deleteSponsor(${i})" class="text-red-600">Delete</button>
        </td>
      </tr>
    `;
  });
}

/* ================= Edit ================= */

window.editSponsor = i =>{

  const s = sponsorData[i];

  nameInput.value = s.name;
  linkInput.value = s.link;
  imagePath.value = s.image;

  preview.src = "../" + s.image;
  preview.classList.remove("hidden");

  editIndex=i;
  window.scrollTo({top:0,behavior:"smooth"});
};

/* ================= Delete ================= */

window.deleteSponsor = async i =>{

  if(!confirm("Delete sponsor?")) return;

  const img = sponsorData[i].image;

  await deleteImage(img);

  sponsorData.splice(i,1);
  await saveSponsors();
};

/* ================= Init ================= */

loadSponsors();
