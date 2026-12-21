import type { AuthPort, AuthUser } from "../../packages/auth/src/auth-service";
import type { FirebaseWebConfig } from "../../packages/core/src/config";

const SDK_VERSION = "13.0.0";
const SDK_BASE = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/`;

type FirebaseUserLike = {
  uid: string;
  isAnonymous: boolean;
  email: string | null;
  displayName: string | null;
};

type AuthModule = Record<string, any>;

function expose(user: FirebaseUserLike | null): AuthUser | null {
  return user ? { uid: user.uid, isAnonymous: user.isAnonymous, email: user.email, displayName: user.displayName } : null;
}

export async function createFirebaseAuthPort(config: FirebaseWebConfig): Promise<AuthPort> {
  const [appSdk, authSdk] = await Promise.all([
    import(/* @vite-ignore */ `${SDK_BASE}firebase-app.js`) as Promise<AuthModule>,
    import(/* @vite-ignore */ `${SDK_BASE}firebase-auth.js`) as Promise<AuthModule>,
  ]);
  const existing = appSdk.getApps() as Array<{ name: string }>;
  const app = existing.length ? appSdk.getApp() : appSdk.initializeApp(config);
  const auth = authSdk.getAuth(app) as unknown;
  const invoke = async <T>(name: string, ...args: unknown[]): Promise<T> => authSdk[name](auth, ...args) as Promise<T>;

  const mapCurrent = () => expose((auth as { currentUser: FirebaseUserLike | null }).currentUser);
  const providerCredential = (provider: "google" | "email", value: unknown) => {
    const result = value as { user: FirebaseUserLike };
    if (!result?.user?.uid) throw new Error(`${provider} 인증을 완료하지 못했어요.`);
    return expose(result.user)!;
  };

  return {
    currentUser: mapCurrent,
    observe(listener) {
      return authSdk.onAuthStateChanged(auth, (user: FirebaseUserLike | null) => listener(expose(user))) as () => void;
    },
    async signInGuest() {
      return providerCredential("email", await invoke("signInAnonymously"));
    },
    async signInEmail(email, password) {
      return providerCredential("email", await invoke("signInWithEmailAndPassword", email, password));
    },
    async createEmailAccount(email, password) {
      return providerCredential("email", await invoke("createUserWithEmailAndPassword", email, password));
    },
    async signInGoogle() {
      const provider = new authSdk.GoogleAuthProvider();
      return providerCredential("google", await invoke("signInWithPopup", provider));
    },
    async linkEmail(email, password) {
      const user = (auth as { currentUser: unknown }).currentUser;
      if (!user) throw new Error("로그인 세션을 확인할 수 없어요.");
      return providerCredential("email", await authSdk.linkWithCredential(user, authSdk.EmailAuthProvider.credential(email, password)));
    },
    async linkGoogle() {
      const user = (auth as { currentUser: unknown }).currentUser;
      if (!user) throw new Error("로그인 세션을 확인할 수 없어요.");
      const provider = new authSdk.GoogleAuthProvider();
      return providerCredential("google", await authSdk.linkWithPopup(user, provider));
    },
    async signOut() {
      await invoke("signOut");
    },
    async sendPasswordReset(email) {
      await invoke("sendPasswordResetEmail", email);
    },
  };
}
