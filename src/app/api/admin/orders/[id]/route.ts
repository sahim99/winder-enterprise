import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'

const patchSchema = z.object({
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']),
  reason: z.string().max(300).optional(),
})

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    const body = await request.json()
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Invalid status' }, { status: 400 })

    const supabase = await createServiceClient()

    if (parsed.data.status === 'cancelled') {
      const { data, error } = await supabase.rpc('cancel_order_and_restore_stock', {
        p_order_id: id,
        p_reason: parsed.data.reason || 'Cancelled by admin',
      })
      if (error) {
        return NextResponse.json({ error: error.message || 'Cancellation failed' }, { status: 400 })
      }
      return NextResponse.json({ data })
    }

    const { data, error } = await supabase
      .from('orders')
      .update({ status: parsed.data.status })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return NextResponse.json({ data })
  } catch (error) {
    console.error('Update order error:', error)
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 })
  }
}
