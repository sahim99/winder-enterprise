import type { Metadata } from 'next'
import { LandingPage } from '@/components/home/LandingPage'
import { createPublicClient } from '@/lib/supabase/server'
import type { Product } from '@/types/supabase'

export const revalidate = 60

export const metadata: Metadata = {
  title: '3D Virtual Showroom',
  description:
    'Walk through Winder Enterprise’s interactive 3D architectural furniture and smart home appliances showroom.',
}

async function getShowroomCatalog() {
  const supabase = createPublicClient()
  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase
      .from('products')
      .select('*, categories(name, slug)')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(60),
    supabase.from('categories').select('id, name, slug').order('name'),
  ])

  const allProducts = (products as Product[]) ?? []
  const byCategorySlugs = (slugs: string[]) =>
    allProducts.filter((p) => slugs.includes(p.categories?.slug || ''))

  // 4 Verified Gallery Wings mapped 1-to-1 with real Supabase categories
  const living = byCategorySlugs(['sofas', 'chairs'])
  const livingFallback =
    living.length >= 4
      ? living
      : [...living, ...byCategorySlugs(['tables'])].slice(0, 8)

  const bedroom = byCategorySlugs(['beds', 'wardrobes'])
  const diningOffice = byCategorySlugs(['dining-sets', 'tables', 'office-chairs'])
  const appliances = byCategorySlugs([
    'televisions',
    'air-conditioners',
    'refrigerators',
    'washing-machines',
  ])

  return {
    living: livingFallback,
    bedroom,
    diningOffice,
    appliances,
    allCategories: categories ?? [],
  }
}

export default async function ShowroomPage() {
  const data = await getShowroomCatalog()

  return (
    <LandingPage
      fashion={data.living}
      furniture={data.bedroom}
      essentials={data.diningOffice}
      electronics={data.appliances}
    />
  )
}
