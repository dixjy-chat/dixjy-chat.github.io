import { login, logout, currentUser } from "./auth.js";
import { sendMessage, listenMessages, createConversation, listenConversationsForUser, updateConversationMetadata, getUserProfile } from "./chat.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { db } from "./firebase.js";

// ===== STATE =====
let appState = {
  currentConversation: null,
  messagesUnsub: null,
  conversationsUnsub: null,
  conversationsList: []
};

// ===== AUTH =====
window.handleLogin = async () => {
  const email = document.getElementById("email")?.value?.trim();
  const password = document.getElementById("password")?.value?.trim();
  
  if (!email || !password) return alert('Enter email and password');

  document.getElementById('loginBtn').disabled = true;
  document.getElementById('loginBtn').innerText = 'Logging in...';

  try {
    console.log('[App:Auth] Logging in:', email);
    await login(email, password);
    console.log('[App:Auth] Login successful');
  } catch (err) {
    console.error('[App:Auth] Login failed:', err.message);
    alert(`Login failed: ${err.message}`);
    document.getElementById('loginBtn').disabled = false;
    document.getElementById('loginBtn').innerText = 'Login';
  }
};

window.handleLogout = async () => {
  console.log('[App:Auth] Logging out');

  // Unsubscribe from listeners
  if (appState.messagesUnsub) {
    console.log('[App] Unsubscribing from messages');
    appState.messagesUnsub();
  }
  if (appState.conversationsUnsub) {
    console.log('[App] Unsubscribing from conversations');
    appState.conversationsUnsub();
  }

  // Clear state
  appState.currentConversation = null;
  appState.messagesUnsub = null;
  appState.conversationsUnsub = null;
  appState.conversationsList = [];

  // Hide input bar
  const inputBar = document.querySelector(".chat-input-bar");
  if (inputBar) {
    inputBar.classList.remove("visible");
  }

  try {
    await logout();
    console.log('[App:Auth] Logged out successfully');
    document.getElementById('userDisplay').innerText = '';
  } catch (err) {
    console.error('[App:Auth] Logout failed:', err);
    alert(`Logout failed: ${err.message}`);
  }
};

// ===== MESSAGES =====
async function openConversation(convId) {
  console.log(`[App] 💬 Opening conversation: ${convId}`);
  
  // Unsubscribe from previous conversation
  if (appState.messagesUnsub) {
    console.log('[App] Unsubscribing from previous messages');
    appState.messagesUnsub();
  }

  appState.currentConversation = convId;
  const messagesContainer = document.getElementById("messages");
  const inputBar = document.querySelector(".chat-input-bar");

  if (messagesContainer) {
    messagesContainer.innerHTML = '<div style="text-align: center; padding: 20px; color: #888;">Loading messages...</div>';
  }

  // Show input bar when conversation is opened
  if (inputBar) {
    inputBar.classList.add("visible");
  }

  appState.messagesUnsub = listenMessages(
    convId,
    (messages) => {
      console.log(`[App] Got ${messages.length} messages for ${convId}`);
      const container = document.getElementById("messages");
      if (!container) return;

      container.innerHTML = "";
      
      if (messages.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 20px; color: #888;">No messages yet</div>';
        return;
      }

      messages.forEach(msg => {
        const isSent = msg.senderId === currentUser?.uid;
        const msgDiv = document.createElement("div");
        msgDiv.className = `message ${isSent ? "sent" : "received"}`;
        msgDiv.textContent = msg.text;
        container.appendChild(msgDiv);
      });

      container.scrollTop = container.scrollHeight;
    },
    (error) => {
      console.error('[App] ❌ Message listener error:', error);
      const container = document.getElementById("messages");
      if (container) {
        container.innerHTML = `<div style="text-align: center; padding: 20px; color: #f88;">Error: ${error.message}</div>`;
      }
    }
  );
}

window.sendMessage = async () => {
  const input = document.getElementById("messageInput");
  const text = input?.value?.trim();
  
  if (!text) return;
  if (!currentUser?.uid) return alert('Not logged in');
  if (!appState.currentConversation) return alert('No conversation selected');

  input.disabled = true;
  input.value = '';

  try {
    console.log(`[App] 📤 Sending message to ${appState.currentConversation}: "${text.substring(0, 30)}..."`);
    await sendMessage(appState.currentConversation, text, currentUser.uid);
    console.log(`[App] ✅ Message sent`);
    
    await updateConversationMetadata(appState.currentConversation, text);
    console.log(`[App] ✅ Metadata updated`);
  } catch (err) {
    console.error('[App] ❌ Send failed:', err);
    alert(`Send failed: ${err.message}`);
    input.value = text;
  } finally {
    input.disabled = false;
    input.focus();
  }
};

