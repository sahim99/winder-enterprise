import { ShieldCheck, FileText, Store, Clock } from 'lucide-react'
import { ScrollReveal } from '@/components/ui/ScrollReveal'

const TRUST_ITEMS = [
  { icon: ShieldCheck, label: 'Curated Quality Assurance' },
  { icon: FileText, label: 'GST Tax Invoice Included' },
  { icon: Store, label: 'Jangipur Showroom Support' },
  { icon: Clock, label: 'Scheduled Home Delivery' },
]

export function TrustStrip() {
  return (
    <section className="py-8 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
        <ScrollReveal>
          <div className="rounded-xl bg-secondary/70 dark:bg-card border border-border/80 px-5 py-4 sm:py-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x lg:divide-border">
              {TRUST_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.label}
                    className="flex items-center justify-start lg:justify-center gap-3 px-2"
                  >
                    <Icon className="h-4.5 w-4.5 text-walnut dark:text-champagne shrink-0 stroke-[1.6]" aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-medium text-foreground">{item.label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
