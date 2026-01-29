import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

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

const TEAM_FILE = "data/team.json";

/* ================= GitHub API ================= */

async function github(url, method="GET", body=null){

  const res = await fetch(url,{
    method,
    headers:{
      "Authorization": `token ${GITHUB_TOKEN}`,
      "Content-Type":"application/json"
    },
    body: body ? JSON.stringify(body) : null
  });

  return res.json();
}

/* ================= LOAD TEAM ================= */

async function loadTeam(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${TEAM_FILE}?ref=${BRANCH}`;

  const data = await github(url);

  if(!data.content){
    teamData = [];
    return;
  }

  teamData = JSON.parse(atob(data.content));
  window.teamSha = data.sha;

  renderTeam();
}

/* ================= SAVE TEAM ================= */

async function saveTeam(){

  const content = btoa(JSON.stringify(teamData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${TEAM_FILE}`;

  await github(url,"PUT",{
    message:"Update team via admin panel",
    content,
    sha: window.teamSha,
    branch: BRANCH
  });

  await loadTeam();
}

/* ================= IMAGE UPLOAD ================= */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/team/${name}`;

  // preview immediately
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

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

/* ================= ADD / EDIT ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const member = {
    name: nameInput.value,
    role: roleInput.value,
    category: categorySelect.value,
    linkedin: linkedinInput.value || "",
    github: githubInput.value || "",
    instagram: instagramInput.value || "",
    image: imagePath.value
  };

  if(editIndex === null){
    teamData.unshift(member);
  }else{
    teamData[editIndex] = {
      ...teamData[editIndex],
      ...member
    };
    editIndex = null;
  }

  await saveTeam();

  form.reset();
  preview.classList.add("hidden");
});

/* ================= RENDER ================= */

function renderTeam(){

  table.innerHTML = "";

  teamData.forEach((m,i)=>{

    const row = document.createElement("tr");
    row.className = "border-b border-white/5";

    row.innerHTML = `
      <td class="py-2">
        <!-- ❌ no leading slash -->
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

/* ================= ACTIONS ================= */

window.editMember = i => {

  const m = teamData[i];

  nameInput.value = m.name;
  roleInput.value = m.role;
  categorySelect.value = m.category;
  linkedinInput.value = m.linkedin || "";
  githubInput.value = m.github || "";
  instagramInput.value = m.instagram || "";
  imagePath.value = m.image;

  // ❌ no slash
  preview.src = "../" + m.image;
  preview.classList.remove("hidden");

  editIndex = i;

  window.scrollTo({ top:0, behavior:"smooth" });
};

window.deleteMember = async i => {

  if(!confirm("Delete member?")) return;

  teamData.splice(i,1);
  await saveTeam();
};

/* ================= INIT ================= */

loadTeam();
