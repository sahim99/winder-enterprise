'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Tv, Snowflake, Wind, Disc } from 'lucide-react'
import type { Product } from '@/types/supabase'
import { ProductCard } from '@/components/products/ProductCard'
import { ScrollReveal } from '@/components/ui/ScrollReveal'

const APPLIANCE_CATEGORIES = [
  { name: 'Televisions', slug: 'televisions', icon: Tv },
  { name: 'Refrigerators', slug: 'refrigerators', icon: Snowflake },
  { name: 'Air Conditioners', slug: 'air-conditioners', icon: Wind },
  { name: 'Washing Machines', slug: 'washing-machines', icon: Disc },
]

export function AppliancesShowcase({ products }: { products: Product[] }) {
  return (
    <section className="py-4 sm:py-6">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 space-y-6">
        <ScrollReveal>
          {/* Editorial Deep Olive Appliances Feature Banner */}
          <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-r from-[#343E2C] via-[#46513C] to-[#5E654E] text-[#F7F5F0] border border-border/30">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5 p-7 sm:p-10 lg:p-12 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D5B98C]">
                    Home Essentials
                  </span>
                  <span className="h-px w-8 bg-[#D5B98C]/50" aria-hidden="true" />
                </div>

                <h2 className="font-serif text-3xl sm:text-4xl font-medium leading-[1.12] tracking-tight">
                  Smart Essentials
                  <br />
                  for Modern Homes
                </h2>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    href="/products?room=appliances"
                    aria-label="Explore complete home appliances catalogue"
                    className="btn-press h-10 w-10 rounded-full bg-[#EDE8DF] text-[#20231E] flex items-center justify-center hover:bg-white shadow-xs"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="flex flex-wrap gap-1.5">
                    {APPLIANCE_CATEGORIES.map((cat) => {
                      const Icon = cat.icon
                      return (
                        <Link
                          key={cat.slug}
                          href={`/products?category=${cat.slug}`}
                          className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-medium text-[#F7F5F0] transition-colors"
                        >
                          <Icon className="h-3 w-3 text-[#D5B98C]" aria-hidden="true" />
                          {cat.name}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 relative h-56 sm:h-64 lg:h-72 overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1556911220-bff31c812dba?q=80&w=1400&auto=format&fit=crop"
                  alt="Modern architectural kitchen and home appliances"
                  fill
                  loading="lazy"
                  className="object-cover object-center"
                  sizes="(max-width: 1024px) 100vw, 58vw"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#46513C] via-[#46513C]/25 to-transparent lg:block hidden" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#343E2C]/65 to-transparent lg:hidden" />
              </div>
            </div>
          </div>
        </ScrollReveal>

        {products.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
