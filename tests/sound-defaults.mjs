import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const base = process.env.URL || "http://localhost:3100";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium
      ? { channel: "chrome", args: ["--autoplay-policy=user-gesture-required"] }
      : {},
  );
  try {
    for (const mode of ["first", "legacy", "blocked", "muted", "landing"]) {
      const page = await browser.newPage({
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      });
      page.setDefaultTimeout(8000);
      await page.addInitScript((mode) => {
        if (mode === "legacy") localStorage.setItem("pocketjam.skill", "3");
        if (mode === "muted")
          localStorage.setItem("pocketjam.tuningSound", "off");
        if (mode === "blocked")
          Object.defineProperty(Storage.prototype, "getItem", {
            value() {
              throw new DOMException("Unavailable", "SecurityError");
            },
          });
        window.stats = { contexts: 0, inputs: 0, outputs: 0, peak: 0 };
        let unlocked = false;
        document.addEventListener(
          "click",
          (e) => {
            if (e.isTrusted) unlocked = true;
          },
          true,
        );
        window.AudioContext = class extends AudioContext {
          constructor(opts) {
            super(opts);
            window.stats.contexts++;
            window.latest = this;
          }
          // Reproduce a browser that requires an explicit tap to unlock audio.
          get state() {
            return mode === "first" && !unlocked && super.state !== "closed"
              ? "suspended"
              : super.state;
          }
          resume() {
            return mode === "first" && !unlocked
              ? Promise.reject(
                  new DOMException("Tap required", "NotAllowedError"),
                )
              : super.resume();
          }
        };
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (dest, ...args) {
          if (dest === this.context.destination) {
            window.stats.outputs++;
            const meter = this.context.createAnalyser();
            meter.fftSize = 8192;
            const samples = new Float32Array(meter.fftSize);
            const silent = this.context.createGain();
            silent.gain.value = 0;
            connect.call(this, meter);
            connect.call(meter, silent);
            connect.call(silent, dest);
            let i = 0;
            const timer = setInterval(() => {
              meter.getFloatTimeDomainData(samples);
              for (const x of samples)
                window.stats.peak = Math.max(window.stats.peak, Math.abs(x));
              if (++i === 24) clearInterval(timer);
            }, 16);
            return dest;
          }
          return connect.call(this, dest, ...args);
        };
        Object.defineProperty(navigator, "mediaDevices", {
          value: {
            getUserMedia: async () => {
              window.stats.inputs++;
              const ctx = window.latest;
              const source = ctx.createOscillator(),
                dest = ctx.createMediaStreamDestination();
              source.frequency.value = 392;
              source.connect(dest);
              source.start();
              return dest.stream;
            },
          },
        });
      }, mode);
      await page.goto(new URL(mode === "landing" ? "/" : "/app", base).href);
      if (mode === "landing") {
        await page.locator('.confirmation[data-burst="true"]').waitFor();
        assert.deepEqual(await page.evaluate(() => window.stats), {
          contexts: 0,
          inputs: 0,
          outputs: 0,
          peak: 0,
        });
      } else {
        await page.locator(".retry,[data-mic=on]").waitFor();
        if (mode === "first")
          assert.ok(await page.locator(".retry").isVisible());
        if (await page.locator(".retry").isVisible())
          await page.locator(".retry").tap();
        await page.locator(".pin .confirmation").waitFor();
        await page.waitForTimeout(520);
        const result = await page.evaluate(() => window.stats);
        assert.equal(result.outputs, mode === "muted" ? 0 : 1);
        if (mode === "muted") assert.equal(result.peak, 0);
        else
          assert.ok(
            result.peak > 0.01 && result.peak < 0.06,
            JSON.stringify(result),
          );
        await page.locator("header button").last().tap();
        const group = page.getByRole("group", { name: "In-tune sound" });
        assert.equal(
          await group.locator("[aria-pressed=true]").innerText(),
          mode === "muted" ? "Off" : "On",
        );
      }
      console.log(engine.name(), mode, await page.evaluate(() => window.stats));
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
