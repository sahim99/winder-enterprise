'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, ArrowRight, Pause, Play } from 'lucide-react'

const SLIDES = [
  {
    eyebrow: 'Signature Woodwork',
    headlineTop: 'Make room for a',
    headlineAccent: 'beautiful life.',
    image:
      'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?q=80&w=1800&auto=format&fit=crop',
    alt: 'Warm olive sofa and travertine coffee table in a sunlit modern living room',
  },
  {
    eyebrow: 'Winder Enterprise',
    headlineTop: 'Make room for a',
    headlineAccent: 'beautiful life.',
    image:
      'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=1800&auto=format&fit=crop',
    alt: 'Curated timber dining and living interior with natural light',
  },
  {
    eyebrow: 'Quiet Sanctuary',
    headlineTop: 'Make room for a',
    headlineAccent: 'beautiful life.',
    image:
      'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=1800&auto=format&fit=crop',
    alt: 'Warm upholstered bedroom suite crafted for serene living',
  },
]

export function HomeHero() {
  const [active, setActive] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [hovered, setHovered] = useState(false)

  const isPaused = userPaused || hovered

  useEffect(() => {
    if (isPaused) return
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDES.length)
    }, 6500)
    return () => clearInterval(timer)
  }, [isPaused])

  function prevSlide() {
    setActive((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)
  }

  function nextSlide() {
    setActive((prev) => (prev + 1) % SLIDES.length)
  }

  return (
    <section
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative w-full h-[360px] sm:h-[320px] md:h-[clamp(280px,33svh,340px)] bg-[#20231E] overflow-hidden"
    >
      {/* Background Photography Slides */}
      {SLIDES.map((slide, idx) => (
        <div
          key={slide.image}
          style={{ transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
          className={`absolute inset-0 transition-[opacity,transform] duration-700 ${
            idx === active ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
          }`}
        >
          <Image
            src={slide.image}
            alt={slide.alt}
            fill
            className="object-cover object-center"
            sizes="100vw"
            priority={idx === 0}
            loading={idx === 0 ? 'eager' : 'lazy'}
          />
          {/* Light left-side editorial scrim preserving natural room brightness */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#1A1E16]/75 via-[#1A1E16]/30 to-transparent" />
        </div>
      ))}

      {/* Compact Rebalanced Foreground Content */}
      <div className="relative z-20 mx-auto max-w-[1440px] h-full px-4 sm:px-6 lg:px-12 flex flex-col justify-center">
        <div className="max-w-lg space-y-3 sm:space-y-3.5 text-[#F7F5F0]">
          <p className="animate-fade-in-up text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.26em] text-[#E6DFD2]">
            {SLIDES[active].eyebrow}
          </p>

          <h1 className="animate-fade-in-up delay-100 font-serif text-4xl sm:text-[46px] lg:text-[54px] font-medium tracking-tight leading-[1.03] text-[#F7F5F0]">
            {SLIDES[active].headlineTop}
            <br />
            <span className="italic font-normal">{SLIDES[active].headlineAccent}</span>
          </h1>

          <div className="animate-fade-in-up delay-200 flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href="/products"
              className="btn-press inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#687A2B] hover:bg-[#586823] text-[#F7F5F0] text-xs font-semibold tracking-wide shadow-xs"
            >
              Explore Collection <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <a
              href="#shop-by-room"
              className="btn-press inline-flex items-center justify-center h-10 px-5 rounded-full bg-black/25 hover:bg-black/40 backdrop-blur-xs border border-white/45 text-white text-xs font-medium tracking-wide"
            >
              Find Your Style
            </a>
          </div>
        </div>
      </div>

      {/* Compact Bottom Controls Row */}
      <div className="absolute bottom-2.5 left-0 right-0 z-30">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 flex items-center justify-between">
          <div className="flex items-center gap-1" role="tablist" aria-label="Hero showcase slides">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={idx === active}
                aria-label={`View hero slide ${idx + 1}`}
                onClick={() => setActive(idx)}
                className="h-7 px-1 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-full"
              >
                <span
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === active ? 'w-6 bg-[#F7F5F0]' : 'w-1.5 bg-[#F7F5F0]/45 hover:bg-[#F7F5F0]/75'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? 'Resume hero slideshow' : 'Pause hero slideshow'}
              className="btn-press h-8 w-8 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              {userPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Previous slide"
              className="btn-press h-8 w-8 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Next slide"
              className="btn-press h-8 w-8 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
