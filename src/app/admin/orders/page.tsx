import type { Metadata } from 'next'
import Link from 'next/link'
import { createServiceClient } from '@/lib/supabase/server'
import { formatPrice } from '@/lib/utils'
import { OrderStatusUpdater } from '@/components/admin/OrderStatusUpdater'
import { ManualOrderModal } from '@/components/admin/ManualOrderModal'
import type { Product } from '@/types/supabase'

export const metadata: Metadata = { title: 'Orders' }

async function getOrdersData() {
  const supabase = await createServiceClient()
  const [{ data: orders }, { data: products }] = await Promise.all([
    supabase.from('orders').select('*').order('created_at', { ascending: false }),
    supabase.from('products').select('*').order('name'),
  ])
  return { orders: orders ?? [], products: (products as Product[]) ?? [] }
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const sp = await searchParams
  const activeStatus = sp.status || 'all'
  const { orders, products } = await getOrdersData()

  const filtered =
    activeStatus === 'all' ? orders : orders.filter((o: any) => o.status === activeStatus)

  const statuses = ['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled']

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Orders ({filtered.length})
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Track customer &amp; counter orders, update shipping status, and print GST tax invoices.
          </p>
        </div>
        <ManualOrderModal products={products} />
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        {statuses.map((st) => {
          const count = st === 'all' ? orders.length : orders.filter((o: any) => o.status === st).length
          const active = activeStatus === st
          return (
            <Link
              key={st}
              href={st === 'all' ? '/admin/orders' : `/admin/orders?status=${st}`}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card border border-border/50 text-muted-foreground hover:text-foreground'
              }`}
            >
              {st} ({count})
            </Link>
          )
        })}
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground glass-card">
            <p>No orders found.</p>
          </div>
        ) : (
          filtered.map((order: any) => {
            const totalTax =
              Number(order.cgst_total || 0) +
              Number(order.sgst_total || 0) +
              Number(order.igst_total || 0)
            return (
              <div key={order.id} className="glass-card overflow-hidden shadow-xs">
                <div className="flex flex-col md:flex-row md:items-start justify-between p-5 sm:p-6 border-b border-border/40 gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-mono text-xs font-bold text-foreground">
                        {order.invoice_no || `#${order.id.slice(0, 8).toUpperCase()}`}
                      </p>
                      {order.order_source === 'counter' && (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600">
                          Counter
                        </span>
                      )}
                      {order.customer_gstin && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600">
                          B2B: {order.customer_gstin}
                        </span>
                      )}
                      {order.credit_note_no && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-600">
                          CN: {order.credit_note_no}
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-foreground text-base">{order.customer_name}</p>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1 flex-wrap">
                      <span>{order.phone}</span>
                      <span className="text-border">|</span>
                      <a
                        href={`https://wa.me/91${order.phone.replace(/[^0-9]/g, '').slice(-10)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-bold uppercase tracking-wider"
                      >
                        WhatsApp
                      </a>
                      <a
                        href={`tel:${order.phone}`}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-bold uppercase tracking-wider"
                      >
                        Call
                      </a>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-2">
                      {order.address}, {order.city}, {order.state} — {order.pin_code}
                    </p>
                  </div>
                  <div className="text-left md:text-right space-y-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-border/40">
                    <p className="text-xl font-extrabold text-foreground">{formatPrice(order.total)}</p>
                    {totalTax > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        Incl. GST: ₹{totalTax.toFixed(2)}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {new Date(order.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </p>
                    <div className="flex md:justify-end">
                      <OrderStatusUpdater orderId={order.id} currentStatus={order.status} />
                    </div>
                    <Link
                      href={`/admin/billing/invoice/${order.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-bold mt-1"
                    >
                      View &amp; Print Tax Invoice →
                    </Link>
                  </div>
                </div>
                <div className="p-5 sm:p-6 bg-muted/20">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    Items Ordered
                  </p>
                  <div className="space-y-2">
                    {(order.items as any[]).map((item, i) => (
                      <div
                        key={i}
                        className="flex justify-between text-sm py-1 border-b border-border/20 last:border-0"
                      >
                        <span className="text-foreground font-medium">
                          {item.name} <span className="text-muted-foreground">×{item.quantity}</span>
                          {item.hsn_code && (
                            <span className="ml-2 text-[10px] font-mono text-muted-foreground">
                              HSN {item.hsn_code} ({item.gst_rate ?? 18}%)
                            </span>
                          )}
                        </span>
                        <span className="font-bold text-foreground">
                          {formatPrice(item.line_total ?? item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
