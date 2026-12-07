import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyBOgPJrjm0e7JZrJtBmaUbNZqke6y4UpCA",
  authDomain: "healthconnect-7922a.firebaseapp.com",
  projectId: "healthconnect-7922a",
  storageBucket: "healthconnect-7922a.firebasestorage.app",
  messagingSenderId: "231142611263",
  appId: "1:231142611263:web:054361dc726282a22cdb8a"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const messaging = getMessaging(app);

// Your VAPID Key goes here
const VAPID_KEY = "BO3GAJoSP3RlxDCN2qUlynu-_rePDN74LlLks9J-N8ngxRXAi0VaC-gtL4hTuuvWOakg7PrboaYwQ4ipPUHG5qc";

export const requestFirebaseToken = async () => {
  try {
    console.log("Requesting notification permission...");
    const permission = await Notification.requestPermission();
    
    if (permission === 'granted') {
      const token = await getToken(messaging, { vapidKey: VAPID_KEY });
      if (token) {
        console.log("🔥 SUCCESS! Your FCM Device Token is:", token);
        return token;
      } else {
        console.log("No registration token available. Request permission to generate one.");
        return null;
      }
    } else {
      console.log("User denied notification permission.");
      return null;
    }
  } catch (err) {
    console.error("An error occurred while retrieving token. ", err);
    return null;
  }
};