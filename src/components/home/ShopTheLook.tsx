'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Plus, ShoppingCart, X } from 'lucide-react'
import type { Product } from '@/types/supabase'
import { formatPrice } from '@/lib/utils'
import { useCartStore } from '@/store/cart'
import { toast } from 'sonner'
import { ScrollReveal } from '@/components/ui/ScrollReveal'

interface HotspotPin {
  id: string
  xPercent: number
  yPercent: number
  label: string
  product: Product
}

export function ShopTheLook({ products }: { products: Product[] }) {
  const leatherSofa =
    products.find((p) => p.slug === 'mid-century-modern-leather-sofa') ||
    products.find((p) => p.categories?.slug === 'sofas' && p.images?.[0])
  const coffeeTable =
    products.find((p) => p.slug === 'marble-top-coffee-table') ||
    products.find((p) => p.categories?.slug === 'tables' && p.images?.[0])
  const accentChair =
    products.find((p) => p.slug === 'boucle-barrel-chair') ||
    products.find((p) => p.categories?.slug === 'chairs' && p.images?.[0])

  const pins: HotspotPin[] = [
    leatherSofa
      ? { id: 'sofa', xPercent: 78, yPercent: 64, label: leatherSofa.name, product: leatherSofa }
      : null,
    coffeeTable
      ? { id: 'table', xPercent: 48, yPercent: 80, label: coffeeTable.name, product: coffeeTable }
      : null,
    accentChair
      ? { id: 'chair', xPercent: 25, yPercent: 74, label: accentChair.name, product: accentChair }
      : null,
  ].filter((x): x is HotspotPin => x !== null)

  const [selectedId, setSelectedId] = useState<string | null>(pins[0]?.id ?? null)
  const activePin = pins.find((p) => p.id === selectedId) ?? null

  const handleAdd = (prod: Product) => {
    const cartState = useCartStore.getState()
    const existing = cartState.items.find((i) => i.product.id === prod.id)
    if (existing && existing.quantity >= prod.stock) {
      toast.info('Maximum available stock in cart', { description: `Only ${prod.stock} left` })
      return
    }
    cartState.addItem(prod)
    toast.success('Added to Cart', { description: prod.name })
  }

  return (
    <section id="shop-the-look" className="py-4 sm:py-8 scroll-mt-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
        <ScrollReveal>
          <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#2C3524] border border-border/40">
            <div className="relative h-[360px] sm:h-[440px] lg:h-[500px] w-full">
              <Image
                src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=1800&auto=format&fit=crop"
                alt="Complete sunlit living room curated with bouclé seating and stone coffee table"
                fill
                loading="lazy"
                className="object-cover object-center"
                sizes="(max-width: 1440px) 100vw, 1344px"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#20271B]/88 via-[#20271B]/42 to-transparent" />

              {/* Editorial Overlay */}
              <div className="relative z-10 h-full flex flex-col justify-center p-6 sm:p-12 lg:p-14 max-w-md text-[#F7F5F0] space-y-4 sm:space-y-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D5B98C]">
                  Shop the Look
                </p>
                <h2 className="font-serif text-3xl sm:text-5xl font-medium leading-[1.06] tracking-tight">
                  Complete Room Looks
                </h2>
                <div className="pt-1">
                  <Link
                    href="/products?room=living-room"
                    className="btn-press inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#D5B98C] hover:bg-[#E2C9A0] text-[#20231E] text-xs sm:text-sm font-semibold tracking-wide shadow-sm"
                  >
                    Explore Look <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              {/* Interactive Furniture Hotspots (Restrained, no distracting continuous pulse) */}
              {pins.map((pin) => {
                const isSelected = pin.id === activePin?.id
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setSelectedId(isSelected ? null : pin.id)}
                    aria-label={`Inspect ${pin.label}`}
                    aria-pressed={isSelected}
                    style={{ left: `${pin.xPercent}%`, top: `${pin.yPercent}%` }}
                    className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 h-11 w-11 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5B98C] rounded-full"
                  >
                    <span
                      className={`h-8 w-8 rounded-full flex items-center justify-center border border-white/90 shadow-md transition-transform duration-200 ${
                        isSelected
                          ? 'bg-[#D5B98C] text-[#20231E] scale-110 rotate-45'
                          : 'bg-[#343E2C]/90 text-white group-hover:scale-110'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Single Coordinated Responsive Preview Card (Top-right on desktop, clear of Winder AI) */}
            {activePin && (
              <div
                key={activePin.id}
                style={{ transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
                className="md:absolute md:top-6 md:right-6 z-30 md:w-[340px] bg-card/96 backdrop-blur-md border-t md:border border-border p-3.5 md:rounded-2xl md:shadow-xl flex items-center gap-3.5 animate-in fade-in duration-200"
              >
                <div className="relative h-16 w-16 md:h-20 md:w-20 rounded-lg bg-secondary overflow-hidden shrink-0">
                  {activePin.product.images?.[0] && (
                    <Image
                      src={activePin.product.images[0]}
                      alt={activePin.product.name}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/products/${activePin.product.slug || activePin.product.id}`}
                      className="text-xs sm:text-sm font-semibold text-foreground hover:text-primary line-clamp-1 transition-colors"
                    >
                      {activePin.product.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label="Close room piece preview"
                      className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer p-0.5"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-bold text-primary tabular-nums">
                    {formatPrice(activePin.product.price)}
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={activePin.product.stock <= 0}
                      onClick={() => handleAdd(activePin.product)}
                      className="btn-press inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-primary-foreground text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <ShoppingCart className="h-3 w-3" /> Add
                    </button>
                    <Link
                      href={`/products/${activePin.product.slug || activePin.product.id}`}
                      className="text-[11px] font-semibold text-foreground hover:text-primary inline-flex items-center gap-1"
                    >
                      View Piece <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
