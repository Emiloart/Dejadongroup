"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

type Point = { x: number; y: number };
type View = Point & { scale: number };
const initial: View = { x: 0, y: 0, scale: 1 };
const limit = (n: number, max: number) => Math.min(max, Math.max(-max, n));

function measure(points: Map<number, Point>) {
  const [a, b] = points.values();
  if (!b) return { ...a, distance: 0 };
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.hypot(a.x - b.x, a.y - b.y)
  };
}

export function usePhotoGestures(onSwipe: (direction: number) => void) {
  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const points = useRef(new Map<number, Point>());
  const swipe = useRef<Point | null>(null);
  const [view, setView] = useState(initial);

  function reset() {
    points.current.clear();
    swipe.current = null;
    setView(initial);
  }

  useEffect(() => {
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, []);

  function transform(ratio: number, from?: Point, to?: Point) {
    const bounds = frame.current?.getBoundingClientRect();
    const img = image.current;
    if (!bounds || !img?.naturalWidth) return;
    // Clamp against the visible photograph, excluding any letterboxing.
    const fit = Math.min(bounds.width / img.naturalWidth, bounds.height / img.naturalHeight);
    const cx = bounds.left + bounds.width / 2;
    const cy = bounds.top + bounds.height / 2;
    setView((old) => {
      const scale = Math.max(1, Math.min(4, old.scale * ratio));
      if (scale === 1) return initial;
      const factor = scale / old.scale;
      const x = (to ? to.x - cx : 0) + (old.x - (from ? from.x - cx : 0)) * factor;
      const y = (to ? to.y - cy : 0) + (old.y - (from ? from.y - cy : 0)) * factor;
      return {
        scale,
        x: limit(x, Math.max(0, (img.naturalWidth * fit * scale - bounds.width) / 2)),
        y: limit(y, Math.max(0, (img.naturalHeight * fit * scale - bounds.height) / 2))
      };
    });
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || points.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    points.current.set(event.pointerId, point);
    swipe.current = points.current.size === 1 && view.scale === 1 ? point : null;
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!points.current.has(event.pointerId)) return;
    const before = measure(points.current);
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (swipe.current) return;
    const after = measure(points.current);
    transform(before.distance ? after.distance / before.distance : 1, before, after);
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    if (!points.current.delete(event.pointerId)) return;
    const start = swipe.current;
    swipe.current = null;
    if (!start || event.type !== "pointerup") return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(event.clientY - start.y) * 1.25) {
      onSwipe(dx < 0 ? 1 : -1);
    }
  }

  return {
    frame, image, view, reset, zoom: (ratio: number) => transform(ratio),
    handlers: { onPointerDown, onPointerMove, onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release }
  };
}
