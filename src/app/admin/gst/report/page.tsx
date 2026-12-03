import { createServiceClient } from '@/lib/supabase/server'
import {
  aggregateGstReport,
  getCurrentMonthRangeIst,
  round2,
} from '@/lib/gst-engine'
import { PrintReportButton } from '@/components/admin/gst/PrintReportButton'
import type { Order, ShopGstSettings, StockPurchase } from '@/types/supabase'

interface PageProps {
  searchParams: Promise<{ from?: string; to?: string }>
}

function fmt(n: number) {
  return `₹ ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default async function CaPrintableReportPage(props: PageProps) {
  const sp = await props.searchParams
  const defaultRange = getCurrentMonthRangeIst()
  const from = sp.from || defaultRange.from
  const to = sp.to || defaultRange.to

  const supabase = await createServiceClient()
  const [{ data: orders }, { data: purchases }, { data: settings }] = await Promise.all([
    supabase
      .from('orders')
      .select('*')
      .gte('created_at', `${from}T00:00:00+05:30`)
      .lte('created_at', `${to}T23:59:59+05:30`)
      .order('created_at', { ascending: true }),
    supabase
      .from('stock_purchases')
      .select('*')
      .gte('purchase_date', from)
      .lte('purchase_date', to)
      .order('purchase_date', { ascending: true }),
    supabase.from('shop_gst_settings').select('*').eq('id', 1).single(),
  ])

  const shop = (settings as ShopGstSettings) ?? null
  const report = aggregateGstReport(
    (orders as Order[]) ?? [],
    (purchases as StockPurchase[]) ?? [],
    shop
  )

  const totalOpeningItc = round2(
    report.openingItc.igst + report.openingItc.cgst + report.openingItc.sgst
  )

  return (
    <div className="bg-gray-100 min-h-screen py-6 px-2 sm:px-4 print:bg-white print:p-0 text-black">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              header, aside, nav, footer { display: none !important; }
              body { background: #ffffff !important; }
            }
          `,
        }}
      />

      <PrintReportButton from={from} to={to} />

      <div className="max-w-4xl mx-auto bg-white border border-gray-300 shadow-sm print:shadow-none print:border-none p-6 sm:p-10 space-y-6 text-xs">
        {/* Header */}
        <div className="flex justify-between items-start border-b-2 border-black pb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
              Chartered Accountant GST Summary Statement
            </p>
            <h1 className="text-2xl font-extrabold text-black mt-1">
              {shop?.legal_name || shop?.shop_name || 'Winder Enterprise'}
            </h1>
            <p className="text-gray-700 mt-0.5">
              {shop?.address}, {shop?.city}, {shop?.state} — {shop?.pin_code}
            </p>
            <p className="font-mono font-bold mt-1">
              GSTIN: {shop?.gstin || 'Not Configured'} {shop?.pan ? `| PAN: ${shop.pan}` : ''}
            </p>
          </div>
          <div className="text-right">
            <p className="font-bold text-sm">Period: {from} to {to}</p>
            <p className="text-gray-600 mt-1">Active Sales Invoices: {report.activeOrders.length}</p>
            <p className="text-gray-600">Cancelled / Credit Notes: {report.cancelledOrders.length}</p>
            <p className="text-gray-600">Purchase Bills (ITC): {report.activePurchases.length}</p>
          </div>
        </div>

        {/* Section 1: GSTR-3B & Rule 88A Set-Off */}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider mb-2">
            1. GSTR-3B Tax Liability & Rule 88A ITC Reconciliation
          </h2>
          <table className="w-full border-collapse border border-gray-300">
            <thead>
              <tr className="bg-gray-100 font-bold">
                <th className="border border-gray-300 p-2 text-left">Description</th>
                <th className="border border-gray-300 p-2 text-right">Taxable Value</th>
                <th className="border border-gray-300 p-2 text-right">IGST</th>
                <th className="border border-gray-300 p-2 text-right">CGST</th>
                <th className="border border-gray-300 p-2 text-right">SGST</th>
                <th className="border border-gray-300 p-2 text-right">Total Tax</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 p-2 font-medium">Outward Taxable Supplies (Sales)</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.outputTaxable)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.outputTotals.igst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.outputTotals.cgst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.outputTotals.sgst)}</td>
                <td className="border border-gray-300 p-2 text-right font-bold">{fmt(report.outputTotalTax)}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 p-2 font-medium">Input Tax Credit (Stock Purchases)</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.inputTaxable)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.inputTotals.igst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.inputTotals.cgst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.inputTotals.sgst)}</td>
                <td className="border border-gray-300 p-2 text-right font-bold">{fmt(report.inputTotalTax)}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 p-2 font-medium">Opening ITC Balance</td>
                <td className="border border-gray-300 p-2 text-right">—</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.openingItc.igst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.openingItc.cgst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.openingItc.sgst)}</td>
                <td className="border border-gray-300 p-2 text-right font-bold">{fmt(totalOpeningItc)}</td>
              </tr>
              <tr className="bg-gray-50 font-bold">
                <td className="border border-gray-300 p-2">Net Cash GST Payable (After Rule 88A Set-Off)</td>
                <td className="border border-gray-300 p-2 text-right">—</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.setOff.cashPayable.igst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.setOff.cashPayable.cgst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.setOff.cashPayable.sgst)}</td>
                <td className="border border-gray-300 p-2 text-right text-sm">{fmt(report.setOff.totalCashPayable)}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 p-2 font-medium">Closing ITC Carry-Forward</td>
                <td className="border border-gray-300 p-2 text-right">—</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.setOff.closingItc.igst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.setOff.closingItc.cgst)}</td>
                <td className="border border-gray-300 p-2 text-right">{fmt(report.setOff.closingItc.sgst)}</td>
                <td className="border border-gray-300 p-2 text-right font-bold">{fmt(report.setOff.totalClosingItc)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Section 2: Slab Summary */}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider mb-2">2. Rate-Wise Sales Summary</h2>
          <table className="w-full border-collapse border border-gray-300">
            <thead>
              <tr className="bg-gray-100 font-bold">
                <th className="border border-gray-300 p-2 text-left">GST Rate</th>
                <th className="border border-gray-300 p-2 text-right">Taxable Value</th>
                <th className="border border-gray-300 p-2 text-right">CGST</th>
                <th className="border border-gray-300 p-2 text-right">SGST</th>
                <th className="border border-gray-300 p-2 text-right">IGST</th>
                <th className="border border-gray-300 p-2 text-right">Invoice Total</th>
              </tr>
            </thead>
            <tbody>
              {report.slabRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="border border-gray-300 p-3 text-center text-gray-500">
                    No sales recorded in this period.
                  </td>
                </tr>
              ) : (
                report.slabRows.map((s) => (
                  <tr key={s.rate}>
                    <td className="border border-gray-300 p-2 font-bold">{s.rate}%</td>
                    <td className="border border-gray-300 p-2 text-right">{fmt(s.taxableValue)}</td>
                    <td className="border border-gray-300 p-2 text-right">{fmt(s.cgst)}</td>
                    <td className="border border-gray-300 p-2 text-right">{fmt(s.sgst)}</td>
                    <td className="border border-gray-300 p-2 text-right">{fmt(s.igst)}</td>
                    <td className="border border-gray-300 p-2 text-right font-bold">{fmt(s.totalValue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Section 3: HSN Summary */}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider mb-2">3. GSTR-1 HSN-Wise Summary</h2>
          <table className="w-full border-collapse border border-gray-300">
            <thead>
              <tr className="bg-gray-100 font-bold">
                <th className="border border-gray-300 p-2 text-left">HSN</th>
                <th className="border border-gray-300 p-2 text-left">Description</th>
                <th className="border border-gray-300 p-2 text-center">Qty</th>
                <th className="border border-gray-300 p-2 text-right">Taxable</th>
                <th className="border border-gray-300 p-2 text-right">Total Tax</th>
                <th className="border border-gray-300 p-2 text-right">Total Value</th>
              </tr>
            </thead>
            <tbody>
              {report.hsnRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="border border-gray-300 p-3 text-center text-gray-500">
                    No HSN entries in this period.
                  </td>
                </tr>
              ) : (
                report.hsnRows.map((h) => (
                  <tr key={`${h.hsnCode}-${h.uqc}`}>
                    <td className="border border-gray-300 p-2 font-mono">{h.hsnCode}</td>
                    <td className="border border-gray-300 p-2">{h.description}</td>
                    <td className="border border-gray-300 p-2 text-center">{h.totalQty} {h.uqc}</td>
                    <td className="border border-gray-300 p-2 text-right">{fmt(h.taxableValue)}</td>
                    <td className="border border-gray-300 p-2 text-right">{fmt(round2(h.cgst + h.sgst + h.igst))}</td>
                    <td className="border border-gray-300 p-2 text-right font-bold">{fmt(h.totalValue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pt-6 border-t border-dashed border-gray-300 flex justify-between text-[10px] text-gray-500">
          <span>Generated by Winder Enterprise GST Portal</span>
          <span>Prepared for Chartered Accountant Filing</span>
        </div>
      </div>
    </div>
  )
}
