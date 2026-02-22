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

const membersInput = document.getElementById("members");
const plusBox = document.getElementById("membersPlus");
const form = document.getElementById("statsForm");
const saveAllBtn = document.getElementById("saveAllStats");

const FILE = "data/stats.json";

let fileSha = null;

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

/* ================= Load Stats ================= */

async function loadStats(){

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}?ref=${BRANCH}`;

  const data = await github(url);

  // If file doesn't exist yet
  if(!data || !data.content){
    membersInput.value = "";
    plusBox.checked = false;
    fileSha = null;
    return;
  }

  const stats = JSON.parse(fromBase64Utf8(data.content));
  fileSha = data.sha;

  membersInput.value = stats.members || "";
  plusBox.checked = stats.membersPlus || false;
}

/* ================= Save Stats ================= */

form.addEventListener("submit", async e => {

  e.preventDefault();

  const members = Number(membersInput.value);

  if(!membersInput.value || isNaN(members)){
    alert("⚠ Please enter a valid number");
    return;
  }

  const stats = {
    members: members,
    membersPlus: plusBox.checked
  };

  const content = toBase64Utf8(JSON.stringify(stats, null, 2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}`;

  const payload = {
    message: "Update community members count",
    content,
    branch: BRANCH
  };

  // If file already exists include sha
  if(fileSha){
    payload.sha = fileSha;
  }

  await github(url,"PUT", payload);

  alert("✅ Community members updated successfully!");

  loadStats(); // reload latest sha
});

saveAllBtn.addEventListener("click", () => {
  form.requestSubmit();
});

/* ================= Init ================= */

loadStats();
