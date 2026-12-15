'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Sofa, BedDouble, UtensilsCrossed, Tv } from 'lucide-react'
import type { Product } from '@/types/supabase'
import { ProductCard } from '@/components/products/ProductCard'
import { VirtualShowroomPanel } from '../VirtualShowroomPanel'

interface MobileShowroomProps {
  fashion: Product[]
  furniture: Product[]
  electronics: Product[]
  essentials: Product[]
}

const APPLIANCE_PORTALS = [
  { name: 'Televisions', slug: 'televisions' },
  { name: 'Refrigerators', slug: 'refrigerators' },
  { name: 'Air Conditioners', slug: 'air-conditioners' },
  { name: 'Washing Machines', slug: 'washing-machines' },
]

export default function MobileShowroom({
  fashion,
  furniture,
  electronics,
  essentials,
}: MobileShowroomProps) {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [activeTab, setActiveTab] = useState<'all' | 'living' | 'bedroom' | 'dining' | 'appliances'>('all')

  const wings = [
    {
      id: 'living' as const,
      title: 'Living Room Lounge',
      icon: Sofa,
      products: fashion,
      href: '/products?room=living-room',
    },
    {
      id: 'bedroom' as const,
      title: 'Bedroom Sanctuary',
      icon: BedDouble,
      products: furniture,
      href: '/products?room=bedroom',
    },
    {
      id: 'dining' as const,
      title: 'Dining & Home Office',
      icon: UtensilsCrossed,
      products: essentials,
      href: '/products?room=dining-room',
    },
    {
      id: 'appliances' as const,
      title: 'Smart Home Appliances',
      icon: Tv,
      products: electronics,
      href: '/products?category=televisions',
    },
  ]

  const visibleWings = activeTab === 'all' ? wings : wings.filter((w) => w.id === activeTab)

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Warm Editorial Showroom Intro Banner */}
      <div className="relative h-56 w-full overflow-hidden bg-[#20231E]">
        <Image
          src="/winder_showroom.jpg"
          alt="Winder Enterprise Interactive Showroom"
          fill
          className="object-cover"
          sizes="100vw"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1E16]/90 via-[#1A1E16]/45 to-transparent" />
        <div className="relative z-10 h-full p-5 flex flex-col justify-end text-[#F7F5F0]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D5B98C]">
            Interactive Gallery
          </p>
          <h1 className="font-serif text-3xl font-semibold leading-tight">
            Winder Showroom
          </h1>
          <p className="text-xs text-[#E2DDD2] mt-1">
            Tap any wing or piece to inspect specs &amp; quick-add
          </p>
        </div>
      </div>

      {/* Wing Filter Bar */}
      <div className="sticky top-16 z-30 bg-background/95 backdrop-blur-lg border-b border-border px-4 py-3 flex gap-2 overflow-x-auto hide-scrollbar">
        {[
          { id: 'all' as const, label: 'All Wings' },
          { id: 'living' as const, label: 'Living Room' },
          { id: 'bedroom' as const, label: 'Bedroom' },
          { id: 'dining' as const, label: 'Dining & Study' },
          { id: 'appliances' as const, label: 'Appliances' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border cursor-pointer ${
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card border-border text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Room Sections */}
      <div className="px-4 py-6 space-y-10">
        {visibleWings.map((wing) => {
          const Icon = wing.icon
          const hasProducts = wing.products && wing.products.length > 0

          return (
            <section key={wing.id} className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  <h2 className="font-serif text-2xl font-semibold text-foreground">{wing.title}</h2>
                </div>
                <Link href={wing.href} className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                  View All <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {hasProducts ? (
                <div className="grid grid-cols-2 gap-3">
                  {wing.products.slice(0, 4).map((product) => (
                    <div
                      key={product.id}
                      onClick={(e) => {
                        e.preventDefault()
                        setSelectedProduct(product)
                      }}
                    >
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {APPLIANCE_PORTALS.map((portal) => (
                    <Link
                      key={portal.slug}
                      href={`/products?category=${portal.slug}`}
                      className="rounded-2xl bg-[#343E2C] text-[#F7F5F0] p-4 flex flex-col justify-between min-h-[100px] border border-white/10"
                    >
                      <span className="text-[10px] uppercase tracking-wider text-[#D5B98C] font-semibold">
                        Explore
                      </span>
                      <span className="text-sm font-semibold">{portal.name} →</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>

      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <VirtualShowroomPanel product={selectedProduct} onClose={() => setSelectedProduct(null)} />
        </div>
      )}
    </div>
  )
}
