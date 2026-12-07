importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyBOgPJrjm0e7JZrJtBmaUbNZqke6y4UpCA",
  authDomain: "healthconnect-7922a.firebaseapp.com",
  projectId: "healthconnect-7922a",
  storageBucket: "healthconnect-7922a.firebasestorage.app",
  messagingSenderId: "231142611263",
  appId: "1:231142611263:web:054361dc726282a22cdb8a"
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

// 🚨 THE NUCLEAR OPTION: Bypass Firebase and listen directly to the browser
self.addEventListener('push', function(event) {
  console.log('[Raw SW] Push Received!', event.data ? event.data.text() : 'No data');

  let payload = {};
  try {
    payload = event.data.json();
  } catch (e) {
    console.error("Payload was not JSON");
  }

  // Firebase sometimes hides the text inside 'notification' or 'data'. We check both.
  const title = payload?.notification?.title || payload?.data?.title || "New Alert";
  const body = payload?.notification?.body || payload?.data?.body || "You have a new message.";

  const options = {
    body: body,
    icon: '/favicon.ico', 
    requireInteraction: true // Force it to stay on screen
  };

  // event.waitUntil is CRITICAL. It tells the browser "Don't go to sleep until you draw this banner!"
  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Handle what happens when the user actually clicks the banner
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  // Opens your app when they click the banner!
  event.waitUntil(
    clients.openWindow('/')
  );
});