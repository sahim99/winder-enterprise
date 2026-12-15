import { cache } from 'react'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { ProductDetailClient } from './ProductDetailClient'
import { createPublicClient } from '@/lib/supabase/server'
import type { Product } from '@/types/supabase'

export const revalidate = 60

interface PageProps {
  params: Promise<{ slug: string }>
}

const getProduct = cache(async (slug: string): Promise<Product | null> => {
  const supabase = createPublicClient()
  const { data } = await supabase
    .from('products')
    .select('*, categories(name, slug)')
    .eq('slug', slug)
    .eq('is_published', true)
    .single()
  return (data as Product) ?? null
})

async function getRelatedProducts(product: Product): Promise<Product[]> {
  const supabase = createPublicClient()
  const categoryId = product.category_id

  if (categoryId) {
    const { data: sameCat } = await supabase
      .from('products')
      .select('*, categories(name, slug)')
      .eq('is_published', true)
      .eq('category_id', categoryId)
      .neq('id', product.id)
      .order('created_at', { ascending: false })
      .limit(4)

    if (sameCat && sameCat.length >= 2) {
      return sameCat as Product[]
    }
  }

  const { data: fallback } = await supabase
    .from('products')
    .select('*, categories(name, slug)')
    .eq('is_published', true)
    .neq('id', product.id)
    .order('created_at', { ascending: false })
    .limit(4)

  return (fallback as Product[]) ?? []
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params
  const product = await getProduct(params.slug)
  if (!product) return { title: 'Product not found' }
  return { title: product.name, description: product.description ?? undefined }
}

export default async function ProductDetailPage(props: PageProps) {
  const params = await props.params
  const product = await getProduct(params.slug)
  if (!product) notFound()

  const relatedProducts = await getRelatedProducts(product)
  return <ProductDetailClient product={product} relatedProducts={relatedProducts} />
}
