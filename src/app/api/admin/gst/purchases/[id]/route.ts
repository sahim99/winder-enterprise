import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    const supabase = await createServiceClient()
    const { data, error } = await supabase.rpc('void_stock_purchase_and_revert_stock', {
      p_purchase_id: id,
    })

    if (error) {
      return NextResponse.json({ error: error.message || 'Failed to void purchase' }, { status: 400 })
    }
    return NextResponse.json({ data })
  } catch (error) {
    console.error('Void purchase error:', error)
    return NextResponse.json({ error: 'Failed to void purchase' }, { status: 500 })
  }
}
