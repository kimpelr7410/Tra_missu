import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../../dist");

describe("Vite multi-page output", () => {
  it("emits the root and all three brand pages", () => {
    for (const page of ["index.html", "apps/misu/index.html", "apps/milli/index.html", "apps/mates/index.html", "dmddo.html"]) {
      expect(existsSync(resolve(root, page)), page).toBe(true);
    }
  });

  it("keeps each brand manifest and service worker at its registered URL", () => {
    for (const brand of ["misu", "milli", "mates"]) {
      expect(existsSync(resolve(root, `manifests/${brand}.webmanifest`))).toBe(true);
      expect(existsSync(resolve(root, `apps/${brand}/firebase-messaging-sw.js`))).toBe(true);
      const manifest = JSON.parse(readFileSync(resolve(root, `manifests/${brand}.webmanifest`), "utf8"));
      expect(manifest.start_url).toBe(`../apps/${brand}/`);
      expect(manifest.scope).toBe(`../apps/${brand}/`);
    }
  });

  it("ships the local brand icon references and root worker", () => {
    expect(existsSync(resolve(root, "assets/brand/dmddo-icon-192.png"))).toBe(true);
    expect(existsSync(resolve(root, "firebase-messaging-sw.js"))).toBe(true);
  });
});
