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

const BLOG_FILE = "data/blogs.json";

/* ================= GITHUB ================= */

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

/* ================= RESIZE IMAGE ================= */

function resizeImage(file, w=600, h=350){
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

/* ================= UPLOAD IMAGE ================= */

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
  imagePath.value = path;

  preview.src = resized;
  preview.classList.remove("hidden");

  await uploadImage(resized,path);
}

/* ================= DRAG & DROP ================= */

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

/* ================= ADD / EDIT ================= */

form.addEventListener("submit", async e=>{

  e.preventDefault();

  const blog = {
    title: titleInput.value,
    link: linkInput.value,
    image: imagePath.value,
    featured: featuredBox.checked
  };

  if(editIndex === null){
    blogData.unshift(blog);
  } else {
    blogData[editIndex] = blog;
    editIndex=null;
  }

  await saveBlogs();

  form.reset();
  preview.classList.add("hidden");
});

/* ================= RENDER ================= */

function renderBlogs(){

  table.innerHTML="";

  if(!blogData.length){
    table.innerHTML=`
      <tr>
        <td colspan="5" class="py-6 text-center text-gray-400">
          No blogs added yet
        </td>
      </tr>
    `;
    return;
  }

  blogData.forEach((b,i)=>{

    table.innerHTML+=`
      <tr>
        <td class="p-3">
          <img src="/${b.image}" class="w-20 h-12 object-cover rounded">
        </td>

        <td>${b.title}</td>

        <td>
          <a href="${b.link}" target="_blank"
             class="text-blue-600 underline">
             Open
          </a>
        </td>

        <td class="text-center">
          ${b.featured ? "⭐" : ""}
        </td>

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

  editIndex=i;

  window.scrollTo({top:0,behavior:"smooth"});
};

/* ===== DELETE BLOG + IMAGE ===== */

window.deleteBlog = async i =>{

  if(!confirm("Delete blog and image?")) return;

  const imgPath = blogData[i].image;

  // delete image file
  const imgURL = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imgPath}`;
  const imgData = await github(imgURL);

  await github(imgURL,"DELETE",{
    message:"Delete blog image",
    sha: imgData.sha,
    branch: BRANCH
  });

  // delete JSON entry
  blogData.splice(i,1);

  await saveBlogs();
};

/* ================= INIT ================= */

loadBlogs();
