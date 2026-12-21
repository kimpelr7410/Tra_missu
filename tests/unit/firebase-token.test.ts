import { describe, expect, it } from "vitest";
import { verifyFirebaseIdToken, type FirebaseTokenClaims, type SignatureVerifier } from "../../docs/poc/firebase-token";

const now = 1_800_000_000;
const project = "test-project";
const token = "header.payload.signature";
const claims: FirebaseTokenClaims = {
  aud: project,
  exp: now + 300,
  iat: now,
  iss: `https://securetoken.google.com/${project}`,
  sub: "test-user",
};
const verifier: SignatureVerifier = { verify: async () => claims };

describe("verifyFirebaseIdToken", () => {
  it("accepts claims from the configured project and returns the UID", async () => {
    await expect(verifyFirebaseIdToken(token, project, verifier, now)).resolves.toMatchObject({ ok: true, uid: "test-user" });
  });

  it("rejects malformed compact tokens without invoking signature verification", async () => {
    let called = false;
    const unused: SignatureVerifier = { verify: async () => { called = true; return claims; } };
    await expect(verifyFirebaseIdToken("bad", project, unused, now)).resolves.toEqual({ ok: false, reason: "malformed" });
    expect(called).toBe(false);
  });

  it("rejects claims for another audience, issuer, expired token, future token, and empty subject", async () => {
    const cases: Array<[Partial<FirebaseTokenClaims>, string]> = [
      [{ aud: "other" }, "audience"],
      [{ iss: "https://securetoken.google.com/other" }, "issuer"],
      [{ exp: now }, "expired"],
      [{ iat: now + 61 }, "future-issued"],
      [{ sub: "" }, "subject"],
    ];
    for (const [patch, reason] of cases) {
      const candidate: SignatureVerifier = { verify: async () => ({ ...claims, ...patch }) };
      await expect(verifyFirebaseIdToken(token, project, candidate, now)).resolves.toEqual({ ok: false, reason });
    }
  });

  it("turns verifier failures into signature rejection", async () => {
    const failing: SignatureVerifier = { verify: async () => { throw new Error("invalid signature"); } };
    await expect(verifyFirebaseIdToken(token, project, failing, now)).resolves.toEqual({ ok: false, reason: "signature" });
  });
});
