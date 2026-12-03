'use client'

import Link from 'next/link'
import { Printer } from 'lucide-react'
import { formatPlaceOfSupply, getIstDateString, round2, type GstAggregationReport } from '@/lib/gst-engine'
import type { Order } from '@/types/supabase'

interface SalesHsnTabProps {
  orders: Order[]
  report: GstAggregationReport
}

function fmt(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function SalesHsnTab({ orders, report }: SalesHsnTabProps) {
  return (
    <div className="space-y-6">
      {/* Sales Invoice Register */}
      <div className="glass-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-border/40 bg-muted/20 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            Sales GST Register ({orders.length} Invoices)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-muted/30 border-b border-border/40">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Invoice No</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Date</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Customer / POS</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Taxable</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">CGST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">SGST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">IGST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Total</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Status</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Bill</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                    No invoices found in this period.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const cancelled = o.status === 'cancelled'
                  return (
                    <tr key={o.id} className={cancelled ? 'opacity-60' : 'hover:bg-muted/20'}>
                      <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">
                        {o.invoice_no || `#${o.id.slice(0, 8).toUpperCase()}`}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {o.created_at ? getIstDateString(o.created_at) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{o.customer_name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatPlaceOfSupply(o.state)}
                          {o.customer_gstin ? ` · ${o.customer_gstin}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">{fmt(Number(o.taxable_total || 0))}</td>
                      <td className="px-4 py-3 text-right">{fmt(Number(o.cgst_total || 0))}</td>
                      <td className="px-4 py-3 text-right">{fmt(Number(o.sgst_total || 0))}</td>
                      <td className="px-4 py-3 text-right">{fmt(Number(o.igst_total || 0))}</td>
                      <td className="px-4 py-3 text-right font-bold">{fmt(Number(o.total || 0))}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            cancelled
                              ? 'bg-red-500/15 text-red-600'
                              : 'bg-emerald-500/15 text-emerald-600'
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/billing/invoice/${o.id}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-primary hover:underline text-xs font-semibold"
                        >
                          <Printer className="h-3.5 w-3.5" /> View
                        </Link>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* HSN-Wise Summary */}
      <div className="glass-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-border/40 bg-muted/20">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            GSTR-1 Table 12 — HSN-Wise Summary ({report.hsnRows.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-muted/30 border-b border-border/40">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">HSN</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Description</th>
                <th className="text-center px-4 py-3 font-semibold text-muted-foreground">Qty</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Taxable</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Total GST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Total Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {report.hsnRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No HSN data for this period.
                  </td>
                </tr>
              ) : (
                report.hsnRows.map((h) => (
                  <tr key={`${h.hsnCode}-${h.uqc}`} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono font-semibold">{h.hsnCode}</td>
                    <td className="px-4 py-3">{h.description}</td>
                    <td className="px-4 py-3 text-center">
                      {h.totalQty} {h.uqc}
                    </td>
                    <td className="px-4 py-3 text-right">{fmt(h.taxableValue)}</td>
                    <td className="px-4 py-3 text-right">{fmt(round2(h.cgst + h.sgst + h.igst))}</td>
                    <td className="px-4 py-3 text-right font-bold">{fmt(h.totalValue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
