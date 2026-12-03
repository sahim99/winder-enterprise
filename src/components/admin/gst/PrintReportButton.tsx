'use client'

import Link from 'next/link'
import { ArrowLeft, Printer, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function PrintReportButton({ from, to }: { from: string; to: string }) {
  return (
    <div className="max-w-4xl mx-auto mb-4 bg-white rounded-xl border border-gray-200 shadow-sm p-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <Link
        href={`/admin/gst?from=${from}&to=${to}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 px-2 py-1.5"
      >
        <ArrowLeft className="h-4 w-4" /> Back to GST Portal
      </Link>
      <div className="flex items-center gap-2">
        <a
          href={`/api/admin/gst/export?from=${from}&to=${to}&format=xlsx`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
        >
          <Download className="h-4 w-4" /> Download CA Excel (.xlsx)
        </a>
        <Button
          type="button"
          onClick={() => window.print()}
          className="bg-gray-900 hover:bg-gray-800 text-white text-xs sm:text-sm font-semibold rounded-lg"
        >
          <Printer className="h-4 w-4 mr-1.5" /> Print / Save PDF
        </Button>
      </div>
    </div>
  )
}
