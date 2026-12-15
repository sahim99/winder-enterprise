import { createPublicClient } from '@/lib/supabase/server'
import { Footer } from '@/components/layout/Footer'
import { HomeHero } from '@/components/home/HomeHero'
import { ShopByRoom } from '@/components/home/ShopByRoom'
import { ShopTheLook } from '@/components/home/ShopTheLook'
import { CuratedCollections } from '@/components/home/CuratedCollections'
import { AppliancesShowcase } from '@/components/home/AppliancesShowcase'
import { TrustStrip } from '@/components/home/TrustStrip'
import type { Product } from '@/types/supabase'

export const revalidate = 60

const FURNITURE_SLUGS = ['sofas', 'chairs', 'tables', 'beds', 'wardrobes', 'dining-sets', 'office-chairs']
const APPLIANCE_SLUGS = ['televisions', 'air-conditioners', 'refrigerators', 'washing-machines']

async function getPublishedProducts(): Promise<Product[]> {
  const supabase = createPublicClient()
  const { data } = await supabase
    .from('products')
    .select('*, categories(name, slug)')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(40)
  return (data as Product[]) ?? []
}

export default async function HomePage() {
  const allProducts = await getPublishedProducts()

  const furniture = allProducts.filter((p) => {
    const slug = p.categories?.slug || ''
    return !APPLIANCE_SLUGS.includes(slug) && (FURNITURE_SLUGS.includes(slug) || slug === '')
  })

  // Prioritize photographed pieces first in the homepage Curated Collections row
  const curatedCollections = [
    ...furniture.filter((p) => Boolean(p.images?.[0])),
    ...furniture.filter((p) => !p.images?.[0]),
  ].slice(0, 8)

  const appliances = allProducts
    .filter((p) => APPLIANCE_SLUGS.includes(p.categories?.slug || ''))
    .slice(0, 4)

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* 3. Full-width cinematic hero */}
      <HomeHero />

      {/* 4. Visual Shop by Room categories */}
      <ShopByRoom />

      {/* 5. Large full-width Shop the Look section */}
      <ShopTheLook products={furniture} />

      {/* 6. Curated furniture collections */}
      <CuratedCollections products={curatedCollections} />

      {/* 7. Premium home appliances section */}
      <AppliancesShowcase products={appliances} />

      {/* 8. Compact business trust strip */}
      <TrustStrip />

      {/* 9. Premium footer (Visit Our Showroom + See Shop Details) */}
      <Footer />
    </div>
  )
}
