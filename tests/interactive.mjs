import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const [engine, width] of [
  [chromium, 1366],
  [webkit, 390],
  [chromium, 320],
]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width, height: width === 320 ? 568 : 844 },
      hasTouch: true,
      isMobile: width < 600,
    });
    p.setDefaultTimeout(8000);
    const issues = [];
    p.on("pageerror", (e) => issues.push(e.message));
    await p.addInitScript(() => {
      if (self === top) {
        window.mics = 0;
        window.starts = 0;
        window.closedContexts = 0;
        localStorage.setItem("pocketjam.metro.v1", "untouched");
        localStorage.setItem("pocketjam.loops", "false");
      }
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia() {
            top.mics++;
            throw new Error("mic");
          },
        },
      });
      const start = OscillatorNode.prototype.start,
        close = AudioContext.prototype.close,
        connect = AudioNode.prototype.connect;
      OscillatorNode.prototype.start = function (...args) {
        top.starts++;
        return start.apply(this, args);
      };
      AudioContext.prototype.close = function () {
        top.closedContexts++;
        return close.call(this);
      };
      AudioNode.prototype.connect = function (target, ...args) {
        return connect.call(
          this,
          target === this.context.destination
            ? this.context.createMediaStreamDestination()
            : target,
          ...args,
        );
      };
    });
    const tap = async (l) => (width < 600 ? l.tap() : l.click());
    const shot = async (name) => {
      if (process.env.TRACE)
        await p
          .locator(".phone")
          .screenshot({ path: "/tmp/pj-phone" + width + name + ".png" });
    };
    await p.goto(process.env.URL || "http://localhost:3000");
    await p.locator(".demo-control").waitFor();
    const outer = p.locator(".preview button"),
      nav = p.locator(".demo-tabs button");
    if (width < 600) await tap(nav.nth(1));
    else await nav.nth(1).press("Enter");
    const f = p.frameLocator(".live-screen");
    const inner = f.locator(".tools button");
    await f.locator(".start").waitFor();
    await shot("metro");
    assert.equal(await p.evaluate(() => window.starts), 0);
    await tap(f.locator(".beats button").nth(2));
    assert.equal(
      await f.locator(".beats button").nth(2).getAttribute("aria-pressed"),
      "false",
    );
    await tap(f.locator(".wheel"));
    await f.locator(".bpm-field").fill("124");
    await shot("bpm");
    await f.locator(".bpm-field").press("Enter");
    await f.locator(".wheel b", { hasText: "124" }).waitFor();
    await tap(f.locator(".summary button"));
    await f.locator("dialog[open]").waitFor();
    await shot("rhythm");
    await f.locator("dialog[open]").press("Escape");
    await tap(f.locator(".start"));
    await p.waitForFunction(() => window.starts > 0);
    await tap(f.locator(".start"));
    await p.waitForFunction(() => window.closedContexts > 0);
    await tap(f.locator(".start"));
    await p.waitForTimeout(550);
    await tap(inner.nth(2));
    await p
      .locator(".preview button[aria-pressed=true]", { hasText: "Chords" })
      .waitFor();
    // The metronome keeps playing across tools until it is paused.
    await tap(f.locator(".mini-metro button").first());
    await p.waitForFunction(() => window.closedContexts >= 2);
    await tap(p.locator(".lang-pair button").last());
    await f.locator("html[lang=pt-BR]").waitFor();
    await tap(f.getByText("Quadradinhos", { exact: true }));
    await shot("chords");
    await tap(f.locator(".choice:visible").first());
    // On short screens the bottom of the embedded menu can be below the fold.
    if (width === 320) {
      await p
        .locator(".live-screen")
        .evaluate((el) => el.scrollIntoView({ block: "center" }));
    }
    await f.getByRole("menuitemradio").last().click();
    await tap(outer.nth(3));
    await f.locator(".videos").waitFor();
    assert.equal(await f.locator(".videos a").count(), 10);
    assert.match(
      await f.locator(".videos a").first().getAttribute("href"),
      /^https:\/\/www.youtube.com\/watch/,
    );
    await shot("backing");
    await tap(outer.nth(4));
    await f.locator(".songlist").waitFor();
    await tap(f.locator(".favorite").first());
    assert.equal(
      await p.evaluate(() => localStorage.getItem("pocketjam.songStars")),
      null,
    );
    await tap(f.locator(".songrow button").first());
    await f.locator(".song-scroll").waitFor();
    await shot("songbook");
    await tap(inner.nth(1));
    await f.locator(".wheel b", { hasText: "124" }).waitFor();
    await tap(f.getByText("Opções", { exact: true }));
    await f.locator("input[type=range]").fill("42");
    await shot("options");
    await tap(f.locator(".start"));
    await p.waitForTimeout(350);
    await tap(inner.first());
    await p.waitForFunction(() => window.closedContexts >= 3);
    await p.locator(".demo-control").waitFor();
    await tap(outer.nth(1));
    await f.locator(".wheel b", { hasText: "124" }).waitFor();
    await tap(f.getByRole("button", { name: "Configurações" }));
    await tap(f.getByRole("button", { name: "English", exact: true }));
    await p.locator(".lang-pair button[lang=en][aria-pressed=true]").waitFor();
    await tap(f.getByRole("button", { name: "Close", exact: true }));
    await tap(f.locator(".start"));
    await p.waitForTimeout(250);
    await tap(outer.first());
    await p.waitForFunction(() => window.closedContexts >= 4);
    const stats = await p.evaluate(() => [
      mics,
      starts,
      closedContexts,
      localStorage.getItem("pocketjam.metro.v1"),
      localStorage.getItem("pocketjam.loops"),
      document.documentElement.scrollWidth <= innerWidth,
    ]);
    console.log(engine.name(), width, stats, issues);
    assert.equal(stats[0], 0);
    assert.deepEqual(stats.slice(3), ["untouched", "false", true]);
    assert.deepEqual(issues, []);
  } finally {
    await b.close();
  }
}
