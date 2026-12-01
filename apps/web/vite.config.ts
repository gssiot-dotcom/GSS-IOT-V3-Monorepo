import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // @gss-iot/contracts emits CommonJS for the API runtime. Linked workspace packages are not
  // pre-bundled by default, so the dev server would serve that CommonJS file to the browser as
  // ESM and named imports would fail. Pre-bundling converts it; production builds already do.
  optimizeDeps: {
    include: ["@gss-iot/contracts"],
  },
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
});
