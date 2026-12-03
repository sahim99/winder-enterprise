import Link from 'next/link'

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Privacy Policy</h1>
      <p className="text-sm text-muted-foreground leading-relaxed">
        Winder Enterprise collects your name, mobile number, delivery address, and optional GSTIN solely to process
        orders, issue GST-compliant tax invoices, and coordinate delivery across West Bengal and India.
      </p>
      <p className="text-sm text-muted-foreground leading-relaxed">
        We never sell or rent your personal data to third parties. Order records and tax invoices are retained securely
        in compliance with Indian GST accounting requirements.
      </p>
      <Link href="/account/support" className="inline-block text-sm font-semibold text-primary hover:underline">
        Contact Customer Support →
      </Link>
    </div>
  )
}
