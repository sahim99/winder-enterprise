import { NextRequest, NextResponse } from 'next/server'
import { inflateSync } from 'node:zlib'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'
import { callGroqChat, GROQ_TEXT_MODEL, GROQ_VISION_MODEL } from '@/lib/groq'

export const runtime = 'nodejs'

interface CategoryRow {
  id: string
  name: string
  slug: string
}

export interface ParsedCatalogItem {
  name: string
  description: string
  category_id: string
  category_slug: string
  price: number | null
  stock: number | null
  hsn_code: string
  gst_rate: number
  page_number: number
  image_box: [number, number, number, number] | null
}

function guessCategoryAndTax(
  text: string,
  categories: CategoryRow[]
): { category_id: string; category_slug: string; hsn_code: string; gst_rate: number } {
  const lower = text.toLowerCase()
  const rules: Array<{ keywords: string[]; slug: string; hsn: string; gst: number }> = [
    { keywords: ['office chair', 'ergonomic', 'revolving chair', 'task chair'], slug: 'office-chairs', hsn: '9401', gst: 18 },
    { keywords: ['sofa', 'couch', 'sectional', 'recliner', 'lounger', 'divan'], slug: 'sofas', hsn: '9401', gst: 18 },
    { keywords: ['dining', 'dinning'], slug: 'dining-sets', hsn: '9403', gst: 18 },
    { keywords: ['wardrobe', 'almirah', 'cupboard', 'closet', 'cabinet'], slug: 'wardrobes', hsn: '9403', gst: 18 },
    { keywords: ['bed', 'king size', 'queen size', 'cot', 'mattress'], slug: 'beds', hsn: '9403', gst: 18 },
    { keywords: ['chair', 'stool', 'bench', 'armchair'], slug: 'chairs', hsn: '9401', gst: 18 },
    { keywords: ['table', 'desk', 'coffee table', 'center table', 'console'], slug: 'tables', hsn: '9403', gst: 18 },
    { keywords: ['tv', 'television', 'smart tv', 'led tv', 'oled', 'qled'], slug: 'televisions', hsn: '8528', gst: 18 },
    { keywords: ['air conditioner', 'split ac', 'window ac', 'inverter ac', 'ton ac'], slug: 'air-conditioners', hsn: '8415', gst: 28 },
    { keywords: ['refrigerator', 'fridge', 'freezer'], slug: 'refrigerators', hsn: '8418', gst: 18 },
    { keywords: ['washing machine', 'washer', 'dryer'], slug: 'washing-machines', hsn: '8450', gst: 18 },
  ]

  for (const r of rules) {
    if (r.keywords.some((kw) => lower.includes(kw))) {
      const cat = categories.find((c) => c.slug === r.slug)
      return {
        category_id: cat?.id || '',
        category_slug: cat?.slug || r.slug,
        hsn_code: r.hsn,
        gst_rate: r.gst,
      }
    }
  }

  return { category_id: '', category_slug: '', hsn_code: '9403', gst_rate: 18 }
}

function normalizeItems(rawItems: any[], categories: CategoryRow[]): ParsedCatalogItem[] {
  return rawItems.map((item: any): ParsedCatalogItem => {
    const name = String(item.name || 'Catalog Item').trim()
    const desc = String(item.description || '').trim()
    const slugInput = String(item.category_slug || '').trim().toLowerCase()
    const matchedCat = categories.find((c) => c.slug.toLowerCase() === slugInput)
    const fallbackGuess = guessCategoryAndTax(`${name} ${desc}`, categories)

    const validBox =
      Array.isArray(item.image_box) &&
      item.image_box.length === 4 &&
      item.image_box.every((v: unknown) => typeof v === 'number' && Number.isFinite(v))
        ? (item.image_box as [number, number, number, number])
        : null

    const parsedPrice =
      typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0
        ? item.price
        : null
    const parsedStock =
      typeof item.stock === 'number' && Number.isFinite(item.stock) && item.stock >= 0
        ? Math.round(item.stock)
        : null
    const parsedGst = [0, 5, 12, 18, 28].includes(Number(item.gst_rate))
      ? Number(item.gst_rate)
      : fallbackGuess.gst_rate

    return {
      name,
      description: desc,
      category_id: matchedCat?.id || fallbackGuess.category_id,
      category_slug: matchedCat?.slug || fallbackGuess.category_slug,
      price: parsedPrice,
      stock: parsedStock,
      hsn_code: String(item.hsn_code || fallbackGuess.hsn_code || '9403').trim(),
      gst_rate: parsedGst,
      page_number: Math.max(1, parseInt(String(item.page_number || 1), 10) || 1),
      image_box: validBox,
    }
  })
}

