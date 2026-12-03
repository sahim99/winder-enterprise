import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'
import {
  aggregateGstReport,
  formatPlaceOfSupply,
  getCurrentMonthRangeIst,
  getIstDateString,
  round2,
} from '@/lib/gst-engine'
import { buildCsvContent, buildXlsxWorkbook, type XlsxSheet } from '@/lib/xlsx-builder'
import type { Order, ShopGstSettings, StockPurchase } from '@/types/supabase'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { searchParams } = new URL(request.url)
    const defaultRange = getCurrentMonthRangeIst()
    const from = searchParams.get('from') || defaultRange.from
    const to = searchParams.get('to') || defaultRange.to
    const format = searchParams.get('format') || 'xlsx'
    const sheetParam = searchParams.get('sheet') || 'gstr3b'

    const fromIso = `${from}T00:00:00+05:30`
    const toIso = `${to}T23:59:59+05:30`

    const supabase = await createServiceClient()
    const [{ data: orders }, { data: purchases }, { data: settings }] = await Promise.all([
      supabase
        .from('orders')
        .select('*')
        .gte('created_at', fromIso)
        .lte('created_at', toIso)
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

    const sheets: Record<string, XlsxSheet> = {
      gstr3b: {
        name: 'GSTR3B_Summary',
        headers: ['Particulars', 'Taxable Value (INR)', 'IGST (INR)', 'CGST (INR)', 'SGST (INR)', 'Total Tax (INR)'],
        rows: [
          ['Shop Name', shop?.shop_name || 'Winder Enterprise', '', '', '', ''],
          ['GSTIN', shop?.gstin || 'Not Configured', '', '', '', ''],
          ['Period', `${from} to ${to}`, '', '', '', ''],
          ['', '', '', '', '', ''],
          [
            '3.1(a) Outward Taxable Supplies (Sales)',
            report.outputTaxable,
            report.outputTotals.igst,
            report.outputTotals.cgst,
            report.outputTotals.sgst,
            report.outputTotalTax,
          ],
          [
            '4(A)(5) Eligible ITC from Stock Imports (Current Period)',
            report.inputTaxable,
            report.inputTotals.igst,
            report.inputTotals.cgst,
            report.inputTotals.sgst,
            report.inputTotalTax,
          ],
          [
            'Opening ITC Balance Carried In',
            0,
            report.openingItc.igst,
            report.openingItc.cgst,
            report.openingItc.sgst,
            round2(report.openingItc.igst + report.openingItc.cgst + report.openingItc.sgst),
          ],
          [
            'ITC Utilized (Rule 88A Set-Off)',
            0,
            report.setOff.itcUtilized.igst,
            report.setOff.itcUtilized.cgst,
            report.setOff.itcUtilized.sgst,
            round2(
              report.setOff.itcUtilized.igst +
                report.setOff.itcUtilized.cgst +
                report.setOff.itcUtilized.sgst
            ),
          ],
          [
            'Net GST Cash Payable',
            0,
            report.setOff.cashPayable.igst,
            report.setOff.cashPayable.cgst,
            report.setOff.cashPayable.sgst,
            report.setOff.totalCashPayable,
          ],
          [
            'Closing ITC Balance Carried Forward',
            0,
            report.setOff.closingItc.igst,
            report.setOff.closingItc.cgst,
            report.setOff.closingItc.sgst,
            report.setOff.totalClosingItc,
          ],
          ['', '', '', '', '', ''],
          ['Active Invoices Count', report.activeOrders.length, 'Gross Sales (INR)', report.grossSales, '', ''],
          ['Cancelled Invoices Count', report.cancelledOrders.length, 'Purchase Bills Count', report.activePurchases.length, '', ''],
        ],
      },
      b2b: {
        name: 'GSTR1_B2B',
        headers: [
          'GSTIN/UIN of Recipient',
          'Receiver Name',
          'Invoice Number',
          'Invoice Date',
          'Invoice Value',
          'Place Of Supply',
          'Rate (%)',
          'Taxable Value',
          'Integrated Tax',
          'Central Tax',
          'State/UT Tax',
        ],
        rows: report.b2bRows.map((r) => [
          r.customerGstin,
          r.customerName,
          r.invoiceNo,
          r.date,
          r.invoiceValue,
          r.placeOfSupply,
          r.rate,
          r.taxableValue,
          r.igst,
          r.cgst,
          r.sgst,
        ]),
      },
      b2cs: {
        name: 'GSTR1_B2CS',
        headers: [
          'Type',
          'Place Of Supply',
          'Rate (%)',
          'Invoices Count',
          'Taxable Value',
          'Integrated Tax',
          'Central Tax',
          'State/UT Tax',
          'Total Value',
        ],
        rows: report.b2csRows.map((r) => [
          'OE',
          r.placeOfSupply,
          r.rate,
          r.invoiceCount,
          r.taxableValue,
          r.igst,
          r.cgst,
          r.sgst,
          r.totalValue,
        ]),
      },
      b2cl: {
        name: 'GSTR1_B2CL',
        headers: [
          'Invoice Number',
          'Invoice Date',
          'Invoice Value',
          'Place Of Supply',
          'Rate (%)',
          'Taxable Value',
          'Integrated Tax',
        ],
        rows: report.b2clRows.map((r) => [
          r.invoiceNo,
          r.date,
          r.invoiceValue,
          r.placeOfSupply,
          r.rate,
          r.taxableValue,
          r.igst,
        ]),
      },
      credit: {
        name: 'GSTR1_Credit_Notes',
        headers: [
          'Credit Note No',
          'Original Invoice No',
          'Date',
          'Customer Name',
          'Customer GSTIN',
          'Place Of Supply',
          'Taxable Value',
          'Integrated Tax',
          'Central Tax',
          'State/UT Tax',
          'Total Value',
          'Reason',
        ],
        rows: report.creditNoteRows.map((r) => [
          r.creditNoteNo,
          r.originalInvoiceNo,
          r.date,
          r.customerName,
          r.customerGstin,
          r.placeOfSupply,
          r.taxableValue,
          r.igst,
          r.cgst,
          r.sgst,
          r.totalValue,
          r.reason,
        ]),
      },
      hsn: {
        name: 'GSTR1_HSN_Summary',
        headers: [
          'HSN',
          'Description',
          'UQC',
          'Total Quantity',
          'Total Value',
          'Taxable Value',
          'Integrated Tax',
          'Central Tax',
          'State/UT Tax',
        ],
        rows: report.hsnRows.map((r) => [
          r.hsnCode,
          r.description,
          r.uqc,
          r.totalQty,
          r.totalValue,
          r.taxableValue,
          r.igst,
          r.cgst,
          r.sgst,
        ]),
      },
      itc: {
        name: 'Purchase_ITC_Register',
        headers: [
          'Supplier Name',
          'Supplier GSTIN',
          'Purchase Invoice No',
          'Purchase Date',
          'Place Of Supply',
          'ITC Eligible',
          'Status',
          'Taxable Value',
          'IGST',
          'CGST',
          'SGST',
          'Grand Total',
          'Notes',
        ],
        rows: ((purchases as StockPurchase[]) ?? []).map((p) => [
          p.supplier_name,
          p.supplier_gstin || 'Unregistered',
          p.purchase_invoice_no,
          p.purchase_date,
          formatPlaceOfSupply(p.supplier_state),
          p.itc_eligible ? 'YES' : 'NO',
          p.status.toUpperCase(),
          Number(p.taxable_total || 0),
          Number(p.igst_total || 0),
          Number(p.cgst_total || 0),
          Number(p.sgst_total || 0),
          Number(p.grand_total || 0),
          p.notes || '',
        ]),
      },
      sales: {
        name: 'Sales_Invoice_Register',
        headers: [
          'Invoice No',
          'Date (IST)',
          'Source',
          'Customer Name',
          'Phone',
          'Customer GSTIN',
          'Place Of Supply',
          'Status',
          'Taxable Value',
          'CGST',
          'SGST',
          'IGST',
          'Round Off',
          'Grand Total',
        ],
        rows: ((orders as Order[]) ?? []).map((o) => [
          o.invoice_no || `#${o.id.slice(0, 8).toUpperCase()}`,
          o.created_at ? getIstDateString(o.created_at) : '',
          o.order_source || 'online',
          o.customer_name,
          o.phone,
          o.customer_gstin || '',
          formatPlaceOfSupply(o.state),
          o.status.toUpperCase(),
          Number(o.taxable_total || 0),
          Number(o.cgst_total || 0),
          Number(o.sgst_total || 0),
          Number(o.igst_total || 0),
          Number(o.round_off || 0),
          Number(o.total || 0),
        ]),
      },
    }

    if (format === 'csv') {
      const targetSheet = sheets[sheetParam] || sheets.gstr3b
      const csv = buildCsvContent(targetSheet)
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="Winder_${targetSheet.name}_${from}_to_${to}.csv"`,
        },
      })
    }

    const buffer = buildXlsxWorkbook(Object.values(sheets))
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="Winder_CA_GST_Report_${from}_to_${to}.xlsx"`,
      },
    })
  } catch (error) {
    console.error('GST export error:', error)
    return NextResponse.json({ error: 'Failed to export GST report' }, { status: 500 })
  }
}
