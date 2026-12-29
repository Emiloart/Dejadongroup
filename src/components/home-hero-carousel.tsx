"use client";

import { useEffect, useRef, useState } from "react";
import { heroMedia } from "@/lib/hero-media";
import { ButtonLink } from "@/components/button-link";
import { HeroBackground } from "@/components/hero-background";
import type { HeroSlide } from "@/types/site";

const slideDelay = 7500;
const transitionDuration = 500;
const slideImages = {
  "Welcome to De Jadon Group": heroMedia.main,
  Agriculture: heroMedia.agriculture,
  "Agro-Real Estate": heroMedia.agroRealEstate,
  Flexisave: heroMedia.flexisave
};

export function HomeHeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [outgoingSlide, setOutgoingSlide] = useState<number | null>(null);
  const [pendingSlide, setPendingSlide] = useState<{ index: number; manual: boolean } | null>(null);
  const [imageSlides, setImageSlides] = useState<number[]>([0]);
  const [readySlides, setReadySlides] = useState<number[]>([]);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [touching, setTouching] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const slide = slides[activeSlide] ?? slides[0];
  const isPlaying = slides.length > 1 && !isHovered && !hasFocus && !touching && !reducedMotion && pageVisible && readySlides.includes(activeSlide);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(motion.matches);
    const updateVisibility = () => setPageVisible(document.visibilityState === "visible");
    updateMotion();
    updateVisibility();
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (!isPlaying || pendingSlide || outgoingSlide !== null) return;
    const timeout = window.setTimeout(() => {
      const index = (activeSlide + 1) % slides.length;
      setImageSlides((current) => current.includes(index) ? current : [...current, index]);
      setPendingSlide({ index, manual: false });
    }, slideDelay);
    return () => window.clearTimeout(timeout);
  }, [activeSlide, isPlaying, slides.length, pendingSlide, outgoingSlide]);

  useEffect(() => {
    if (!pageVisible || slides.length < 2) return;
    // Mount just the next responsive image at low priority. Its own onLoad runs
    // after Next/Image decodes the selected candidate, including on slow links.
    const timer = window.setTimeout(() => {
      const index = (activeSlide + 1) % slides.length;
      setImageSlides((current) => current.includes(index) ? current : [...current, index]);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [activeSlide, pageVisible, slides.length]);

  useEffect(() => {
    if (!pendingSlide || !readySlides.includes(pendingSlide.index)) return;
    if (outgoingSlide !== null) return;
    if (!pendingSlide.manual && !isPlaying) return;
    setOutgoingSlide(reducedMotion ? null : activeSlide);
    setActiveSlide(pendingSlide.index);
    setPendingSlide(null);
  }, [pendingSlide, readySlides, activeSlide, isPlaying, reducedMotion, outgoingSlide]);

  useEffect(() => {
    if (outgoingSlide === null) return;
    if (reducedMotion) { setOutgoingSlide(null); return; }
    const timer = window.setTimeout(() => setOutgoingSlide(null), transitionDuration);
    return () => window.clearTimeout(timer);
  }, [outgoingSlide, activeSlide, reducedMotion]);

  function moveSlide(direction: number) {
    const index = ((pendingSlide?.index ?? activeSlide) + direction + slides.length) % slides.length;
    setImageSlides((current) => current.includes(index) ? current : [...current, index]);
    setPendingSlide(index === activeSlide ? null : { index, manual: true });
  }

  if (!slide) return null;

  return (
    <section
      className="relative isolate overflow-hidden bg-ink text-white focus-visible:outline-white focus-visible:-outline-offset-4"
      aria-label="Discover De Jadon Group"
      aria-roledescription="carousel"
      aria-describedby={slides.length > 1 ? "hero-carousel-instructions" : undefined}
      tabIndex={slides.length > 1 ? 0 : undefined}
      onPointerEnter={(event) => { if (event.pointerType !== "touch") setIsHovered(true); }}
      onPointerLeave={() => setIsHovered(false)}
      onFocusCapture={(event) => {
        setHasFocus(event.target.matches(":focus-visible"));
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHasFocus(false);
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          moveSlide(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          moveSlide(1);
        }
      }}
      onTouchStart={(event) => {
        setTouching(true);
        const finger = event.touches[0];
        touchStart.current = event.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
      }}
      onTouchEnd={(event) => {
        setTouching(false);
        const start = touchStart.current;
        touchStart.current = null;
        const finger = event.changedTouches[0];
        if (!start || !finger || slides.length < 2) return;
        const distance = finger.clientX - start.x;
        if (Math.abs(distance) >= 50 && Math.abs(distance) > Math.abs(finger.clientY - start.y)) moveSlide(distance < 0 ? 1 : -1);
      }}
      onTouchCancel={() => { setTouching(false); touchStart.current = null; }}
    >
      {slides.length > 1 ? <p id="hero-carousel-instructions" className="sr-only">Hover or focus here to pause automatic rotation. Use the left and right arrow keys or swipe to change slides.</p> : null}
      {slides.length > 1 ? <p className="sr-only" aria-live={isPlaying ? "off" : "polite"} aria-atomic="true">{slide.title}</p> : null}
      <div className="grid grid-cols-1">
        {slides.map((item, index) => {
          const active = activeSlide === index;
          const visible = active || outgoingSlide === index;
          const Heading = active ? "h1" : "h2";
          const image = slideImages[item.title as keyof typeof slideImages] ?? heroMedia.main;
          return (
            <div
              key={item.title}
              data-hero-slide={item.title}
              data-active={active}
              aria-hidden={!active}
              ref={(element) => { if (element) element.inert = !active; }}
              className={`hero-layout col-start-1 row-start-1 transition-opacity duration-500 ease-in-out motion-reduce:transition-none ${active ? "z-10" : "z-0"} ${visible ? "visible opacity-100" : "invisible opacity-0"}`}
            >
              {imageSlides.includes(index) ? <HeroBackground
                image={image}
                priority={index === 0}
                loading={index === 0 ? undefined : "eager"}
                fetchPriority={active || pendingSlide?.index === index ? "high" : "low"}
                onLoad={() => setReadySlides((current) => current.includes(index) ? current : [...current, index])}
                onError={() => {
                  // Retain the complete current slide on failure. A later manual
                  // selection or autoplay attempt can retry this image.
                  setPendingSlide((current) => current?.index === index ? null : current);
                  setReadySlides((current) => current.filter((value) => value !== index));
                  setImageSlides((current) => current.filter((value) => value !== index));
                }}
              /> : null}
              <div className="hero-copy">
                {item.eyebrow ? <p className="hero-eyebrow mb-4 text-xs font-semibold uppercase tracking-[0.15em]">{item.eyebrow}</p> : null}
                <Heading className="hero-title">
                  {item.title === "Welcome to De Jadon Group" ? <>Welcome to{" "}<span className="inline-block">De Jadon Group</span></> : item.title}
                </Heading>
                {item.description ? <p className="mt-4 max-w-xl text-base leading-relaxed lg:text-lg lg:leading-8">{item.description}</p> : null}
                <div className="mt-6 flex flex-wrap items-center gap-3 lg:mt-8">
                  <ButtonLink href={item.primaryHref}>{item.primaryLabel}</ButtonLink>
                  <ButtonLink href={item.secondaryHref} variant="inverse">{item.secondaryLabel}</ButtonLink>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
