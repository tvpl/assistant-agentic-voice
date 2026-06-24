import { expect, test } from "@playwright/test";

// Smoke test do shell do painel (sem backend): carrega, navega abas e abre a
// tela de configurações, validando o layout e o code-split.
test("carrega o shell e navega até Configurações", async ({ page }) => {
  await page.goto("/");

  // Abas principais visíveis (idioma padrão PT).
  await expect(page.getByRole("tab", { name: "Reunião ao vivo" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Configurações" })).toBeVisible();

  // Troca de idioma para EN e confirma que as abas refletem.
  await page.getByLabel("language").selectOption("en");
  await expect(page.getByRole("tab", { name: "Live meeting" })).toBeVisible();

  // Abre Configurações (chunk lazy) e confirma uma seção da tela.
  await page.getByRole("tab", { name: "Settings" }).click();
  await expect(page.getByText("AI model (LLM)")).toBeVisible();
  await expect(page.getByText(/OpenAI Compatible/)).toBeVisible();
});

test("alterna o tema claro/escuro", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: /tema claro|light theme/i }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
});
