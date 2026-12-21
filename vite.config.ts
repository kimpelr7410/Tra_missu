import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  appType: "mpa",
  publicDir: "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        legacy: resolve(import.meta.dirname, "dmddo.html"),
        misu: resolve(import.meta.dirname, "apps/misu/index.html"),
        milli: resolve(import.meta.dirname, "apps/milli/index.html"),
        mates: resolve(import.meta.dirname, "apps/mates/index.html"),
      },
    },
  },
});
