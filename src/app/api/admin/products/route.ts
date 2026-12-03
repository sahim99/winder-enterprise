import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'

const productSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
  price: z.number().positive(),
  stock: z.number().int().min(0),
  category_id: z.string().uuid(),
  is_published: z.boolean(),
  images: z.array(z.string()).default([]),
  hsn_code: z.string().max(16).optional().default('9403'),
  gst_rate: z.number().min(0).max(28).optional().default(18),
  unit: z.string().max(10).optional().default('PCS'),
  cost_price: z.number().min(0).nullable().optional(),
})

export async function POST(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = productSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Invalid data', details: parsed.error.flatten() }, { status: 400 })
    const supabase = await createServiceClient()
    const { data, error } = await supabase.from('products').insert(parsed.data as any).select().single()
    if (error) throw error
    return NextResponse.json({ data }, { status: 201 })
  } catch (error) {
    console.error('Create product error:', error)
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 })
  }
}
