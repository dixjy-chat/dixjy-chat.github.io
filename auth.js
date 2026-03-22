import { auth, db } from "./firebase.js";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";

import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

export let currentUser = null;
export let isAdmin = false;
export let currentUserData = null;

export function login(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export function logout() {
  console.log('[Auth] Logging out');
  return signOut(auth);
}

onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;

    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      const data = userDoc.exists() ? userDoc.data() : null;

      currentUserData = data;
      isAdmin = data?.role === "admin";
    } catch (err) {
      console.error('Failed to load user doc', err);
      currentUserData = null;
      isAdmin = false;
    }

    document.body.classList.remove("logged-out");
    document.body.classList.add("logged-in");

  } else {
    currentUser = null;
    isAdmin = false;
    document.body.classList.remove("logged-in");
    document.body.classList.add("logged-out");
  }
});
