import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: { modulePreload: false, target: "es2022", assetsInlineLimit: 100000 },
});
