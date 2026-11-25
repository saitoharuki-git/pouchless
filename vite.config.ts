import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { serviceWorker } from "./build/service-worker.ts";

export default defineConfig({
  // Relative URLs, so the build works from any path, such as a GitHub Pages
  // project site at /<repo>/.
  base: "./",
  plugins: [react(), serviceWorker()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "build/**/*.test.ts"],
  },
});
