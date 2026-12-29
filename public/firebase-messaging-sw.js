/* Firebase Cloud Messaging Service Worker pour THRON HOUNTO */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

const params = new URL(self.location.href).searchParams;
const apiKey = params.get("apiKey") || "";
const authDomain = params.get("authDomain") || "";
const projectId = params.get("projectId") || "";
const storageBucket = params.get("storageBucket") || "";
const messagingSenderId = params.get("messagingSenderId") || "";
const appId = params.get("appId") || "";

if (apiKey && projectId && messagingSenderId && appId) {
  firebase.initializeApp({
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  });

  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || "THRON HOUNTO";
    const options = {
      body: payload?.notification?.body || "Nouvelle notification sur THRON HOUNTO",
      icon: "/icon",
      badge: "/icon",
      data: payload?.data || { url: "https://www.thron.site/?tab=togoun" },
    };
    self.registration.showNotification(title, options);
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "https://www.thron.site/?tab=togoun";
  event.waitUntil(clients.openWindow(targetUrl));
});
