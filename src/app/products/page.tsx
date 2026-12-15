import { Suspense } from 'react'
import type { Metadata } from 'next'
import { createPublicClient } from '@/lib/supabase/server'
import { CatalogExplorer } from '@/components/products/CatalogExplorer'
import { Footer } from '@/components/layout/Footer'
import type { Product } from '@/types/supabase'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Collections & Catalogue',
  description: 'Explore solid wood sofas, beds, dining sets, office seating, and modern home appliances from Winder Enterprise.',
}

async function getAllPublishedProducts(): Promise<Product[]> {
  const supabase = createPublicClient()
  const { data } = await supabase
    .from('products')
    .select('*, categories(name, slug)')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
  return (data as Product[]) ?? []
}

async function getCategories() {
  const supabase = createPublicClient()
  const { data } = await supabase.from('categories').select('id, name, slug').order('name')
  return data ?? []
}

export default async function ProductsPage() {
  const [products, categories] = await Promise.all([
    getAllPublishedProducts(),
    getCategories(),
  ])

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 flex-1">
        <Suspense fallback={<div className="h-96 rounded-3xl bg-secondary/60 animate-pulse" />}>
          <CatalogExplorer products={products} categories={categories} />
        </Suspense>
      </div>
      <Footer />
    </div>
  )
}
