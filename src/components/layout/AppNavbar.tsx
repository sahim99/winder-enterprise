'use client'

import Link from 'next/link'
import Image from 'next/image'
import {
  ShoppingCart,
  Menu,
  X,
  Search,
  Loader2,
  ArrowRight,
  Heart,
  ChevronDown,
  User,
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useCartStore } from '@/store/cart'
import { CartDrawer } from '@/components/cart/CartDrawer'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, formatPrice } from '@/lib/utils'
import { ThemeToggle } from '@/components/ThemeToggle'
import { createClient } from '@/lib/supabase/client'
import { useDebounce } from '@/hooks/use-debounce'
import type { Product } from '@/types/supabase'
import { MobileSearchModal } from '@/components/layout/MobileSearchModal'
import { useWishlistStore } from '@/store/wishlist'
import { useAuth } from '@/providers/AuthProvider'

type DropdownKey = 'furniture' | 'appliances' | 'rooms' | null

const FURNITURE_MENU = [
  { label: 'Sofas & Sectionals', href: '/products?category=sofas', desc: 'Solid wood & upholstered lounge seating' },
  { label: 'Beds & Headboards', href: '/products?category=beds', desc: 'King & queen platform and storage beds' },
  { label: 'Chairs & Accents', href: '/products?category=chairs', desc: 'Bouclé, velvet & sculpted armchairs' },
  { label: 'Tables & Consoles', href: '/products?category=tables', desc: 'Marble coffee tables & dining tables' },
  { label: 'Dining Sets', href: '/products?category=dining-sets', desc: 'Complete 4 & 6-seater dining sets' },
  { label: 'Wardrobes', href: '/products?category=wardrobes', desc: 'Oak & engineered storage wardrobes' },
  { label: 'Office Chairs', href: '/products?category=office-chairs', desc: 'Ergonomic task & executive seating' },
]

const APPLIANCES_MENU = [
  { label: 'Televisions', href: '/products?category=televisions', desc: '4K Smart & OLED living room displays' },
  { label: 'Refrigerators', href: '/products?category=refrigerators', desc: 'Double-door & frost-free cooling' },
  { label: 'Air Conditioners', href: '/products?category=air-conditioners', desc: 'Inverter split climate control' },
  { label: 'Washing Machines', href: '/products?category=washing-machines', desc: 'Front & top-load fabric care' },
]

const ROOMS_MENU = [
  { label: 'Living Room', href: '/products?room=living-room', desc: 'Sofas, accent chairs & coffee tables' },
  { label: 'Bedroom', href: '/products?room=bedroom', desc: 'Platform beds & double wardrobes' },
  { label: 'Dining Room', href: '/products?room=dining-room', desc: 'Dining sets & solid walnut tables' },
  { label: 'Home Office', href: '/products?room=home-office', desc: 'Ergonomic seating & studio tables' },
  { label: 'Complete Room Looks', href: '/#shop-the-look', desc: 'Interactive shop-the-look studio scenes' },
  { label: '3D Virtual Showroom', href: '/showroom', desc: 'Walk through the interactive showcase' },
]

