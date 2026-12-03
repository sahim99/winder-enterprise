import Link from 'next/link'

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Terms of Service</h1>
      <p className="text-sm text-muted-foreground leading-relaxed">
        All furniture and home appliance orders placed with Winder Enterprise are subject to stock availability and
        delivery confirmation call. Cash on Delivery (COD) orders require verification before dispatch.
      </p>
      <p className="text-sm text-muted-foreground leading-relaxed">
        Tax invoices are generated with applicable GST (CGST/SGST or IGST) based on the delivery state. Subject to
        Jangipur, Murshidabad jurisdiction.
      </p>
      <Link href="/products" className="inline-block text-sm font-semibold text-primary hover:underline">
        Browse Catalog →
      </Link>
    </div>
  )
}
