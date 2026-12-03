'use client'

import Link from 'next/link'
import { Download, Printer, FileSpreadsheet, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { GstAggregationReport } from '@/lib/gst-engine'

interface GstSummaryTabProps {
  report: GstAggregationReport
  from: string
  to: string
  hasGstin: boolean
}

function fmt(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function GstSummaryTab({ report, from, to, hasGstin }: GstSummaryTabProps) {
  const { setOff } = report

  return (
    <div className="space-y-6">
      {!hasGstin && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
          Shop GSTIN is not configured yet. Go to the <strong>Shop GST Settings</strong> tab to add your 15-character
          GSTIN, Bank Details, and UPI QR so your invoices &amp; CA reports show complete legal details.
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-card p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Gross Sales</p>
          <p className="text-xl sm:text-2xl font-extrabold text-foreground mt-1">{fmt(report.grossSales)}</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Taxable: {fmt(report.outputTaxable)} · {report.activeOrders.length} inv
          </p>
        </div>

        <div className="glass-card p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Output GST (Sales)</p>
          <p className="text-xl sm:text-2xl font-extrabold text-foreground mt-1">{fmt(report.outputTotalTax)}</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            CGST {fmt(report.outputTotals.cgst)} · SGST {fmt(report.outputTotals.sgst)}
          </p>
        </div>

        <div className="glass-card p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Eligible Input ITC
          </p>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {fmt(report.inputTotalTax)}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            + Opening: {fmt(report.openingItc.igst + report.openingItc.cgst + report.openingItc.sgst)}
          </p>
        </div>

        <div className="glass-card p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Net GST Payable (Cash)
          </p>
          <p className="text-xl sm:text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {fmt(setOff.totalCashPayable)}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Carry-fwd ITC: {fmt(setOff.totalClosingItc)}
          </p>
        </div>
      </div>

      {/* CA Export Bar */}
      <div className="glass-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <h3 className="font-bold text-sm text-foreground">CA-Ready GST Returns &amp; Reports</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Download 7-sheet Excel workbook (GSTR-3B, B2B, B2CS, B2CL, Credit Notes, HSN &amp; Purchase ITC) or print A4 statement.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={`/api/admin/gst/export?from=${from}&to=${to}&format=xlsx`}>
            <Button size="sm" className="rounded-xl font-bold text-xs">
              <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5" /> Download CA Excel (.xlsx)
            </Button>
          </a>
          <Link href={`/admin/gst/report?from=${from}&to=${to}`} target="_blank">
            <Button size="sm" variant="outline" className="rounded-xl font-bold text-xs">
              <Printer className="h-3.5 w-3.5 mr-1.5" /> Print CA Statement
            </Button>
          </Link>
        </div>
      </div>

      {/* Individual CSV quick downloads */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'gstr3b', label: 'GSTR-3B CSV' },
          { key: 'b2b', label: `GSTR-1 B2B (${report.b2bRows.length})` },
          { key: 'b2cs', label: `GSTR-1 B2CS (${report.b2csRows.length})` },
          { key: 'hsn', label: `HSN Summary (${report.hsnRows.length})` },
          { key: 'itc', label: `Purchase ITC (${report.activePurchases.length})` },
          { key: 'credit', label: `Credit Notes (${report.creditNoteRows.length})` },
        ].map((item) => (
          <a
            key={item.key}
            href={`/api/admin/gst/export?from=${from}&to=${to}&format=csv&sheet=${item.key}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-card border border-border/60 hover:border-primary/50 text-foreground transition-colors"
          >
            <Download className="h-3 w-3 text-muted-foreground" />
            {item.label}
          </a>
        ))}
      </div>

      {/* Rule 88A Matrix */}
      <div className="glass-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-border/40 bg-muted/20 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            Rule 88A Head-Wise Tax Set-Off Matrix
          </h3>
          <span className="text-[10px] text-muted-foreground">CGST cannot offset SGST</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-muted/30 border-b border-border/40">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Tax Head</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Output Tax</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Available ITC</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">ITC Utilized</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Net Cash Payable</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Closing ITC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {(['igst', 'cgst', 'sgst'] as const).map((head) => (
                <tr key={head} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-bold uppercase">{head}</td>
                  <td className="px-4 py-3 text-right">{fmt(setOff.output[head])}</td>
                  <td className="px-4 py-3 text-right text-emerald-600 dark:text-emerald-400">
                    {fmt(setOff.input[head])}
                  </td>
                  <td className="px-4 py-3 text-right">{fmt(setOff.itcUtilized[head])}</td>
                  <td className="px-4 py-3 text-right font-bold text-amber-600 dark:text-amber-400">
                    {fmt(setOff.cashPayable[head])}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-blue-600 dark:text-blue-400">
                    {fmt(setOff.closingItc[head])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slab Breakdown */}
      <div className="glass-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-border/40 bg-muted/20">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            GST Rate Slab Breakdown (Sales)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-muted/30 border-b border-border/40">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Rate</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Taxable</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">CGST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">SGST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">IGST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Total Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {report.slabRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No active sales in this period.
                  </td>
                </tr>
              ) : (
                report.slabRows.map((row) => (
                  <tr key={row.rate} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-bold">{row.rate}%</td>
                    <td className="px-4 py-3 text-right">{fmt(row.taxableValue)}</td>
                    <td className="px-4 py-3 text-right">{fmt(row.cgst)}</td>
                    <td className="px-4 py-3 text-right">{fmt(row.sgst)}</td>
                    <td className="px-4 py-3 text-right">{fmt(row.igst)}</td>
                    <td className="px-4 py-3 text-right font-bold">{fmt(row.totalValue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick breakdown chips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="glass-card p-3.5 flex items-center justify-between">
          <span className="text-muted-foreground">B2B Invoices</span>
          <span className="font-bold text-foreground flex items-center gap-1">
            {report.b2bRows.length} <ArrowUpRight className="h-3 w-3" />
          </span>
        </div>
        <div className="glass-card p-3.5 flex items-center justify-between">
          <span className="text-muted-foreground">B2CS Groups</span>
          <span className="font-bold text-foreground">{report.b2csRows.length}</span>
        </div>
        <div className="glass-card p-3.5 flex items-center justify-between">
          <span className="text-muted-foreground">B2CL (&gt;2.5L)</span>
          <span className="font-bold text-foreground">{report.b2clRows.length}</span>
        </div>
        <div className="glass-card p-3.5 flex items-center justify-between">
          <span className="text-muted-foreground">Credit Notes</span>
          <span className="font-bold text-red-500">{report.creditNoteRows.length}</span>
        </div>
      </div>
    </div>
  )
}
