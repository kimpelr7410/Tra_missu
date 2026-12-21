import type { DmddoClientConfig } from "../../packages/core/src/config.ts";

const config: DmddoClientConfig = {
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "",
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "",
  },
  vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY ?? "",
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "",
  supabase: {
    url: import.meta.env.VITE_SUPABASE_URL ?? "",
    publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
  },
};

globalThis.DMDDO_CONFIG = config;

document.documentElement.dataset.backendMode = isFirebaseConfigured(config) ? "firebase" : "guest";

export function isFirebaseConfigured(value: DmddoClientConfig): boolean {
  const firebase = value.firebase;
  return Boolean(firebase.apiKey && firebase.authDomain && firebase.projectId && firebase.appId && firebase.messagingSenderId);
}
