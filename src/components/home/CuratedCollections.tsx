'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Product } from '@/types/supabase'
import { ProductCard } from '@/components/products/ProductCard'
import { ScrollReveal } from '@/components/ui/ScrollReveal'

export function CuratedCollections({ products }: { products: Product[] }) {
  // Ensure homepage curated showcase never displays duplicate stock photography
  const seenImages = new Set<string>()
  const curated = products
    .filter((p) => {
      const img = p.images?.[0]
      if (!img) return false
      if (seenImages.has(img)) return false
      seenImages.add(img)
      return true
    })
    .slice(0, 4)

  return (
    <section id="curated-collections" className="py-12 sm:py-16 lg:py-20 scroll-mt-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
        <ScrollReveal>
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8">
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Curated Collections
            </h2>

            <Link
              href="/products"
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              Explore All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {curated.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card/50 py-14 text-center text-sm text-muted-foreground">
              New curated pieces are being prepared.
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {curated.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </ScrollReveal>
      </div>
    </section>
  )
}
