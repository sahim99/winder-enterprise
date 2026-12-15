'use client'

import { usePathname } from 'next/navigation'
import { MapPin, Wrench, Banknote, Truck } from 'lucide-react'

const UTILITY_ITEMS = [
  { icon: MapPin, label: 'Jangipur, West Bengal' },
  { icon: Wrench, label: 'Professional Assembly' },
  { icon: Banknote, label: 'Cash on Delivery' },
  { icon: Truck, label: 'Delivery Across West Bengal' },
]

export function PromoBanner() {
  const pathname = usePathname()

  if (pathname?.startsWith('/admin') || pathname === '/login' || pathname === '/register') {
    return null
  }

  return (
    <div className="bg-[#343E2C] text-[#F7F5F0] border-b border-white/10">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
        {/* Mobile: Single concise static priority message */}
        <div className="flex md:hidden items-center justify-center gap-2 py-1.5 text-[11px] font-medium">
          <MapPin className="h-3 w-3 text-[#D5B98C] shrink-0" aria-hidden="true" />
          <span className="tracking-wide text-[#F7F5F0]/95 truncate">
            Jangipur, West Bengal · Cash on Delivery
          </span>
        </div>

        {/* Desktop: Compact 30px strip */}
        <div className="hidden md:flex items-center justify-between gap-4 py-1.5 text-[11px] font-medium">
          {UTILITY_ITEMS.map((item, idx) => {
            const Icon = item.icon
            return (
              <div key={item.label} className="flex items-center gap-2 shrink-0">
                <Icon className="h-3.5 w-3.5 text-[#D5B98C] shrink-0" aria-hidden="true" />
                <span className="tracking-wide text-[#F7F5F0]/95">{item.label}</span>
                {idx < UTILITY_ITEMS.length - 1 && (
                  <span className="h-3 w-px bg-white/15 ml-4" aria-hidden="true" />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
