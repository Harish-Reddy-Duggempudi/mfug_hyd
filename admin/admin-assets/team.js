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

const form = document.getElementById("teamForm");
const table = document.getElementById("teamTable");

const nameInput = document.getElementById("name");
const roleInput = document.getElementById("role");
const categorySelect = document.getElementById("category");
const linkedinInput = document.getElementById("linkedin");
const githubInput = document.getElementById("github");
const instagramInput = document.getElementById("instagram");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

let teamData = [];
let editIndex = null;
let teamSha = null;

const TEAM_FILE = "data/team.json";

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

/* ================= Load Team ================= */

async function loadTeam(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${TEAM_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data || !data.content){
    teamData = [];
    teamSha = null;
    renderTeam();
    return;
  }

  teamData = JSON.parse(atob(data.content));
  teamSha = data.sha;

  renderTeam();
}

/* ================= Save Team ================= */

async function saveTeam(){

  const content = btoa(JSON.stringify(teamData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${TEAM_FILE}`;

  const payload = {
    message:"Update team via admin panel",
    content,
    branch: BRANCH
  };

  if(teamSha) payload.sha = teamSha;

  await github(url,"PUT",payload);

  await loadTeam();
}

/* ================= Image Upload ================= */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  const path = `images/team/${name}`;

  imagePath.value = path;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

  await github(url,"PUT",{
    message:"Upload team image",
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

/* ================= Add / Edit ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const member = {
    name: nameInput.value.trim(),
    role: roleInput.value.trim(),
    category: categorySelect.value,
    linkedin: linkedinInput.value || "",
    github: githubInput.value || "",
    instagram: instagramInput.value || "",
    image: imagePath.value
  };

  if(!member.name || !member.role || !member.category){
    alert("⚠ Please fill required fields");
    return;
  }

  // 🧹 Delete old image if editing & changed
  if(editIndex !== null){

    const oldImage = teamData[editIndex].image;

    if(oldImage && oldImage !== member.image){

      const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${oldImage}`;
      const imgData = await github(imgURL);

      if(imgData){
        await github(imgURL,"DELETE",{
          message:"Delete old team image",
          sha: imgData.sha,
          branch: BRANCH
        });
      }
    }

    teamData[editIndex] = member;
    editIndex = null;

  } else {

    teamData.unshift(member);
  }

  await saveTeam();

  form.reset();
  preview.classList.add("hidden");
  imagePath.value="";
});

/* ================= Render ================= */

function renderTeam(){

  table.innerHTML="";

  if(!teamData.length){
    table.innerHTML = `
      <tr>
        <td colspan="5" class="py-6 text-gray-400 text-center">
          No team members added yet
        </td>
      </tr>`;
    return;
  }

  teamData.forEach((m,i)=>{

    const row = document.createElement("tr");
    row.className="border-b border-white/5";

    row.innerHTML=`
      <td class="py-2">
        <img src="../${m.image}" class="w-16 h-16 rounded object-cover">
      </td>
      <td>${m.name}</td>
      <td>${m.role}</td>
      <td>${m.category}</td>
      <td class="space-x-3">
        <button onclick="editMember(${i})" class="text-cyan-400">Edit</button>
        <button onclick="deleteMember(${i})" class="text-red-400">Delete</button>
      </td>
    `;

    table.appendChild(row);
  });
}

/* ================= Actions ================= */

window.editMember = i =>{

  const m = teamData[i];

  nameInput.value = m.name;
  roleInput.value = m.role;
  categorySelect.value = m.category;
  linkedinInput.value = m.linkedin;
  githubInput.value = m.github;
  instagramInput.value = m.instagram;
  imagePath.value = m.image;

  preview.src = "../" + m.image;
  preview.classList.remove("hidden");

  editIndex = i;

  window.scrollTo({top:0,behavior:"smooth"});
};

window.deleteMember = async i =>{

  if(!confirm("Delete member and image?")) return;

  const imgPath = teamData[i].image;

  if(imgPath){
    const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imgPath}`;
    const imgData = await github(imgURL);

    if(imgData){
      await github(imgURL,"DELETE",{
        message:"Delete team image",
        sha: imgData.sha,
        branch: BRANCH
      });
    }
  }

  teamData.splice(i,1);
  await saveTeam();
};

/* ================= Init ================= */

loadTeam();
