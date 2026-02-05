import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

// 🔐 FIREBASE AUTH
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// 🔥 Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyCM0zPMHk_0Zoe5lgsF0Qvblv6PYkv8Rp8",
  authDomain: "mfugh-admin.firebaseapp.com",
  projectId: "mfugh-admin",
  storageBucket: "mfugh-admin.firebasestorage.app",
  messagingSenderId: "152654681292",
  appId: "1:152654681292:web:45fb55896c70a2d8931e69"
};

// Init Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// 🔒 Protect page
onAuthStateChanged(auth, user => {
  if (!user) window.location.href = "login.html";
});

// ================= ELEMENTS =================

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

const JSON_FILE = "data/college-partners.json";

// ================= GitHub API =================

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

// ================= Resize Image =================

function resizeImage(file, w=300, h=150){
  return new Promise(resolve=>{
    const img = new Image();
    const reader = new FileReader();

    reader.onload = e => img.src = e.target.result;

    img.onload = ()=>{
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img,0,0,w,h);
      resolve(canvas.toDataURL("image/png"));
    };

    reader.readAsDataURL(file);
  });
}

// ================= Upload Image =================

async function uploadImage(base64, path){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

  await github(url,"PUT",{
    message:"Upload college partner logo",
    content: base64.split(",")[1],
    branch: BRANCH
  });
}

// ================= Load JSON =================

async function loadJSON(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${JSON_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  partners = JSON.parse(atob(data.content));
  window.jsonSha = data.sha;

  renderTable();
}

// ================= Save JSON =================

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

// ================= Render Table =================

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

// ================= Edit =================

window.editPartner = i => {

  const p = partners[i];

  nameInput.value = p.name;
  linkInput.value = p.link;
  imagePath.value = p.image;

  const imgUrl = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${BRANCH}/${p.image}`;

  preview.src = imgUrl;
  preview.classList.remove("hidden");

  editIndex = i;
};

// ================= Delete =================

window.deletePartner = async i => {

  if(!confirm("Delete partner & logo?")) return;

  const imgPath = partners[i].image;

  const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imgPath}`;
  const imgData = await github(imgURL);

  await github(imgURL,"DELETE",{
    message:"Delete partner logo",
    sha: imgData.sha,
    branch: BRANCH
  });

  partners.splice(i,1);
  await saveJSON();
};

// ================= Upload Handler =================

async function handleUpload(file){

  // ⚡ Instant preview
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  // Resize for GitHub
  const resized = await resizeImage(file);

  const path = `images/partners/${Date.now()}-${file.name.replace(/\s+/g,"-")}`;
  imagePath.value = path;

  await uploadImage(resized, path);
}

// ================= Drag & Drop =================

dropZone.onclick = ()=> imageFile.click();

dropZone.ondragover = e =>{
  e.preventDefault();
  dropZone.classList.add("bg-gray-100");
};

dropZone.ondragleave = ()=>{
  dropZone.classList.remove("bg-gray-100");
};

dropZone.ondrop = e =>{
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

// ================= Submit =================

form.addEventListener("submit", async e=>{
  e.preventDefault();

  const obj = {
    name: nameInput.value,
    link: linkInput.value,
    image: imagePath.value
  };

  if(editIndex !== null){

    const oldImage = partners[editIndex].image;

    if(oldImage !== obj.image){

      const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${oldImage}`;
      const imgData = await github(imgURL);

      await github(imgURL,"DELETE",{
        message:"Delete old logo",
        sha: imgData.sha,
        branch: BRANCH
      });
    }

    partners[editIndex] = obj;
    editIndex = null;

  } else {
    partners.push(obj);
  }

  await saveJSON();

  form.reset();
  preview.classList.add("hidden");
});

// ================= Init =================

loadJSON();
