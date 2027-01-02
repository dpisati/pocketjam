import { useRef, type TouchEvent } from "react";

// Pocket Jam's practice order advances with a leftward swipe.
export function useSwipe(move: (direction: number, target: Element) => void) {
  const start = useRef<{ x: number; y: number; target: Element } | null>(null);
  return {
    onTouchStart(e: TouchEvent) {
      const touch = e.touches[0];
      start.current =
        e.touches.length === 1 && e.target instanceof Element
          ? { x: touch.clientX, y: touch.clientY, target: e.target }
          : null;
    },
    onTouchCancel() {
      start.current = null;
    },
    onTouchEnd(e: TouchEvent) {
      const origin = start.current;
      start.current = null;
      if (!origin || e.touches.length || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - origin.x;
      const dy = e.changedTouches[0].clientY - origin.y;
      if (Math.abs(dx) >= 44 && Math.abs(dx) >= 1.5 * Math.abs(dy))
        move(-Math.sign(dx), origin.target);
    },
  };
}
