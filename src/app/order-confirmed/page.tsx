import Link from 'next/link'
import { CheckCircle, FileText } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { createClient, createServiceClient } from '@/lib/supabase/server'

interface PageProps {
  searchParams: Promise<{ id?: string }>
}

export default async function OrderConfirmedPage(props: PageProps) {
  const searchParams = await props.searchParams
  const rawOrderId = searchParams.id
  const supabase = await createClient()
  const service = await createServiceClient()

  const [{ data: { user } }, { data: shop }] = await Promise.all([
    supabase.auth.getUser(),
    service.from('shop_gst_settings').select('whatsapp_number, phone').eq('id', 1).single(),
  ])

  let order: { id: string; invoice_no: string | null; user_id: string | null } | null = null
  if (rawOrderId && user) {
    const { data } = await service
      .from('orders')
      .select('id, invoice_no, user_id')
      .eq('id', rawOrderId)
      .eq('user_id', user.id)
      .single()
    order = data
  }

  const displayRef = order?.invoice_no || (rawOrderId ? `#${rawOrderId.slice(0, 8).toUpperCase()}` : '—')
  const contactPhone = shop?.whatsapp_number || shop?.phone

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:py-20 text-center space-y-6">
      <div className="flex justify-center">
        <CheckCircle className="h-16 w-16 text-emerald-500" />
      </div>
      <h1 className="text-2xl font-bold text-foreground">Order placed!</h1>
      <p className="text-muted-foreground">
        Your order <span className="font-mono font-semibold text-foreground">{displayRef}</span> has been received.
        We will call you to confirm delivery details.
      </p>
      <div className="rounded-2xl bg-card border border-border p-4 text-sm text-muted-foreground space-y-1.5 text-left">
        <p>✓ Cash on delivery — pay when it arrives</p>
        <p>✓ We will call to confirm your delivery slot</p>
        {contactPhone ? (
          <p>
            ✓ Questions?{' '}
            <a
              href={`https://wa.me/91${contactPhone.replace(/[^0-9]/g, '').slice(-10)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-semibold hover:underline"
            >
              WhatsApp {contactPhone}
            </a>
          </p>
        ) : (
          <p>
            ✓ Need help?{' '}
            <Link href="/account/support" className="text-primary font-semibold hover:underline">
              Contact Support
            </Link>
          </p>
        )}
      </div>

      <div className="space-y-3">
        {order && (
          <Link
            href={`/account/orders/${order.id}/invoice`}
            className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full rounded-full')}
          >
            <FileText className="h-4 w-4 mr-2" /> View / Download Tax Invoice
          </Link>
        )}
        <Link href="/products" className={cn(buttonVariants({ size: 'lg' }), 'w-full rounded-full')}>
          Continue shopping
        </Link>
      </div>
    </div>
  )
}
