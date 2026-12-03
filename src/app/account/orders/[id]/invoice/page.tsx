import { notFound, redirect } from 'next/navigation'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { TaxInvoiceView } from '@/components/invoice/TaxInvoiceView'
import type { Order, ShopGstSettings } from '@/types/supabase'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function CustomerOrderInvoicePage(props: PageProps) {
  const { id } = await props.params
  const authClient = await createClient()
  const {
    data: { user },
  } = await authClient.auth.getUser()

  if (!user) {
    redirect(`/login?redirect=/account/orders/${id}/invoice`)
  }

  const supabase = await createServiceClient()
  const [{ data: order }, { data: shop }] = await Promise.all([
    supabase.from('orders').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase.from('shop_gst_settings').select('*').eq('id', 1).single(),
  ])

  if (!order) notFound()

  return (
    <TaxInvoiceView
      order={order as Order}
      shop={(shop as ShopGstSettings) ?? ({
        id: 1,
        shop_name: 'Winder Enterprise',
        legal_name: 'Winder Enterprise',
        gstin: '',
        pan: '',
        state: 'West Bengal',
        state_code: '19',
        address: 'Raghunathganj, Jangipur',
        city: 'Jangipur',
        pin_code: '742225',
        phone: '',
        whatsapp_number: '',
        email: 'winderenterprise.admin@gmail.com',
        bank_name: '',
        account_number: '',
        ifsc_code: '',
        branch_name: '',
        upi_id: '',
        qr_code_url: '',
        invoice_prefix: 'WE-',
        tax_inclusive: true,
        opening_igst_itc: 0,
        opening_cgst_itc: 0,
        opening_sgst_itc: 0,
        updated_at: null,
      } as ShopGstSettings)}
      backHref="/account/orders"
      backLabel="Back to My Orders"
    />
  )
}
