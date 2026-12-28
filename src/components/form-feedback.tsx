"use client";

import { useEffect, useRef } from "react";

export function FormFeedback({ error, notice }: { error: string; notice?: string }) {
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!error && !notice) return;
    const element = feedback.current;
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    const scrollParent = element.closest("dialog");
    const viewport = scrollParent?.getBoundingClientRect();
    const headerHeight = document.querySelector(".site-header")?.getBoundingClientRect().height ?? 0;
    if (bounds.top < (viewport?.top ?? headerHeight) || bounds.bottom > (viewport?.bottom ?? window.innerHeight)) {
      element.scrollIntoView({ block: "center" });
    }
  }, [error, notice]);

  if (!error && !notice) return null;

  return (
    <div ref={feedback} className="my-5 text-sm leading-6">
      {error ? <p role="alert" className="rounded-card border border-red-200 bg-red-50 p-4 text-red-900">{error}</p>
        : <p role="status" className="rounded-card border border-green-200 bg-green-50 p-4 text-green-900">{notice}</p>}
    </div>
  );
}
