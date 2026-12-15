'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  ShoppingCart,
  ArrowLeft,
  Package,
  X,
  Heart,
  Truck,
  Wrench,
  ShieldCheck,
  Maximize2,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Product } from '@/types/supabase'
import { formatPrice } from '@/lib/utils'
import { useCartStore } from '@/store/cart'
import { useWishlistStore } from '@/store/wishlist'
import { useUiStore } from '@/store/ui'
import { ProductCard } from '@/components/products/ProductCard'
import { RecentlyViewed } from '@/components/products/RecentlyViewed'
import { Footer } from '@/components/layout/Footer'

export function ProductDetailClient({
  product,
  relatedProducts = [],
}: {
  product: Product
  relatedProducts?: Product[]
}) {
  const [selectedImage, setSelectedImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50, active: false })

  const addItem = useCartStore((s) => s.addItem)
  const isWishlisted = useWishlistStore((s) => s.isWishlisted(product.id))
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist)
  const bottomNavVisible = useUiStore((s) => s.bottomNavVisible)

  const isOutOfStock = product.stock === 0

  useEffect(() => {
    if (typeof window === 'undefined') return
    const cachedRaw = localStorage.getItem('winder_recently_viewed')
    let cached: any[] = []
    if (cachedRaw) {
      try {
        cached = JSON.parse(cachedRaw)
      } catch {}
    }
    const filtered = cached.filter((item: any) => item.slug !== product.slug)
    const updated = [
      {
        slug: product.slug,
        name: product.name,
        price: product.price,
        imageUrl: product.images?.[0] || '',
        category: product.categories?.name || '',
      },
      ...filtered,
    ].slice(0, 4)
    localStorage.setItem('winder_recently_viewed', JSON.stringify(updated))
  }, [product])

  useEffect(() => {
    if (!lightboxOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxOpen])

  function handleAddToCart() {
    const cartState = useCartStore.getState()
    const existing = cartState.items.find((i) => i.product.id === product.id)
    if (existing && existing.quantity + quantity > product.stock) {
      toast.info('Maximum available stock in cart', { description: `Only ${product.stock} left in stock` })
      return
    }
    addItem(
      {
        id: product.id,
        name: product.name,
        price: product.price,
        images: product.images,
        slug: product.slug,
        stock: product.stock,
        hsn_code: product.hsn_code,
        gst_rate: product.gst_rate,
      },
      quantity
    )
    toast.success(`${quantity} item${quantity > 1 ? 's' : ''} added to cart`, { description: product.name })
  }

  const specs = [
    { label: 'Category', value: product.categories?.name || 'Furniture Collection' },
    { label: 'Availability', value: isOutOfStock ? 'Out of Stock' : `${product.stock} ready in stock` },
    product.hsn_code ? { label: 'HSN Classification', value: product.hsn_code } : null,
    { label: 'GST Tax Rate', value: `${product.gst_rate ?? 18}% (Tax Invoice Included)` },
    product.unit ? { label: 'Selling Unit', value: product.unit } : null,
  ].filter((x): x is { label: string; value: string } => x !== null)

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-28 md:pb-16 flex-1 space-y-16">
        <div>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Catalogue
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
            {/* Gallery Column */}
            <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
              <div
                onClick={() => {
                  if (product.images?.[selectedImage]) setLightboxOpen(true)
                }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  const x = ((e.clientX - rect.left) / rect.width) * 100
                  const y = ((e.clientY - rect.top) / rect.height) * 100
                  setZoomOrigin({ x, y, active: true })
                }}
                onMouseLeave={() => setZoomOrigin((prev) => ({ ...prev, active: false }))}
                className="group relative aspect-[4/3] sm:aspect-[5/4] overflow-hidden rounded-3xl bg-secondary/60 border border-border/70 cursor-zoom-in"
              >
                {product.images?.[selectedImage] ? (
                  <>
                    <Image
                      src={product.images[selectedImage]}
                      alt={product.name}
                      fill
                      priority
                      style={{
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      }}
                      className={`object-cover transition-transform duration-300 ease-out ${
                        zoomOrigin.active ? 'scale-[1.25]' : 'scale-100'
                      }`}
                      sizes="(max-width: 1024px) 100vw, 58vw"
                    />
                    <span className="absolute bottom-4 right-4 h-9 w-9 rounded-full bg-background/85 backdrop-blur-xs border border-border flex items-center justify-center text-foreground opacity-80 group-hover:opacity-100 transition-opacity">
                      <Maximize2 className="h-4 w-4" />
                    </span>
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-2 p-6">
                    <Package className="h-10 w-10 opacity-40" />
                    <span className="text-xs font-medium">{product.categories?.name || 'Winder Collection'}</span>
                  </div>
                )}
              </div>

              {product.images && product.images.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-1 hide-scrollbar">
                  {product.images.map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedImage(i)}
                      aria-label={`Select image ${i + 1}`}
                      className={`relative h-20 w-24 shrink-0 overflow-hidden rounded-2xl border-2 transition-all cursor-pointer ${
                        selectedImage === i
                          ? 'border-primary ring-2 ring-primary/20'
                          : 'border-border/50 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <Image src={img} alt={`${product.name} view ${i + 1}`} fill className="object-cover" sizes="96px" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Purchase & Specification Column */}
            <div className="lg:col-span-5 space-y-7">
              <div className="space-y-3 border-b border-border/70 pb-6">
                {product.categories && (
                  <Link
                    href={`/products?category=${product.categories.slug}`}
                    className="inline-block text-[11px] font-semibold uppercase tracking-[0.18em] text-walnut dark:text-champagne hover:underline"
                  >
                    {product.categories.name}
                  </Link>
                )}

                <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-foreground leading-[1.1] tracking-tight">
                  {product.name}
                </h1>

                <div className="flex items-baseline gap-3 pt-1">
                  <span className="text-2xl sm:text-3xl font-bold text-foreground tabular-nums">
                    {formatPrice(product.price)}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    Inclusive of GST Tax Invoice
                  </span>
                </div>
              </div>

              {product.description && (
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {product.description}
                </p>
              )}

              {/* Desktop / Inline Purchase Controls */}
              <div className="space-y-3">
                {!isOutOfStock ? (
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-between border border-border bg-card rounded-full h-12 w-32 px-2">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="h-8 w-8 rounded-full hover:bg-secondary text-foreground flex items-center justify-center cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="text-sm font-semibold tabular-nums">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                        className="h-8 w-8 rounded-full hover:bg-secondary text-foreground flex items-center justify-center cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="btn-press flex-1 h-12 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-semibold tracking-wide flex items-center justify-center gap-2 shadow-xs hover:opacity-95 cursor-pointer"
                    >
                      <ShoppingCart className="h-4 w-4" /> Add to Cart
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id, product.name)}
                      aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                      className="btn-press h-12 w-12 rounded-full border border-border bg-card hover:bg-secondary flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-foreground'}`} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-12 rounded-full bg-secondary border border-border flex items-center justify-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Currently Out of Stock
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id, product.name)}
                      aria-label="Save to wishlist"
                      className="btn-press h-12 w-12 rounded-full border border-border bg-card flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-foreground'}`} />
                    </button>
                  </div>
                )}
              </div>

              {/* Actual Specifications Table */}
              <div className="rounded-2xl bg-card border border-border/80 overflow-hidden">
                <div className="px-5 py-3.5 bg-secondary/50 border-b border-border/70">
                  <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-foreground">
                    Specifications
                  </h2>
                </div>
                <dl className="divide-y divide-border/60 text-sm">
                  {specs.map((row) => (
                    <div key={row.label} className="px-5 py-3 flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground text-xs sm:text-sm">{row.label}</dt>
                      <dd className="font-medium text-foreground text-right text-xs sm:text-sm">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Delivery & Assembly Info */}
              <div className="rounded-2xl bg-secondary/50 dark:bg-card border border-border/70 p-5 space-y-3.5">
                <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-foreground">
                  Delivery &amp; Assembly
                </h2>
                <ul className="space-y-2.5 text-xs sm:text-sm text-muted-foreground">
                  <li className="flex items-start gap-2.5">
                    <Truck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>Cash on Delivery &amp; scheduled freight delivery across West Bengal</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Wrench className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>Professional carpenter assembly supported in Jangipur &amp; Murshidabad</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>
                      Questions about sizing or finish?{' '}
                      <Link href="/shop-details" className="font-semibold text-primary hover:underline">
                        Visit our showroom details
                      </Link>
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="pt-8 border-t border-border/70 space-y-6">
            <div className="flex items-end justify-between">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
                Complementary Pieces
              </h2>
              <Link href="/products" className="text-xs font-semibold text-primary hover:underline">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}

        <RecentlyViewed />
      </div>

      {/* Sticky Mobile Purchase Bar (Synced cleanly above MobileBottomNav when visible) */}
      {!isOutOfStock && (
        <div
          className={`md:hidden fixed inset-x-0 z-40 px-4 transition-all duration-300 ${
            bottomNavVisible ? 'bottom-24' : 'bottom-3'
          }`}
        >
          <div className="rounded-2xl bg-card/95 backdrop-blur-xl border border-border shadow-xl px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground truncate">{product.name}</p>
              <p className="text-sm font-bold text-foreground tabular-nums">{formatPrice(product.price)}</p>
            </div>
            <button
              type="button"
              onClick={handleAddToCart}
              className="btn-press h-10 px-5 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> Add to Cart
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxOpen && product.images?.[selectedImage] && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/92 backdrop-blur-xs p-4 sm:p-8 animate-in fade-in duration-200"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed product photo"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-5 right-5 z-50 h-10 w-10 text-white bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center cursor-pointer"
            aria-label="Close zoom view"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="relative w-full max-w-4xl h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={product.images[selectedImage]}
              alt={product.name}
              fill
              className="object-contain"
              sizes="100vw"
            />
          </div>
        </div>
      )}

      <Footer />
    </div>
  )
}
