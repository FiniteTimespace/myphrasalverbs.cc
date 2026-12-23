import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://myphrasalverbs.cc",
  vite: { plugins: [tailwindcss()] },
});
