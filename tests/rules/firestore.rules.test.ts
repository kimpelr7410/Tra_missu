import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";

const projectId = "demo-tra-missu-rules";
let testEnv: RulesTestEnvironment;
const rules = readFileSync(resolve(import.meta.dirname, "../../firestore.rules"), "utf8");

const event = (uid: string) => ({
  kind: "personal",
  title: "Appointment",
  createdBy: uid,
  startAt: new Date("2027-01-01T01:00:00Z"),
  endAt: new Date("2027-01-01T02:00:00Z"),
  timezone: "Asia/Seoul",
  allDay: false,
  status: "confirmed",
  revision: 1,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { host: "127.0.0.1", port: 8080, rules },
  });
});
afterAll(async () => { await testEnv.cleanup(); });
beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users/owner"), { status: "active", groupSlots: { misuGroupId: null, milliGroupId: null, matesGroupCount: 0, membershipRevision: 0 } });
    await setDoc(doc(db, "users/member"), { status: "active", groupSlots: { misuGroupId: "g1", milliGroupId: null, matesGroupCount: 0, membershipRevision: 0 } });
    await setDoc(doc(db, "users/outsider"), { status: "active", groupSlots: { misuGroupId: null, milliGroupId: null, matesGroupCount: 0, membershipRevision: 0 } });
    await setDoc(doc(db, "couples/g1"), { appMode: "milli", status: "active", ownerId: "owner", schemaVersion: 2 });
    await setDoc(doc(db, "couples/g1/members/member"), { uid: "member", role: "member", status: "active" });
  });
});

describe("V2 Firestore rules", () => {
  it("allows an active user to create their own valid personal event", async () => {
    const db = testEnv.authenticatedContext("owner").firestore();
    await assertSucceeds(setDoc(doc(db, "users/owner/personalEvents/p1"), event("owner")));
  });

  it("denies cross-user personal event access and spoofed ownership", async () => {
    const ownerDb = testEnv.authenticatedContext("owner").firestore();
    await assertSucceeds(setDoc(doc(ownerDb, "users/owner/personalEvents/p1"), event("owner")));
    const outsiderDb = testEnv.authenticatedContext("outsider").firestore();
    await assertFails(getDoc(doc(outsiderDb, "users/owner/personalEvents/p1")));
    await assertFails(setDoc(doc(outsiderDb, "users/outsider/personalEvents/p2"), event("owner")));
  });

  it("allows active group members to read and create their shared events", async () => {
    const db = testEnv.authenticatedContext("member").firestore();
    await assertSucceeds(setDoc(doc(db, "couples/g1/calendarEvents/e1"), { ...event("member"), kind: "shared" }));
    await assertSucceeds(getDoc(doc(db, "couples/g1/calendarEvents/e1")));
  });

  it("denies nonmembers and direct membership changes", async () => {
    const outsiderDb = testEnv.authenticatedContext("outsider").firestore();
    await assertFails(getDoc(doc(outsiderDb, "couples/g1")));
    await assertFails(setDoc(doc(outsiderDb, "couples/g1/calendarEvents/e1"), { ...event("outsider"), kind: "shared" }));
    const memberDb = testEnv.authenticatedContext("member").firestore();
    await assertFails(updateDoc(doc(memberDb, "couples/g1/members/member"), { role: "owner" }));
  });

  it("uses only the membership model selected by the group schema version", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "couples/legacy"), { members: ["member"], schemaVersion: 1 });
      await setDoc(doc(context.firestore(), "couples/v2-array-only"), { members: ["member"], status: "active", schemaVersion: 2 });
    });
    const db = testEnv.authenticatedContext("member").firestore();
    await assertSucceeds(getDoc(doc(db, "couples/legacy")));
    await assertFails(getDoc(doc(db, "couples/v2-array-only")));
  });

  it("requires revision increments and keeps event ownership immutable", async () => {
    const db = testEnv.authenticatedContext("member").firestore();
    const reference = doc(db, "couples/g1/calendarEvents/e1");
    await assertSucceeds(setDoc(reference, { ...event("member"), kind: "shared" }));
    await assertFails(updateDoc(reference, { title: "Changed", updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(reference, { title: "Changed", revision: 2, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(reference, { title: "", revision: 3, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(reference, { endAt: new Date("2026-12-31T00:00:00Z"), revision: 3, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(reference, { createdBy: "owner", revision: 3, updatedAt: serverTimestamp() }));
  });

  it("denies personal event writes after account disablement", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), "users/owner"), { status: "disabled" });
    });
    const db = testEnv.authenticatedContext("owner").firestore();
    await assertFails(setDoc(doc(db, "users/owner/personalEvents/disabled"), event("owner")));
  });

  it("allows a profile shell but reserves status and group slots for the server", async () => {
    const db = testEnv.authenticatedContext("new-user").firestore();
    const reference = doc(db, "users/new-user");
    await assertSucceeds(setDoc(reference, {
      displayName: "New user", timezone: "Asia/Seoul", schemaVersion: 2,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }));
    await assertFails(setDoc(doc(db, "users/forged-status"), {
      status: "active", groupSlots: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), schemaVersion: 2,
    }));
  });

  it("rejects all-day events without an exclusive end date", async () => {
    const db = testEnv.authenticatedContext("owner").firestore();
    await assertFails(setDoc(doc(db, "users/owner/personalEvents/missing-date"), {
      ...event("owner"), allDay: true,
    }));
  });

  it("denies client writes to server-only documents", async () => {
    const db = testEnv.authenticatedContext("member").firestore();
    await assertFails(setDoc(doc(db, "users/member/memberships/g1"), { groupId: "g1" }));
    await assertFails(setDoc(doc(db, "invites/secret"), { groupId: "g1" }));
    await assertFails(setDoc(doc(db, "operations/op1"), { uid: "member" }));
    await assertFails(setDoc(doc(db, "pushRegistrations/token1"), { uid: "member" }));
  });
});
