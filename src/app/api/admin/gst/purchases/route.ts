import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'
import { getStateCodeFromName, validateGstin } from '@/lib/gst-engine'

const purchaseSchema = z.object({
  supplier_name: z.string().min(2),
  supplier_gstin: z.string().optional().default(''),
  supplier_state: z.string().min(2),
  purchase_invoice_no: z.string().min(1),
  purchase_date: z.string().min(8),
  bill_url: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.coerce.number().int().positive(),
        unit_cost: z.coerce.number().positive(),
        gst_rate: z.coerce.number().min(0).max(28),
        hsn_code: z.string().optional(),
      })
    )
    .min(1),
})

export async function GET(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = await createServiceClient()
  const { data, error } = await supabase
    .from('stock_purchases')
    .select('*')
    .order('purchase_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

export async function POST(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = purchaseSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid purchase bill data', details: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const cleanGstin = parsed.data.supplier_gstin.trim().toUpperCase()
    if (cleanGstin && !validateGstin(cleanGstin)) {
      return NextResponse.json({ error: 'Invalid 15-character Supplier GSTIN' }, { status: 400 })
    }

    const stateCode = getStateCodeFromName(parsed.data.supplier_state)
    const supabase = await createServiceClient()

    const { data, error } = await supabase.rpc('record_stock_purchase_and_increment_stock', {
      p_supplier_name: parsed.data.supplier_name.trim(),
      p_supplier_gstin: cleanGstin,
      p_supplier_state: parsed.data.supplier_state.trim(),
      p_supplier_state_code: stateCode,
      p_purchase_invoice_no: parsed.data.purchase_invoice_no.trim(),
      p_purchase_date: parsed.data.purchase_date,
      p_items: parsed.data.items,
      p_bill_url: parsed.data.bill_url || null,
      p_notes: parsed.data.notes || null,
    })

    if (error) {
      return NextResponse.json({ error: error.message || 'Failed to record purchase' }, { status: 400 })
    }

    return NextResponse.json({ data }, { status: 201 })
  } catch (error) {
    console.error('Create stock purchase error:', error)
    return NextResponse.json({ error: 'Failed to record stock purchase' }, { status: 500 })
  }
}
