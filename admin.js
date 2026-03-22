import { db } from "./firebase.js";
import { setDoc, doc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

// Web API key from Firebase project settings (provided)
const API_KEY = "AIzaSyCGzpRE7pBGMMtrTJx1aoLdppPlvRohxDs";

export async function createUser(email, password, name, username) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: true,
      }),
    }
  );

  const data = await res.json();

  if (data.localId) {
    // Save user profile
    await setDoc(doc(db, "users", data.localId), {
      name,
      email,
      username: username || null,
      role: "user",
      createdAt: Date.now()
    });

    // Also create a public username -> uid map for lookup
    if (username) {
      const uname = username.toLowerCase();
      await setDoc(doc(db, 'usernames', uname), {
        uid: data.localId,
        name,
        createdAt: Date.now()
      });
    }

    return data;
  }

  throw new Error(data.error?.message || 'Failed to create user');
}
