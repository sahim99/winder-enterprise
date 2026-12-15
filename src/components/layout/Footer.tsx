'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { ArrowRight, Mail } from 'lucide-react'

const SHOP_LINKS = [
  { label: 'All Products', href: '/products' },
  { label: 'Furniture', href: '/products?room=furniture' },
  { label: 'Home Appliances', href: '/products?room=appliances' },
]

const EXPLORE_LINKS = [
  { label: 'Room Inspiration', href: '/#shop-by-room' },
  { label: 'Collections', href: '/#curated-collections' },
  { label: 'Complete Looks', href: '/#shop-the-look' },
  { label: 'Offers', href: '/offers' },
]

const SUPPORT_LINKS = [
  { label: 'FAQs & Support', href: '/account/support' },
  { label: 'Orders & Returns', href: '/account/orders' },
  { label: 'Account Portal', href: '/account' },
  { label: 'Privacy Policy', href: '/privacy' },
]

export function Footer() {
  const pathname = usePathname()

  if (pathname?.startsWith('/admin') || pathname === '/login' || pathname === '/register') {
    return null
  }

  return (
    <footer className="bg-[#20231E] dark:bg-[#0E100C] text-[#F7F5F0] border-t border-white/10 mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 items-start">
          {/* Column 1: Brand */}
          <div className="lg:col-span-3 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-lg bg-[#D5B98C] text-[#20231E] flex items-center justify-center font-serif text-xl font-bold">
                W
              </span>
              <span className="font-serif text-xl font-semibold tracking-tight text-[#F7F5F0]">
                Winder Enterprise
              </span>
            </Link>
            <p className="text-xs sm:text-sm text-[#C8C3B8] leading-relaxed max-w-xs">
              Premium Furniture &amp; Home Appliances. Crafted and curated for West Bengal homes since 2010.
            </p>
            <a
              href="mailto:winderenterprise.admin@gmail.com"
              className="inline-flex items-center gap-2 text-xs text-[#D5B98C] hover:underline"
            >
              <Mail className="h-3.5 w-3.5" />
              winderenterprise.admin@gmail.com
            </a>
          </div>

          {/* Column 2: Shop */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D5B98C] mb-4">
              Shop
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D6D1C6]">
              {SHOP_LINKS.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Explore */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D5B98C] mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D6D1C6]">
              {EXPLORE_LINKS.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Support */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D5B98C] mb-4">
              Support
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D6D1C6]">
              {SUPPORT_LINKS.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 5: Compact Visit Our Showroom (Exclusive place for "See Shop Details") */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-4 items-start sm:items-center lg:items-start">
              <div className="flex-1 space-y-2.5 min-w-0">
                <h3 className="text-sm font-semibold text-white">Visit Our Showroom</h3>
                <p className="text-xs text-[#C8C3B8] leading-relaxed">
                  See our collection in person at Jangipur, West Bengal.
                </p>
                <Link
                  href="/shop-details"
                  className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D5B98C] text-[#20231E] text-xs font-semibold hover:bg-[#E2CAA3] transition-colors whitespace-nowrap"
                >
                  See Shop Details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="relative h-20 w-28 sm:w-24 rounded-xl overflow-hidden border border-white/15 shrink-0">
                <Image
                  src="/winder-shop-v3.png"
                  alt="Winder Enterprise Jangipur Showroom"
                  fill
                  className="object-cover"
                  sizes="112px"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-12 pt-7 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9C978B]">
          <span>© {new Date().getFullYear()} Winder Enterprise. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
