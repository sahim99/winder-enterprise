'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Upload, Loader2, ExternalLink, FileCheck2, Ban } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  GST_SLABS,
  INDIAN_STATES,
  calculateGstLineItem,
  getStateFromGstin,
  validateGstin,
} from '@/lib/gst-engine'
import type { Product, StockPurchase } from '@/types/supabase'

interface StockPurchasesTabProps {
  products: Product[]
  purchases: StockPurchase[]
  shopState: string
}

interface PurchaseLineDraft {
  product_id: string
  quantity: number
  unit_cost: number
  gst_rate: number
  hsn_code: string
}

function fmt(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function StockPurchasesTab({ products, purchases, shopState }: StockPurchasesTabProps) {
  const router = useRouter()
  const [supplierName, setSupplierName] = useState('')
  const [supplierGstin, setSupplierGstin] = useState('')
  const [supplierState, setSupplierState] = useState(shopState || 'West Bengal')
  const [invoiceNo, setInvoiceNo] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [billUrl, setBillUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [uploadingBill, setUploadingBill] = useState(false)
  const [saving, setSaving] = useState(false)
  const [voidingId, setVoidingId] = useState<string | null>(null)

  const [lines, setLines] = useState<PurchaseLineDraft[]>([
    {
      product_id: products[0]?.id || '',
      quantity: 1,
      unit_cost: products[0]?.cost_price ?? 0,
      gst_rate: products[0]?.gst_rate ?? 18,
      hsn_code: products[0]?.hsn_code || '9403',
    },
  ])

  const cleanGstin = supplierGstin.trim().toUpperCase()
  const isValidGstin = cleanGstin.length === 0 ? false : validateGstin(cleanGstin)
  const isInterstate = supplierState.trim().toLowerCase() !== shopState.trim().toLowerCase()

  function handleGstinChange(val: string) {
    const upper = val.toUpperCase()
    setSupplierGstin(upper)
    if (validateGstin(upper)) {
      const detected = getStateFromGstin(upper)
      if (detected) setSupplierState(detected.name)
    }
  }

  function updateLine(index: number, patch: Partial<PurchaseLineDraft>) {
    setLines((prev) =>
      prev.map((line, i) => {
        if (i !== index) return line
        const updated = { ...line, ...patch }
        if (patch.product_id) {
          const prod = products.find((p) => p.id === patch.product_id)
          if (prod) {
            updated.hsn_code = prod.hsn_code || '9403'
            updated.gst_rate = prod.gst_rate ?? 18
            if (prod.cost_price) updated.unit_cost = Number(prod.cost_price)
          }
        }
        return updated
      })
    )
  }

  function addLine() {
    const first = products[0]
    setLines((prev) => [
      ...prev,
      {
        product_id: first?.id || '',
        quantity: 1,
        unit_cost: first?.cost_price ?? 0,
        gst_rate: first?.gst_rate ?? 18,
        hsn_code: first?.hsn_code || '9403',
      },
    ])
  }

  function removeLine(index: number) {
    if (lines.length === 1) return
    setLines((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleBillUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingBill(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Upload failed')
      setBillUrl(json.url)
      toast.success('Supplier bill attached')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bill upload failed')
    } finally {
      setUploadingBill(false)
    }
  }

  function handleCsvImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '')
      const rows = text
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter(Boolean)
      if (rows.length < 2) {
        toast.error('CSV must have header + at least 1 row')
        return
      }
      const imported: PurchaseLineDraft[] = []
      for (const row of rows.slice(1)) {
        const [slugOrId, qtyStr, costStr, rateStr, hsnStr] = row.split(',').map((c) => c.trim())
        const matched = products.find(
          (p) => p.id === slugOrId || p.slug === slugOrId || p.name.toLowerCase() === slugOrId.toLowerCase()
        )
        if (!matched) continue
        imported.push({
          product_id: matched.id,
          quantity: Math.max(1, parseInt(qtyStr || '1', 10) || 1),
          unit_cost: Math.max(1, parseFloat(costStr || '0') || Number(matched.cost_price || 0)),
          gst_rate: parseFloat(rateStr || '') || matched.gst_rate || 18,
          hsn_code: hsnStr || matched.hsn_code || '9403',
        })
      }
      if (imported.length === 0) {
        toast.error('No matching products found in CSV (match by product slug, ID, or exact name)')
        return
      }
      setLines(imported)
      toast.success(`Imported ${imported.length} line item(s) from CSV`)
    }
    reader.readAsText(file)
  }

  const previewTotals = lines.reduce(
    (acc, line) => {
      const calc = calculateGstLineItem({
        unitPrice: line.unit_cost,
        quantity: line.quantity,
        gstRate: line.gst_rate,
        isInterstate,
        taxInclusive: false,
      })
      return {
        taxable: acc.taxable + calc.taxableValue,
        tax: acc.tax + calc.totalTax,
        total: acc.total + calc.lineTotal,
      }
    },
    { taxable: 0, tax: 0, total: 0 }
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!supplierName.trim() || !invoiceNo.trim()) {
      toast.error('Supplier name and invoice number are required')
      return
    }
    if (cleanGstin && !isValidGstin) {
      toast.error('Supplier GSTIN must be 15 valid characters (or leave blank for unregistered)')
      return
    }
    if (lines.some((l) => !l.product_id || l.quantity <= 0 || l.unit_cost <= 0)) {
      toast.error('Each line item needs a product, quantity > 0, and purchase rate > 0')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/admin/gst/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_name: supplierName,
          supplier_gstin: cleanGstin,
          supplier_state: supplierState,
          purchase_invoice_no: invoiceNo,
          purchase_date: purchaseDate,
          bill_url: billUrl || null,
          notes: notes || null,
          items: lines,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save stock import')

      toast.success('Stock imported & Input ITC recorded!')
      setSupplierName('')
      setSupplierGstin('')
      setInvoiceNo('')
      setBillUrl('')
      setNotes('')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleVoidPurchase(id: string) {
    if (!confirm('Void this purchase bill and revert the added product stock?')) return
    setVoidingId(id)
    try {
      const res = await fetch(`/api/admin/gst/purchases/${id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Void failed')
      toast.success('Purchase voided and stock reverted')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to void')
    } finally {
      setVoidingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Record Purchase Form */}
      <form onSubmit={handleSubmit} className="glass-card p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/40">
          <div>
            <h3 className="font-bold text-base text-foreground">Record Stock Import / Supplier Bill</h3>
            <p className="text-xs text-muted-foreground">
              Automatically increments warehouse stock and credits Input GST (ITC) if Supplier GSTIN is provided.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-border/60 bg-background hover:bg-muted cursor-pointer shrink-0">
            <Upload className="h-3.5 w-3.5" /> Import Items CSV
            <input type="file" accept=".csv" className="hidden" onChange={handleCsvImport} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label>Supplier Name *</Label>
            <Input
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="e.g. Bengal Timber Co."
              required
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label>Supplier GSTIN (For ITC)</Label>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isValidGstin
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {isValidGstin ? 'ITC Eligible' : cleanGstin ? 'Invalid GSTIN' : 'Unregistered (No ITC)'}
              </span>
            </div>
            <Input
              value={supplierGstin}
              onChange={(e) => handleGstinChange(e.target.value)}
              placeholder="15-char GSTIN or leave blank"
              maxLength={15}
              className="uppercase font-mono"
            />
          </div>

          <div className="space-y-1">
            <Label>Supplier State</Label>
            <select
              value={supplierState}
              onChange={(e) => setSupplierState(e.target.value)}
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
            <Label>Supplier Invoice No *</Label>
            <Input
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              placeholder="e.g. SUP-2026-104"
              required
            />
          </div>

          <div className="space-y-1">
            <Label>Purchase Date *</Label>
            <Input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1">
            <Label>Attach Bill Photo (Optional)</Label>
            <div className="flex items-center gap-2">
              <label className="flex-1 h-10 rounded-md border border-dashed border-border flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer hover:bg-muted/40">
                {uploadingBill ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {billUrl ? 'Bill Attached ✓' : 'Upload Bill Image'}
                <input type="file" accept="image/*" className="hidden" onChange={handleBillUpload} />
              </label>
              {billUrl && (
                <a href={billUrl} target="_blank" rel="noopener noreferrer" className="text-primary p-2">
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Line Items */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs uppercase tracking-wider font-bold text-muted-foreground">
              Imported Products (Excl. GST Cost)
            </Label>
            <Button type="button" size="sm" variant="outline" onClick={addLine} className="h-8 text-xs">
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Item
            </Button>
          </div>

          <div className="space-y-2.5">
            {lines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-muted/20 border border-border/50 items-end"
              >
                <div className="sm:col-span-4 space-y-1">
                  <Label className="text-[11px]">Product</Label>
                  <select
                    value={line.product_id}
                    onChange={(e) => updateLine(idx, { product_id: e.target.value })}
                    className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stock: {p.stock})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <Label className="text-[11px]">HSN</Label>
                  <Input
                    className="h-9 text-xs font-mono"
                    value={line.hsn_code}
                    onChange={(e) => updateLine(idx, { hsn_code: e.target.value })}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <Label className="text-[11px]">Qty</Label>
                  <Input
                    type="number"
                    min={1}
                    className="h-9 text-xs"
                    value={line.quantity}
                    onChange={(e) => updateLine(idx, { quantity: parseInt(e.target.value || '1', 10) || 1 })}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <Label className="text-[11px]">Purchase Rate (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="h-9 text-xs"
                    value={line.unit_cost}
                    onChange={(e) => updateLine(idx, { unit_cost: parseFloat(e.target.value || '0') || 0 })}
                  />
                </div>

                <div className="sm:col-span-1 space-y-1">
                  <Label className="text-[11px]">GST %</Label>
                  <select
                    value={line.gst_rate}
                    onChange={(e) => updateLine(idx, { gst_rate: parseFloat(e.target.value) })}
                    className="w-full h-9 rounded-md border border-input bg-background px-1.5 text-xs"
                  >
                    {GST_SLABS.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeLine(idx)}
                    disabled={lines.length === 1}
                    className="h-9 w-9 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            CSV format tip: header + rows of <code>product_slug_or_name,quantity,unit_cost,gst_rate,hsn_code</code>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-border/40">
          <div className="text-xs space-y-0.5">
            <p className="text-muted-foreground">
              Taxable: <strong className="text-foreground">{fmt(previewTotals.taxable)}</strong> ·{' '}
              {isInterstate ? 'IGST' : 'CGST+SGST'}:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">{fmt(previewTotals.tax)}</strong>
            </p>
            <p className="text-sm font-bold text-foreground">
              Bill Total: {fmt(previewTotals.total)}
            </p>
          </div>

          <Button type="submit" disabled={saving} className="rounded-xl font-bold">
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileCheck2 className="h-4 w-4 mr-2" />}
            Save Import &amp; Add Stock
          </Button>
        </div>
      </form>

      {/* Purchases Register */}
      <div className="glass-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-border/40 bg-muted/20">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            Stock Purchase &amp; Input ITC History ({purchases.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-muted/30 border-b border-border/40">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Date</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Supplier &amp; GSTIN</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Bill No</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Taxable</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Input GST</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Grand Total</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">ITC / Status</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    No stock purchases recorded for this period yet.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => {
                  const tax = Number(p.cgst_total || 0) + Number(p.sgst_total || 0) + Number(p.igst_total || 0)
                  const isVoid = p.status === 'void'
                  return (
                    <tr key={p.id} className={isVoid ? 'opacity-50' : 'hover:bg-muted/20'}>
                      <td className="px-4 py-3 whitespace-nowrap">{p.purchase_date}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">{p.supplier_name}</p>
                        <p className="text-[11px] font-mono text-muted-foreground">
                          {p.supplier_gstin || 'Unregistered'}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {p.purchase_invoice_no}
                        {p.bill_url && (
                          <a
                            href={p.bill_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-2 text-primary text-[11px] hover:underline"
                          >
                            [Bill]
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">{fmt(Number(p.taxable_total || 0))}</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                        {fmt(tax)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold">{fmt(Number(p.grand_total || 0))}</td>
                      <td className="px-4 py-3">
                        {isVoid ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/15 text-red-600">
                            VOID
                          </span>
                        ) : p.itc_eligible ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600">
                            ITC Eligible
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600">
                            No GSTIN
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isVoid && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={voidingId === p.id}
                            onClick={() => handleVoidPurchase(p.id)}
                            className="text-xs text-destructive hover:text-destructive h-7 px-2"
                          >
                            <Ban className="h-3.5 w-3.5 mr-1" /> Void
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
