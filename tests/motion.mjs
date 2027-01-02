import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const url = new URL("/app", process.env.URL || "http://localhost:3100").href;

for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    for (const mobile of [true, false]) {
      const p = await b.newPage({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1280, height: 860 },
        hasTouch: mobile,
        isMobile: mobile,
        reducedMotion: "no-preference",
      });
      p.setDefaultTimeout(5500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript(() => {
        window.fx = [];
        window.inputs = [];
        window.contexts = [];
        window.clickTimes = [];
        window.AudioContext = class extends AudioContext {
          constructor(opts) {
            super(opts);
            window.contexts.push(this);
          }
        };
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (target, ...args) {
          // Exercise scheduling without emitting sounds from the test machine.
          return connect.call(
            this,
            target === this.context.destination
              ? this.context.createMediaStreamDestination()
              : target,
            ...args,
          );
        };
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (t) {
          window.clickTimes.push(t);
          start.call(this, t);
        };
        Object.defineProperty(navigator, "mediaDevices", {
          value: {
            getUserMedia: async () => {
              const ctx = window.contexts.at(-1);
              const input = ctx.createMediaStreamDestination().stream;
              window.inputs.push(input.getAudioTracks()[0]);
              return input;
            },
          },
        });
        for (const event of [
          "animationstart",
          "animationend",
          "transitionrun",
        ]) {
          document.addEventListener(event, (e) =>
            window.fx.push([
              event,
              e.animationName || e.propertyName,
              e.elapsedTime,
            ]),
          );
        }
      });
      await p.goto(url);
      const loc = (s) => p.locator(s);
      const activate = async (el) => (mobile ? el.tap() : el.click());
      const tool = (i) => loc(".tools button").nth(i);
      const sub = (i) => loc(".metro nav button").nth(i);
      const shot = async (id) => {
        if (process.env.TRACE && engine === chromium) {
          await p.waitForTimeout(240);
          await p.screenshot({
            path: "/tmp/pj-motion" + id + (mobile ? "m" : "d") + ".png",
          });
        }
      };
      await loc(".gridface").waitFor();
      await activate(loc(".numbers"));
      await loc(".retry,[data-mic=on]").waitFor();
      if (await loc(".retry").isVisible()) await activate(loc(".retry"));
      await loc("[data-mic=on]").waitFor();
      const inputCount = await p.evaluate(() => window.inputs.length);
      await activate(loc("header button").last());
      await shot("prefs");
      await activate(loc(".settings .choice").first());
      await loc(".choice-list").waitFor();
      await p.waitForFunction(() =>
        window.fx.some(
          ([event, name]) =>
            event === "animationstart" && name === "menu-enter",
        ),
      );
      await p.keyboard.press("Escape");
      await loc(".choice-list").waitFor({ state: "detached" });
      await p.waitForFunction(
        () =>
          document.activeElement ===
          document.querySelector(".settings .choice"),
      );
      await activate(loc(".setting-pair").nth(1).locator("button").last());
      await activate(loc(".setting-pair").first().locator("button").first());
      await shot("light");
      await p.keyboard.press("Escape");
      await loc(".settings").waitFor({ state: "hidden" });
      assert.equal(await p.evaluate(() => window.inputs.length), inputCount);
      await activate(tool(1));
      await activate(loc(".metro .start"));
      await p.waitForFunction(() => window.clickTimes.length > 0);
      const count = await p.evaluate(() => window.contexts.length);
      await p.evaluate(async () => {
        const switchFast = async (sel, indices) => {
          const buttons = document.querySelectorAll(sel);
          for (const i of indices) {
            buttons[i].click();
            await new Promise((r) => requestAnimationFrame(r));
            if (buttons[i].getAttribute("aria-pressed") !== "true")
              throw Error("Delayed selection " + i);
          }
        };
        window.switchFast = switchFast;
        await switchFast(".metro nav button", [1, 4, 2, 3, 0, 4, 1, 0]);
      });
      await p.waitForFunction(() => window.clickTimes.length >= 2);
      assert.equal(await p.evaluate(() => window.contexts.length), count);
      assert.ok(
        await p.evaluate(() =>
          window.inputs.every((track) => track.readyState === "ended"),
        ),
      );
      await shot("metro");
      await activate(sub(4));
      await activate(loc(".option-scroll button").nth(1));
      await activate(sub(0));
      const wheel = await loc(".wheel").boundingBox();
      const x = wheel.x + wheel.width / 2,
        y = wheel.y + wheel.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x, y - 20, { steps: 4 });
      await p.mouse.up();
      await p.waitForFunction(
        () =>
          document.querySelector(".wheel")?.getAttribute("aria-valuenow") ===
          "104",
      );
      await activate(loc(".wheel b"));
      await loc(".bpm-field").waitFor();
      await p.keyboard.type("92");
      await p.keyboard.press("Enter");
      await p.waitForFunction(
        () =>
          document.querySelector(".wheel")?.getAttribute("aria-valuenow") ===
          "92",
      );
      await activate(tool(2));
      await activate(loc(".picker button").nth(1));
      await activate(loc(".groups button").nth(1));
      await shot("chords");
      await activate(loc(".shape").first());
      await loc(".library dialog[open]").waitFor();
      await p.keyboard.press("Escape");
      await p.evaluate(() =>
        window.switchFast(".tools button", [3, 1, 2, 1, 3, 2, 3]),
      );
      await p.waitForTimeout(260);
      assert.equal(await loc(".videos a").count(), 10);
      // The metronome keeps playing across tools until it is paused.
      await activate(loc(".mini-metro button").first());
      assert.ok(
        await p.evaluate(() =>
          window.contexts.every((ctx) => ctx.state === "closed"),
        ),
      );
      const indicator = await loc(".tools").evaluate((nav) =>
        parseFloat(getComputedStyle(nav, "::after").left) / nav.clientWidth
      );
      assert.ok(Math.abs(indicator - 0.6) < 0.005);
      await shot("back");
      const events = await p.evaluate(() => window.fx);
      for (const name of [
        "surface-enter",
        "panel-enter",
        "menu-enter",
        "mark-selection",
      ])
        assert.ok(
          events.some(([ev, n]) => ev === "animationstart" && n === name),
          name,
        );
      assert.ok(
        events.some(([ev, n]) => ev === "transitionrun" && n === "transform"),
      );
      await p.emulateMedia({ reducedMotion: "reduce" });
      await p.waitForTimeout(250);
      await p.evaluate(() => {
        window.fx = [];
        return window.switchFast(".tools button", [2, 1, 3]);
      });
      await activate(loc("header button").last());
      await activate(loc(".settings .choice").first());
      await loc(".choice-list").waitFor();
      assert.deepEqual(await p.evaluate(() => window.fx), []);
      assert.deepEqual(errors, []);
      console.log(
        engine.name(),
        mobile ? "mobile" : "desktop",
        "rapid selection, focus, audio and reduce OK",
        [
          ...new Set(
            events
              .filter((e) => e[0] === "animationend")
              .map((e) => e[1] + ":" + e[2]),
          ),
        ],
      );
      await p.close();
    }
  } finally {
    await b.close();
  }
}