function extractPdfTextFallback(buffer: Buffer): string[] {
  const raw = buffer.toString('latin1')
  const chunks: string[] = []

  const extractStrings = (content: string) => {
    const btMatches = content.match(/BT[\s\S]*?ET/g) || [content]
    for (const block of btMatches) {
      const strMatches = block.match(/\((?:\\.|[^\\()])*\)/g) || []
      const lineParts: string[] = []
      for (const s of strMatches) {
        const inner = s
          .slice(1, -1)
          .replace(/\\([()\\])/g, '$1')
          .replace(/\\n/g, ' ')
          .replace(/\\r/g, ' ')
          .replace(/[^\x20-\x7E₹]/g, ' ')
          .trim()
        if (inner) lineParts.push(inner)
      }
      if (lineParts.length > 0) chunks.push(lineParts.join(' '))
    }
  }

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g
  let match: RegExpExecArray | null
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamBytes = Buffer.from(match[1], 'latin1')
    try {
      const inflated = inflateSync(streamBytes).toString('latin1')
      extractStrings(inflated)
    } catch {
      extractStrings(match[1])
    }
  }

  if (chunks.length === 0) extractStrings(raw)

  return chunks
    .join('\n')
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3)
}

function parseLinesFallback(lines: string[], categories: CategoryRow[]): ParsedCatalogItem[] {
  const items: ParsedCatalogItem[] = []
  const seen = new Set<string>()

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const nextLine = lines[i + 1] || ''
    const combined = `${line} ${nextLine}`

    const priceMatch = line.match(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i)
    const hsnMatch = combined.match(/\bHSN[:\s-]*([0-9]{4,8})\b/i)
    const gstMatch = combined.match(/\b(5|12|18|28)\s*%\s*(?:GST)?/i)
    const qtyMatch = combined.match(/(?:Qty|Stock|Quantity)[:\s-]*(\d{1,4})/i)

    const catGuess = guessCategoryAndTax(line, categories)
    if (!catGuess.category_id && !priceMatch) continue

    const name = line
      .replace(/(?:₹|Rs\.?|INR)\s*[\d,]+(?:\.\d{1,2})?/gi, '')
      .replace(/\bHSN[:\s-]*[0-9]{4,8}\b/gi, '')
      .replace(/\b(?:Qty|Stock|Quantity)[:\s-]*\d+\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim()

    if (name.length < 3 || name.length > 90 || /^\d+$/.test(name)) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const price = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : null
    items.push({
      name,
      description: nextLine.length > 10 && nextLine.length < 220 ? nextLine : '',
      category_id: catGuess.category_id,
      category_slug: catGuess.category_slug,
      price: price && Number.isFinite(price) && price > 0 ? price : null,
      stock: qtyMatch ? parseInt(qtyMatch[1], 10) : null,
      hsn_code: hsnMatch?.[1] || catGuess.hsn_code,
      gst_rate: gstMatch ? parseInt(gstMatch[1], 10) : catGuess.gst_rate,
      page_number: 1,
      image_box: null,
    })

    if (items.length >= 80) break
  }

  return items
}

function buildCatalogPrompt(categories: CategoryRow[]): string {
  const categoryList = categories.map((c) => `${c.slug} (${c.name})`).join(', ')
  return `
You are an expert e-commerce catalog extractor for an Indian furniture, home decor, and electronics store (Winder Enterprise).
Extract ALL distinct products from the provided PDF catalog pages (across any category: sofas, beds, chairs, tables, wardrobes, dining sets, office chairs, TVs, ACs, refrigerators, washing machines, etc.).

Available store category slugs: ${categoryList}

Return ONLY valid JSON matching:
{
  "items": [
    {
      "name": "Product Name",
      "description": "Concise features, material, dimensions or specs",
      "category_slug": "closest slug from available list or empty string",
      "price": number or null if price is missing,
      "stock": integer or null if quantity/stock is missing,
      "hsn_code": "4-8 digit Indian HSN code string (e.g. 9403 furniture, 9401 sofas/chairs, 8528 TV, 8415 AC)",
      "gst_rate": 0 | 5 | 12 | 18 | 28,
      "page_number": 1-based page number where product appears,
      "image_box": [ymin, xmin, ymax, xmax] normalized 0-1000 bounding box of that product's photo on page_number, or null if no photo
    }
  ]
}

Rules:
- Never invent a price or quantity if not shown; return null so admin can fill it before saving.
- Convert "Rs. 24,999/-" or "₹24,999" into number 24999.
`.trim()
}

