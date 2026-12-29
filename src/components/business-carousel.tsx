"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BusinessCard } from "@/components/business-card";
import type { Business } from "@/types/site";

export function BusinessCarousel({ businesses }: { businesses: Business[] }) {
  const carouselId = useId();
  const trackRef = useRef<HTMLUListElement>(null);
  const [position, setPosition] = useState({ first: 0, last: 0, scrollable: false });

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    function updatePosition() {
      if (!track) return;
      const maxScroll = track.scrollWidth - track.clientWidth;
      const cards = Array.from(track.children) as HTMLElement[];
      const first = cards.findIndex((card) => card.offsetLeft >= track.scrollLeft - 2);
      const last = cards.filter((card) => card.offsetLeft + card.offsetWidth <= track.scrollLeft + track.clientWidth + 2).length - 1;
      setPosition({ first: Math.max(0, first), last: Math.max(first, last), scrollable: maxScroll > 2 });
    }

    updatePosition();
    track.addEventListener("scroll", updatePosition, { passive: true });
    const observer = new ResizeObserver(updatePosition);
    observer.observe(track);
    return () => {
      track.removeEventListener("scroll", updatePosition);
      observer.disconnect();
    };
  }, [businesses.length]);

  function showBusiness(index: number) {
    const track = trackRef.current;
    const card = track?.children[Math.max(0, Math.min(index, businesses.length - 1))] as HTMLElement | undefined;
    if (!track || !card) return;
    track.scrollTo({ left: card.offsetLeft, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  if (!businesses.length) return null;

  return (
    <section aria-label="Business previews" aria-roledescription="carousel" className="min-w-0">
      <p id={`${carouselId}-instructions`} className="sr-only">Swipe or use the left and right arrow keys to browse businesses.</p>
      <ul
        id={carouselId}
        ref={trackRef}
        aria-describedby={position.scrollable ? `${carouselId}-instructions` : undefined}
        tabIndex={position.scrollable ? 0 : undefined}
        className="relative flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain py-2 [scrollbar-width:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orangeAction [&::-webkit-scrollbar]:hidden"
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            showBusiness(position.first + (event.key === "ArrowRight" ? 1 : -1));
          } else if (event.key === "Home" || event.key === "End") {
            event.preventDefault();
            showBusiness(event.key === "Home" ? 0 : businesses.length - 1);
          }
        }}
      >
        {businesses.map((business) => (
          <li key={business.slug} className="w-[92%] shrink-0 snap-start sm:w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_2.5rem)/3)]">
            <BusinessCard business={business} />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex min-h-11 items-center justify-between gap-2 lg:hidden">
        {position.scrollable && <>
          <button type="button" aria-label="Previous business" aria-controls={carouselId} disabled={position.first === 0}
            onClick={() => showBusiness(position.first - 1)} className="min-h-11 text-sm font-bold text-forest disabled:text-stone-500">Previous</button>
          <span className="text-sm tabular-nums text-stone-600" aria-live="polite" aria-atomic="true">
            {position.first + 1}{position.last > position.first ? " to " + (position.last + 1) : ""} of {businesses.length}
          </span>
          <button type="button" aria-label="Next business" aria-controls={carouselId} disabled={position.last === businesses.length - 1}
            onClick={() => showBusiness(position.first + 1)} className="min-h-11 text-sm font-bold text-forest disabled:text-stone-500">Next</button>
        </>}
      </div>
    </section>
  );
}
