import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  ArrowLeft,
  Sparkles,
  Sofa,
  Gem,
  Wrench,
  Truck,
  Headphones,
  Calendar,
} from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { Footer } from '@/components/layout/Footer'
import { ShowroomGalleryClient, type GalleryPhoto } from '@/components/shop/ShowroomGalleryClient'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Showroom & Shop Details',
  description:
    'Visit Winder Enterprise in Raghunathganj, Jangipur, West Bengal. Verified showroom address, contact details, delivery coverage, and inside gallery.',
}

const HIGHLIGHTS = [
  { icon: Sofa, label: 'Furniture on Display' },
  { icon: Gem, label: 'Quality Craftsmanship' },
  { icon: Wrench, label: 'Custom Finishes' },
  { icon: Truck, label: 'Home Delivery' },
  { icon: Headphones, label: 'In-Person Assistance' },
]

export default async function ShopDetailsPage() {
  const supabase = await createServiceClient()
  const [{ data: settings }, { data: sampleProducts }] = await Promise.all([
    supabase
      .from('shop_gst_settings')
      .select('shop_name, legal_name, address, city, state, pin_code, phone, whatsapp_number, email, tax_inclusive')
      .eq('id', 1)
      .single(),
    supabase
      .from('products')
      .select('name, images, categories(name)')
      .eq('is_published', true)
      .limit(12),
  ])

  const shop = {
    shopName: settings?.shop_name || 'Winder Enterprise',
    legalName: settings?.legal_name || 'Winder Enterprise',
    address: settings?.address || 'Raghunathganj, Jangipur',
    city: settings?.city || 'Jangipur',
    state: settings?.state || 'West Bengal',
    pinCode: settings?.pin_code || '742225',
    phone: settings?.phone || '',
    whatsapp: settings?.whatsapp_number || '',
    email: settings?.email || 'winderenterprise.admin@gmail.com',
  }

  const mapsUrl =
    'https://www.google.com/maps/place/Winder+Furniture/@24.429168,88.034777,15z/data=!4m6!3m5!1s0x39fa37365308b259:0x5c1cf9ce079ce08e!8m2!3d24.4291678!4d88.0347767!16s%2Fg%2F11gg_zc58c?hl=en&entry=ttu'
  const cleanWhatsapp = shop.whatsapp.replace(/[^0-9]/g, '').slice(-10)

  // Genuine verified showroom assets + distinct category displays
  const galleryPhotos: GalleryPhoto[] = [
    { src: '/winder-shop-v3.png', alt: `${shop.shopName} Flagship Exterior`, caption: 'Showroom Facade' },
    { src: '/winder_showroom.jpg', alt: `${shop.shopName} Interior Gallery`, caption: 'Showroom Interior' },
  ]

  const seenSrc = new Set(galleryPhotos.map((g) => g.src))
  const seenCat = new Set<string>()
  for (const p of sampleProducts ?? []) {
    const img = (p as any).images?.[0]
    const catName = (p as any).categories?.name || p.name
    if (img && !seenSrc.has(img) && !seenCat.has(catName) && galleryPhotos.length < 5) {
      seenSrc.add(img)
      seenCat.add(catName)
      galleryPhotos.push({
        src: img,
        alt: p.name,
        caption: catName,
      })
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Wide Split Architectural Hero */}
      <section className="relative bg-secondary/45 dark:bg-card/40 border-b border-border/60 overflow-hidden">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[320px] lg:h-[380px] gap-6 lg:gap-0">
            {/* Left 45%: Editorial Intro & Actions */}
            <div className="lg:col-span-5 py-7 lg:py-8 lg:pr-10 flex flex-col justify-center space-y-4 z-10">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
              </Link>

              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-walnut dark:text-champagne">
                Est. 2010 · Flagship Showroom
              </p>

              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-tight leading-[1.08] text-foreground">
                Visit {shop.shopName} in {shop.city}
              </h1>

              <p className="text-sm text-muted-foreground leading-relaxed max-w-md">
                Experience our solid timber furniture, living room suites, and modern home appliances firsthand at our physical showroom in {shop.state}.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-press inline-flex items-center gap-2 h-10 px-5 rounded-full bg-primary text-primary-foreground text-xs font-semibold tracking-wide shadow-xs"
                >
                  <MapPin className="h-3.5 w-3.5" /> Get Directions
                </a>

                <Link
                  href="/account/support"
                  className="btn-press inline-flex items-center gap-2 h-10 px-5 rounded-full border border-border bg-card hover:bg-secondary text-foreground text-xs font-semibold tracking-wide"
                >
                  <Phone className="h-3.5 w-3.5" /> Contact Showroom
                </Link>

                <Link
                  href="/showroom"
                  className="btn-press inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-xs font-semibold text-primary hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" /> 3D Virtual Showroom
                </Link>
              </div>
            </div>

            {/* Right 55%: Genuine Showroom Photography with Soft Left Edge Blend */}
            <div className="lg:col-span-7 relative h-60 sm:h-72 lg:h-full lg:min-h-[380px] rounded-2xl lg:rounded-none overflow-hidden mb-6 lg:mb-0">
              <Image
                src="/winder-shop-v3.png"
                alt={`${shop.shopName} Flagship Storefront in ${shop.city}`}
                fill
                priority
                className="object-cover object-center"
                sizes="(max-width: 1024px) 100vw, 58vw"
              />
              <div className="hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#F2EFE8] dark:from-[#191C16] to-transparent" />
            </div>
          </div>
        </div>
      </section>

      {/* Compact Showroom Highlights Strip */}
      <section className="border-b border-border/60 bg-card/70">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-0 lg:divide-x lg:divide-border/70">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.label} className="flex items-center lg:justify-center gap-2.5 px-2">
                  <Icon className="h-4 w-4 text-walnut dark:text-champagne shrink-0" aria-hidden="true" />
                  <span className="text-xs font-medium text-foreground">{item.label}</span>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Main Content: 3 Balanced Info Panels + Inside Our Showroom Gallery */}
      <div className="mx-auto max-w-[1440px] w-full px-4 sm:px-6 lg:px-12 py-10 sm:py-12 space-y-12 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Panel 1: Showroom Information */}
          <div className="rounded-xl bg-card border border-border p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-foreground">Showroom Information</h2>
            <div className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-primary shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-foreground">{shop.legalName}</p>
                  <p>{shop.address}</p>
                  <p>
                    {shop.city}, {shop.state} — {shop.pinCode}
                  </p>
                </div>
              </div>

              {shop.phone && (
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-primary shrink-0" />
                  <a href={`tel:${shop.phone}`} className="font-medium text-foreground hover:text-primary">
                    {shop.phone}
                  </a>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-primary shrink-0" />
                <a
                  href={`mailto:${shop.email}`}
                  className="font-medium text-foreground hover:text-primary break-all"
                >
                  {shop.email}
                </a>
              </div>

              {cleanWhatsapp.length === 10 && (
                <a
                  href={`https://wa.me/91${cleanWhatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-xs font-semibold mt-1"
                >
                  Message on WhatsApp <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          {/* Panel 2: Visiting & Consultation */}
          <div className="rounded-xl bg-card border border-border p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 text-primary shrink-0" />
                <h2 className="font-serif text-2xl font-semibold text-foreground">Visiting &amp; Support</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Walk-ins are welcome at our {shop.city} showroom for timber selection, custom finish consultation, and home appliance previews.
              </p>
              <p className="text-xs text-muted-foreground">
                Verified opening hours can be confirmed directly with our support desk before travel.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-secondary text-foreground text-xs font-medium">
                Walk-ins Welcome
              </span>
              <Link
                href="/account/support"
                className="inline-flex items-center px-3.5 py-1.5 rounded-full border border-border text-xs font-semibold text-primary hover:bg-secondary/60 transition-colors"
              >
                Ask Support Desk
              </Link>
            </div>
          </div>

          {/* Panel 3: Our Location (Interactive Google Maps Embed) */}
          <div className="rounded-xl bg-card border border-border p-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-4 items-stretch">
            <div className="relative h-44 min-h-[176px] sm:h-auto sm:w-44 lg:h-40 lg:w-full xl:w-48 rounded-lg overflow-hidden bg-secondary border border-border/60 shrink-0">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3632.62282184433!2d88.03220177513762!3d24.429167778213195!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39fa37365308b259%3A0x5c1cf9ce079ce08e!2sWinder%20Furniture!5e0!3m2!1sen!2sin!4v1797334037240!5m2!1sen!2sin"
                title="Winder Furniture Location on Google Maps"
                className="w-full h-full border-0"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>

            <div className="flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-semibold text-foreground">Our Location</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {shop.address}, {shop.city}, {shop.state} — {shop.pinCode}
                </p>
              </div>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-press inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-full border border-border bg-secondary/70 hover:bg-secondary text-xs font-semibold text-foreground"
              >
                Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Inside Our Showroom Gallery */}
        <ShowroomGalleryClient photos={galleryPhotos} />
      </div>

      <Footer />
    </div>
  )
}
