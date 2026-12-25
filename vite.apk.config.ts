import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const root = resolve(__dirname, "android-shell");

/** Static offline bundle for the Android WebView. Not used by the web preview. */
export default defineConfig({
  root,
  base: "./",
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  plugins: [tailwindcss(), react()],
  build: {
    outDir: resolve(__dirname, "apk-www"),
    emptyOutDir: true,
  },
});
