'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ShoppingCart, Heart, Eye, Package } from 'lucide-react'
import { formatPrice } from '@/lib/utils'
import type { Product } from '@/types/supabase'
import { toast } from 'sonner'
import { useCartStore } from '@/store/cart'
import { useWishlistStore } from '@/store/wishlist'
import { useQuickViewStore } from '@/components/products/QuickViewModal'

interface ProductCardProps {
  product: Product
  variant?: 'default' | 'compact' | 'shelf'
}

export function ProductCard({ product }: ProductCardProps) {
  const [animating, setAnimating] = useState(false)
  const [isAdding, setIsAdding] = useState(false)

  const isOutOfStock = product.stock === 0
  const isWishlisted = useWishlistStore((s) => s.isWishlisted(product.id))
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist)
  const openQuickView = useQuickViewStore((s) => s.open)

  async function handleToggleWishlist(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    setAnimating(true)
    setTimeout(() => setAnimating(false), 420)
    await toggleWishlist(product.id, product.name)
  }

  function handleQuickView(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    openQuickView(product)
  }

  function handleAddToCart(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    const cartState = useCartStore.getState()
    const existing = cartState.items.find((i) => i.product.id === product.id)
    if (existing && existing.quantity >= product.stock) {
      toast.info('Maximum available stock in cart', { description: `Only ${product.stock} left` })
      return
    }
    setIsAdding(true)
    cartState.addItem(product)
    toast.success('Added to Cart', { description: product.name })
    setTimeout(() => setIsAdding(false), 350)
  }

  return (
    <article className="editorial-card-hover group rounded-xl bg-card border border-border/75 hover:border-border overflow-hidden flex flex-col h-full">
      <Link
        href={`/products/${product.slug || product.id}`}
        className="flex flex-col flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* 4:5 Editorial Image Frame */}
        <div className="relative aspect-[4/5] bg-secondary/45 overflow-hidden">
          {product.images && product.images[0] ? (
            <Image
              src={product.images[0]}
              alt={product.name}
              fill
              loading="lazy"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-1.5 p-4 text-center bg-gradient-to-br from-secondary to-secondary/60">
              <Package className="h-7 w-7 opacity-40" aria-hidden="true" />
              <span className="text-[11px] font-medium tracking-wide">
                {product.categories?.name || 'Showroom Piece'}
              </span>
            </div>
          )}

          {isOutOfStock && (
            <div className="absolute inset-0 bg-background/70 backdrop-blur-[2px] flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-card border border-border text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Out of Stock
              </span>
            </div>
          )}

          {/* Top-right Wishlist Heart */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            className={`btn-press absolute top-2.5 right-2.5 z-10 h-9 w-9 rounded-full bg-background/85 backdrop-blur-xs flex items-center justify-center transition-opacity cursor-pointer ${
              isWishlisted
                ? 'text-red-500 opacity-100'
                : 'text-foreground/75 hover:text-red-500 opacity-90 sm:opacity-80 sm:group-hover:opacity-100'
            } ${animating ? 'animate-heart-pop' : ''}`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          {/* Subtle Quick View Pill on Hover (Desktop) */}
          <button
            type="button"
            onClick={handleQuickView}
            aria-label={`Quick view ${product.name}`}
            className="btn-press hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background/90 backdrop-blur-xs text-foreground text-[11px] font-semibold absolute bottom-3 left-3 z-10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer shadow-xs"
          >
            <Eye className="h-3.5 w-3.5" /> Quick View
          </button>
        </div>

        {/* Details & Purchase Action */}
        <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h3 className="text-sm sm:text-[15px] font-medium text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
              {product.name}
            </h3>
            {product.categories?.name && (
              <p className="text-[11px] text-muted-foreground truncate">
                {product.categories.name}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 mt-auto">
            <span className="text-sm sm:text-base font-bold text-foreground tabular-nums">
              {formatPrice(product.price)}
            </span>

            <button
              type="button"
              disabled={isAdding || isOutOfStock}
              onClick={handleAddToCart}
              aria-label={`Add ${product.name} to cart`}
              className="btn-press h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAdding ? 'Added' : 'Add'}</span>
            </button>
          </div>
        </div>
      </Link>
    </article>
  )
}
