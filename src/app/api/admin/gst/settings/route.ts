import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'
import { getStateCodeFromName, validateGstin } from '@/lib/gst-engine'

const settingsSchema = z.object({
  shop_name: z.string().min(2),
  legal_name: z.string().min(2),
  gstin: z.string().optional().default(''),
  pan: z.string().optional().default(''),
  state: z.string().min(2),
  address: z.string().min(2),
  city: z.string().min(2),
  pin_code: z.string().min(4),
  phone: z.string().optional().default(''),
  whatsapp_number: z.string().optional().default(''),
  email: z.string().email(),
  bank_name: z.string().optional().default(''),
  account_number: z.string().optional().default(''),
  ifsc_code: z.string().optional().default(''),
  branch_name: z.string().optional().default(''),
  upi_id: z.string().optional().default(''),
  qr_code_url: z.string().optional().default(''),
  invoice_prefix: z.string().min(1).max(8).default('WE-'),
  tax_inclusive: z.boolean().default(true),
  opening_igst_itc: z.coerce.number().min(0).default(0),
  opening_cgst_itc: z.coerce.number().min(0).default(0),
  opening_sgst_itc: z.coerce.number().min(0).default(0),
})

export async function GET(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = await createServiceClient()
  const { data, error } = await supabase.from('shop_gst_settings').select('*').eq('id', 1).single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

export async function PUT(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = settingsSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid settings data', details: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const cleanGstin = parsed.data.gstin.trim().toUpperCase()
    if (cleanGstin && !validateGstin(cleanGstin)) {
      return NextResponse.json({ error: 'Invalid 15-character Shop GSTIN' }, { status: 400 })
    }

    const stateCode = getStateCodeFromName(parsed.data.state)
    const supabase = await createServiceClient()

    const { data, error } = await supabase
      .from('shop_gst_settings')
      .upsert({
        id: 1,
        ...parsed.data,
        gstin: cleanGstin,
        pan: parsed.data.pan.trim().toUpperCase(),
        state_code: stateCode,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ data })
  } catch (error) {
    console.error('Update shop GST settings error:', error)
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 })
  }
}
