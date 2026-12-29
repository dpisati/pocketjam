import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium
      ? {
          channel: "chrome",
          args: ["--autoplay-policy=no-user-gesture-required"],
        }
      : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(6500);
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: async () => {
            const c = new AudioContext(),
              s = c.createOscillator(),
              d = c.createMediaStreamDestination();
            s.connect(d);
            s.frequency.value = 392;
            s.start();
            window.s = s;
            return d.stream;
          },
        },
      });
    });
    await p.goto(
      new URL("/app", process.env.URL || "http://localhost:3000").href,
    );
    await p.locator(".numbers").tap();
    await p.locator(".retry,[data-mic=on]").waitFor();
    console.log(
      engine.name(),
      "start",
      await p.locator(".gridface").getAttribute("data-mic"),
    );
    if (await p.locator(".retry").isVisible()) await p.locator(".retry").tap();
    await p.evaluate(() => window.s.context.resume());
    await p.locator("[data-mic=on]").waitFor();
    for (const hz of [392, 493.88, 293.66]) {
      await p.evaluate((hz) => {
        const f = s.frequency,
          t = s.context.currentTime;
        f.setValueAtTime(hz * 2 ** (-90 / 1200), t);
        f.setValueAtTime(hz * 2 ** (-90 / 1200), t + 0.55);
        f.exponentialRampToValueAtTime(hz * 2 ** (90 / 1200), t + 2.35);
      }, hz);
      const readings = [];
      for (let i = 0; i < 12; i++) {
        await p.waitForTimeout(210);
        readings.push(
          await p.evaluate(() => {
            const pin = document.querySelector(".pin"),
              path = document.querySelector(".trace path");
            const end = path.getPointAtLength(path.getTotalLength());
            return [
              parseFloat(pin.style.left),
              end.x,
              end.y,
              path.getAttribute("d").split("M").length - 1,
            ];
          }),
        );
        if (process.env.TRACE && engine === chromium && [2, 6, 11].includes(i))
          await p.screenshot({
            path: "/tmp/pj-sweep" + hz + "-" + i + ".png",
            clip: { x: 0, y: 60, width: 390, height: 380 },
          });
      }
      console.log(
        engine.name(),
        hz,
        readings.map((v) => Math.round(v[0])),
      );
      assert.ok(
        readings.some((v) => v[0] < 24) &&
          readings.some((v) => v[0] > 76) &&
          readings.some((v) => Math.abs(v[0] - 50) < 14),
      );
      assert.ok(
        readings
          .slice(2)
          .every(([a, x, y, m]) => Math.abs(a - x) < 0.1 && y < 0.1 && m === 1),
      );
    }
  } finally {
    await b.close();
  }
}
