// Firebase SDK
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";


// ✅ YOUR REAL FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyCM0zPMHk_0Zoe5lgsF0Qvblv6PYkv8Rp8",
  authDomain: "mfugh-admin.firebaseapp.com",
  projectId: "mfugh-admin",
  storageBucket: "mfugh-admin.firebasestorage.app",
  messagingSenderId: "152654681292",
  appId: "1:152654681292:web:45fb55896c70a2d8931e69",
  measurementId: "G-HDJZDRKW19"
};


// 🔥 Init Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);


// ================= LOGIN =================

window.login = async function(){

  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;
  const msg = document.getElementById("msg");

  try{
    await signInWithEmailAndPassword(auth,email,password);
    window.location.href = "dashboard.html";
  }
  catch(err){
    msg.innerText = "❌ Invalid email or password";
  }
};


// ================= PROTECT ADMIN =================

onAuthStateChanged(auth,(user)=>{

  if(!user){
    if(window.location.pathname.includes("dashboard.html")){
      window.location.href="login.html";
    }
  }

});


// ================= LOGOUT =================

window.logout = function(){
  signOut(auth).then(()=>{
    window.location.href="login.html";
  });
};
