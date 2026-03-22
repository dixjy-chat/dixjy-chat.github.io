import { db } from "./firebase.js";
import {
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  doc,
  setDoc,
  serverTimestamp,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

/**
 * Get user profile info
 */
export async function getUserProfile(userId) {
  try {
    const docSnap = await getDoc(doc(db, 'users', userId));
    if (docSnap.exists()) {
      return { uid: userId, ...docSnap.data() };
    }
    return { uid: userId, name: 'Unknown User', username: userId.substring(0, 8) };
  } catch (err) {
    console.error(`[Chat] Error fetching user ${userId}:`, err);
    return { uid: userId, name: 'Unknown User', username: userId.substring(0, 8) };
  }
}

/**
 * Send a message to a conversation
 */
export async function sendMessage(conversationId, text, userId) {
  console.log(`[Chat] Sending message to ${conversationId}`);
  const msgRef = await addDoc(
    collection(db, "conversations", conversationId, "messages"),
    {
      text,
      senderId: userId,
      timestamp: serverTimestamp()
    }
  );
  console.log(`[Chat] Message sent with ID: ${msgRef.id}`);
  return msgRef;
}

/**
 * Listen to messages in a conversation in real-time
 */
export function listenMessages(conversationId, onMessagesChange, onError) {
  const q = query(
    collection(db, "conversations", conversationId, "messages"),
    orderBy("timestamp", "asc")
  );

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const messages = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toMillis?.() || doc.data().timestamp || Date.now()
      }));
      console.log(`[Chat:Messages] Got ${messages.length} messages from ${conversationId}`);
      onMessagesChange(messages);
    },
    (error) => {
      console.error(`[Chat:Messages] Error in ${conversationId}:`, error);
      if (onError) onError(error);
    }
  );

  return unsubscribe;
}

/**
 * Create conversation with deterministic ID
 * Two users will always get the same conversation ID
 */
export async function createConversation(participants) {
  // CRITICAL: Sort participants for deterministic ID AND consistent storage
  const sorted = participants.slice().sort();
  const id = `conv_${sorted.join('_')}`;

  console.log(`[Chat:Conversations] Creating ${id}`);
  console.log(`[Chat:Conversations] Original participants:`, participants);
  console.log(`[Chat:Conversations] Sorted participants:`, sorted);

  try {
    // USE MERGE: true TO AVOID OVERWRITING EXISTING DATA
    await setDoc(doc(db, 'conversations', id), {
      participants: sorted,  // STORE SORTED ARRAY FOR CONSISTENCY
      lastMessage: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }, { merge: true });  // MERGE so we don't overwrite if doc exists
    
    console.log(`[Chat:Conversations] Created/Updated ${id}`);
    return id;
  } catch (err) {
    console.error(`[Chat:Conversations] Error creating ${id}:`, err);
    throw err;
  }
}

/**
 * Listen to user's conversations
 */
export function listenConversationsForUser(userId, onConversationsChange, onError) {
  if (!userId) {
    console.warn('[Chat:Conversations] No userId provided');
    return () => {};
  }

  console.log(`[Chat:Conversations] Setting up listener for user ${userId.substring(0, 8)}...`);

  const q = query(collection(db, 'conversations'), orderBy('updatedAt', 'desc'));

  const unsubscribe = onSnapshot(
    q,
    (snap) => {
      console.log(`[Chat:Conversations] Firestore snapshot received: ${snap.docs.length} total conversations`);
      
      const convs = snap.docs
        .map(d => {
          const data = d.data();
          console.log(`[Chat:Conversations] Conversation ${d.id}: participants=[${data.participants?.join(',')}], includes user=${data.participants?.includes(userId)}`);
          return {
            id: d.id,
            ...data,
            updatedAt: data.updatedAt?.toMillis?.() || data.updatedAt || Date.now()
          };
        })
        .filter(c => Array.isArray(c.participants) && c.participants.includes(userId));

      console.log(`[Chat:Conversations] User ${userId.substring(0, 8)}... has ${convs.length} matching conversations`);
      if (convs.length === 0) {
        console.warn('[Chat:Conversations] ⚠️ User has NO conversations after filtering!');
      }
      onConversationsChange(convs);
    },
    (error) => {
      console.error(`[Chat:Conversations] ❌ Listener error for user ${userId}:`, error);
      if (onError) onError(error);
    }
  );

  return unsubscribe;
}

/**
 * Update conversation metadata
 */
export async function updateConversationMetadata(conversationId, lastMessage) {
  return setDoc(
    doc(db, 'conversations', conversationId),
    {
      lastMessage: lastMessage.substring(0, 100),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}
