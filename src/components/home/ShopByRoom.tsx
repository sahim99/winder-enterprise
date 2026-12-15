'use client'

import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, Sofa, BedDouble, UtensilsCrossed, Monitor, Lamp } from 'lucide-react'
import { ScrollReveal } from '@/components/ui/ScrollReveal'

const ROOM_CARDS = [
  {
    name: 'Living Room',
    href: '/products?room=living-room',
    icon: Sofa,
    image:
      'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?q=80&w=900&auto=format&fit=crop',
  },
  {
    name: 'Bedroom',
    href: '/products?room=bedroom',
    icon: BedDouble,
    image:
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=900&auto=format&fit=crop',
  },
  {
    name: 'Dining Room',
    href: '/products?room=dining-room',
    icon: UtensilsCrossed,
    image:
      'https://images.unsplash.com/photo-1615066390971-03e4e1c36ddf?q=80&w=900&auto=format&fit=crop',
  },
  {
    name: 'Home Office',
    href: '/products?room=home-office',
    icon: Monitor,
    image:
      'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?q=80&w=900&auto=format&fit=crop',
  },
  {
    name: 'Décor & Accents',
    href: '/products?room=decor-accents',
    icon: Lamp,
    image:
      'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?q=80&w=900&auto=format&fit=crop',
  },
]

export function ShopByRoom() {
  return (
    <section id="shop-by-room" className="py-6 sm:py-8 scroll-mt-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
        <ScrollReveal>
          <div className="flex items-center gap-4 mb-4 sm:mb-5">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground shrink-0">
              Shop by Room
            </h2>
            <span className="h-px w-16 bg-border" aria-hidden="true" />
          </div>

          <div className="flex lg:grid lg:grid-cols-5 gap-3 sm:gap-4 overflow-x-auto lg:overflow-visible snap-x snap-mandatory hide-scrollbar pb-1">
            {ROOM_CARDS.map((room) => {
              const Icon = room.icon
              return (
                <Link
                  key={room.name}
                  href={room.href}
                  className="group relative w-[64%] sm:w-[40%] lg:w-auto shrink-0 snap-start h-[180px] sm:h-[200px] lg:h-[205px] rounded-xl overflow-hidden bg-secondary border border-border/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Image
                    src={room.image}
                    alt={`${room.name} furniture collection`}
                    fill
                    loading="lazy"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    sizes="(max-width: 640px) 64vw, (max-width: 1024px) 40vw, 20vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/68 via-black/15 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5 flex items-center justify-between gap-2 text-white">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="h-4 w-4 text-white/90 shrink-0" aria-hidden="true" />
                      <span className="text-xs sm:text-sm font-medium tracking-wide truncate">
                        {room.name}
                      </span>
                    </div>
                    <span className="h-6 w-6 rounded-full border border-white/60 flex items-center justify-center shrink-0 group-hover:bg-white/15 transition-colors">
                      <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform duration-200" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
