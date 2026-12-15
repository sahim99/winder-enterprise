'use client'

import { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'

export interface GalleryPhoto {
  src: string
  alt: string
  caption: string
}

export function ShowroomGalleryClient({ photos }: { photos: GalleryPhoto[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  useEffect(() => {
    if (lightboxIdx === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null)
      else if (e.key === 'ArrowRight') setLightboxIdx((i) => (i === null ? 0 : (i + 1) % photos.length))
      else if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i === null ? 0 : (i - 1 + photos.length) % photos.length))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxIdx, photos.length])

  const scrollBy = (dir: -1 | 1) => {
    const el = scrollerRef.current
    if (!el) return
    el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.6), behavior: 'smooth' })
  }

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Inside Our Showroom
          </h2>
          <span className="hidden sm:inline-block h-px w-16 bg-border" aria-hidden="true" />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label="Scroll showroom photos left"
            className="btn-press h-9 w-9 rounded-full border border-border bg-card hover:bg-secondary flex items-center justify-center text-foreground cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label="Scroll showroom photos right"
            className="btn-press h-9 w-9 rounded-full border border-border bg-card hover:bg-secondary flex items-center justify-center text-foreground cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex lg:grid lg:grid-cols-5 gap-3.5 sm:gap-4 overflow-x-auto lg:overflow-visible snap-x snap-mandatory hide-scrollbar pb-1"
      >
        {photos.map((photo, idx) => (
          <button
            key={photo.src + idx}
            type="button"
            onClick={() => setLightboxIdx(idx)}
            aria-label={`Enlarge ${photo.caption}`}
            className="group relative w-[72%] sm:w-[44%] lg:w-auto shrink-0 snap-start aspect-[4/3] rounded-xl overflow-hidden bg-secondary border border-border/60 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              loading="lazy"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              sizes="(max-width: 640px) 72vw, (max-width: 1024px) 44vw, 20vw"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
            <span className="absolute top-2.5 right-2.5 h-7 w-7 rounded-full bg-black/45 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
            <span className="absolute inset-x-0 bottom-0 p-3 text-xs font-medium text-white truncate">
              {photo.caption}
            </span>
          </button>
        ))}
      </div>

      {/* Accessible Lightbox */}
      {lightboxIdx !== null && photos[lightboxIdx] && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-xs p-4 sm:p-8 animate-in fade-in duration-200"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
          aria-label={photos[lightboxIdx].caption}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close photo lightbox"
            className="absolute top-5 right-5 z-50 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="relative w-full max-w-4xl h-[78vh]" onClick={(e) => e.stopPropagation()}>
            <Image
              src={photos[lightboxIdx].src}
              alt={photos[lightboxIdx].alt}
              fill
              className="object-contain"
              sizes="100vw"
            />
            <p className="absolute bottom-2 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-black/70 text-white text-xs font-medium">
              {photos[lightboxIdx].caption}
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
