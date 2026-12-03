import { NextRequest, NextResponse } from 'next/server'
import { inflateSync } from 'node:zlib'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'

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

/**
 * Pure-Node fallback PDF text extractor for uncompressed & FlateDecode streams.
 */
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

  if (chunks.length === 0) {
    extractStrings(raw)
  }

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

    // Pick lines that either match a known product category or contain a price with a descriptive title
    if (!catGuess.category_id && !priceMatch) continue

    let name = line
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

async function parseWithGemini(
  buffer: Buffer,
  categories: CategoryRow[],
  apiKey: string
): Promise<ParsedCatalogItem[]> {
  const categoryList = categories.map((c) => `${c.slug} (${c.name})`).join(', ')
  const prompt = `
You are an expert e-commerce catalog extractor for an Indian furniture, home decor, and electronics store (Winder Enterprise).
Analyze every page of this PDF catalog and extract ALL distinct products listed in it (across any category: sofas, beds, chairs, tables, wardrobes, dining sets, office chairs, TVs, ACs, refrigerators, washing machines, etc.).

Available store category slugs: ${categoryList}

Return ONLY valid JSON matching this schema:
{
  "items": [
    {
      "name": "Product Name",
      "description": "Concise features, material, dimensions or specs",
      "category_slug": "closest slug from available list or empty string",
      "price": number or null if price is missing in PDF,
      "stock": integer or null if quantity/stock is missing in PDF,
      "hsn_code": "4-8 digit Indian HSN code string (e.g. 9403 for furniture, 9401 for seating/sofas, 8528 for TV, 8415 for AC)",
      "gst_rate": 0 | 5 | 12 | 18 | 28,
      "page_number": 1-based page number where product appears,
      "image_box": [ymin, xmin, ymax, xmax] normalized 0-1000 bounding box of that product's photo on page_number, or null if no photo
    }
  ]
}

Rules:
- Never invent a price or quantity if not shown in the PDF; return null so the admin can fill it before saving.
- Convert prices like "Rs. 24,999/-" or "₹24,999" into plain number 24999.
- Extract up to 80 items.
`.trim()

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: buffer.toString('base64'),
                },
              },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    }
  )

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`)
  }

  const payload = await res.json()
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
  const parsed = JSON.parse(rawText)
  const rawItems = Array.isArray(parsed?.items) ? parsed.items : []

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

export async function POST(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    if (!file) {
      return NextResponse.json({ error: 'No PDF file provided' }, { status: 400 })
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json({ error: 'Please upload a valid .pdf file' }, { status: 400 })
    }
    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json({ error: 'PDF too large. Max 20MB.' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const supabase = await createServiceClient()
    const { data: catRows } = await supabase.from('categories').select('id, name, slug').order('name')
    const categories = (catRows as CategoryRow[]) ?? []

    const geminiKey = process.env.GEMINI_API_KEY?.trim()
    let items: ParsedCatalogItem[] = []
    let mode: 'ai' | 'text-fallback' = 'text-fallback'
    let warning: string | null = null

    if (geminiKey) {
      try {
        items = await parseWithGemini(buffer, categories, geminiKey)
        mode = 'ai'
      } catch (err) {
        console.error('Gemini PDF parse failed, falling back:', err)
        warning = 'AI extractor failed; used text fallback. You can review and edit items below.'
        const lines = extractPdfTextFallback(buffer)
        items = parseLinesFallback(lines, categories)
      }
    } else {
      const lines = extractPdfTextFallback(buffer)
      items = parseLinesFallback(lines, categories)
      warning =
        'GEMINI_API_KEY is not configured — basic PDF text extraction used. Add GEMINI_API_KEY for full AI brochure & photo-crop extraction, or review/edit rows below.'
    }

    return NextResponse.json({
      items,
      mode,
      warning,
      categories,
    })
  } catch (error) {
    console.error('Parse PDF error:', error)
    return NextResponse.json({ error: 'Failed to analyze PDF catalog' }, { status: 500 })
  }
}
