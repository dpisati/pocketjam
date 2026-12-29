import { chromium, webkit } from "playwright";

const url = new URL("/app", process.env.URL || "http://localhost:3100").href;
export async function withVirtualString(test) {
  await Promise.all(
    [chromium, webkit].map(async (engine) => {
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
          isMobile: true,
          hasTouch: true,
          viewport: { width: 320, height: 568 },
        });
        p.setDefaultTimeout(6500);
        await p.addInitScript(() => {
          window.hits = 0;
          const connect = AudioNode.prototype.connect;
          AudioNode.prototype.connect = function (d, ...args) {
            if (d === this.context.destination) {
              window.hits++;
              return connect.call(
                this,
                this.context.createMediaStreamDestination(),
              );
            }
            return connect.call(this, d, ...args);
          };
          Object.defineProperty(navigator, "mediaDevices", {
            value: {
              getUserMedia: async () => {
                const c = new AudioContext(),
                  g = c.createGain(),
                  s = c.createOscillator(),
                  dest = c.createMediaStreamDestination();
                g.gain.value = 0;
                s.frequency.value = 392;
                s.connect(g).connect(dest);
                s.start();
                Object.assign(window, { s, c, g, dest });
                return dest.stream;
              },
            },
          });
        });
        await p.goto(url);
        await p.locator(".numbers").tap();
        await p.locator(".retry,[data-mic=on]").waitFor();
        if (await p.locator(".retry").isVisible())
          await p.locator(".retry").tap();
        await p.locator("[data-mic=on]").waitFor();
        await p.evaluate(() => window.c.resume());
        await p.evaluate(() => document.fonts.ready.then(() => true));
        await test(p, engine);
      } finally {
        await b.close();
      }
    }),
  );
}
