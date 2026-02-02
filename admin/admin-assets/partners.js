import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../config.js";

const form = document.getElementById("partnerForm");
const table = document.getElementById("partnerTable");
const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const dropZone = document.getElementById("dropZone");

let partners = [];
let editIndex = null;

const JSON_FILE = "data/college-partners.json";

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

/* ================= Resize Image ================= */

function resizeImage(file, width=300, height=150){
  return new Promise(resolve=>{
    const img = new Image();
    const reader = new FileReader();

    reader.onload = e=>{
      img.src = e.target.result;
    };

    img.onload = ()=>{
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img,0,0,width,height);

      resolve(canvas.toDataURL("image/png"));
    };

    reader.readAsDataURL(file);
  });
}

/* ================= Upload Image ================= */

async function uploadImage(base64, path){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;

  await github(url,"PUT",{
    message:"Upload partner logo",
    content: base64.split(",")[1],
    branch: BRANCH
  });
}

/* ================= Load JSON ================= */

async function loadJSON(){

  const url=`https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${JSON_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  partners = JSON.parse(atob(data.content));
  window.jsonSha = data.sha;

  renderTable();
}

/* ================= Save JSON ================= */

async function saveJSON(){

  const url=`https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${JSON_FILE}`;

  await github(url,"PUT",{
    message:"Update college partners",
    content:btoa(JSON.stringify(partners,null,2)),
    sha: window.jsonSha,
    branch: BRANCH
  });

  loadJSON();
}

/* ================= Render ================= */

function renderTable(){

  table.innerHTML="";

  if(!partners.length){
    table.innerHTML=`
      <tr>
        <td colspan="4" class="py-6 text-center text-gray-400">
          No partners added yet
        </td>
      </tr>
    `;
    return;
  }

  partners.forEach((p,i)=>{

    table.innerHTML+=`
      <tr>
        <td class="p-3">
          <img src="/${p.image}" class="h-12 object-contain">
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

/* ================= Edit ================= */

window.editPartner = i =>{

  const p = partners[i];

  name.value = p.name;
  link.value = p.link;
  imagePath.value = p.image;

  preview.src = "/" + p.image;
  preview.classList.remove("hidden");

  editIndex = i;
};

/* ================= Delete (JSON + Image) ================= */

window.deletePartner = async i =>{

  if(!confirm("Delete partner and logo?")) return;

  const imgPath = partners[i].image;

  // Delete image from GitHub
  const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imgPath}`;
  const imgData = await github(imgURL);

  await github(imgURL,"DELETE",{
    message:"Delete partner image",
    sha: imgData.sha,
    branch: BRANCH
  });

  // Remove from JSON
  partners.splice(i,1);

  await saveJSON();
};

/* ================= Handle Upload ================= */

async function handleUpload(file){

  const resized = await resizeImage(file);

  const path = `images/partners/${Date.now()}-${file.name.replace(/\s+/g,"-")}`;

  imagePath.value = path;
  preview.src = resized;
  preview.classList.remove("hidden");

  await uploadImage(resized, path);
}

/* ================= Drag & Drop ================= */

dropZone.addEventListener("click",()=>imageFile.click());

dropZone.addEventListener("dragover",e=>{
  e.preventDefault();
  dropZone.classList.add("bg-gray-100");
});

dropZone.addEventListener("dragleave",()=>{
  dropZone.classList.remove("bg-gray-100");
});

dropZone.addEventListener("drop",e=>{
  e.preventDefault();
  dropZone.classList.remove("bg-gray-100");

  if(e.dataTransfer.files.length){
    handleUpload(e.dataTransfer.files[0]);
  }
});

imageFile.addEventListener("change",()=>{
  if(imageFile.files.length){
    handleUpload(imageFile.files[0]);
  }
});

/* ================= Submit ================= */

form.addEventListener("submit", async e=>{
  e.preventDefault();

  const obj = {
    name: name.value,
    link: link.value,
    image: imagePath.value
  };

  if(editIndex !== null){
    partners[editIndex] = obj;
    editIndex = null;
  } else {
    partners.push(obj);
  }

  await saveJSON();

  form.reset();
  preview.classList.add("hidden");
});

/* ================= Init ================= */

loadJSON();
