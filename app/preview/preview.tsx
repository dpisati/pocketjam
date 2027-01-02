"use client";
import { useEffect, useState } from "react";
import Studio from "../studio";

export default function Preview() {
  const [active, setActive] = useState(0);
  const [en, setEn] = useState(true);
  useEffect(() => {
    function receive(e: MessageEvent) {
      if (
        e.source !== window.parent ||
        e.origin !== location.origin ||
        e.data?.type !== "pj-display"
      )
        return;
      const { tool, en } = e.data;
      if (![0, 1, 2, 3, 4].includes(tool) || typeof en !== "boolean") return;
      setActive(tool);
      setEn(en);
    }
    window.addEventListener("message", receive);
    window.parent.postMessage({ type: "pj-ready" }, location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  if (!active) return null;
  return (
    <Studio
      preview={{
        active,
        en,
        choose: (tool: number) =>
          window.parent.postMessage({ type: "pj-tool", tool }, location.origin),
        language: (en: boolean) =>
          window.parent.postMessage(
            { type: "pj-language", en },
            location.origin,
          ),
      }}
    />
  );
}
