/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager,
  doc,
  getDocFromServer
} from "firebase/firestore";

// The config is loaded from the firebase-applet-config.json file values
const firebaseConfig = {
  apiKey: "AIzaSyC2CDxwhXESB1l3eOHdMhsMb8rQOMCRs_s",
  authDomain: "sharp-rope-7v7sv.firebaseapp.com",
  projectId: "sharp-rope-7v7sv",
  storageBucket: "sharp-rope-7v7sv.firebasestorage.app",
  messagingSenderId: "180156270797",
  appId: "1:180156270797:web:a1463c12751897c79d8184"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firestore with robust multi-tab offline persistence and the correct database ID
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
}, "ai-studio-d4a3b524-4fdf-4c4e-a73e-fd53529efb43");

// Test firestore connection as mandated by skill guidelines
export async function testFirestoreConnection() {
  try {
    // Attempting a direct server fetch to check online connectivity
    const testDocRef = doc(db, 'test', 'connection');
    await getDocFromServer(testDocRef);
    console.log("Firebase connection established successfully.");
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('client is offline')) {
      console.warn("Firebase is offline. Operations will run in local persistence cache mode.");
    } else {
      console.error("Firebase connection test error:", error);
    }
    return false;
  }
}

export { app, db };
