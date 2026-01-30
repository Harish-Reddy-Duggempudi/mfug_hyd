import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

const form = document.getElementById("blogForm");
const table = document.getElementById("blogTable");

const titleInput = document.getElementById("title");
const linkInput = document.getElementById("link");
const featuredBox = document.getElementById("featured");

const imageFile = document.getElementById("imageFile");
const imagePath = document.getElementById("imagePath");
const preview = document.getElementById("preview");

let blogData = [];
let editIndex = null;

const BLOG_FILE = "data/blogs.json";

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

/* ================= LOAD BLOGS ================= */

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

  const content = btoa(JSON.stringify(blogData,null,2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${BLOG_FILE}`;

  await github(url,"PUT",{
    message:"Update blogs",
    content,
    sha: window.blogSha,
    branch: BRANCH
  });

  await loadBlogs();
}

/* ================= IMAGE UPLOAD ================= */

imageFile.addEventListener("change", async ()=>{

  const file = imageFile.files[0];
  if(!file) return;

  const name = Date.now()+"-"+file.name.replace(/\s+/g,"-");
  imagePath.value = `images/blogs/${name}`;

  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  const base64 = await toBase64(file);

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${imagePath.value}`;

  await github(url,"PUT",{
    message:"Upload blog image",
    content: base64.split(",")[1],
    branch: BRANCH
  });
});

function toBase64(file){
  return new Promise(resolve=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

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
  }else{
    blogData[editIndex] = {
      ...blogData[editIndex],
      ...blog
    };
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
    table.innerHTML = `
      <tr>
        <td colspan="5" class="py-6 text-gray-400 text-center">
          No blogs added yet
        </td>
      </tr>`;
    return;
  }

  blogData.forEach((b,i)=>{

    const row = document.createElement("tr");

    row.innerHTML = `
      <td class="p-3">
        <img src="../${b.image}" 
             class="w-20 h-12 object-cover rounded">
      </td>

      <td>${b.title}</td>

      <td>
        <a href="${b.link}" target="_blank"
           class="text-blue-600 hover:underline">
           Open
        </a>
      </td>

      <td class="text-center">
        ${b.featured ? "⭐" : ""}
      </td>

      <td class="text-right space-x-3 p-3">
        <button onclick="editBlog(${i})"
                class="text-cyan-600">
          Edit
        </button>

        <button onclick="deleteBlog(${i})"
                class="text-red-600">
          Delete
        </button>
      </td>
    `;

    table.appendChild(row);
  });
}

/* ================= ACTIONS ================= */

window.editBlog = i =>{

  const b = blogData[i];

  titleInput.value = b.title;
  linkInput.value = b.link;
  imagePath.value = b.image;
  featuredBox.checked = b.featured;

  preview.src = "../" + b.image;
  preview.classList.remove("hidden");

  editIndex=i;

  window.scrollTo({top:0,behavior:"smooth"});
};

window.deleteBlog = async i =>{

  if(!confirm("Delete blog?")) return;

  blogData.splice(i,1);
  await saveBlogs();
};

/* ================= INIT ================= */

loadBlogs();
