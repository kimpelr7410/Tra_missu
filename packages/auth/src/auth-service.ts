export interface AuthUser {
  uid: string;
  isAnonymous: boolean;
  email: string | null;
  displayName: string | null;
}

export interface AuthCredential {
  providerId: string;
  email?: string | null;
}

export interface AuthPort {
  currentUser(): AuthUser | null;
  observe(listener: (user: AuthUser | null) => void): () => void;
  signInGuest(): Promise<AuthUser>;
  signInEmail(email: string, password: string): Promise<AuthUser>;
  createEmailAccount(email: string, password: string): Promise<AuthUser>;
  signInGoogle(): Promise<AuthUser>;
  linkEmail(email: string, password: string): Promise<AuthUser>;
  linkGoogle(): Promise<AuthUser>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
}

export interface SessionSnapshot {
  uid: string | null;
  generation: number;
  isAnonymous: boolean;
}

export class SessionCoordinator {
  #snapshot: SessionSnapshot = { uid: null, generation: 0, isAnonymous: true };
  #listeners = new Set<(snapshot: SessionSnapshot) => void>();

  get snapshot(): SessionSnapshot {
    return this.#snapshot;
  }

  subscribe(listener: (snapshot: SessionSnapshot) => void): () => void {
    this.#listeners.add(listener);
    listener(this.#snapshot);
    return () => this.#listeners.delete(listener);
  }

  accept(user: AuthUser | null): SessionSnapshot {
    const changed = this.#snapshot.uid !== (user?.uid ?? null) || this.#snapshot.isAnonymous !== (user?.isAnonymous ?? true);
    this.#snapshot = {
      uid: user?.uid ?? null,
      generation: changed ? this.#snapshot.generation + 1 : this.#snapshot.generation,
      isAnonymous: user?.isAnonymous ?? true,
    };
    if (changed) for (const listener of this.#listeners) listener(this.#snapshot);
    return this.#snapshot;
  }

  isCurrent(started: SessionSnapshot): boolean {
    return started.uid === this.#snapshot.uid && started.generation === this.#snapshot.generation;
  }
}

export async function linkBeforeReplacingGuest(
  port: AuthPort,
  method: "google" | "email",
  email?: string,
  password?: string,
): Promise<AuthUser> {
  const current = port.currentUser();
  if (!current) throw new Error("로그인 세션을 확인할 수 없어요.");
  if (!current.isAnonymous) throw new Error("현재 계정은 이미 영구 계정이에요.");
  if (method === "google") return port.linkGoogle();
  if (!email || !password) throw new Error("이메일과 비밀번호를 입력해주세요.");
  return port.linkEmail(email.trim(), password);
}
