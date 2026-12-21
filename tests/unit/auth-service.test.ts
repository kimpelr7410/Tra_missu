import { describe, expect, it } from "vitest";
import { linkBeforeReplacingGuest, SessionCoordinator, type AuthPort, type AuthUser } from "../../packages/auth/src/auth-service";

function fakePort(user: AuthUser | null): AuthPort & { linked: string[] } {
  const port = {
    linked: [] as string[],
    currentUser: () => user,
    observe: () => () => undefined,
    signInGuest: async () => user!,
    signInEmail: async () => user!,
    createEmailAccount: async () => user!,
    signInGoogle: async () => user!,
    linkEmail: async (email: string) => { port.linked.push(`email:${email}`); return user!; },
    linkGoogle: async () => { port.linked.push("google"); return user!; },
    signOut: async () => undefined,
    sendPasswordReset: async () => undefined,
  };
  return port;
}

const guest: AuthUser = { uid: "stable-uid", isAnonymous: true, email: null, displayName: null };

describe("account linking and session generations", () => {
  it("links credentials onto the existing guest UID", async () => {
    const port = fakePort(guest);
    const result = await linkBeforeReplacingGuest(port, "email", " user@example.com ", "password-123");
    expect(result.uid).toBe("stable-uid");
    expect(port.linked).toEqual(["email:user@example.com"]);
  });

  it("refuses linking when no guest session exists or a permanent account is active", async () => {
    await expect(linkBeforeReplacingGuest(fakePort(null), "google")).rejects.toThrow();
    await expect(linkBeforeReplacingGuest(fakePort({ ...guest, isAnonymous: false }), "google")).rejects.toThrow();
  });

  it("invalidates asynchronous work when the UID changes", () => {
    const coordinator = new SessionCoordinator();
    const start = coordinator.accept(guest);
    expect(coordinator.isCurrent(start)).toBe(true);
    coordinator.accept({ ...guest, uid: "another-uid", isAnonymous: false });
    expect(coordinator.isCurrent(start)).toBe(false);
  });
});
