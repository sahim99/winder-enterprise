'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { formatPrice } from '@/lib/utils'
import { Clock } from 'lucide-react'

interface CachedProduct {
  slug: string
  name: string
  price: number
  imageUrl: string
  category: string
}

export function RecentlyViewed() {
  const [items, setItems] = useState<CachedProduct[]>([])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const cachedRaw = localStorage.getItem('winder_recently_viewed')
    if (cachedRaw) {
      try {
        const parsed = JSON.parse(cachedRaw)
        if (Array.isArray(parsed)) {
          setTimeout(() => setItems(parsed), 0)
        }
      } catch {}
    }
  }, [])

  if (items.length === 0) return null

  return (
    <div className="space-y-6 pt-10 border-t border-border/70">
      <div className="flex items-center gap-2.5">
        <Clock className="h-4 w-4 text-walnut dark:text-champagne" aria-hidden="true" />
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">Recently Viewed</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {items.map((item) => (
          <Link
            key={item.slug}
            href={`/products/${item.slug}`}
            className="editorial-card-hover group flex flex-col rounded-2xl bg-card border border-border/75 overflow-hidden"
          >
            <div className="relative aspect-[4/3] bg-secondary/50 w-full overflow-hidden">
              {item.imageUrl ? (
                <Image
                  src={item.imageUrl}
                  alt={item.name}
                  fill
                  className="object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                  sizes="(max-width: 640px) 50vw, 25vw"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                  Showroom Piece
                </div>
              )}
            </div>
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-1">
              <div>
                {item.category && (
                  <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
                    {item.category}
                  </span>
                )}
                <h3 className="font-medium text-sm text-foreground mt-0.5 group-hover:text-primary transition-colors line-clamp-1">
                  {item.name}
                </h3>
              </div>
              <p className="font-bold text-sm text-foreground tabular-nums mt-1">{formatPrice(item.price)}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
