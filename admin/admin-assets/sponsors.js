import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

const form = document.getElementById("sponsorForm");
const table = document.getElementById("sponsorTable");

const nameInput = document.getElementById("name");
const linkInput = document.getElementById("link");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

let sponsorData = [];
let editIndex = null;

const SPONSOR_FILE = "data/sponsors.json";

/* ================= GITHUB API ================= */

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

/* ================= LOAD SPONSORS ================= */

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

/* ================= SAVE ================= */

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

/* ================= IMAGE UPLOAD ================= */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/sponsors/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload sponsor logo",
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

  const sponsor = {
    name: nameInput.value,
    link: linkInput.value,
    image: imagePath.value
  };

  if(editIndex === null){
    sponsorData.unshift(sponsor);
  }else{
    sponsorData[editIndex] = {
      ...sponsorData[editIndex],
      ...sponsor
    };
    editIndex=null;
  }

  await saveSponsors();

  form.reset();
  preview.classList.add("hidden");
});

/* ================= RENDER ================= */

function renderSponsors(){

  table.innerHTML="";

  if(!sponsorData.length){
    table.innerHTML = `
      <tr>
        <td colspan="4" class="py-6 text-gray-400 text-center">
          No sponsors added yet
        </td>
      </tr>`;
    return;
  }

  sponsorData.forEach((s,i)=>{

    const row = document.createElement("tr");

    row.innerHTML = `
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
        <button onclick="editSponsor(${i})"
                class="text-cyan-600">
          Edit
        </button>

        <button onclick="deleteSponsor(${i})"
                class="text-red-600">
          Delete
        </button>
      </td>
    `;

    table.appendChild(row);
  });
}

/* ================= ACTIONS ================= */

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

window.deleteSponsor = async i =>{

  if(!confirm("Delete sponsor?")) return;

  sponsorData.splice(i,1);
  await saveSponsors();
};

/* ================= INIT ================= */

loadSponsors();
