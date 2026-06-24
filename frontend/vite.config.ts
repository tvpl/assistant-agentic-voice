/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8000",
      "/ws": { target: "ws://localhost:8000", ws: true },
    },
  },
  test: {
    environment: "node",
    // Só testes unitários/comp. em src; e2e (Playwright, *.spec.ts) roda à parte.
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
