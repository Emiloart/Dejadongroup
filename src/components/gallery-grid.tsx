"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Expand, ImageIcon, Minus, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import type { GalleryImage } from "@/lib/media-library";
import { ResponsiveHeroImage } from "@/components/responsive-hero-image";
import { usePhotoGestures } from "@/components/use-photo-gestures";

const categoryLabels = {
  agriculture: "Agriculture",
  "agro-real-estate": "Agro-Real Estate"
};

type GalleryGridProps = {
  images: GalleryImage[];
  emptyTitle?: string;
};

export function GalleryGrid({ images, emptyTitle = "Photography is being added" }: GalleryGridProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const { frame, image, view, reset, zoom, handlers } = usePhotoGestures(move);
  const photo = selected === null ? null : images[selected];
  function select(index: number | null) {
    reset();
    setStatus("loading");
    setSelected(index);
  }
  function move(step: number) {
    if (selected !== null && images.length > 1) select((selected + step + images.length) % images.length);
  }

  if (images.length === 0) {
    return (
      <div className="py-14 text-center sm:py-20">
        <ImageIcon aria-hidden="true" className="mx-auto h-7 w-7 text-orangeAction" strokeWidth={1.5} />
        <h2 className="mt-5 text-2xl font-semibold text-ink">{emptyTitle}</h2>
        <p className="mx-auto mt-3 max-w-md leading-7 text-stone-600">Visit again soon to see photographs from De Jadon Group&apos;s work and projects.</p>
      </div>
    );
  }

  return (
    <>
      <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 lg:gap-7">
        {images.map((image, index) => (
          <figure key={`${image.category}/${image.filename}`} className="mb-7 min-w-0 break-inside-avoid">
            <a href={image.src} aria-haspopup="dialog" aria-label={`Enlarge photo of ${image.alt}`}
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
                event.preventDefault();
                select(index);
                dialog.current.showModal();
              }}
              style={{ aspectRatio: image.asset ? image.asset.full.width / image.asset.full.height : 4 / 3 }}
              className="photo-frame group relative block overflow-hidden rounded-2xl bg-forest/5">
              {image.asset ? <ResponsiveHeroImage asset={image.asset} alt={image.alt} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" /> : <Image src={image.src} alt={image.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />}
              <span className="absolute bottom-3 right-3 rounded-full bg-ink/80 p-3 text-white group-hover:bg-forest"><Expand aria-hidden="true" size={18} /></span>
            </a>
            <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-2 pb-1">
              <span className="font-medium text-ink">{image.alt}</span>
              <span className="text-xs text-stone-500">{categoryLabels[image.category]}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label="Photo viewer"
        onClose={() => select(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(event.key === "ArrowLeft" ? -1 : 1);
          } else if (["+", "=", "-", "0"].includes(event.key) && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            if (event.key === "0") reset();
            else zoom(event.key === "-" ? 1 / 1.5 : 1.5);
          }
        }}
        className="photo-viewer m-auto max-h-[96dvh] w-[96vw] max-w-5xl overflow-y-auto rounded-2xl bg-ink p-0 text-white backdrop:bg-black/85"
      >
        <div className="p-3">
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="pl-2 text-sm" aria-live="polite" aria-atomic="true">{photo && selected !== null && `${selected + 1} of ${images.length} · ${photo.alt}`}</p>
            <button type="button" aria-label="Close photo viewer" className="rounded-full p-3 hover:bg-white/15" onClick={() => dialog.current?.close()}><X aria-hidden="true" size={20} /></button>
          </div>
          {photo && (
            <div ref={frame} {...handlers}
              className={`relative h-[clamp(8rem,100dvh-11rem,min(72dvh,110vw))] touch-none select-none overflow-hidden rounded-lg ${view.scale > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}>
              {status === "loading" && <p role="status" className="grid h-full place-items-center text-sm">Loading photo…</p>}
              {status === "error" ? <p role="alert" className="grid h-full place-items-center text-sm">Could not load this photo.</p> :
                <Image key={photo.src} ref={image} src={photo.src} alt={photo.alt} fill unoptimized draggable={false}
                  onLoad={() => setStatus("ready")} onError={() => setStatus("error")}
                  className="pointer-events-none object-contain"
                  style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />}
            </div>
          )}
          <div className="mt-2 flex items-center justify-between gap-1">
            {images.length > 1 && <button type="button" aria-label="Previous photo" onClick={() => move(-1)} className="rounded-full p-3 hover:bg-white/15"><ArrowLeft aria-hidden="true" size={20} /></button>}
            <div role="group" aria-label="Photo zoom" className="mx-auto flex items-center">
              <button type="button" aria-label="Zoom out" disabled={view.scale <= 1} onClick={() => zoom(1 / 1.5)} className="rounded-full p-3 hover:bg-white/15 disabled:text-stone-400"><Minus aria-hidden="true" size={20} /></button>
              <button type="button" aria-label="Reset zoom" onClick={reset} className="min-h-11 min-w-14 rounded-lg text-sm tabular-nums hover:bg-white/15"><span aria-live="polite">{Math.round(view.scale * 100)}%</span></button>
              <button type="button" aria-label="Zoom in" disabled={status !== "ready" || view.scale >= 4} onClick={() => zoom(1.5)} className="rounded-full p-3 hover:bg-white/15 disabled:text-stone-400"><Plus aria-hidden="true" size={20} /></button>
            </div>
            {images.length > 1 && <button type="button" aria-label="Next photo" onClick={() => move(1)} className="rounded-full p-3 hover:bg-white/15"><ArrowRight aria-hidden="true" size={20} /></button>}
          </div>
          {photo && <a href={photo.src} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center text-sm underline underline-offset-4">Open full image<span className="sr-only"> in a new tab</span></a>}
        </div>
      </dialog>
    </>
  );
}
