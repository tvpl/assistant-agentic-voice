import { defineConfig, devices } from "@playwright/test";

/**
 * E2E mínimo: builda e serve o painel (vite preview) e roda um smoke test do shell.
 * Não exige o backend — verifica que a UI carrega e navega (chamadas /api falham
 * de forma graciosa). Rode com: npm run test:e2e (após `npx playwright install`).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run preview -- --port 4173",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
