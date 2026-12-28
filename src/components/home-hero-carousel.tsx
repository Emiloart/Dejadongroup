"use client";

import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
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
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const slide = slides[activeSlide] ?? slides[0];
  const isPlaying = slides.length > 1 && !isHovered && !paused && !reducedMotion && pageVisible && readySlides.includes(activeSlide);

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

  function prepareSlide(index: number, manual: boolean) {
    if (!slides.length) return;
    const target = (index + slides.length) % slides.length;
    if (manual) setPaused(true);
    setImageSlides((current) => current.includes(target) ? current : [...current, target]);
    setPendingSlide(target === activeSlide ? null : { index: target, manual });
  }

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

  function showSlide(index: number) {
    prepareSlide(index, true);
  }

  function moveSlide(direction: number) {
    showSlide((pendingSlide?.index ?? activeSlide) + direction);
  }

  if (!slide) return null;

  return (
    <section
      className="relative isolate overflow-hidden bg-forest text-white focus-visible:outline-white focus-visible:-outline-offset-4"
      aria-label="Discover De Jadon Group"
      aria-roledescription="carousel"
      aria-describedby={slides.length > 1 ? "hero-carousel-instructions" : undefined}
      tabIndex={slides.length > 1 ? 0 : undefined}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={(event) => {
        if (!(event.target as HTMLElement).closest("[data-rotation]")) setPaused(true);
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
        if ((event.target as HTMLElement).closest("button")) return;
        setPaused(true);
        const finger = event.touches[0];
        touchStart.current = event.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        const finger = event.changedTouches[0];
        if (!start || !finger || slides.length < 2) return;
        const distance = finger.clientX - start.x;
        if (Math.abs(distance) >= 50 && Math.abs(distance) > Math.abs(finger.clientY - start.y)) moveSlide(distance < 0 ? 1 : -1);
      }}
      onTouchCancel={() => { touchStart.current = null; }}
    >
      {slides.length > 1 ? <p id="hero-carousel-instructions" className="sr-only">Use the left and right arrow keys to change slides. Focusing a slide pauses automatic rotation.</p> : null}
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
              className={`hero-layout relative isolate col-start-1 row-start-1 transition-opacity duration-500 ease-in-out motion-reduce:transition-none ${active ? "z-10" : "z-0"} ${visible ? "visible opacity-100" : "invisible opacity-0"}`}
            >
              <div className="hero-photo">
                {imageSlides.includes(index) ? <HeroBackground
                  image={image}
                  sizes="(min-width: 768px) 50vw, 100vw"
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
              </div>
              <div className="hero-copy">
                <p className="hero-eyebrow text-xs font-semibold uppercase tracking-[0.15em]">{item.eyebrow}</p>
                <Heading className="hero-title mt-4">
                  {item.title === "Welcome to De Jadon Group" ? <>Welcome to{" "}<span className="inline-block">De Jadon Group</span></> : item.title}
                </Heading>
                {item.description ? <p className="mt-5 max-w-xl text-base leading-7 text-white/90 lg:text-lg lg:leading-8">{item.description}</p> : null}
                <div className="mt-6 flex flex-wrap items-center gap-3 lg:mt-8">
                  <ButtonLink href={item.primaryHref}>{item.primaryLabel}</ButtonLink>
                  <ButtonLink href={item.secondaryHref} variant="inverse">{item.secondaryLabel}</ButtonLink>
                </div>
              </div>
            </div>
          );
        })}
        {slides.length > 1 ? (
          <div className="hero-controls relative z-20 col-start-1 row-start-1 flex w-full min-w-0 items-center justify-between gap-2 self-end pb-5 md:w-1/2 md:pb-8">
            <div className="flex min-w-0 items-center" role="group" aria-label="Choose a slide">
              {slides.map((item, index) => (
                <button
                  key={item.title}
                  type="button"
                  aria-label={`Show ${item.title}`}
                  aria-current={activeSlide === index ? "true" : undefined}
                  className="flex h-11 w-11 min-w-0 items-center justify-center rounded-card px-0.5"
                  onClick={() => showSlide(index)}
                >
                  <span aria-hidden="true" className={`w-full rounded-full ${activeSlide === index ? "h-1.5 bg-orange-300" : "h-0.5 bg-white/60"}`} />
                </button>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <button type="button" aria-label="Previous slide" onClick={() => moveSlide(-1)}><ArrowLeft aria-hidden="true" size={20} /></button>
              {!reducedMotion ? <button type="button" data-rotation aria-label={paused ? "Play slideshow" : "Pause slideshow"} onClick={() => {
                setPaused(!paused);
                setIsHovered(false);
                setPendingSlide((pending) => pending?.manual ? pending : null);
              }}>{paused ? <Play aria-hidden="true" size={17} /> : <Pause aria-hidden="true" size={17} />}</button> : null}
              <button type="button" aria-label="Next slide" onClick={() => moveSlide(1)}><ArrowRight aria-hidden="true" size={20} /></button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
