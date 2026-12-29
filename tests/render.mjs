import { stripTypeScriptTypes } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const source = stripTypeScriptTypes(readFileSync("app/percussion.ts", "utf8"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const result = await page.evaluate(
    async ([code, encoded]) => {
      const { createDrums, defaults, parts } = await import(
        URL.createObjectURL(new Blob([code], { type: "text/javascript" }))
      );
      const rate = 48000,
        period = 15 / 90,
        n = rate * 64 * period;
      const peaks = [];
      const bank = await new OfflineAudioContext(1, 1, rate).decodeAudioData(
        Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer,
      );
      let pcm;
      for (let solo = 0; solo <= 7; solo++) {
        const mix = {
          ...defaults,
          enabled: parts.map((_, id) => solo === 7 || id === solo),
          bpm: 90,
        };
        const ctx = new OfflineAudioContext(2, n, rate);
        const { hit } = createDrums(ctx, mix, bank);
        for (let k = 0; k < 64; k++) hit(k % 32, k * period, period, mix);
        const rendered = await ctx.startRendering();
        let peak = 0,
          sum = 0;
        for (let channel = 0; channel < 2; channel++)
          for (const x of rendered.getChannelData(channel)) {
            peak = Math.max(peak, Math.abs(x));
            sum += x * x;
          }
        peaks.push({
          name: parts[solo]?.pt ?? "mix",
          peak,
          rms: Math.sqrt(sum / (2 * n)),
        });
        if (solo === 7) {
          const data = new Int16Array(n * 2);
          const level = 0.88 / peak;
          for (let channel = 0; channel < 2; channel++) {
            const track = rendered.getChannelData(channel);
            for (let k = 0; k < n; k++)
              data[k * 2 + channel] = Math.round(
                32767 * track[k] * level * Math.min(1, (n - 1 - k) / 720),
              );
          }
          let str = "";
          const bytes = new Uint8Array(data.buffer);
          for (let i = 0; i < bytes.length; i += 8192)
            str += String.fromCharCode(...bytes.slice(i, i + 8192));
          pcm = btoa(str);
        }
      }
      return { peaks, pcm };
    },
    [source, readFileSync("public/hits.wav").toString("base64")],
  );
  console.table(result.peaks);
  assert.ok(result.peaks.every((v) => v.rms > 0.0001 && v.peak < 1));
  const data = Buffer.from(result.pcm, "base64");
  assert.equal(data.length, 2048000);
  if (process.argv[2]) {
    const h = Buffer.alloc(44);
    h.write("RIFF");
    h.writeUInt32LE(data.length + 36, 4);
    h.write("WAVEfmt ", 8);
    h.writeUInt32LE(16, 16);
    h.writeUInt16LE(1, 20);
    h.writeUInt16LE(2, 22);
    h.writeUInt32LE(48000, 24);
    h.writeUInt32LE(192000, 28);
    h.writeUInt16LE(4, 32);
    h.writeUInt16LE(16, 34);
    h.write("data", 36);
    h.writeUInt32LE(data.length, 40);
    writeFileSync(process.argv[2], Buffer.concat([h, data]));
  }
} finally {
  await browser.close();
}
