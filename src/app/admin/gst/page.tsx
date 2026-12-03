import type { Metadata } from 'next'
import { createServiceClient } from '@/lib/supabase/server'
import { getCurrentMonthRangeIst } from '@/lib/gst-engine'
import { GstPortalClient } from '@/components/admin/gst/GstPortalClient'
import type { Order, Product, ShopGstSettings, StockPurchase } from '@/types/supabase'

export const metadata: Metadata = { title: 'GST & Tax Portal — Winder Enterprise' }

interface PageProps {
  searchParams: Promise<{ from?: string; to?: string }>
}

const DEFAULT_SETTINGS: ShopGstSettings = {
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

export default async function AdminGstPage(props: PageProps) {
  const sp = await props.searchParams
  const defaultRange = getCurrentMonthRangeIst()
  const from = sp.from || defaultRange.from
  const to = sp.to || defaultRange.to

  const supabase = await createServiceClient()
  const [{ data: orders }, { data: purchases }, { data: products }, { data: settings }] = await Promise.all([
    supabase
      .from('orders')
      .select('*')
      .gte('created_at', `${from}T00:00:00+05:30`)
      .lte('created_at', `${to}T23:59:59+05:30`)
      .order('created_at', { ascending: false }),
    supabase
      .from('stock_purchases')
      .select('*')
      .gte('purchase_date', from)
      .lte('purchase_date', to)
      .order('purchase_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('products').select('*').order('name'),
    supabase.from('shop_gst_settings').select('*').eq('id', 1).single(),
  ])

  return (
    <GstPortalClient
      initialFrom={from}
      initialTo={to}
      orders={(orders as Order[]) ?? []}
      purchases={(purchases as StockPurchase[]) ?? []}
      products={(products as Product[]) ?? []}
      settings={(settings as ShopGstSettings) ?? DEFAULT_SETTINGS}
    />
  )
}