// ===== CONVERSATIONS =====
async function startConversationWithUser(usernameInput) {
  const rawUsername = usernameInput?.value?.trim();
  if (!rawUsername) return alert('Enter username like @john');
  if (!currentUser?.uid) return alert('Not logged in');

  const username = (rawUsername.startsWith('@') ? rawUsername.slice(1) : rawUsername).toLowerCase();

  console.log(`[App] 🔍 Looking up user: @${username}`);

  try {
    const q = query(collection(db, 'users'), where('username', '==', username));
    const snap = await getDocs(q);

    if (snap.empty) {
      console.warn(`[App] ⚠️ User not found: @${username}`);
      alert(`User @${username} not found`);
      return;
    }

    const otherUid = snap.docs[0].id;
    console.log(`[App] ✅ Found user: ${otherUid.substring(0, 8)}...`);

    console.log(`[App] 📞 Creating conversation with [${currentUser.uid.substring(0, 8)}..., ${otherUid.substring(0, 8)}...]`);
    const convId = await createConversation([currentUser.uid, otherUid]);
    console.log(`[App] ✅ Conversation created: ${convId}`);
    
    usernameInput.value = '';
    openConversation(convId);
  } catch (err) {
    console.error('[App] ❌ Error starting conversation:', err);
    alert(`Error: ${err.message}`);
  }
}

async function renderConversations(convs) {
  const list = document.getElementById('userList');
  if (!list) return;

  appState.conversationsList = convs;
  console.log(`[App] 🔄 Rendering ${convs.length} conversations`);

  list.innerHTML = '';

  if (convs.length === 0) {
    console.log(`[App] ℹ️ No conversations to display`);
    list.innerHTML = '<div style="padding: 10px; font-size: 12px; color: #999;">No conversations yet</div>';
    return;
  }

  for (const conv of convs) {
    const otherUid = conv.participants.find(uid => uid !== currentUser?.uid);
    console.log(`[App] Getting profile for ${otherUid?.substring(0, 8)}...`);
    const otherUser = await getUserProfile(otherUid);
    console.log(`[App] Profile loaded: @${otherUser.username}`);

    const el = document.createElement('div');
    el.className = 'conv-item';
    el.innerHTML = `
      <div style="font-weight: 600; font-size: 13px;">@${otherUser.username || 'Unknown'}</div>
      <div style="font-size: 11px; color: #999; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${conv.lastMessage || '(empty)'}</div>
    `;
    el.addEventListener('click', () => openConversation(conv.id));
    list.appendChild(el);
  }
  
  console.log(`[App] ✅ Rendered ${convs.length} conversations`);
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  console.log('[App] DOM loaded');

  const loginBtn = document.getElementById('loginBtn');
  const sendBtn = document.getElementById('sendBtn');
  const startConvBtn = document.getElementById('startConvBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const usernameInput = document.getElementById('otherUsernameInput');
  const messageInput = document.getElementById('messageInput');

  loginBtn?.addEventListener('click', window.handleLogin);
  sendBtn?.addEventListener('click', window.sendMessage);
  startConvBtn?.addEventListener('click', () => startConversationWithUser(usernameInput));
  logoutBtn?.addEventListener('click', window.handleLogout);

  // Enter key in username input
  usernameInput?.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') startConversationWithUser(usernameInput);
  });

  // Enter key in message input
  messageInput?.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') window.sendMessage();
  });

  // Wait for auth, then set up conversations listener
  const authCheckInterval = setInterval(async () => {
    if (currentUser?.uid) {
      clearInterval(authCheckInterval);
      console.log(`[App] ✅ Auth ready: ${currentUser.uid.substring(0, 8)}...`);

      // Update user display
      const userDisplay = document.getElementById('userDisplay');
      if (userDisplay && currentUser?.email) {
        userDisplay.innerText = `${currentUser.email.split('@')[0]}`;
        console.log(`[App] Set user display: ${currentUser.email.split('@')[0]}`);
      }

      console.log(`[App] Starting conversation listener for ${currentUser.uid.substring(0, 8)}...`);
      appState.conversationsUnsub = listenConversationsForUser(
        currentUser.uid,
        (convs) => {
          console.log(`[App] Conversation listener fired: ${convs.length} conversations`);
          renderConversations(convs);
        },
        (err) => console.error('[App] ❌ Conversations error:', err)
      );
    }
  }, 100);

  // Theme
  document.body.className = localStorage.getItem('theme') || 'dark';
  window.toggleTheme = () => {
    document.body.classList.toggle('light');
    localStorage.setItem('theme', document.body.className);
  };

  console.log('[App] Initialized');
});
