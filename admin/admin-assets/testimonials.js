import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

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

const FILE = "data/testimonials.json";

/* ===== GitHub helper ===== */

async function github(url,method="GET",body=null){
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

/* ===== LOAD ===== */

async function loadTestimonials(){

  const url=`https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}?ref=${BRANCH}`;

  const data=await github(url);

  if(!data.content){
    testimonialData=[];
    render();
    return;
  }

  testimonialData=JSON.parse(atob(data.content));
  window.fileSha=data.sha;

  render();
}

/* ===== SAVE ===== */

async function save(){

  const content=btoa(JSON.stringify(testimonialData,null,2));

  const url=`https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}`;

  await github(url,"PUT",{
    message:"Update testimonials",
    content,
    sha:window.fileSha,
    branch:BRANCH
  });

  loadTestimonials();
}

/* ===== IMAGE UPLOAD ===== */

imageFile.addEventListener("change",async()=>{

  const file=imageFile.files[0];
  if(!file) return;

  const name=Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value=`images/testimonials/${name}`;

  preview.src=URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64=await toBase64(file);

  const url=`https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload testimonial image",
    content:base64.split(",")[1],
    branch:BRANCH
  });
});

function toBase64(file){
  return new Promise(r=>{
    const fr=new FileReader();
    fr.onload=()=>r(fr.result);
    fr.readAsDataURL(file);
  });
}

/* ===== SUBMIT ===== */

form.addEventListener("submit",async e=>{

  e.preventDefault();

  const item={
    name:nameInput.value,
    role:roleInput.value,
    message:msgInput.value,
    image:imagePath.value
  };

  if(editIndex===null){
    testimonialData.unshift(item);
  }else{
    testimonialData[editIndex]={...testimonialData[editIndex],...item};
    editIndex=null;
  }

  await save();

  form.reset();
  preview.classList.add("hidden");
});

/* ===== RENDER ===== */

function render(){

  table.innerHTML="";

  if(!testimonialData.length){
    table.innerHTML=`<tr>
      <td colspan="5" class="py-6 text-gray-400 text-center">
        No testimonials yet
      </td></tr>`;
    return;
  }

  testimonialData.forEach((t,i)=>{

    const row=document.createElement("tr");

    row.innerHTML=`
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

/* ===== ACTIONS ===== */

window.editItem=i=>{
  const t=testimonialData[i];

  nameInput.value=t.name;
  roleInput.value=t.role;
  msgInput.value=t.message;
  imagePath.value=t.image;

  preview.src="../"+t.image;
  preview.classList.remove("hidden");

  editIndex=i;
};

window.deleteItem=async i=>{
  if(!confirm("Delete testimonial?")) return;
  testimonialData.splice(i,1);
  await save();
};

/* ===== INIT ===== */

loadTestimonials();
