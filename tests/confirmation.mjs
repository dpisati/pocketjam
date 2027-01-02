import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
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
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      p.setDefaultTimeout(6500);
      await p.addInitScript(() => {
        // Feed speaker output back into the synthetic mic. Keep tests inaudible.
        window.pings = 0;
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (target, ...rest) {
          if (target === this.context.destination) {
            window.pings++;
            const sink = this.context.createMediaStreamDestination();
            connect.call(this, sink);
            window.c.createMediaStreamSource(sink.stream).connect(window.input);
            return target;
          }
          return connect.call(this, target, ...rest);
        };
        window.wins = 0;
        document.addEventListener("animationstart", (event) => {
          if (event.animationName === "confirmNote") window.wins++;
        });
        Object.defineProperty(navigator, "mediaDevices", {
          value: {
            getUserMedia: async () => {
              const c = new AudioContext(),
                dest = c.createMediaStreamDestination(),
                g = c.createGain();
              g.connect(dest);
              g.gain.value = 0.6;
              const s = c.createOscillator();
              s.setPeriodicWave(
                c.createPeriodicWave(
                  new Float32Array(5),
                  new Float32Array([0, 0.74, 1, 0.55, 0.3]),
                ),
              );
              s.frequency.value = 293.66;
              s.connect(g);
              s.start();
              const noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
              const x = noise.getChannelData(0);
              for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
              const src = c.createBufferSource(),
                n = c.createGain();
              src.buffer = noise;
              src.loop = true;
              n.gain.value = 0.001;
              src.connect(n).connect(dest);
              src.start();
              Object.assign(window, { s, g, n, c, input: dest });
              return dest.stream;
            },
          },
        });
      });
      await p.goto(
        new URL("/app", process.env.URL || "http://localhost:3100").href,
      );
      await p.locator(".numbers").tap();
      await p.locator(".retry,[data-mic=on]").waitFor();
      console.log(
        engine.name(),
        "start",
        await p.locator(".gridface").getAttribute("data-mic"),
      );
      if (await p.locator(".retry").isVisible())
        await p.locator(".retry").tap();
      await p.evaluate(() => window.c.resume());
      await p.locator("[data-mic=on]").waitFor();
      const badge = p.locator(".pin .confirmation");
      const frequency = (hz) => p.evaluate((hz) => { window.s.frequency.value = hz; },hz);
      const capture = async name => {
        if (process.env.TRACE && engine === chromium)
          await p.locator(".gridface").screenshot({path:"/tmp/pj-"+name+".png"});
      };
      await p.waitForFunction(() => document.querySelector(".pin .confirmation"));
      assert.equal(await badge.getAttribute("data-burst"),"true");
      await capture("darkwin");
      await p.waitForTimeout(700);
      assert.equal(await p.evaluate(()=>window.wins),1);
      assert.equal(await p.evaluate(()=>window.pings),1);
      await p.evaluate(()=>{window.g.gain.value=0;window.n.gain.value=.09;});
      await p.waitForTimeout(600);
      assert.equal(await badge.count(),1);
      assert.equal(await p.locator(".meter").getAttribute("data-held"),"true");
      await p.evaluate(()=>{window.n.gain.value=0});
      await p.waitForTimeout(550);
      assert.equal(await badge.count(),0);
      await p.evaluate(()=>{window.g.gain.value=.6});
      await p.waitForFunction(() => document.querySelector(".pin .confirmation"));
      assert.equal(await badge.getAttribute("data-burst"),"false");
      assert.equal(await p.evaluate(()=>window.wins),1);
      assert.equal(await p.evaluate(()=>window.pings),1);
      await frequency(301);
      await p.waitForTimeout(440);
      assert.equal(await badge.count(),0);
      await frequency(293.66);
      await p.waitForFunction(() => document.querySelector(".pin .confirmation"));
      await p.waitForTimeout(140);
      await capture("darkfade");
      assert.equal(await p.evaluate(()=>window.wins),2);
      await p.evaluate(()=>document.documentElement.dataset.theme="light");
      await frequency(392);
      await p.waitForTimeout(180);
      assert.equal(await badge.count(),0);
      await p.waitForFunction(() => document.querySelector(".pin .confirmation"));
      await p.waitForTimeout(140);
      await capture("lightfade");
      assert.equal(await p.evaluate(()=>window.wins),3);
      await p.emulateMedia({reducedMotion:"reduce"});
      await frequency(493.88);
      await p.waitForTimeout(800);
      await p.waitForFunction(() => document.querySelector(".pin .confirmation"));
      assert.equal(await badge.evaluate(el=>el.getAnimations({subtree:true}).length),0);
      assert.equal(await p.evaluate(()=>window.pings),4);
      await p.getByRole("button", { name: "Settings" }).click();
      await p.getByRole("group", { name: "In-tune sound" }).getByText("Off").click();
      await p.getByRole("button", { name: "Close" }).click();
      await frequency(392);
      await p.waitForTimeout(820);
      await p.waitForFunction(() => document.querySelector(".pin .confirmation"));
      assert.equal(await p.evaluate(()=>window.pings),4);
      assert.equal(await p.evaluate(()=>localStorage.getItem("pocketjam.tuningSound")),"off");
      await p.setViewportSize({width:568,height:320});
      await capture("landwin");
      await p.reload();
      await p.locator(".numbers").tap();
      await p.locator(".retry,[data-mic=on]").waitFor();
      if (await p.locator(".retry").isVisible()) await p.locator(".retry").tap();
      await p.locator("[data-mic=on]").waitFor();
      await p.evaluate(() => window.c.resume());
      await p.waitForFunction(() => document.querySelector(".pin .confirmation"));
      assert.equal(await p.evaluate(()=>window.pings),0);
      console.log(engine.name(), "4 pings, loopback, mute reload, no noise/silence repeats, rearm, string change, reduced motion OK");
    }finally {await b.close()}
  })
);
