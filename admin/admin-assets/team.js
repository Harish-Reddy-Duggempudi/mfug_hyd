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
const bioInput = document.getElementById("bio");
const badgeInput = document.getElementById("badge");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const saveAllBtn = document.getElementById("saveAllTeam");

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

  teamData = JSON.parse(fromBase64Utf8(data.content));
  teamSha = data.sha;

  renderTeam();
}

/* ================= Save Team ================= */

async function saveTeam(){

  const content = toBase64Utf8(JSON.stringify(teamData,null,2));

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

function renderCategoryOptions(selected){
  const options = ["lead", "core", "member"];
  return options.map(opt => `
    <option value="${opt}" ${opt === selected ? "selected" : ""}>${opt}</option>
  `).join("");
}

async function deleteImageByPath(path){
  if(!path) return;

  const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
  const imgData = await github(imgURL);

  if(imgData){
    await github(imgURL,"DELETE",{
      message:"Delete team image",
      sha: imgData.sha,
      branch: BRANCH
    });
  }
}

/* ================= Add / Edit ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const member = {
    name: nameInput.value.trim(),
    role: roleInput.value.trim(),
    category: categorySelect.value,
    bio: bioInput.value.trim() || "",
    badge: badgeInput.value.trim() || "",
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
        <td colspan="8" class="py-6 text-gray-400 text-center">
          No team members added yet
        </td>
      </tr>`;
    return;
  }

  teamData.forEach((m,i)=>{

    const row = document.createElement("tr");
    row.className="border-b border-white/5";
    row.setAttribute("data-team-row", "");
    row.setAttribute("data-index", i);

    row.innerHTML=`
      <td class="py-2 align-top">
        <img src="../${m.image}" class="w-full max-w-xs h-40 rounded-lg object-cover shadow">
        <input class="mt-2 border p-2 rounded w-full text-xs" data-field="image" value="${m.image}">
        <input type="file" class="mt-2 text-xs w-full" data-image-file accept="image/*">
      </td>
      <td class="align-top">
        <input class="border p-2 rounded w-full text-xs" data-field="name" value="${m.name}">
      </td>
      <td class="align-top">
        <input class="border p-2 rounded w-full text-xs" data-field="role" value="${m.role}">
      </td>
      <td class="align-top">
        <select class="border p-2 rounded w-full text-xs" data-field="category">
          ${renderCategoryOptions(m.category)}
        </select>
      </td>
      <td class="align-top">
        <textarea class="border p-2 rounded w-full text-xs h-20" data-field="bio">${m.bio || ""}</textarea>
      </td>
      <td class="align-top">
        ${m.badge && m.badge.toLowerCase().includes("gold")
          ? `<img src='http://127.0.0.1:3000/images/badges/microsoft-student-ambassador-gold.png' alt='Gold Badge' style='height:24px;width:auto;display:inline-block;'>`
          : `<span style="font-size: 0.85em;">${m.badge || ""}</span>`}
      </td>
      <td class="align-top">
        <input class="border p-2 rounded w-full text-xs" data-field="linkedin" value="${m.linkedin || ""}">
      </td>
      <td class="align-top">
        <input class="border p-2 rounded w-full text-xs" data-field="github" value="${m.github || ""}">
      </td>
      <td class="align-top">
        <input class="border p-2 rounded w-full text-xs" data-field="instagram" value="${m.instagram || ""}">
      </td>
      <td class="space-x-3 align-top">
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
  bioInput.value = m.bio || "";
  badgeInput.value = m.badge || "";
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

saveAllBtn.addEventListener("click", async () => {
  if(!confirm("Save all team changes?")) return;

  const rows = Array.from(document.querySelectorAll("[data-team-row]"));
  const updated = [];
  const uploads = [];

  rows.forEach((row, idx) => {
    const nameValue = row.querySelector("[data-field='name']")?.value.trim() || "";
    const roleValue = row.querySelector("[data-field='role']")?.value.trim() || "";
    const categoryValue = row.querySelector("[data-field='category']")?.value || "";
    const bioValue = row.querySelector("[data-field='bio']")?.value.trim() || "";
    const badgeValue = row.querySelector("[data-field='badge']")?.value.trim() || "";
    const linkedinValue = row.querySelector("[data-field='linkedin']")?.value.trim() || "";
    const githubValue = row.querySelector("[data-field='github']")?.value.trim() || "";
    const instagramValue = row.querySelector("[data-field='instagram']")?.value.trim() || "";

    const imageInput = row.querySelector("[data-field='image']");
    const fileInput = row.querySelector("[data-image-file]");

    let imagePathValue = imageInput?.value.trim() || teamData[idx]?.image || "";
    const file = fileInput?.files?.[0];

    if(file){
      const safeName = file.name.replace(/\s+/g, "-");
      imagePathValue = `images/team/${Date.now()}-${idx}-${safeName}`;
      uploads.push({
        file,
        path: imagePathValue,
        oldPath: teamData[idx]?.image
      });
    }

    updated.push({
      name: nameValue,
      role: roleValue,
      category: categoryValue,
      bio: bioValue,
      badge: badgeValue,
      linkedin: linkedinValue,
      github: githubValue,
      instagram: instagramValue,
      image: imagePathValue
    });
  });

  for(const task of uploads){
    const base64 = await toBase64(task.file);
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${task.path}`;
    await github(url,"PUT",{
      message:"Upload team image",
      content: base64.split(",")[1],
      branch: BRANCH
    });

    if(task.oldPath && task.oldPath !== task.path){
      await deleteImageByPath(task.oldPath);
    }
  }

  teamData = updated;
  await saveTeam();
});

loadTeam();
