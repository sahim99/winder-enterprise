import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'
import { validateGstin } from '@/lib/gst-engine'

const manualOrderSchema = z.object({
  customer_name: z.string().min(2),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  address: z.string().min(4),
  pin_code: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  city: z.string().min(2),
  state: z.string().min(2),
  customer_gstin: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.coerce.number().int().positive(),
        price: z.coerce.number().positive().optional(),
      })
    )
    .min(1),
})

export async function POST(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = manualOrderSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid counter order data', details: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const cleanGstin = parsed.data.customer_gstin?.trim().toUpperCase() || null
    if (cleanGstin && !validateGstin(cleanGstin)) {
      return NextResponse.json({ error: 'Invalid 15-character GSTIN' }, { status: 400 })
    }

    const supabase = await createServiceClient()
    const { data, error } = await supabase.rpc('place_order_and_decrement_stock', {
      p_customer_name: parsed.data.customer_name.trim(),
      p_phone: parsed.data.phone.trim(),
      p_address: parsed.data.address.trim(),
      p_pin_code: parsed.data.pin_code.trim(),
      p_city: parsed.data.city.trim(),
      p_state: parsed.data.state.trim(),
      p_items: parsed.data.items,
      p_total: 0,
      p_user_id: null,
      p_customer_gstin: cleanGstin,
      p_order_source: 'counter',
    })

    if (error) {
      return NextResponse.json({ error: error.message || 'Counter order failed' }, { status: 400 })
    }

    return NextResponse.json({ data }, { status: 201 })
  } catch (error) {
    console.error('Manual order creation error:', error)
    return NextResponse.json({ error: 'Failed to create counter order' }, { status: 500 })
  }
}
