'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, X, Loader2, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { INDIAN_STATES, validateGstin } from '@/lib/gst-engine'
import type { Product } from '@/types/supabase'

interface LineItem {
  product_id: string
  quantity: number
  price: number
}

export function ManualOrderModal({ products }: { products: Product[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('Jangipur Showroom Counter')
  const [city, setCity] = useState('Jangipur')
  const [pinCode, setPinCode] = useState('742225')
  const [state, setState] = useState('West Bengal')
  const [customerGstin, setCustomerGstin] = useState('')

  const inStockProducts = products.filter((p) => p.stock > 0)
  const [items, setItems] = useState<LineItem[]>(() =>
    inStockProducts[0]
      ? [{ product_id: inStockProducts[0].id, quantity: 1, price: Number(inStockProducts[0].price) }]
      : []
  )

  function updateItem(idx: number, patch: Partial<LineItem>) {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item
        const updated = { ...item, ...patch }
        if (patch.product_id) {
          const prod = products.find((p) => p.id === patch.product_id)
          if (prod) updated.price = Number(prod.price)
        }
        return updated
      })
    )
  }

  function addItem() {
    const first = inStockProducts[0]
    if (!first) return
    setItems((prev) => [...prev, { product_id: first.id, quantity: 1, price: Number(first.price) }])
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanGstin = customerGstin.trim().toUpperCase()
    if (cleanGstin && !validateGstin(cleanGstin)) {
      toast.error('Invalid 15-character GSTIN')
      return
    }
    if (items.length === 0) {
      toast.error('Add at least one in-stock product')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName,
          phone,
          address,
          city,
          pin_code: pinCode,
          state,
          customer_gstin: cleanGstin || null,
          items,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to create counter order')

      toast.success(`Invoice ${json.data?.invoice_no || ''} generated!`)
      setOpen(false)
      setCustomerName('')
      setPhone('')
      setCustomerGstin('')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create order')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm" className="rounded-xl font-bold text-xs">
        <Plus className="h-3.5 w-3.5 mr-1.5" /> Counter / Phone Order
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-primary" />
                <h2 className="font-bold text-base text-foreground">Create Walk-In / Phone GST Bill</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Customer Name *</Label>
                  <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>Mobile Number (10 digits) *</Label>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Address *</Label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>City *</Label>
                  <Input value={city} onChange={(e) => setCity(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>PIN Code *</Label>
                  <Input
                    inputMode="numeric"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>State</Label>
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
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
                  <Label>Customer GSTIN (Optional B2B)</Label>
                  <Input
                    value={customerGstin}
                    onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                    maxLength={15}
                    className="uppercase font-mono"
                    placeholder="15-char GSTIN"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-border/40 pt-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Items ({items.length})
                  </Label>
                  <Button type="button" size="sm" variant="outline" onClick={addItem} className="h-7 text-xs">
                    <Plus className="h-3 w-3 mr-1" /> Add Item
                  </Button>
                </div>

                {items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-6">
                      <select
                        value={item.product_id}
                        onChange={(e) => updateItem(idx, { product_id: e.target.value })}
                        className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        {inStockProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.stock} left)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        min={1}
                        className="h-9 text-xs"
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, { quantity: parseInt(e.target.value || '1', 10) || 1 })}
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        min={1}
                        className="h-9 text-xs"
                        value={item.price}
                        onChange={(e) => updateItem(idx, { price: parseFloat(e.target.value || '0') || 0 })}
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={items.length === 1}
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-8 w-8 text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border/40">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving || inStockProducts.length === 0}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Generate GST Invoice
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
