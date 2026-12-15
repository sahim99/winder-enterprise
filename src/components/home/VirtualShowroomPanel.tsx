'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { X, ShoppingCart, Check, Heart, ArrowRight, Package, ShieldCheck, Truck } from 'lucide-react'
import { formatPrice } from '@/lib/utils'
import { useCartStore } from '@/store/cart'
import { useWishlistStore } from '@/store/wishlist'
import type { Product } from '@/types/supabase'
import { toast } from 'sonner'

interface VirtualShowroomPanelProps {
  product: Product | null
  onClose: () => void
}

export function VirtualShowroomPanel({ product, onClose }: VirtualShowroomPanelProps) {
  const addItem = useCartStore((s) => s.addItem)
  const setIsOpen = useCartStore((s) => s.setIsOpen)
  const isWishlisted = useWishlistStore((s) => (product ? s.isWishlisted(product.id) : false))
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    if (!product) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [product, onClose])

  if (!product) return null

  const imageUrl = product.images && product.images.length > 0 ? product.images[0] : null
  const inStock = product.stock > 0

  return (
    <div
      style={{ transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)' }}
      className="h-full w-full sm:w-[400px] bg-card border-l border-border shadow-2xl z-50 flex flex-col pointer-events-auto animate-in slide-in-from-right duration-250"
      role="dialog"
      aria-modal="true"
      aria-label={`Showroom piece: ${product.name}`}
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-secondary/50 shrink-0">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-walnut dark:text-champagne">
            Showroom Piece
          </p>
          <h3 className="font-serif text-lg font-semibold text-foreground leading-tight">
            {product.categories?.name || 'Curated Selection'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product panel"
          className="btn-press h-9 w-9 rounded-full border border-border bg-card hover:bg-secondary flex items-center justify-center text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-secondary/60 border border-border">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={product.name}
              fill
              className="object-cover"
              sizes="400px"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-2 p-6 text-center">
              <Package className="h-9 w-9 opacity-40" />
              <span className="text-xs font-medium">{product.categories?.name || 'Showroom Display'}</span>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground leading-tight">
            {product.name}
          </h2>
          <p className="text-2xl font-bold text-primary tabular-nums">{formatPrice(product.price)}</p>
        </div>

        {product.description && (
          <p className="text-sm text-muted-foreground leading-relaxed">{product.description}</p>
        )}

        <div className="rounded-2xl bg-secondary/50 border border-border/70 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Availability</span>
            <span className={`font-semibold ${inStock ? 'text-primary' : 'text-destructive'}`}>
              {inStock ? `${product.stock} ready in stock` : 'Out of Stock'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">GST Classification</span>
            <span className="font-medium text-foreground">
              {product.gst_rate ?? 18}% · HSN {product.hsn_code || '9403'}
            </span>
          </div>
          <div className="pt-2 border-t border-border/60 flex items-center gap-4 text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Truck className="h-3.5 w-3.5 text-primary" /> Cash on Delivery
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" /> GST Invoice
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-5 border-t border-border bg-secondary/40 space-y-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!inStock}
            onClick={() => {
              const cartState = useCartStore.getState()
              const existing = cartState.items.find((i) => i.product.id === product.id)
              if (existing && existing.quantity >= product.stock) {
                toast.info('Maximum available stock in cart', { description: `Only ${product.stock} left` })
                return
              }
              addItem(product)
              setAdded(true)
              toast.success('Added to Cart', { description: product.name })
              setTimeout(() => setAdded(false), 1600)
              setIsOpen(true)
            }}
            className="btn-press flex-1 h-11 rounded-full bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
          >
            {added ? (
              <>
                <Check className="h-4 w-4" /> Added to Cart
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4" />
                {inStock ? 'Add to Cart' : 'Out of Stock'}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleWishlist(product.id, product.name)}
            aria-label="Toggle wishlist"
            className="btn-press h-11 w-11 rounded-full border border-border bg-card flex items-center justify-center cursor-pointer shrink-0"
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-foreground'}`} />
          </button>
        </div>

        <Link
          href={`/products/${product.slug || product.id}`}
          onClick={onClose}
          className="btn-press w-full h-10 rounded-full border border-border bg-card hover:bg-secondary text-xs font-semibold text-foreground flex items-center justify-center gap-1.5"
        >
          View Full Specifications <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  )
}
