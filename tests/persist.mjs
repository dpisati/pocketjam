import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ locale: "pt-BR" });
  const url = new URL("/app", process.env.URL || "http://localhost:3000");
  await p.addInitScript(() =>
    Object.defineProperty(navigator, "mediaDevices", { value: undefined }),
  );
  await p.goto(url.href);
  await p.getByRole("button", { name: "Tuner", exact: true }).waitFor();
  assert.equal(await p.locator("html").getAttribute("lang"), "en");
  const data = {
    "pocketjam.songs.v1": '[{"title":"Teste"}]',
    "pocketjam.chartDraft": "rascunho",
    "pocketjam.songStars": '["teste"]',
    "pocketjam.chartMode": "simple",
    "pocketjam.backing.v1": '{"bpm":121}',
    "pocketjam.youtube.v1": "[]",
  };
  await p.evaluate(
    (d) => Object.entries(d).forEach(([k, v]) => localStorage.setItem(k, v)),
    data,
  );
  await p.reload();
  for (const btn of await p.locator(".tools button").all()) await btn.click();
  await p.reload();
  assert.equal(await p.locator(".tools button").count(), 4);
  assert.deepEqual(
    await p.evaluate(
      (d) =>
        Object.fromEntries(
          Object.keys(d).map((k) => [k, localStorage.getItem(k)]),
        ),
      data,
    ),
    data,
  );
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("quota", "QuotaExceededError");
    };
  });
  await p.locator(".s1").click();
  await p.locator(".storage-warning").waitFor({ timeout: 4000 });
  console.log("Saved data retained and storage errors visible");
} finally {
  await b.close();
}
