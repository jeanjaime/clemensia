// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyD6wurMoeZ4HOzQcWIjXwyZv8E58dVXGFc",
  authDomain: "clemensia-be98b.firebaseapp.com",
  projectId: "clemensia-be98b",
  storageBucket: "clemensia-be98b.firebasestorage.app",
  messagingSenderId: "96944711871",
  appId: "1:96944711871:web:6cc50bee7ec478beb27e0a",
  measurementId: "G-9L193W7BJ4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);