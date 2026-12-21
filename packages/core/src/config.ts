export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId: string;
}

export interface DmddoClientConfig {
  firebase: FirebaseWebConfig;
  vapidKey: string;
  googleMapsApiKey: string;
  supabase: {
    url: string;
    publishableKey: string;
  };
}

declare global {
  // Firebase web configuration is public and does not contain server credentials.
  var DMDDO_CONFIG: DmddoClientConfig | undefined;
}
