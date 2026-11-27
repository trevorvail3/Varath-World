import { defineConfig } from "vite";

// The RPG reads Varath canon straight out of ../src/content (one source of
// truth), so the dev server must be allowed to serve the parent folder.
export default defineConfig({
  base: "./",
  server: { host: true, fs: { allow: [".."] } },
  build: { target: "es2020", outDir: "dist", chunkSizeWarningLimit: 1500 },
});
