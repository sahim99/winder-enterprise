import { Resend } from 'resend'
import type { Order } from '@/types/supabase'

interface OrderItem {
  name: string
  quantity: number
  price: number
}

export async function sendNewOrderEmail(order: Order): Promise<void> {
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL) return

  const resend = new Resend(process.env.RESEND_API_KEY)
  const fromAddress = process.env.RESEND_FROM_EMAIL || 'Winder Enterprise <onboarding@resend.dev>'
  const invoiceRef = order.invoice_no || `#${order.id.slice(0, 8).toUpperCase()}`

  const itemsList = (order.items as unknown as OrderItem[])
    .map((item) => `${item.name} x${item.quantity} — ₹${(item.price * item.quantity).toLocaleString('en-IN')}`)
    .join('\n')

  await resend.emails.send({
    from: fromAddress,
    to: process.env.ADMIN_EMAIL,
    subject: `New Order ${invoiceRef} — ₹${Number(order.total).toLocaleString('en-IN')} — Winder Enterprise`,
    text: `
New order received!

Invoice No: ${invoiceRef}
Customer: ${order.customer_name}
Phone: ${order.phone}
${order.customer_gstin ? `Customer GSTIN: ${order.customer_gstin}\n` : ''}Address: ${order.address}, ${order.city}, ${order.state} — ${order.pin_code}

Items:
${itemsList}

Taxable Value: ₹${Number(order.taxable_total || 0).toFixed(2)}
CGST: ₹${Number(order.cgst_total || 0).toFixed(2)} | SGST: ₹${Number(order.sgst_total || 0).toFixed(2)} | IGST: ₹${Number(order.igst_total || 0).toFixed(2)}
Grand Total: ₹${Number(order.total).toLocaleString('en-IN')}

View in admin: ${process.env.NEXT_PUBLIC_SITE_URL || ''}/admin/orders
Print Invoice: ${process.env.NEXT_PUBLIC_SITE_URL || ''}/admin/billing/invoice/${order.id}

Winder Enterprise Admin Panel
    `.trim(),
  })
}
