import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

/* 🔐 FIREBASE AUTH */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
  getAuth, 
  onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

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

/* ================= DOM ================= */

const form = document.getElementById("blogForm");
const table = document.getElementById("blogTable");

const titleInput = document.getElementById("title");
const linkInput = document.getElementById("link");
const featuredBox = document.getElementById("featured");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");
const dropZone = document.getElementById("dropZone");

let blogData = [];
let editIndex = null;
let oldImagePath = null;

const BLOG_FILE = "data/blogs.json";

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
  return res.json();
}

/* ================= IMAGE RESIZE ================= */

function resizeImage(file, w=600, h=350){
  return new Promise(resolve=>{
    const img = new Image();
    const reader = new FileReader();

    reader.onload = e => img.src = e.target.result;

    img.onload = ()=>{
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img,0,0,w,h);
      resolve(canvas.toDataURL("image/jpeg",0.85));
    };

    reader.readAsDataURL(file);
  });
}

/* ================= LOAD ================= */

async function loadBlogs(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${BLOG_FILE}?ref=${BRANCH}`;
  const data = await github(url);

  if(!data.content){
    blogData=[];
    renderBlogs();
    return;
  }

  blogData = JSON.parse(atob(data.content));
  window.blogSha = data.sha;
  renderBlogs();
}

/* ================= SAVE ================= */

async function saveBlogs(){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${BLOG_FILE}`;

  await github(url,"PUT",{
    message:"Update blogs",
    content: btoa(JSON.stringify(blogData,null,2)),
    sha: window.blogSha,
    branch: BRANCH
  });

  loadBlogs();
}

/* ================= IMAGE UPLOAD ================= */

async function uploadImage(base64,path){
  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
  await github(url,"PUT",{
    message:"Upload blog image",
    content: base64.split(",")[1],
    branch: BRANCH
  });
}

/* ================= HANDLE UPLOAD ================= */

async function handleUpload(file){
  const resized = await resizeImage(file);
  const path = `images/blogs/${Date.now()}-${file.name.replace(/\s+/g,"-")}`;

  if(editIndex !== null) oldImagePath = imagePath.value;

  imagePath.value = path;
  preview.src = resized;
  preview.classList.remove("hidden");

  await uploadImage(resized,path);

  if(oldImagePath){
    await safeDeleteImage(oldImagePath);
    oldImagePath = null;
  }
}

/* ================= DRAG & DROP ================= */

dropZone.onclick = ()=>imageFile.click();

dropZone.ondragover = e =>{
  e.preventDefault();
  dropZone.classList.add("bg-gray-100");
};

dropZone.ondragleave = ()=>dropZone.classList.remove("bg-gray-100");

dropZone.ondrop = e =>{
  e.preventDefault();
  dropZone.classList.remove("bg-gray-100");
  if(e.dataTransfer.files.length) handleUpload(e.dataTransfer.files[0]);
};

imageFile.onchange = ()=>{
  if(imageFile.files.length) handleUpload(imageFile.files[0]);
};

/* ================= ADD / EDIT ================= */

form.onsubmit = async e =>{
  e.preventDefault();

  if(!titleInput.value || !linkInput.value || !imagePath.value){
    alert("All fields required");
    return;
  }

  const blog = {
    title: titleInput.value,
    link: linkInput.value,
    image: imagePath.value,
    featured: featuredBox.checked
  };

  editIndex === null
    ? blogData.unshift(blog)
    : blogData[editIndex] = blog;

  editIndex = null;
  await saveBlogs();

  form.reset();
  imagePath.value="";
  preview.classList.add("hidden");
};

/* ================= RENDER ================= */

function renderBlogs(){
  table.innerHTML="";

  if(!blogData.length){
    table.innerHTML=`<tr><td colspan="5" class="py-6 text-center text-gray-400">No blogs added yet</td></tr>`;
    return;
  }

  blogData.forEach((b,i)=>{
    table.innerHTML+=`
      <tr>
        <td class="p-3"><img src="/${b.image}" class="w-20 h-12 rounded"></td>
        <td>${b.title}</td>
        <td><a href="${b.link}" target="_blank" class="text-blue-600 underline">Open</a></td>
        <td class="text-center">${b.featured ? "⭐" : ""}</td>
        <td class="text-right space-x-2 p-3">
          <button onclick="editBlog(${i})" class="text-cyan-600">Edit</button>
          <button onclick="deleteBlog(${i})" class="text-red-600">Delete</button>
        </td>
      </tr>
    `;
  });
}

/* ================= ACTIONS ================= */

window.editBlog = i =>{
  const b = blogData[i];
  titleInput.value = b.title;
  linkInput.value = b.link;
  imagePath.value = b.image;
  featuredBox.checked = b.featured;
  preview.src = "/" + b.image;
  preview.classList.remove("hidden");
  editIndex = i;
  window.scrollTo({top:0,behavior:"smooth"});
};

/* ================= SAFE DELETE ================= */

async function safeDeleteImage(path){
  try{
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${path}`;
    const data = await github(url);
    if(data?.sha){
      await github(url,"DELETE",{
        message:"Delete image",
        sha:data.sha,
        branch:BRANCH
      });
    }
  }catch{
    console.warn("Image not found");
  }
}

window.deleteBlog = async i =>{
  if(!confirm("Delete blog and image?")) return;
  await safeDeleteImage(blogData[i].image);
  blogData.splice(i,1);
  await saveBlogs();
};

/* ================= INIT ================= */

loadBlogs();
