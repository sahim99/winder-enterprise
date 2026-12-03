'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Save, Loader2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { INDIAN_STATES, validateGstin } from '@/lib/gst-engine'
import type { ShopGstSettings } from '@/types/supabase'

export function GstSettingsTab({ settings }: { settings: ShopGstSettings }) {
  const router = useRouter()
  const [form, setForm] = useState({
    shop_name: settings.shop_name || 'Winder Enterprise',
    legal_name: settings.legal_name || 'Winder Enterprise',
    gstin: settings.gstin || '',
    pan: settings.pan || '',
    state: settings.state || 'West Bengal',
    address: settings.address || '',
    city: settings.city || 'Jangipur',
    pin_code: settings.pin_code || '742225',
    phone: settings.phone || '',
    whatsapp_number: settings.whatsapp_number || '',
    email: settings.email || 'winderenterprise.admin@gmail.com',
    bank_name: settings.bank_name || '',
    account_number: settings.account_number || '',
    ifsc_code: settings.ifsc_code || '',
    branch_name: settings.branch_name || '',
    upi_id: settings.upi_id || '',
    qr_code_url: settings.qr_code_url || '',
    invoice_prefix: settings.invoice_prefix || 'WE-',
    tax_inclusive: settings.tax_inclusive ?? true,
    opening_igst_itc: Number(settings.opening_igst_itc || 0),
    opening_cgst_itc: Number(settings.opening_cgst_itc || 0),
    opening_sgst_itc: Number(settings.opening_sgst_itc || 0),
  })
  const [saving, setSaving] = useState(false)
  const [uploadingQr, setUploadingQr] = useState(false)

  function update<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: val }))
  }

  async function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingQr(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'QR upload failed')
      update('qr_code_url', json.url)
      toast.success('UPI QR uploaded')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploadingQr(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanGstin = form.gstin.trim().toUpperCase()
    if (cleanGstin && !validateGstin(cleanGstin)) {
      toast.error('Please enter a valid 15-character Shop GSTIN (or leave blank)')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/admin/gst/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, gstin: cleanGstin }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save settings')
      toast.success('Shop GST & Invoice settings saved')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="glass-card p-4 sm:p-6 space-y-5">
        <div className="pb-3 border-b border-border/40">
          <h3 className="font-bold text-base text-foreground">Business &amp; GSTIN Profile</h3>
          <p className="text-xs text-muted-foreground">
            Printed on every Tax Invoice, Order Confirmation, and CA GST Report.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label>Display Shop Name</Label>
            <Input value={form.shop_name} onChange={(e) => update('shop_name', e.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label>Legal / Registered Name</Label>
            <Input value={form.legal_name} onChange={(e) => update('legal_name', e.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label>Shop GSTIN (15 chars)</Label>
            <Input
              value={form.gstin}
              onChange={(e) => update('gstin', e.target.value.toUpperCase())}
              placeholder="e.g. 19ABCDE1234F1Z5"
              maxLength={15}
              className="uppercase font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label>PAN</Label>
            <Input
              value={form.pan}
              onChange={(e) => update('pan', e.target.value.toUpperCase())}
              maxLength={10}
              className="uppercase font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label>Home State (Place of Origin)</Label>
            <select
              value={form.state}
              onChange={(e) => update('state', e.target.value)}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {INDIAN_STATES.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Invoice Prefix</Label>
            <Input
              value={form.invoice_prefix}
              onChange={(e) => update('invoice_prefix', e.target.value)}
              placeholder="WE-"
              maxLength={8}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Shop Address</Label>
            <Input value={form.address} onChange={(e) => update('address', e.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label>City &amp; PIN</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input value={form.city} onChange={(e) => update('city', e.target.value)} placeholder="City" required />
              <Input value={form.pin_code} onChange={(e) => update('pin_code', e.target.value)} placeholder="PIN" required />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Shop Phone</Label>
            <Input value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="+91 98..." />
          </div>
          <div className="space-y-1">
            <Label>WhatsApp Number</Label>
            <Input
              value={form.whatsapp_number}
              onChange={(e) => update('whatsapp_number', e.target.value)}
              placeholder="10-digit WhatsApp"
            />
          </div>
          <div className="space-y-1">
            <Label>Business Email</Label>
            <Input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} required />
          </div>
        </div>

        <div className="pt-2 border-t border-border/40">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.tax_inclusive}
              onChange={(e) => update('tax_inclusive', e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border text-primary"
            />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Catalog Prices are GST-Inclusive (Recommended for Retail)
              </p>
              <p className="text-xs text-muted-foreground">
                When checked, a ₹33,000 item stays ₹33,000 total at checkout and GST is back-calculated inside it. Uncheck to add GST on top of catalog price.
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Bank, UPI & Opening ITC */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-4 sm:p-6 space-y-4">
          <h3 className="font-bold text-base text-foreground border-b border-border/40 pb-2">
            Bank &amp; UPI Details (Printed on Invoice)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Bank Name</Label>
              <Input value={form.bank_name} onChange={(e) => update('bank_name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Account Number</Label>
              <Input value={form.account_number} onChange={(e) => update('account_number', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>IFSC Code</Label>
              <Input
                value={form.ifsc_code}
                onChange={(e) => update('ifsc_code', e.target.value.toUpperCase())}
                className="uppercase font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label>Branch</Label>
              <Input value={form.branch_name} onChange={(e) => update('branch_name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>UPI ID</Label>
              <Input value={form.upi_id} onChange={(e) => update('upi_id', e.target.value)} placeholder="shop@upi" />
            </div>
            <div className="space-y-1">
              <Label>UPI QR Image</Label>
              <label className="h-10 rounded-md border border-dashed border-border flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer hover:bg-muted/40">
                {uploadingQr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {form.qr_code_url ? 'QR Uploaded ✓' : 'Upload QR Code'}
                <input type="file" accept="image/*" className="hidden" onChange={handleQrUpload} />
              </label>
            </div>
          </div>
        </div>

        <div className="glass-card p-4 sm:p-6 space-y-4">
          <div className="border-b border-border/40 pb-2">
            <h3 className="font-bold text-base text-foreground">Opening ITC Balance (Carry-Forward)</h3>
            <p className="text-xs text-muted-foreground">
              Enter unused Input Tax Credit from your previous GST filing (GSTR-3B) so Rule 88A set-off includes it.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Opening IGST (₹)</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={form.opening_igst_itc}
                onChange={(e) => update('opening_igst_itc', parseFloat(e.target.value || '0') || 0)}
              />
            </div>
            <div className="space-y-1">
              <Label>Opening CGST (₹)</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={form.opening_cgst_itc}
                onChange={(e) => update('opening_cgst_itc', parseFloat(e.target.value || '0') || 0)}
              />
            </div>
            <div className="space-y-1">
              <Label>Opening SGST (₹)</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={form.opening_sgst_itc}
                onChange={(e) => update('opening_sgst_itc', parseFloat(e.target.value || '0') || 0)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={saving} className="rounded-xl font-bold">
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Save GST Settings
        </Button>
      </div>
    </form>
  )
}
