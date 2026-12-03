'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  FileText,
  Sparkles,
  Loader2,
  Upload,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'

interface CategoryOption {
  id: string
  name: string
  slug?: string
}

export interface ReviewCatalogItem {
  localId: string
  selected: boolean
  name: string
  description: string
  category_id: string
  price: string
  stock: string
  hsn_code: string
  gst_rate: number
  is_published: boolean
  imagePreview: string
  imageFile: File | null
  uploadedUrl: string
  pageNumber: number
}

function generateSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

async function extractPdfPagesInBrowser(pdfFile: File): Promise<{
  pagesPayload: Array<{ pageNumber: number; imageDataUrl: string; text: string }>
  pageCanvases: Map<number, HTMLCanvasElement>
  pageImages: Map<number, string>
}> {
  const pagesPayload: Array<{ pageNumber: number; imageDataUrl: string; text: string }> = []
  const pageCanvases = new Map<number, HTMLCanvasElement>()
  const pageImages = new Map<number, string>()

  try {
    const pdfjsUrl = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs'
    const workerUrl = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs'
    const pdfjs = await import(/* webpackIgnore: true */ pdfjsUrl)
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

    const arrayBuffer = await pdfFile.arrayBuffer()
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise
    const maxPages = Math.min(pdf.numPages, 12)

    for (let p = 1; p <= maxPages; p++) {
      const page = await pdf.getPage(p)
      const viewport = page.getViewport({ scale: 1.4 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      const ctx = canvas.getContext('2d')
      if (!ctx) continue
      await page.render({ canvasContext: ctx, viewport }).promise

      const textContent = await page.getTextContent()
      const text = textContent.items
        .map((it: any) => ('str' in it ? it.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()

      const dataUrl = canvas.toDataURL('image/jpeg', 0.76)
      pageCanvases.set(p, canvas)
      pageImages.set(p, dataUrl)
      pagesPayload.push({ pageNumber: p, imageDataUrl: dataUrl, text })
    }
  } catch (err) {
    console.warn('Browser PDF extraction fallback:', err)
  }

  return { pagesPayload, pageCanvases, pageImages }
}

async function cropItemsFromCanvases(
  pageCanvases: Map<number, HTMLCanvasElement>,
  rawItems: Array<{ page_number?: number; image_box?: [number, number, number, number] | null }>
): Promise<Map<number, { preview: string; file: File }>> {
  const itemCrops = new Map<number, { preview: string; file: File }>()

  for (let idx = 0; idx < rawItems.length; idx++) {
    const item = rawItems[idx]
    const pageNum = item.page_number || 1
    const sourceCanvas = pageCanvases.get(pageNum)
    if (!sourceCanvas) continue

    const box = item.image_box
    const cropCanvas = document.createElement('canvas')
    const ctx = cropCanvas.getContext('2d')
    if (!ctx) continue

    if (box && box.length === 4) {
      const [ymin, xmin, ymax, xmax] = box
      const sx = Math.max(0, Math.floor((xmin / 1000) * sourceCanvas.width))
      const sy = Math.max(0, Math.floor((ymin / 1000) * sourceCanvas.height))
      const sw = Math.max(60, Math.floor(((xmax - xmin) / 1000) * sourceCanvas.width))
      const sh = Math.max(60, Math.floor(((ymax - ymin) / 1000) * sourceCanvas.height))
      cropCanvas.width = sw
      cropCanvas.height = sh
      ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh)
    } else {
      cropCanvas.width = sourceCanvas.width
      cropCanvas.height = sourceCanvas.height
      ctx.drawImage(sourceCanvas, 0, 0)
    }

    const blob: Blob | null = await new Promise((resolve) =>
      cropCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
    )
    if (blob) {
      const file = new File([blob], `pdf-item-${idx + 1}.jpg`, { type: 'image/jpeg' })
      const preview = URL.createObjectURL(file)
      itemCrops.set(idx, { preview, file })
    }
  }

  return itemCrops
}

export function PdfCatalogUploader({ categories }: { categories: CategoryOption[] }) {
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisStatus, setAnalysisStatus] = useState('')
  const [warning, setWarning] = useState<string | null>(null)
  const [items, setItems] = useState<ReviewCatalogItem[]>([])
  const [pageThumbnails, setPageThumbnails] = useState<Map<number, string>>(new Map())

  const [defaultQty, setDefaultQty] = useState('5')
  const [defaultPrice, setDefaultPrice] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveStep, setSaveStep] = useState('')
  const [saveProgress, setSaveProgress] = useState(0)
  const [savedNames, setSavedNames] = useState<string[]>([])

  async function handlePdfSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPdfFile(file)
    setWarning(null)
    setSavedNames([])
    setAnalyzing(true)
    setAnalysisStatus('Rendering PDF pages...')

    try {
      const { pagesPayload, pageCanvases, pageImages } = await extractPdfPagesInBrowser(file)
      setPageThumbnails(pageImages)

      const rawItems: any[] = []
      let batchWarning: string | null = null

      if (pagesPayload.length > 0) {
        const chunkSize = 3
        for (let i = 0; i < pagesPayload.length; i += chunkSize) {
          const chunk = pagesPayload.slice(i, i + chunkSize)
          const endPage = Math.min(i + chunkSize, pagesPayload.length)
          setAnalysisStatus(`Analyzing pages ${i + 1}-${endPage} of ${pagesPayload.length} with Groq AI...`)

          const res = await fetch('/api/admin/products/parse-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pages: chunk }),
          })
          const json = await res.json()
          if (!res.ok) throw new Error(json.error || 'Failed to parse PDF batch')
          if (json.warning) batchWarning = json.warning
          if (Array.isArray(json.items)) rawItems.push(...json.items)
        }
      } else {
        setAnalysisStatus('Uploading PDF for text analysis...')
        const fd = new FormData()
        fd.append('file', file)
        const res = await fetch('/api/admin/products/parse-pdf', {
          method: 'POST',
          body: fd,
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || 'Failed to parse PDF')
        if (json.warning) batchWarning = json.warning
        if (Array.isArray(json.items)) rawItems.push(...json.items)
      }

      if (batchWarning) setWarning(batchWarning)

      const itemCrops = await cropItemsFromCanvases(pageCanvases, rawItems)

      const mapped: ReviewCatalogItem[] = rawItems.map((item: any, idx: number) => {
        const crop = itemCrops.get(idx)
        return {
          localId: `${Date.now()}-${idx}`,
          selected: true,
          name: item.name || '',
          description: item.description || '',
          category_id: item.category_id || '',
          price: item.price ? String(item.price) : '',
          stock: item.stock !== null && item.stock !== undefined ? String(item.stock) : '',
          hsn_code: item.hsn_code || '9403',
          gst_rate: item.gst_rate ?? 18,
          is_published: true,
          imagePreview: crop?.preview || pageImages.get(item.page_number || 1) || '',
          imageFile: crop?.file || null,
          uploadedUrl: '',
          pageNumber: item.page_number || 1,
        }
      })

      if (mapped.length === 0) {
        // Provide a starter row with page 1 thumbnail so owner can still add items from the PDF
        const firstThumb = pageImages.get(1) || ''
        setItems([
          {
            localId: `${Date.now()}-0`,
            selected: true,
            name: '',
            description: '',
            category_id: categories[0]?.id || '',
            price: '',
            stock: '5',
            hsn_code: '9403',
            gst_rate: 18,
            is_published: true,
            imagePreview: firstThumb,
            imageFile: null,
            uploadedUrl: '',
            pageNumber: 1,
          },
        ])
        toast.info('No rows auto-detected — add items manually from the PDF preview below.')
      } else {
        setItems(mapped)
        toast.success(`Extracted ${mapped.length} item(s). Review missing prices/quantities before saving!`)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'PDF analysis failed')
    } finally {
      setAnalyzing(false)
      setAnalysisStatus('')
    }
  }

  function updateRow(localId: string, patch: Partial<ReviewCatalogItem>) {
    setItems((prev) => prev.map((it) => (it.localId === localId ? { ...it, ...patch } : it)))
  }

  function addBlankRow() {
    setItems((prev) => [
      ...prev,
      {
        localId: `${Date.now()}-${Math.random()}`,
        selected: true,
        name: '',
        description: '',
        category_id: categories[0]?.id || '',
        price: '',
        stock: defaultQty || '1',
        hsn_code: '9403',
        gst_rate: 18,
        is_published: true,
        imagePreview: pageThumbnails.get(1) || '',
        imageFile: null,
        uploadedUrl: '',
        pageNumber: 1,
      },
    ])
  }

  function applyDefaultsToMissing() {
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        stock: it.stock.trim() === '' && defaultQty ? defaultQty : it.stock,
        price: it.price.trim() === '' && defaultPrice ? defaultPrice : it.price,
      }))
    )
    toast.success('Applied default values to blank fields')
  }

  function handleRowImageReplace(localId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const preview = URL.createObjectURL(file)
    updateRow(localId, { imageFile: file, imagePreview: preview, uploadedUrl: '' })
  }

  async function handleSaveAll() {
    const selectedItems = items.filter((i) => i.selected)
    if (selectedItems.length === 0) {
      toast.error('Select at least one item to upload')
      return
    }

    for (const item of selectedItems) {
      if (!item.name.trim()) {
        toast.error('Every selected item must have a Product Name')
        return
      }
      if (!item.category_id) {
        toast.error(`Please select a Category for "${item.name}"`)
        return
      }
      if (!item.price || Number(item.price) <= 0) {
        toast.error(`Please enter a valid Price (> 0) for "${item.name}"`)
        return
      }
      if (item.stock === '' || Number(item.stock) < 0) {
        toast.error(`Please enter Stock / Quantity for "${item.name}"`)
        return
      }
    }

    setSaving(true)
    setSavedNames([])
    setSaveProgress(0)

    try {
      const created: string[] = []
      for (let i = 0; i < selectedItems.length; i++) {
        const item = selectedItems[i]
        let imageUrl = item.uploadedUrl

        if (!imageUrl && item.imageFile) {
          setSaveStep(`[${i + 1}/${selectedItems.length}] Uploading photo for ${item.name}...`)
          const fd = new FormData()
          fd.append('file', item.imageFile)
          const upRes = await fetch('/api/upload', { method: 'POST', body: fd })
          const upJson = await upRes.json()
          if (!upRes.ok) throw new Error(upJson.error || `Image upload failed for ${item.name}`)
          imageUrl = upJson.url
        }

        setSaveStep(`[${i + 1}/${selectedItems.length}] Saving ${item.name} to store...`)
        const slug = `${generateSlug(item.name) || 'item'}-${Math.floor(1000 + Math.random() * 9000)}`
        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: item.name.trim(),
            slug,
            description: item.description.trim(),
            price: Number(item.price),
            stock: parseInt(item.stock, 10) || 0,
            category_id: item.category_id,
            is_published: item.is_published,
            hsn_code: item.hsn_code.trim() || '9403',
            gst_rate: Number(item.gst_rate),
            images: imageUrl ? [imageUrl] : [],
          }),
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || `Failed to save ${item.name}`)

        created.push(item.name)
        setSavedNames([...created])
        setSaveProgress(Math.round(((i + 1) / selectedItems.length) * 100))
      }

      toast.success(`Saved ${created.length} products from PDF catalog to your store!`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save catalog items')
    } finally {
      setSaving(false)
      setSaveStep('')
    }
  }

  const missingCount = items.filter(
    (i) => i.selected && (!i.category_id || !i.price || Number(i.price) <= 0 || i.stock === '')
  ).length

  return (
    <div className="space-y-6">
      {/* Step 1: Upload PDF */}
      <div className="bg-card rounded-2xl border border-border/50 p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Smart PDF Catalog Uploader
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Upload any furniture or electronics PDF catalog. We analyze all items &amp; categories, crop photos, and let you fill missing price/quantity before saving.
            </p>
          </div>
          {pdfFile && (
            <span className="text-xs font-mono bg-muted px-3 py-1 rounded-full text-foreground">
              {pdfFile.name}
            </span>
          )}
        </div>

        <label className="flex flex-col items-center justify-center border-2 border-dashed border-border/80 rounded-2xl p-8 cursor-pointer hover:bg-muted/30 transition-colors">
          {analyzing ? (
            <>
              <Loader2 className="h-9 w-9 text-primary animate-spin mb-2" />
              <span className="text-sm font-bold text-foreground">
                {analysisStatus || 'Analyzing PDF Catalog & Cropping Photos...'}
              </span>
              <span className="text-xs text-muted-foreground mt-1">Detecting products, categories, prices &amp; HSN codes</span>
            </>
          ) : (
            <>
              <FileText className="h-9 w-9 text-primary mb-2" />
              <span className="text-sm font-bold text-foreground">Select PDF Catalog (.pdf)</span>
              <span className="text-xs text-muted-foreground mt-1">Supports brochures, price lists &amp; mixed-category catalogs up to 20MB</span>
            </>
          )}
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={handlePdfSelect}
            disabled={analyzing || saving}
          />
        </label>

        {warning && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{warning}</span>
          </div>
        )}
      </div>

      {/* Step 2: Review & Fill Missing Details Before Saving */}
      {items.length > 0 && (
        <div className="space-y-4">
          <div className="bg-card rounded-2xl border border-border/50 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Step 2: Review Extracted Items ({items.filter((i) => i.selected).length} selected)
              </h3>
              <p className="text-xs text-muted-foreground">
                {missingCount > 0
                  ? `${missingCount} item(s) need Price, Quantity, or Category before saving to DB.`
                  : 'All selected items look complete and ready to publish!'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="number"
                placeholder="Default Price ₹"
                value={defaultPrice}
                onChange={(e) => setDefaultPrice(e.target.value)}
                className="w-32 h-8 text-xs"
              />
              <Input
                type="number"
                placeholder="Default Qty"
                value={defaultQty}
                onChange={(e) => setDefaultQty(e.target.value)}
                className="w-24 h-8 text-xs"
              />
              <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={applyDefaultsToMissing}>
                Fill Blanks
              </Button>
              <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={addBlankRow}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Row
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {items.map((item) => {
              const needsPrice = item.selected && (!item.price || Number(item.price) <= 0)
              const needsQty = item.selected && item.stock === ''
              const needsCat = item.selected && !item.category_id

              return (
                <div
                  key={item.localId}
                  className={`bg-card rounded-2xl border p-4 transition-all ${
                    !item.selected
                      ? 'opacity-50 border-border/40'
                      : needsPrice || needsQty || needsCat
                      ? 'border-amber-500/60 shadow-xs'
                      : 'border-border/60'
                  }`}
                >
                  <div className="flex flex-col md:flex-row gap-4">
                    {/* Left: Checkbox + Photo */}
                    <div className="flex items-start gap-3 shrink-0">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) => updateRow(item.localId, { selected: e.target.checked })}
                        className="mt-2 h-4 w-4 rounded border-border text-primary"
                      />
                      <div className="space-y-1.5">
                        <div className="h-24 w-24 rounded-xl border border-border/60 bg-muted/30 overflow-hidden flex items-center justify-center">
                          {item.imagePreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.imagePreview}
                              alt={item.name || 'PDF preview'}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] text-muted-foreground">No Image</span>
                          )}
                        </div>
                        <label className="inline-flex items-center justify-center w-24 gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg bg-muted hover:bg-muted/80 cursor-pointer">
                          <ImagePlus className="h-3 w-3" /> Change Img
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleRowImageReplace(item.localId, e)}
                          />
                        </label>
                      </div>
                    </div>

                    {/* Right: Fields */}
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                      <div className="lg:col-span-2 space-y-1">
                        <Label className="text-[11px]">Product Name *</Label>
                        <Input
                          value={item.name}
                          onChange={(e) => updateRow(item.localId, { name: e.target.value })}
                          placeholder="Product name"
                          className="h-9 text-xs"
                        />
                      </div>

                      <div className="lg:col-span-2 space-y-1">
                        <div className="flex items-center justify-between">
                          <Label className="text-[11px]">Website Category *</Label>
                          {needsCat && <span className="text-[10px] text-amber-600 font-bold">Required</span>}
                        </div>
                        <select
                          value={item.category_id}
                          onChange={(e) => updateRow(item.localId, { category_id: e.target.value })}
                          className={`w-full h-9 rounded-md border bg-background px-2.5 text-xs ${
                            needsCat ? 'border-amber-500' : 'border-input'
                          }`}
                        >
                          <option value="">Select category...</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label className="text-[11px]">Price (₹) *</Label>
                          {needsPrice && <span className="text-[10px] text-amber-600 font-bold">Ask Price</span>}
                        </div>
                        <Input
                          type="number"
                          min={1}
                          value={item.price}
                          onChange={(e) => updateRow(item.localId, { price: e.target.value })}
                          placeholder="Enter ₹"
                          className={`h-9 text-xs ${needsPrice ? 'border-amber-500' : ''}`}
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label className="text-[11px]">Stock Qty *</Label>
                          {needsQty && <span className="text-[10px] text-amber-600 font-bold">Ask Qty</span>}
                        </div>
                        <Input
                          type="number"
                          min={0}
                          value={item.stock}
                          onChange={(e) => updateRow(item.localId, { stock: e.target.value })}
                          placeholder="Qty"
                          className={`h-9 text-xs ${needsQty ? 'border-amber-500' : ''}`}
                        />
                      </div>

                      <div className="lg:col-span-3 space-y-1">
                        <Label className="text-[11px]">Description / Specs</Label>
                        <Input
                          value={item.description}
                          onChange={(e) => updateRow(item.localId, { description: e.target.value })}
                          placeholder="Material, dimensions, warranty..."
                          className="h-9 text-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">HSN Code</Label>
                        <Input
                          value={item.hsn_code}
                          onChange={(e) => updateRow(item.localId, { hsn_code: e.target.value })}
                          className="h-9 text-xs font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">GST %</Label>
                        <select
                          value={item.gst_rate}
                          onChange={(e) => updateRow(item.localId, { gst_rate: Number(e.target.value) })}
                          className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                        >
                          <option value={0}>0%</option>
                          <option value={5}>5%</option>
                          <option value={12}>12%</option>
                          <option value={18}>18%</option>
                          <option value={28}>28%</option>
                        </select>
                      </div>

                      <div className="flex items-end justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer pb-2">
                          <input
                            type="checkbox"
                            checked={item.is_published}
                            onChange={(e) => updateRow(item.localId, { is_published: e.target.checked })}
                            className="h-3.5 w-3.5"
                          />
                          Publish
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setItems((prev) => prev.filter((it) => it.localId !== item.localId))}
                          className="h-9 w-9 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {saving && (
            <div className="bg-card rounded-2xl border border-border/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>{saveStep}</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${saveProgress}%` }} />
              </div>
            </div>
          )}

          {savedNames.length > 0 && !saving && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                <span>Successfully published {savedNames.length} products to your website!</span>
              </div>
              <Link href="/admin/products" className="text-xs font-bold underline text-emerald-600 dark:text-emerald-400">
                View Product Catalog →
              </Link>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              type="button"
              size="lg"
              disabled={saving || analyzing}
              onClick={handleSaveAll}
              className="rounded-xl font-bold px-8"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving Catalog...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" /> Save {items.filter((i) => i.selected).length} Approved Products to Store
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
