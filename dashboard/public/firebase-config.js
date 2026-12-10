import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-analytics.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDf5VuesTEq7F7peZ1PZ3xYE2wjExb5KXI",
  authDomain: "camoli.firebaseapp.com",
  projectId: "camoli",
  storageBucket: "camoli.firebasestorage.app",
  messagingSenderId: "674053829390",
  appId: "1:674053829390:web:b0aceaf6f4688cd86ddd5f",
  measurementId: "G-9Y10QQZGCV",
};

export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const db = getFirestore(app);
