import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  server: {
    host: true,
    port: 3000,
  },
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    // TanStack Start auto-detects src/server.ts as the SSR entry.
    // Must come before the React plugin or route generation fails.
    tanstackStart(),
    viteReact(),
  ],
});