function safeParseItemsJson(raw: string): any[] {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed?.items) ? parsed.items : []
  } catch {
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) return []
    try {
      const parsed = JSON.parse(match[0])
      return Array.isArray(parsed?.items) ? parsed.items : []
    } catch {
      return []
    }
  }
}

async function parsePagesWithGroq(
  pages: Array<{ pageNumber: number; imageDataUrl?: string; text?: string }>,
  categories: CategoryRow[]
): Promise<ParsedCatalogItem[]> {
  const prompt = buildCatalogPrompt(categories)
  const allExtracted: any[] = []

  // Process up to 4 pages per Groq Vision request (model supports up to 5 images per call)
  const hasImages = pages.some((p) => Boolean(p.imageDataUrl))
  const batchSize = hasImages ? 4 : 12

  for (let i = 0; i < pages.length; i += batchSize) {
    const batch = pages.slice(i, i + batchSize)
    const textContext = batch
      .map((p) => `--- PAGE ${p.pageNumber} TEXT ---\n${(p.text || '').slice(0, 3500)}`)
      .join('\n\n')

    if (hasImages) {
      const contentParts: Array<
        { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
      > = [
        {
          type: 'text',
          text: `${prompt}\n\nPages included in this batch: ${batch.map((b) => b.pageNumber).join(', ')}.\n\nExtracted text reference:\n${textContext}`,
        },
      ]
      for (const p of batch) {
        if (p.imageDataUrl) {
          contentParts.push({ type: 'image_url', image_url: { url: p.imageDataUrl } })
        }
      }

      const raw = await callGroqChat({
        model: GROQ_VISION_MODEL,
        messages: [{ role: 'user', content: contentParts }],
        jsonMode: true,
        temperature: 0.1,
        maxTokens: 3000,
      })
      allExtracted.push(...safeParseItemsJson(raw))
    } else {
      const raw = await callGroqChat({
        model: GROQ_TEXT_MODEL,
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: textContext },
        ],
        jsonMode: true,
        temperature: 0.1,
        maxTokens: 3000,
      })
      allExtracted.push(...safeParseItemsJson(raw))
    }
  }

  return normalizeItems(allExtracted, categories)
}

export async function POST(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const supabase = await createServiceClient()
    const { data: catRows } = await supabase.from('categories').select('id, name, slug').order('name')
    const categories = (catRows as CategoryRow[]) ?? []
    const groqKey = process.env.GROQ_API_KEY?.trim()

    const contentType = request.headers.get('content-type') || ''

    // Mode 1: JSON payload with browser-rendered PDF page images & text
    if (contentType.includes('application/json')) {
      const body = await request.json()
      const pages = Array.isArray(body?.pages) ? body.pages.slice(0, 16) : []
      if (pages.length === 0) {
        return NextResponse.json({ error: 'No PDF pages provided' }, { status: 400 })
      }

      if (groqKey) {
        const items = await parsePagesWithGroq(pages, categories)
        return NextResponse.json({ items, mode: 'groq-vision', warning: null, categories })
      }

      const combinedLines = pages.flatMap((p: any) =>
        String(p.text || '')
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
      )
      const items = parseLinesFallback(combinedLines, categories)
      return NextResponse.json({
        items,
        mode: 'text-fallback',
        warning: 'GROQ_API_KEY is not configured; used basic text parser.',
        categories,
      })
    }

    // Mode 2: Multipart raw PDF upload fallback
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No PDF file provided' }, { status: 400 })
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json({ error: 'Please upload a valid .pdf file' }, { status: 400 })
    }
    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json({ error: 'PDF too large. Max 20MB.' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const lines = extractPdfTextFallback(buffer)

    if (groqKey && lines.length > 0) {
      const items = await parsePagesWithGroq(
        [{ pageNumber: 1, text: lines.join('\n') }],
        categories
      )
      return NextResponse.json({ items, mode: 'groq-text', warning: null, categories })
    }

    const items = parseLinesFallback(lines, categories)
    return NextResponse.json({
      items,
      mode: 'text-fallback',
      warning: groqKey
        ? 'Could not extract readable text from scanned PDF; add items below.'
        : 'GROQ_API_KEY not configured; used basic text fallback.',
      categories,
    })
  } catch (error) {
    console.error('Parse PDF error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to analyze PDF catalog' },
      { status: 500 }
    )
  }
}
