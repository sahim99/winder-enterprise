import type { Order, ShopGstSettings } from '@/types/supabase'
import {
  formatPlaceOfSupply,
  normalizeOrderItems,
  numToWordsINR,
  round2,
} from '@/lib/gst-engine'
import { InvoiceToolbar } from './InvoiceToolbar'

interface TaxInvoiceViewProps {
  order: Order
  shop: ShopGstSettings
  backHref: string
  backLabel: string
}

function fmt2(n: number) {
  return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function TaxInvoiceView({ order, shop, backHref, backLabel }: TaxInvoiceViewProps) {
  const shopState = shop.state || 'West Bengal'
  const items = normalizeOrderItems(order, shopState)
  const isInterstate =
    typeof order.is_interstate === 'boolean'
      ? order.is_interstate
      : (order.state || '').trim().toLowerCase() !== shopState.trim().toLowerCase()

  const taxableTotal =
    Number(order.taxable_total || 0) > 0
      ? Number(order.taxable_total)
      : round2(items.reduce((s, i) => s + i.taxable_value, 0))
  const cgstTotal =
    Number(order.taxable_total || 0) > 0
      ? Number(order.cgst_total || 0)
      : round2(items.reduce((s, i) => s + i.cgst_amount, 0))
  const sgstTotal =
    Number(order.taxable_total || 0) > 0
      ? Number(order.sgst_total || 0)
      : round2(items.reduce((s, i) => s + i.sgst_amount, 0))
  const igstTotal =
    Number(order.taxable_total || 0) > 0
      ? Number(order.igst_total || 0)
      : round2(items.reduce((s, i) => s + i.igst_amount, 0))

  const grandTotal = Number(order.total || 0)
  const roundOff = Number(order.round_off || 0)
  const invoiceNo = order.invoice_no || `WE-${order.id.slice(0, 8).toUpperCase()}`
  const isGstRegistered = Boolean(shop.gstin && shop.gstin.trim().length > 0)
  const isCancelled = order.status === 'cancelled'
  const placeOfSupply = formatPlaceOfSupply(order.state)
  const invoiceDate = order.created_at
    ? new Date(order.created_at).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—'

  const cleanPhone = (order.phone || '').replace(/[^0-9]/g, '').slice(-10)
  const waText = encodeURIComponent(
    `Hello ${order.customer_name},\nThank you for shopping with ${shop.shop_name}!\n\n` +
      `Invoice No: ${invoiceNo}\n` +
      `Date: ${invoiceDate}\n` +
      `Total Amount: ₹${fmt2(grandTotal)}\n` +
      `Payment: Cash on Delivery\n` +
      `Status: ${order.status.toUpperCase()}`
  )
  const whatsappHref = cleanPhone
    ? `https://wa.me/91${cleanPhone}?text=${waText}`
    : `https://wa.me/?text=${waText}`

  return (
    <div className="bg-gray-100 min-h-screen py-4 sm:py-8 px-2 sm:px-4 print:bg-white print:p-0 text-black">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              header, nav, [data-mobile-nav], footer { display: none !important; }
              main { padding-bottom: 0 !important; }
              body { background: #ffffff !important; }
            }
          `,
        }}
      />

      <InvoiceToolbar backHref={backHref} backLabel={backLabel} whatsappHref={whatsappHref} />

      <div className="w-full overflow-x-auto pb-6 print:overflow-visible print:pb-0">
        <div className="mx-auto bg-white border border-gray-300 shadow-sm print:shadow-none print:border-none w-[210mm] min-h-[297mm] p-[12mm] sm:p-[15mm] text-[11px] leading-[1.35] text-black relative">
          {isCancelled && (
            <div className="mb-3 border-2 border-red-600 bg-red-50 text-red-700 px-3 py-1.5 text-center font-bold uppercase tracking-wider text-xs">
              CANCELLED INVOICE {order.credit_note_no ? `— Credit Note: ${order.credit_note_no}` : ''}
            </div>
          )}

          {/* Header Box */}
          <div className="border-2 border-gray-400 p-3 mb-3">
            <div className="flex justify-between items-center text-[11px] font-bold pb-1.5 border-b border-gray-200">
              <span>{isGstRegistered ? `GSTIN: ${shop.gstin}` : 'Composition / Non-GST Supply'}</span>
              <span className="italic">Original for Recipient</span>
            </div>

            <div className="text-center pt-2 space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-700">
                {isGstRegistered ? 'TAX INVOICE' : 'BILL OF SUPPLY'}
              </p>
              <h1 className="text-2xl font-extrabold uppercase tracking-tight text-black">
                {shop.shop_name || 'Winder Enterprise'}
              </h1>
              <p className="text-[10px] text-gray-700">
                {shop.address}, {shop.city}, {shop.state} - {shop.pin_code}
              </p>
              <p className="text-[10px] text-gray-700">
                {shop.phone ? `Phone: ${shop.phone} | ` : ''}Email: {shop.email}
              </p>
            </div>
          </div>

          {/* Invoice & Customer Meta */}
          <table className="w-full border-collapse border border-gray-300 mb-3 text-[10.5px]">
            <tbody>
              <tr>
                <td className="w-1/2 border border-gray-300 p-2.5 align-top space-y-0.5">
                  <p className="font-bold uppercase text-[10px] text-gray-600 mb-1">Billed To / Ship To:</p>
                  <p className="font-bold text-xs text-black">{order.customer_name}</p>
                  <p>{order.address}</p>
                  <p>
                    {order.city}, {order.state} — {order.pin_code}
                  </p>
                  <p>Phone: {order.phone}</p>
                  {order.customer_gstin && (
                    <p className="font-mono font-bold mt-1">Buyer GSTIN: {order.customer_gstin}</p>
                  )}
                </td>
                <td className="w-1/2 border border-gray-300 p-2.5 align-top">
                  <table className="w-full text-[10.5px]">
                    <tbody>
                      <tr>
                        <td className="font-semibold py-0.5 text-gray-600">Invoice No:</td>
                        <td className="font-mono font-bold text-right py-0.5">{invoiceNo}</td>
                      </tr>
                      <tr>
                        <td className="font-semibold py-0.5 text-gray-600">Invoice Date:</td>
                        <td className="text-right py-0.5">{invoiceDate}</td>
                      </tr>
                      <tr>
                        <td className="font-semibold py-0.5 text-gray-600">Place of Supply:</td>
                        <td className="text-right py-0.5">{placeOfSupply}</td>
                      </tr>
                      <tr>
                        <td className="font-semibold py-0.5 text-gray-600">Supply Type:</td>
                        <td className="text-right py-0.5">
                          {isInterstate ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
                        </td>
                      </tr>
                      <tr>
                        <td className="font-semibold py-0.5 text-gray-600">Payment Mode:</td>
                        <td className="text-right py-0.5">Cash on Delivery (COD)</td>
                      </tr>
                      <tr>
                        <td className="font-semibold py-0.5 text-gray-600">Order Source:</td>
                        <td className="text-right py-0.5 uppercase">{order.order_source || 'online'}</td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Items Table */}
          <table className="w-full border-collapse border border-gray-300 mb-3 text-[10px]">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-400 font-bold text-gray-800">
                <th className="border border-gray-300 px-1.5 py-1.5 text-center w-8">S.No</th>
                <th className="border border-gray-300 px-2 py-1.5 text-left">Description of Goods</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-center w-16">HSN</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-center w-10">Qty</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-center w-10">Unit</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-right w-20">Rate (₹)</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-right w-20">Taxable (₹)</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-center w-12">GST %</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-right w-20">Tax (₹)</th>
                <th className="border border-gray-300 px-1.5 py-1.5 text-right w-24">Total (₹)</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const lineTax = round2(item.cgst_amount + item.sgst_amount + item.igst_amount)
                const effectiveRate = item.quantity > 0 ? round2(item.taxable_value / item.quantity) : item.price
                return (
                  <tr key={idx} className="border-b border-gray-200">
                    <td className="border border-gray-300 px-1.5 py-1.5 text-center">{idx + 1}</td>
                    <td className="border border-gray-300 px-2 py-1.5 font-medium">{item.name}</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-center font-mono">{item.hsn_code}</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-center">{item.quantity}</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-center">{item.unit}</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-right">{fmt2(effectiveRate)}</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-right">{fmt2(item.taxable_value)}</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-center">{item.gst_rate}%</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-right">{fmt2(lineTax)}</td>
                    <td className="border border-gray-300 px-1.5 py-1.5 text-right font-semibold">
                      {fmt2(item.line_total)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {/* Tax Breakdown + Totals */}
          <div className="flex justify-between gap-4 mb-3">
            <div className="w-[55%] border border-gray-300 p-2.5 text-[10px]">
              <p className="font-bold uppercase text-gray-700 mb-1">Amount Chargeable (in words)</p>
              <p className="font-semibold italic text-black text-[11px]">
                {numToWordsINR(grandTotal)}
              </p>
              <p className="text-[9.5px] text-gray-500 mt-2">
                {order.tax_inclusive ? 'Prices are inclusive of applicable GST.' : 'GST charged extra as applicable.'}
              </p>
            </div>

            <div className="w-[45%] border border-gray-300 p-2.5">
              <table className="w-full text-[10.5px]">
                <tbody>
                  <tr>
                    <td className="py-0.5 text-gray-700">Taxable Amount</td>
                    <td className="py-0.5 text-right font-medium">₹ {fmt2(taxableTotal)}</td>
                  </tr>
                  {isInterstate ? (
                    <tr>
                      <td className="py-0.5 text-gray-700">IGST Output</td>
                      <td className="py-0.5 text-right font-medium">₹ {fmt2(igstTotal)}</td>
                    </tr>
                  ) : (
                    <>
                      <tr>
                        <td className="py-0.5 text-gray-700">CGST Output</td>
                        <td className="py-0.5 text-right font-medium">₹ {fmt2(cgstTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 text-gray-700">SGST Output</td>
                        <td className="py-0.5 text-right font-medium">₹ {fmt2(sgstTotal)}</td>
                      </tr>
                    </>
                  )}
                  {roundOff !== 0 && (
                    <tr>
                      <td className="py-0.5 text-gray-700">Round Off</td>
                      <td className="py-0.5 text-right font-medium">
                        {roundOff > 0 ? '+' : ''}₹ {fmt2(roundOff)}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t-2 border-b-2 border-black font-extrabold text-sm">
                    <td className="py-1.5">Grand Total</td>
                    <td className="py-1.5 text-right">₹ {fmt2(grandTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Bank Details, QR & Terms */}
          <div className="border border-gray-300 p-3 mb-6 flex justify-between gap-4">
            <div className="w-2/3 space-y-2 text-[10px]">
              {(shop.bank_name || shop.upi_id) && (
                <div>
                  <p className="font-bold uppercase text-gray-700">Bank & UPI Payment Details</p>
                  {shop.bank_name && (
                    <p>
                      Bank: {shop.bank_name} | A/C: {shop.account_number || '—'} | IFSC: {shop.ifsc_code || '—'}
                      {shop.branch_name ? ` | Branch: ${shop.branch_name}` : ''}
                    </p>
                  )}
                  {shop.upi_id && <p className="font-mono">UPI ID: {shop.upi_id}</p>}
                </div>
              )}

              <div>
                <p className="font-bold uppercase text-gray-700">Terms & Conditions</p>
                <ol className="list-decimal ml-4 space-y-0.5 text-gray-700 text-[9.5px]">
                  <li>Goods once sold will be replaced/returned only as per store return policy.</li>
                  <li>Verify product condition and invoice details at the time of delivery.</li>
                  <li>Subject to {shop.city || 'Jangipur'} Jurisdiction. E. & O.E.</li>
                </ol>
              </div>
            </div>

            {shop.qr_code_url && (
              <div className="w-1/3 flex flex-col items-end justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shop.qr_code_url}
                  alt="UPI QR"
                  className="h-24 w-24 object-contain border border-gray-200 p-1"
                />
                <span className="text-[9px] text-gray-500 mt-1">Scan to Pay via UPI</span>
              </div>
            )}
          </div>

          {/* 4-Column Signature Footer */}
          <table className="w-full text-[10px] mt-8 pt-6">
            <tbody>
              <tr>
                <td className="w-1/4 align-bottom text-left font-semibold">Receiver&apos;s Signature</td>
                <td className="w-1/4 align-bottom text-center font-semibold">Prepared By</td>
                <td className="w-1/4 align-bottom text-center font-semibold">Checked By</td>
                <td className="w-1/4 align-bottom text-right">
                  <p className="font-bold mb-10">for {shop.shop_name || 'Winder Enterprise'}</p>
                  <p className="font-semibold">Authorised Signatory</p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
