'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { SlidersHorizontal, X, ArrowUpDown, RotateCcw, Search } from 'lucide-react'
import type { Product } from '@/types/supabase'
import { ProductCard } from '@/components/products/ProductCard'
import { cn } from '@/lib/utils'

interface CategoryOption {
  id: string
  name: string
  slug: string
}

const ROOM_TO_CATEGORIES: Record<string, { label: string; slugs: string[] }> = {
  'living-room': { label: 'Living Room', slugs: ['sofas', 'chairs', 'tables'] },
  bedroom: { label: 'Bedroom', slugs: ['beds', 'wardrobes'] },
  'dining-room': { label: 'Dining Room', slugs: ['dining-sets', 'tables', 'chairs'] },
  'home-office': { label: 'Home Office', slugs: ['office-chairs', 'tables'] },
  'decor-accents': { label: 'Décor & Accents', slugs: ['chairs', 'tables'] },
  furniture: {
    label: 'Furniture',
    slugs: ['sofas', 'chairs', 'tables', 'beds', 'wardrobes', 'dining-sets', 'office-chairs'],
  },
  appliances: {
    label: 'Home Appliances',
    slugs: ['televisions', 'refrigerators', 'air-conditioners', 'washing-machines'],
  },
}

const PRICE_RANGES = [
  { key: 'all', label: 'All Prices', min: 0, max: Infinity },
  { key: 'under-20k', label: 'Under ₹20,000', min: 0, max: 20000 },
  { key: '20k-45k', label: '₹20,000 – ₹45,000', min: 20000, max: 45000 },
  { key: 'above-45k', label: 'Above ₹45,000', min: 45000, max: Infinity },
] as const

type SortOption = 'newest' | 'price-asc' | 'price-desc'