export function AppNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey>(null)

  const totalItems = useCartStore((s) => s.totalItems())
  const cartOpen = useCartStore((s) => s.isOpen)
  const setCartOpen = useCartStore((s) => s.setIsOpen)
  const wishlistCount = useWishlistStore((s) => s.wishlistIds.length)
  const { user, profile, loading: authLoading } = useAuth()

  const userInitial = (profile?.name || user?.user_metadata?.name || user?.email || '').charAt(0).toUpperCase()

  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()

  const initialSearch = searchParams.get('search') || ''
  const [searchQuery, setSearchQuery] = useState(initialSearch)
  const debouncedSearch = useDebounce(searchQuery, 250)
  const [mounted, setMounted] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [chatUnread, setChatUnread] = useState(0)

  const [suggestions, setSuggestions] = useState<Product[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const navContainerRef = useRef<HTMLElement>(null)
  const desktopInputRef = useRef<HTMLInputElement>(null)
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    setTimeout(() => setSearchQuery(searchParams.get('search') || ''), 0)
  }, [searchParams])

  // Close menus on route change
  useEffect(() => {
    const t = setTimeout(() => {
      setActiveDropdown(null)
      setMobileMenuOpen(false)
      setDesktopSearchOpen(false)
      setShowSuggestions(false)
    }, 0)
    return () => clearTimeout(t)
  }, [pathname, searchParams])

  // Live product suggestions
  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setTimeout(() => {
        setSuggestions([])
        setShowSuggestions(false)
        setIsSearching(false)
      }, 0)
      return
    }

    let active = true
    setTimeout(() => setIsSearching(true), 0)
    const supabase = createClient()

    async function fetchSuggestions() {
      try {
        const { data, error } = await supabase
          .from('products')
          .select('id, name, slug, price, images, is_published')
          .eq('is_published', true)
          .ilike('name', `%${debouncedSearch.trim()}%`)
          .limit(6)

        if (active) {
          if (!error) {
            setSuggestions((data as Product[]) || [])
            setShowSuggestions(true)
          }
        }
      } finally {
        if (active) setIsSearching(false)
      }
    }

    fetchSuggestions()
    return () => {
      active = false
    }
  }, [debouncedSearch])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (navContainerRef.current && !navContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false)
        setActiveDropdown(null)
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setActiveDropdown(null)
        setDesktopSearchOpen(false)
        setShowSuggestions(false)
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  useEffect(() => {
    if (user) {
      useWishlistStore.getState().init().catch(console.error)
    }
  }, [user])

  useEffect(() => {
    setTimeout(() => setMounted(true), 0)
  }, [])

  useEffect(() => {
    const onUnread = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail
      setChatUnread(typeof detail === 'number' ? detail : 0)
    }
    window.addEventListener('winder-chat-unread', onUnread)
    return () => window.removeEventListener('winder-chat-unread', onUnread)
  }, [])

  function openMenu(key: DropdownKey) {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
    setActiveDropdown(key)
  }

  function scheduleCloseMenu() {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
    closeTimeoutRef.current = setTimeout(() => setActiveDropdown(null), 160)
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setShowSuggestions(false)
    setDesktopSearchOpen(false)
    if (searchQuery.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`)
    } else {
      router.push('/products')
    }
  }

  const currentUrl = encodeURIComponent(pathname + (searchParams.toString() ? '?' + searchParams.toString() : ''))

  const dropdownItems =
    activeDropdown === 'furniture'
      ? FURNITURE_MENU
      : activeDropdown === 'appliances'
        ? APPLIANCES_MENU
        : activeDropdown === 'rooms'
          ? ROOMS_MENU
          : null

  return (
    <>
      <header
        ref={navContainerRef}
        style={{ viewTransitionName: 'site-header' }}
        className={cn(
          'sticky top-0 z-50 w-full transition-[background-color,box-shadow,border-color] duration-250 border-b',
          scrolled
            ? 'bg-background/95 backdrop-blur-xl border-border/80 shadow-[0_6px_28px_rgba(32,35,30,0.06)] dark:shadow-[0_6px_28px_rgba(0,0,0,0.35)]'
            : 'bg-background/90 backdrop-blur-md border-border/50'
        )}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-3">
            {/* Brand + Mobile Menu & Search */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden h-9 w-9 rounded-full border border-border/70 flex items-center justify-center text-foreground hover:bg-secondary/70 transition-colors cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              <Link
                href="/"
                className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg pr-1"
              >
                <span className="h-8 w-8 rounded-lg bg-[#343E2C] text-[#F7F5F0] flex items-center justify-center font-serif text-lg font-bold tracking-tight shadow-xs group-hover:scale-105 transition-transform duration-200">
                  W
                </span>
                <span className="text-lg sm:text-xl font-editorial font-semibold tracking-tight text-foreground">
                  Winder <span className="font-sans text-sm sm:text-base font-normal text-muted-foreground hidden sm:inline">Enterprise</span>
                </span>
              </Link>
            </div>

            {/* Desktop Editorial Navigation */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-7 text-[13px] font-medium text-muted-foreground"
            >
              <Link
                href="/"
                className={cn(
                  'py-2 transition-colors hover:text-foreground relative',
                  pathname === '/' && 'text-foreground font-semibold'
                )}
              >
                Home
                {pathname === '/' && (
                  <span className="absolute bottom-0.5 left-0 right-0 h-[1.5px] bg-primary rounded-full" />
                )}
              </Link>

              <div
                onMouseEnter={() => openMenu('furniture')}
                onMouseLeave={scheduleCloseMenu}
                className="relative"
              >
                <button
                  type="button"
                  onClick={() => setActiveDropdown(activeDropdown === 'furniture' ? null : 'furniture')}
                  aria-expanded={activeDropdown === 'furniture'}
                  className={cn(
                    'flex items-center gap-1 py-2 transition-colors hover:text-foreground cursor-pointer',
                    activeDropdown === 'furniture' && 'text-foreground'
                  )}
                >
                  <span>Furniture</span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-200',
                      activeDropdown === 'furniture' && 'rotate-180'
                    )}
                  />
                </button>
              </div>

              <div
                onMouseEnter={() => openMenu('appliances')}
                onMouseLeave={scheduleCloseMenu}
                className="relative"
              >
                <button
                  type="button"
                  onClick={() => setActiveDropdown(activeDropdown === 'appliances' ? null : 'appliances')}
                  aria-expanded={activeDropdown === 'appliances'}
                  className={cn(
                    'flex items-center gap-1 py-2 transition-colors hover:text-foreground cursor-pointer',
                    activeDropdown === 'appliances' && 'text-foreground'
                  )}
                >
                  <span>Home Appliances</span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-200',
                      activeDropdown === 'appliances' && 'rotate-180'
                    )}
                  />
                </button>
              </div>

              <div
                onMouseEnter={() => openMenu('rooms')}
                onMouseLeave={scheduleCloseMenu}
                className="relative"
              >
                <button
                  type="button"
                  onClick={() => setActiveDropdown(activeDropdown === 'rooms' ? null : 'rooms')}
                  aria-expanded={activeDropdown === 'rooms'}
                  className={cn(
                    'flex items-center gap-1 py-2 transition-colors hover:text-foreground cursor-pointer',
                    activeDropdown === 'rooms' && 'text-foreground'
                  )}
                >
                  <span>Room Inspiration</span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-200',
                      activeDropdown === 'rooms' && 'rotate-180'
                    )}
                  />
                </button>
              </div>

              <Link
                href="/offers"
                className={cn(
                  'py-2 transition-colors hover:text-foreground',
                  pathname === '/offers' && 'text-foreground font-semibold'
                )}
              >
                Offers
              </Link>
            </nav>

            {/* Right Utility Icons */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Desktop Compact Search Input */}
              <form onSubmit={handleSearch} className="hidden xl:flex relative items-center w-52">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 pointer-events-none" />
                <Input
                  type="search"
                  placeholder="Search pieces…"
                  aria-label="Search products"
                  className="h-9 pl-8 pr-3 rounded-full bg-secondary/60 border-border/60 text-xs focus-visible:ring-1"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </form>

              {/* Tablet / Small Desktop Search Toggle */}
              <button
                type="button"
                onClick={() => {
                  setDesktopSearchOpen((prev) => !prev)
                  setTimeout(() => desktopInputRef.current?.focus(), 60)
                }}
                aria-label="Search products"
                aria-expanded={desktopSearchOpen}
                className="hidden md:flex xl:hidden h-9 w-9 rounded-full hover:bg-secondary/70 items-center justify-center text-foreground transition-colors cursor-pointer"
              >
                {desktopSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>

              {/* Mobile Search Trigger */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                aria-label="Open mobile search"
                className="md:hidden h-9 w-9 rounded-full hover:bg-secondary/70 flex items-center justify-center text-foreground transition-colors cursor-pointer"
              >
                <Search className="h-4 w-4" />
              </button>

              {/* Wishlist */}
              <Link
                href="/account/wishlist"
                aria-label="Wishlist"
                className="hidden sm:flex relative h-9 w-9 rounded-full hover:bg-secondary/70 items-center justify-center text-foreground transition-colors"
              >
                <Heart className="h-4 w-4" />
                {mounted && wishlistCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#795D48] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* Cart */}
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label="Open shopping cart"
                className="hidden md:flex relative h-9 w-9 rounded-full hover:bg-secondary/70 items-center justify-center text-foreground transition-colors cursor-pointer"
              >
                <ShoppingCart className="h-4 w-4" />
                {mounted && totalItems > 0 && (
                  <span className="absolute top-0.5 right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold tabular-nums shadow-xs">
                    {totalItems}
                  </span>
                )}
              </button>

              {/* Account (mounted gate guarantees identical SSR & initial hydration HTML inside Suspense) */}
              {!mounted || authLoading ? (
                <div className="h-9 w-9 rounded-full bg-muted/60 animate-pulse border border-border/50 flex items-center justify-center">
                  <Loader2 className="h-3.5 w-3.5 text-muted-foreground animate-spin" />
                </div>
              ) : user ? (
                <Link
                  href="/account"
                  className="h-9 w-9 rounded-full bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center hover:opacity-90 active:scale-95 transition-all shadow-xs"
                  aria-label="Account"
                  title="Account"
                >
                  {userInitial || <User className="h-4 w-4" />}
                </Link>
              ) : (
                <Link
                  href={`/login?redirect=${currentUrl}`}
                  className={buttonVariants({
                    variant: 'outline',
                    size: 'sm',
                    className: 'h-9 px-3.5 rounded-full text-xs font-semibold border-border/80 hover:bg-secondary',
                  })}
                >
                  Sign In
                </Link>
              )}

              <ThemeToggle />
            </div>
          </div>
        </div>

        {/* Desktop Expanding Mega Dropdown Panel */}
        {dropdownItems && (
          <div
            onMouseEnter={() => openMenu(activeDropdown)}
            onMouseLeave={scheduleCloseMenu}
            style={{
              transformOrigin: 'top center',
              transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
            }}
            className="hidden lg:block absolute left-0 right-0 top-full bg-card/98 backdrop-blur-2xl border-b border-border shadow-[0_20px_50px_rgba(32,35,30,0.12)] animate-in fade-in slide-in-from-top-1 duration-200 z-50"
          >
            <div className="mx-auto max-w-7xl px-6 lg:px-8 py-7 flex items-start justify-between gap-10">
              <div className="flex-1 grid grid-cols-3 gap-4">
                {dropdownItems.map((item) => (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={() => setActiveDropdown(null)}
                    className="group p-3.5 rounded-2xl hover:bg-secondary/70 border border-transparent hover:border-border/70 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                        {item.label}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 leading-snug">{item.desc}</p>
                  </Link>
                ))}
              </div>

              <div className="w-64 shrink-0 rounded-2xl bg-[#343E2C] text-[#F7F5F0] p-5 space-y-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#D5B98C] font-semibold">
                  Curated Catalog
                </p>
                <h3 className="font-serif text-xl font-medium leading-snug">
                  Discover timeless pieces crafted for warm Indian homes.
                </h3>
                <Link
                  href="/products"
                  onClick={() => setActiveDropdown(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D5B98C] hover:underline pt-1"
                >
                  Browse All Products <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Expanding Live Search Bar */}
        {desktopSearchOpen && (
          <div className="hidden md:block border-t border-border/60 bg-card/98 backdrop-blur-xl py-3.5 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="mx-auto max-w-2xl px-4 relative">
              <form onSubmit={handleSearch} className="relative flex items-center gap-2">
                <Search className="h-4 w-4 text-muted-foreground absolute left-4 pointer-events-none" />
                <Input
                  ref={desktopInputRef}
                  type="search"
                  placeholder="Search sofas, solid walnut dining tables, beds, smart TVs…"
                  className="w-full pl-11 pr-10 h-11 rounded-full bg-secondary/60 border-border/80 text-sm"
                  value={searchQuery}
                  onFocus={() => {
                    if (searchQuery.trim().length > 0) setShowSuggestions(true)
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    if (e.target.value.trim().length > 0) setShowSuggestions(true)
                  }}
                />
                {isSearching && (
                  <Loader2 className="h-4 w-4 text-muted-foreground animate-spin absolute right-4 pointer-events-none" />
                )}
              </form>

              {showSuggestions && searchQuery.trim().length > 0 && (
                <div className="mt-2 bg-card border border-border rounded-2xl shadow-xl overflow-hidden z-50">
                  {suggestions.length > 0 ? (
                    <div className="p-2 space-y-1">
                      {suggestions.map((product) => (
                        <Link
                          key={product.id}
                          href={`/products/${product.slug || product.id}`}
                          onClick={() => {
                            setShowSuggestions(false)
                            setDesktopSearchOpen(false)
                          }}
                          className="flex items-center gap-3 p-2 rounded-xl hover:bg-secondary/70 transition-colors"
                        >
                          <div className="relative h-11 w-11 rounded-lg bg-secondary overflow-hidden shrink-0">
                            {product.images?.[0] ? (
                              <Image
                                src={product.images[0]}
                                alt={product.name}
                                fill
                                className="object-cover"
                                sizes="44px"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-muted-foreground">
                                Item
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{product.name}</p>
                            <p className="text-xs font-semibold text-primary tabular-nums">
                              {formatPrice(product.price)}
                            </p>
                          </div>
                        </Link>
                      ))}
                      <Link
                        href={`/products?search=${encodeURIComponent(searchQuery.trim())}`}
                        onClick={() => {
                          setShowSuggestions(false)
                          setDesktopSearchOpen(false)
                        }}
                        className="flex items-center justify-between px-3 py-2.5 border-t border-border/50 text-xs font-semibold text-primary hover:bg-secondary/50 rounded-lg"
                      >
                        <span>View all results for &ldquo;{searchQuery}&rdquo;</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : !isSearching ? (
                    <div className="p-5 text-center text-sm text-muted-foreground">
                      No matching products found.
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[75] lg:hidden bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="h-full w-[86%] max-w-sm bg-background border-r border-border shadow-2xl flex flex-col overflow-y-auto animate-in slide-in-from-left duration-250"
            style={{ transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-lg bg-[#343E2C] text-[#F7F5F0] flex items-center justify-center font-serif text-lg font-bold">
                  W
                </span>
                <span className="font-serif text-lg font-semibold text-foreground">Winder Enterprise</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="h-9 w-9 rounded-full hover:bg-secondary flex items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-6 flex-1">
              <div className="space-y-1">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  Home
                </Link>
                <Link
                  href="/products"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  All Products
                </Link>
                <Link
                  href="/offers"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  Offers &amp; Deals
                </Link>
              </div>

              <div>
                <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-2">
                  Furniture
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {FURNITURE_MENU.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2 rounded-xl text-xs font-medium text-foreground bg-secondary/50 hover:bg-secondary transition-colors"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-2">
                  Home Appliances
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {APPLIANCES_MENU.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2 rounded-xl text-xs font-medium text-foreground bg-secondary/50 hover:bg-secondary transition-colors"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-2">
                  Room Inspiration
                </p>
                <div className="space-y-1">
                  {ROOMS_MENU.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-secondary"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-border bg-secondary/40 flex items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 rounded-full text-xs"
                onClick={() => {
                  setMobileMenuOpen(false)
                  setCartOpen(true)
                }}
              >
                <ShoppingCart className="h-3.5 w-3.5 mr-1.5" /> Cart ({mounted ? totalItems : 0})
              </Button>
              <Link
                href={user ? '/account' : `/login?redirect=${currentUrl}`}
                onClick={() => setMobileMenuOpen(false)}
                className={buttonVariants({ size: 'sm', className: 'flex-1 rounded-full text-xs' })}
              >
                {user ? 'My Account' : 'Sign In'}
              </Link>
            </div>
          </div>
        </div>
      )}

      <MobileSearchModal open={mobileSearchOpen} onClose={() => setMobileSearchOpen(false)} />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  )
}
