import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(4000);
  await p.goto(
    new URL("/app", process.env.URL || "http://localhost:3000").href,
  );
  await p.locator(".tools button").nth(3).click();
  await p.getByText("Adicionar").click();
  await p.getByLabel("Título", { exact: true }).fill("Teste local");
  await p.getByLabel("Cifra", { exact: true }).fill("[A]Teste");
  await p.reload();
  await p.locator(".tools button").nth(3).click();
  await p.getByText(/Retomar rascunho/).click();
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("quota", "QuotaExceededError");
    };
  });
  await p.getByText("Salvar").click();
  await p.locator(".songs").getByRole("alert").waitFor();
  assert.equal(await p.locator("textarea").inputValue(), "[A]Teste");
  console.log("rascunho e falha de armazenamento OK");
} finally {
  await b.close();
}