export function CatalogExplorer({
  products,
  categories,
}: {
  products: Product[]
  categories: CategoryOption[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const activeCategory = searchParams.get('category') || ''
  const activeRoom = searchParams.get('room') || ''
  const initialSearch = searchParams.get('search') || ''

  const [localSearch, setLocalSearch] = useState(initialSearch)
  const [priceKey, setPriceKey] = useState<(typeof PRICE_RANGES)[number]['key']>('all')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const setUrlFilter = (nextCat: string | null, nextRoom: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (nextCat) params.set('category', nextCat)
    else params.delete('category')
    if (nextRoom) params.set('room', nextRoom)
    else params.delete('room')
    if (localSearch.trim()) params.set('search', localSearch.trim())
    else params.delete('search')
    const qs = params.toString()
    router.push(qs ? `/products?${qs}` : '/products')
  }

  const resetAll = () => {
    setLocalSearch('')
    setPriceKey('all')
    setInStockOnly(false)
    setSortBy('newest')
    router.push('/products')
  }

  const filteredProducts = useMemo(() => {
    const range = PRICE_RANGES.find((r) => r.key === priceKey) || PRICE_RANGES[0]
    const roomConfig = activeRoom ? ROOM_TO_CATEGORIES[activeRoom] : null
    const q = (localSearch || initialSearch).trim().toLowerCase()

    let list = products.filter((p) => {
      const catSlug = p.categories?.slug || ''
      if (activeCategory && catSlug !== activeCategory) return false
      if (roomConfig && !roomConfig.slugs.includes(catSlug)) return false
      if (p.price < range.min || p.price > range.max) return false
      if (inStockOnly && p.stock <= 0) return false
      if (q) {
        const hay = `${p.name} ${p.description || ''} ${p.categories?.name || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price)
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price)
    }

    return list
  }, [products, activeCategory, activeRoom, initialSearch, localSearch, priceKey, inStockOnly, sortBy])

  const activeFilterCount =
    (activeCategory ? 1 : 0) +
    (activeRoom ? 1 : 0) +
    (priceKey !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0)

  const pageHeading = activeRoom && ROOM_TO_CATEGORIES[activeRoom]
    ? `${ROOM_TO_CATEGORIES[activeRoom].label} Collection`
    : activeCategory
    ? categories.find((c) => c.slug === activeCategory)?.name || 'Collection'
    : initialSearch
    ? `Results for “${initialSearch}”`
    : 'All Collections'

  return (
    <div className="space-y-8">
      {/* Editorial Header & Inline Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-border/70">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-walnut dark:text-champagne">
            Curated Catalogue · {filteredProducts.length} {filteredProducts.length === 1 ? 'Piece' : 'Pieces'}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-foreground">
            {pageHeading}
          </h1>
        </div>

        {/* Desktop Compact Search + Sort + Mobile Filter Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-56 md:w-64 min-w-[180px]">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Filter items by keyword"
              placeholder="Filter pieces…"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-full bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>

          <div className="relative">
            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 pl-9 pr-4 rounded-full bg-card border border-border text-xs sm:text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 cursor-pointer"
            >
              <option value="newest">Newest Arrivals</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden btn-press h-10 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="h-4 min-w-[16px] px-1 rounded-full bg-[#D5B98C] text-[#20231E] text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Category & Room Horizontal Navigation Strip */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar">
          <button
            type="button"
            onClick={() => setUrlFilter(null, null)}
            className={cn(
              'btn-press px-4 py-2 rounded-full text-xs font-medium border whitespace-nowrap cursor-pointer transition-colors',
              !activeCategory && !activeRoom
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card text-foreground border-border hover:bg-secondary/70'
            )}
          >
            All Pieces
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setUrlFilter(activeCategory === cat.slug ? null : cat.slug, null)}
              className={cn(
                'btn-press px-4 py-2 rounded-full text-xs font-medium border whitespace-nowrap cursor-pointer transition-colors',
                activeCategory === cat.slug
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-foreground border-border hover:bg-secondary/70'
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Desktop Intelligent Attribute Filters Row (Price + Room + Stock + Reset) */}
        <div className="hidden lg:flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mr-1">
              Price:
            </span>
            {PRICE_RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setPriceKey(r.key)}
                className={cn(
                  'btn-press px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors',
                  priceKey === r.key
                    ? 'bg-secondary border-primary/50 text-foreground font-semibold'
                    : 'bg-transparent border-border/70 text-muted-foreground hover:text-foreground'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 rounded accent-[#343E2C] cursor-pointer"
              />
              In Stock Only
            </label>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card/70 py-20 px-6 text-center space-y-4">
          <p className="text-[11px] uppercase tracking-[0.2em] text-walnut dark:text-champagne font-semibold">
            No Matches Found
          </p>
          <h2 className="font-serif text-3xl font-semibold text-foreground">
            Explore Our Complete Collection
          </h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            {activeCategory || activeRoom || localSearch
              ? 'No items matched your current filter combination. Clear filters or browse every piece in our showroom.'
              : 'New catalog pieces are being added shortly.'}
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="btn-press inline-flex items-center gap-2 h-11 px-6 rounded-full bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-[75] lg:hidden bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setMobileFiltersOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter catalog"
        >
          <div
            className="fixed inset-x-0 bottom-0 rounded-t-3xl bg-card border-t border-border p-6 space-y-6 shadow-2xl animate-in slide-in-from-bottom-6 duration-250 max-h-[85dvh] overflow-y-auto"
            style={{ transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-foreground">Refine Collection</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="h-9 w-9 rounded-full hover:bg-secondary flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Room Quick Filters */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">By Room</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(ROOM_TO_CATEGORIES).map(([slug, info]) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => {
                      setUrlFilter(null, activeRoom === slug ? null : slug)
                      setMobileFiltersOpen(false)
                    }}
                    className={cn(
                      'px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer',
                      activeRoom === slug
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-secondary/50 border-border text-foreground'
                    )}
                  >
                    {info.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Filter */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Price Range</p>
              <div className="grid grid-cols-2 gap-2">
                {PRICE_RANGES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setPriceKey(r.key)}
                    className={cn(
                      'px-3.5 py-2.5 rounded-xl text-xs font-medium border text-left cursor-pointer',
                      priceKey === r.key
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-secondary/50 border-border text-foreground'
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stock Toggle */}
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-secondary/50 border border-border cursor-pointer">
              <span className="text-sm font-medium text-foreground">Show In-Stock Pieces Only</span>
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 accent-[#343E2C]"
              />
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetAll()
                  setMobileFiltersOpen(false)
                }}
                className="flex-1 h-11 rounded-full border border-border text-xs font-semibold text-foreground"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex-1 h-11 rounded-full bg-primary text-primary-foreground text-xs font-semibold"
              >
                Show {filteredProducts.length} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
