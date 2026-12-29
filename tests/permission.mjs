import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await b.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(4500);
  await p.addInitScript(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    window.tracks = [];
    navigator.mediaDevices.getUserMedia = async (options) => {
      const stream = await get(options);
      window.tracks.push(stream.getTracks()[0]);
      if (window.tracks.length === 1)
        await new Promise((resolve) => (window.release = resolve));
      return stream;
    };
  });
  await p.goto(
    new URL("/app", process.env.URL || "http://localhost:3000").href,
  );
  await p.waitForFunction(() => window.release !== undefined);
  await p.locator(".tools button").nth(3).tap();
  await p.evaluate(() => window.release());
  await p.waitForFunction(() => window.tracks[0].readyState === "ended");
  await p.locator(".tools button").first().tap();
  await p.locator('[data-mic="on"]').waitFor();
  assert.deepEqual(
    await p.evaluate(() => window.tracks.map((t) => t.readyState)),
    ["ended", "live"],
  );
  await p.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await p.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await p.locator('[data-mic="on"]').waitFor();
  assert.deepEqual(
    await p.evaluate(() => window.tracks.map((t) => t.readyState)),
    ["ended", "ended", "live"],
  );
  console.log("Permissão tardia e retomada OK");
} finally {
  await b.close();
}
