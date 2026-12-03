'use client'

import Link from 'next/link'
import { ArrowLeft, Printer, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface InvoiceToolbarProps {
  backHref: string
  backLabel: string
  whatsappHref: string
}

export function InvoiceToolbar({ backHref, backLabel, whatsappHref }: InvoiceToolbarProps) {
  return (
    <div className="max-w-[210mm] mx-auto mb-4 bg-white rounded-xl border border-gray-200 shadow-sm p-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors px-2 py-1.5"
      >
        <ArrowLeft className="h-4 w-4" /> {backLabel}
      </Link>

      <div className="flex items-center gap-2 flex-wrap">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors"
        >
          <MessageCircle className="h-4 w-4" /> Share on WhatsApp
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
