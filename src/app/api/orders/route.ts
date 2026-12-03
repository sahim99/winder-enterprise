import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient as createServerSupabase, createServiceClient } from '@/lib/supabase/server'
import { sendNewOrderEmail } from '@/lib/resend'
import { validateGstin } from '@/lib/gst-engine'

const orderSchema = z.object({
  customer_name: z.string().min(2),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  address: z.string().min(10),
  pin_code: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  city: z.string().min(2),
  state: z.string().min(2),
  customer_gstin: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.number().int().positive(),
        name: z.string().optional(),
        price: z.number().optional(),
        image: z.string().optional(),
      })
    )
    .min(1),
  total: z.number().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = orderSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid order data', details: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const cleanGstin = parsed.data.customer_gstin?.trim().toUpperCase() || null
    if (cleanGstin && !validateGstin(cleanGstin)) {
      return NextResponse.json(
        { error: 'Invalid 15-character GSTIN format' },
        { status: 400 }
      )
    }

    const authClient = await createServerSupabase()
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in to place an order.' },
        { status: 401 }
      )
    }

    const supabase = await createServiceClient()

    const { data, error } = await supabase.rpc('place_order_and_decrement_stock', {
      p_customer_name: parsed.data.customer_name.trim(),
      p_phone: parsed.data.phone.trim(),
      p_address: parsed.data.address.trim(),
      p_pin_code: parsed.data.pin_code.trim(),
      p_city: parsed.data.city.trim(),
      p_state: parsed.data.state.trim(),
      p_items: parsed.data.items.map((i) => ({
        product_id: i.product_id,
        quantity: i.quantity,
      })),
      p_total: 0,
      p_user_id: user.id,
      p_customer_gstin: cleanGstin,
      p_order_source: 'online',
    })

    if (error) {
      const msg = error.message || 'Order failed'
      const status = msg.toLowerCase().includes('stock') || msg.toLowerCase().includes('unavailable') ? 409 : 400
      return NextResponse.json({ error: msg }, { status })
    }

    // Save customer's latest phone & delivery address to profile for faster future checkouts
    await supabase
      .from('profiles')
      .update({
        name: parsed.data.customer_name.trim(),
        phone: parsed.data.phone.trim(),
        saved_address: {
          address: parsed.data.address.trim(),
          city: parsed.data.city.trim(),
          state: parsed.data.state.trim(),
          pin_code: parsed.data.pin_code.trim(),
        },
      })
      .eq('id', user.id)

    const orderData = data as any
    sendNewOrderEmail(orderData).catch((err) => console.error('Email send failed:', err))
    return NextResponse.json({ data: orderData }, { status: 201 })
  } catch (error) {
    console.error('Order creation error:', error)
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 })
  }
}
