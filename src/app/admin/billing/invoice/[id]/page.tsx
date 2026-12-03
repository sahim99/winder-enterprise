import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import { TaxInvoiceView } from '@/components/invoice/TaxInvoiceView'
import type { Order, ShopGstSettings } from '@/types/supabase'

interface PageProps {
  params: Promise<{ id: string }>
}

const DEFAULT_SHOP: ShopGstSettings = {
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
}

export default async function InvoicePage(props: PageProps) {
  const { id } = await props.params
  const supabase = await createServiceClient()

  const [{ data: order }, { data: shop }] = await Promise.all([
    supabase.from('orders').select('*').eq('id', id).single(),
    supabase.from('shop_gst_settings').select('*').eq('id', 1).single(),
  ])

  if (!order) notFound()

  return (
    <TaxInvoiceView
      order={order as Order}
      shop={(shop as ShopGstSettings) ?? DEFAULT_SHOP}
      backHref="/admin/billing"
      backLabel="Back to Billing"
    />
  )
}
