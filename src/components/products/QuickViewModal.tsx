'use client'

import { create } from 'zustand'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect } from 'react'
import { X, ShoppingBag, Heart, ArrowRight, Package } from 'lucide-react'
import type { Product } from '@/types/supabase'
import { formatPrice } from '@/lib/utils'
import { useCartStore } from '@/store/cart'
import { useWishlistStore } from '@/store/wishlist'
import { toast } from 'sonner'

interface QuickViewState {
  product: Product | null
  open: (product: Product) => void
  close: () => void
}

export const useQuickViewStore = create<QuickViewState>((set) => ({
  product: null,
  open: (product) => set({ product }),
  close: () => set({ product: null }),
}))

export function QuickViewModal() {
  const product = useQuickViewStore((s) => s.product)
  const close = useQuickViewStore((s) => s.close)
  const isWishlisted = useWishlistStore((s) => (product ? s.isWishlisted(product.id) : false))
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist)

  useEffect(() => {
    if (!product) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [product, close])

  if (!product) return null

  const isOutOfStock = product.stock === 0

  const handleAdd = () => {
    const cartState = useCartStore.getState()
    const existing = cartState.items.find((i) => i.product.id === product.id)
    if (existing && existing.quantity >= product.stock) {
      toast.info('Maximum stock in cart', { description: `Only ${product.stock} available` })
      return
    }
    cartState.addItem(product)
    toast.success('Added to Cart', { description: product.name })
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view: ${product.name}`}
    >
      <div
        className="relative w-full max-w-2xl rounded-3xl bg-card border border-border shadow-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 animate-in zoom-in-95 duration-200"
        style={{ transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close quick view"
          className="absolute top-3.5 right-3.5 z-10 h-9 w-9 rounded-full bg-background/90 border border-border flex items-center justify-center text-foreground hover:bg-secondary transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image Side */}
        <div className="relative aspect-[4/3] sm:aspect-auto sm:min-h-[340px] bg-secondary/60">
          {product.images?.[0] ? (
            <Image
              src={product.images[0]}
              alt={product.name}
              fill
              className="object-cover"
              sizes="(max-width: 640px) 100vw, 360px"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground text-xs gap-2 p-6 text-center">
              <Package className="h-8 w-8 opacity-40" />
              <span>{product.categories?.name || 'Winder Collection'}</span>
            </div>
          )}
        </div>

        {/* Details Side */}
        <div className="p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            {product.categories?.name && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {product.categories.name}
              </p>
            )}
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground leading-tight">
              {product.name}
            </h2>
            <p className="text-xl font-bold text-primary tabular-nums">{formatPrice(product.price)}</p>
            <p className="text-xs font-medium text-muted-foreground">
              {isOutOfStock ? 'Currently out of stock' : `${product.stock} ready in stock · GST Included`}
            </p>
            {product.description && (
              <p className="text-sm text-muted-foreground leading-relaxed line-clamp-4">
                {product.description}
              </p>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAdd}
                disabled={isOutOfStock}
                className="btn-press flex-1 h-11 rounded-full bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                {isOutOfStock ? 'Out of stock' : 'Add to Cart'}
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id, product.name)}
                aria-label="Toggle wishlist"
                className="btn-press h-11 w-11 rounded-full border border-border bg-secondary/50 flex items-center justify-center hover:border-primary/40 cursor-pointer"
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-foreground'}`} />
              </button>
            </div>
            <Link
              href={`/products/${product.slug || product.id}`}
              onClick={close}
              className="w-full h-10 rounded-full border border-border text-xs font-semibold text-foreground hover:bg-secondary/60 flex items-center justify-center gap-1.5 transition-colors"
            >
              View Full Specifications <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
