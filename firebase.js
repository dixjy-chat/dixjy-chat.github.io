import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

// Your web app's Firebase configuration (provided)
const firebaseConfig = {
  apiKey: "AIzaSyCGzpRE7pBGMMtrTJx1aoLdppPlvRohxDs",
  authDomain: "dixjy-chat.firebaseapp.com",
  projectId: "dixjy-chat",
  storageBucket: "dixjy-chat.firebasestorage.app",
  messagingSenderId: "359585519464",
  appId: "1:359585519464:web:d1d593b5f57fa84e6528dd"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
