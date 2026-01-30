import {
  GITHUB_USERNAME,
  GITHUB_REPO,
  BRANCH,
  GITHUB_TOKEN
} from "../../config.js";

const membersInput = document.getElementById("members");
const plusBox = document.getElementById("membersPlus");
const form = document.getElementById("statsForm");

const FILE = "data/stats.json";

/* ===== GitHub helper ===== */

async function github(url, method="GET", body=null){

  const res = await fetch(url,{
    method,
    headers:{
      Authorization:`token ${GITHUB_TOKEN}`,
      "Content-Type":"application/json"
    },
    body: body ? JSON.stringify(body) : null
  });

  if(!res.ok){
    console.error("GitHub error:",res.status);
    return null;
  }

  return res.json();
}

/* ===== LOAD MEMBERS ONLY ===== */

async function loadStats(){

  try{

    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}?ref=${BRANCH}`;

    const data = await github(url);

    if(!data || !data.content) return;

    const stats = JSON.parse(atob(data.content));
    window.fileSha = data.sha;

    membersInput.value = stats.members || "";
    plusBox.checked = stats.membersPlus || false;

  }catch(err){
    console.error("Load stats error:", err);
  }
}

/* ===== SAVE MEMBERS ONLY ===== */

form.addEventListener("submit", async e => {

  e.preventDefault();

  const members = Number(membersInput.value);

  if(isNaN(members)){
    alert("Please enter valid number");
    return;
  }

  const stats = {
    members: members,
    membersPlus: plusBox.checked
  };

  const content = btoa(JSON.stringify(stats, null, 2));

  const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${FILE}`;

  await github(url,"PUT",{
    message:"Update community members count",
    content,
    sha: window.fileSha,
    branch: BRANCH
  });

  alert("Community members updated successfully ✅");
});

/* ===== INIT ===== */

loadStats();
