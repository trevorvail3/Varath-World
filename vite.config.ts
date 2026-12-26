import { defineConfig } from "vite";
import { offlinePlugin } from "./tools/offline/vite-plugin.ts";
import { SAVE_VERSION } from "./src/core/save.ts";

// Minimal Vite config. The game is a plain TypeScript + HTML5 canvas app,
// so there are no framework plugins. `base: "./"` makes the built /dist
// work when opened from any path (handy for static hosting later).
export default defineConfig({
  base: "./",
  // Emits dist/sw.js + dist/precache-manifest.json (offline app shell, registry C1.15).
  plugins: [offlinePlugin(SAVE_VERSION)],
  server: {
    host: true,
    open: false,
  },
  build: {
    target: "es2020",
    outDir: "dist",
    // The visual lab (Phase 0.5) ships in the same build as a second page at /lab.html; the game's index.html is untouched.
    rollupOptions: { input: { main: "index.html", lab: "lab.html" } },
  },
});
