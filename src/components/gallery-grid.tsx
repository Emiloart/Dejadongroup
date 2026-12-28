"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Expand, ImageIcon, X } from "lucide-react";
import { useRef, useState } from "react";
import type { GalleryImage } from "@/lib/media-library";
import { ResponsiveHeroImage } from "@/components/responsive-hero-image";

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
  const photo = selected === null ? null : images[selected];
  function move(step: number) {
    setSelected((current) => current === null ? null : (current + step + images.length) % images.length);
  }

  if (images.length === 0) {
    return (
      <div className="border-y border-ink/10 py-14 text-center sm:py-20">
        <ImageIcon aria-hidden="true" className="mx-auto h-7 w-7 text-orangeAction" strokeWidth={1.5} />
        <h2 className="mt-5 text-2xl font-semibold text-ink">{emptyTitle}</h2>
        <p className="mx-auto mt-3 max-w-md leading-7 text-stone-600">Visit again soon to see photographs from De Jadon Group&apos;s work and projects.</p>
      </div>
    );
  }

  return (
    <>
      <div className="columns-1 gap-6 sm:columns-2 lg:columns-3">
        {images.map((image, index) => (
          <figure key={`${image.category}/${image.filename}`} className="mb-10 min-w-0 break-inside-avoid">
            <a href={image.src} aria-haspopup="dialog" aria-label={`Enlarge photo of ${image.alt}`}
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
                event.preventDefault();
                setSelected(index);
                dialog.current.showModal();
              }}
              style={{ aspectRatio: image.asset ? image.asset.full.width / image.asset.full.height : 4 / 3 }}
              className="group relative block overflow-hidden rounded-card bg-ink/[0.045]">
              {image.asset ? <ResponsiveHeroImage asset={image.asset} alt={image.alt} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" /> : <Image src={image.src} alt={image.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />}
              <span className="absolute bottom-3 right-3 rounded-full bg-ink/80 p-3 text-white group-hover:bg-forest"><Expand aria-hidden="true" size={18} /></span>
            </a>
            <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-ink/10 pb-4">
              <span className="font-medium text-ink">{image.alt}</span>
              <span className="text-xs text-stone-500">{categoryLabels[image.category]}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label="Photo viewer"
        onClose={() => setSelected(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}
        className="m-auto max-h-[96dvh] w-[94vw] max-w-5xl overflow-y-auto rounded-xl bg-ink p-0 text-white backdrop:bg-black/80"
      >
        <div className="p-3">
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="pl-2 text-sm" aria-live="polite" aria-atomic="true">{photo && selected !== null && `${selected + 1} of ${images.length} · ${photo.alt}`}</p>
            <button type="button" aria-label="Close photo viewer" className="rounded-full p-3 hover:bg-white/15" onClick={() => dialog.current?.close()}><X aria-hidden="true" size={20} /></button>
          </div>
          {photo && (
            <div className="relative h-[min(64dvh,65vw)]">
              <Image src={photo.src} alt={photo.alt} fill unoptimized className="object-contain" />
            </div>
          )}
          <div className="mt-3 flex items-center justify-between gap-2">
            {images.length > 1 && <button type="button" aria-label="Previous photo" onClick={() => move(-1)} className="rounded-full p-3 hover:bg-white/15"><ArrowLeft aria-hidden="true" size={20} /></button>}
            {photo && <a href={photo.src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-center text-sm underline underline-offset-4">Open full image<span className="sr-only"> in a new tab</span></a>}
            {images.length > 1 && <button type="button" aria-label="Next photo" onClick={() => move(1)} className="rounded-full p-3 hover:bg-white/15"><ArrowRight aria-hidden="true" size={20} /></button>}
          </div>
        </div>
      </dialog>
    </>
  );
}
