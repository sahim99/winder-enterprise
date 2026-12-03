import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient as createServerSupabase, createServiceClient } from '@/lib/supabase/server'
import { callGroqChat, GROQ_TEXT_MODEL } from '@/lib/groq'

export const runtime = 'nodejs'

const chatRequestSchema = z.object({
  message: z.string().min(1).max(1200),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1200),
      })
    )
    .max(12)
    .optional()
    .default([]),
  guestSessionId: z.string().max(80).optional(),
  customerName: z.string().max(80).optional(),
  phone: z.string().max(20).optional(),
  forceEscalate: z.boolean().optional().default(false),
})

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for', 'of',
  'and', 'or', 'do', 'you', 'have', 'any', 'me', 'my', 'i', 'want', 'need', 'show',
  'price', 'cost', 'what', 'which', 'best', 'good', 'ka', 'ki', 'ke', 'hai', 'hain',
  'chahiye', 'dikhao', 'batao', 'kitna', 'under', 'below', 'above', 'with',
])

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
    .slice(0, 5)
}

function parseJsonSafe(raw: string): Record<string, any> | null {
  try {
    return JSON.parse(raw)
  } catch {
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) return null
    try {
      return JSON.parse(match[0])
    } catch {
      return null
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = chatRequestSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid chat message' }, { status: 400 })
    }

    const { message, history, guestSessionId, customerName, phone, forceEscalate } = parsed.data
    const authClient = await createServerSupabase()
    const {
      data: { user },
    } = await authClient.auth.getUser()

    const supabase = await createServiceClient()

    const sessionKey = user ? `user:${user.id}` : guestSessionId ? `guest:${guestSessionId}` : ''
    if (!sessionKey) {
      return NextResponse.json({ error: 'Session ID required' }, { status: 400 })
    }

    let resolvedName = customerName?.trim() || 'Website Visitor'
    let resolvedPhone = phone?.trim() || null

    // Fetch profile, existing thread, store info, catalog, and orders in a SINGLE parallel round-trip
    const [profileRes, threadRes, shopRes, catalogRes, ordersRes] = await Promise.all([
      user
        ? supabase.from('profiles').select('name, phone').eq('id', user.id).single()
        : Promise.resolve({ data: null }),
      (supabase as any)
        .from('chat_threads')
        .select('ai_paused, needs_admin, unread_admin_count')
        .eq('session_key', sessionKey)
        .single(),
      !forceEscalate
        ? supabase
            .from('shop_gst_settings')
            .select('shop_name, address, city, state, phone, whatsapp_number, email, tax_inclusive')
            .eq('id', 1)
            .single()
        : Promise.resolve({ data: null }),
      !forceEscalate
        ? supabase
            .from('products')
            .select('id, name, slug, price, stock, description, images, hsn_code, gst_rate, categories(name, slug)')
            .eq('is_published', true)
            .order('created_at', { ascending: false })
            .limit(60)
        : Promise.resolve({ data: [] as any[] }),
      !forceEscalate && user
        ? supabase
            .from('orders')
            .select('id, invoice_no, status, total, created_at, city, state')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [] as any[] }),
    ])

    const profile = profileRes?.data as { name?: string; phone?: string } | null
    if (user) {
      resolvedName =
        profile?.name ||
        (user.user_metadata?.name as string | undefined) ||
        user.email?.split('@')[0] ||
        'Customer'
      resolvedPhone = resolvedPhone || profile?.phone || null
    }

    const existingThread: { ai_paused?: boolean; needs_admin?: boolean; unread_admin_count?: number } | null =
      threadRes?.data ?? null

    // Persist incoming customer message + AI reply in parallel
    const saveMessages = async (
      aiReplyText: string | null,
      metadata: Record<string, unknown> | null,
      escalated: boolean,
      summary: string | null
    ) => {
      try {
        const rowsToInsert: Array<Record<string, unknown>> = [
          {
            user_id: user?.id ?? null,
            session_key: sessionKey,
            sender_type: 'customer',
            message: message.trim(),
            is_read: !escalated,
          },
        ]

        if (aiReplyText) {
          rowsToInsert.push({
            user_id: user?.id ?? null,
            session_key: sessionKey,
            sender_type: 'ai',
            message: aiReplyText,
            is_read: true,
            metadata,
          })
        }

        const nextUnread =
          escalated || existingThread?.ai_paused
            ? Number(existingThread?.unread_admin_count || 0) + 1
            : Number(existingThread?.unread_admin_count || 0)

        const [{ error: insertErr }, { error: upsertErr }] = await Promise.all([
          (supabase as any).from('chat_messages').insert(rowsToInsert),
          (supabase as any).from('chat_threads').upsert(
            {
              session_key: sessionKey,
              user_id: user?.id ?? null,
              customer_name: resolvedName,
              phone: resolvedPhone,
              needs_admin: escalated || Boolean(existingThread?.needs_admin),
              ai_paused: escalated || Boolean(existingThread?.ai_paused),
              escalation_summary: summary || undefined,
              last_message: aiReplyText || message.trim(),
              last_message_at: new Date().toISOString(),
              unread_admin_count: nextUnread,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'session_key' }
          ),
        ])

        if (insertErr) console.error('Chat message insert error:', insertErr)
        if (upsertErr) console.error('Chat thread upsert error:', upsertErr)
      } catch (err) {
        console.warn('Chat persistence skipped:', err)
      }
    }

    if (existingThread?.ai_paused && !forceEscalate) {
      await saveMessages(null, null, true, null)
      return NextResponse.json({
        reply:
          'Aapka message Winder Enterprise owner tak pahunch gaya hai. Shop owner abhi is chat par reply karenge.',
        products: [],
        escalated: true,
        aiPaused: true,
        quickReplies: [],
      })
    }

    if (forceEscalate) {
      const handoffText =
        'Maine aapki baat aur contact details hamare Shop Owner (Admin) ko forward kar di hain. Jaldi hi aapko yahin reply ya call milega.'
      await saveMessages(
        handoffText,
        { escalated: true, escalation_summary: `Customer asked to speak with Shop Owner: "${message.slice(0, 120)}"` },
        true,
        `Customer requested Shop Owner: ${message.slice(0, 140)}`
      )
      return NextResponse.json({
        reply: handoffText,
        products: [],
        escalated: true,
        aiPaused: true,
        quickReplies: [],
      })
    }

    const keywords = extractKeywords(message)
    const shop = shopRes?.data as any
    const allProducts = catalogRes?.data as any[]
    const userOrders = ordersRes?.data as any[]

    const catalog = (allProducts as any[]) ?? []
    const matchedProducts =
      keywords.length > 0
        ? catalog.filter((p) => {
            const hay = `${p.name} ${p.description || ''} ${p.categories?.name || ''}`.toLowerCase()
            return keywords.some((kw) => hay.includes(kw))
          })
        : catalog.slice(0, 8)

    const contextProducts = (matchedProducts.length > 0 ? matchedProducts : catalog).slice(0, 12)

    const catalogText = contextProducts
      .map(
        (p) =>
          `ID:${p.id} | Name:${p.name} | Category:${p.categories?.name || 'General'} | Price:₹${p.price} | Stock:${p.stock} | GST:${p.gst_rate ?? 18}%`
      )
      .join('\n')

    const ordersText =
      userOrders && userOrders.length > 0
        ? userOrders
            .map(
              (o: any) =>
                `Invoice:${o.invoice_no || o.id.slice(0, 8)} | Status:${o.status} | Total:₹${o.total} | Date:${o.created_at}`
            )
            .join('\n')
        : user
        ? 'No orders placed yet.'
        : 'Visitor is not logged in (guest).'

    const systemPrompt = `
You are "Winder AI", the official shopping & support assistant for ${shop?.shop_name || 'Winder Enterprise'} (Jangipur, Murshidabad, West Bengal).
Store facts:
- Address: ${shop?.address || 'Raghunathganj, Jangipur'}, ${shop?.city || 'Jangipur'}, ${shop?.state || 'West Bengal'}
- Contact: ${shop?.phone || shop?.whatsapp_number || 'Support Portal'} | Email: ${shop?.email || 'winderenterprise.admin@gmail.com'}
- Payment: Cash on Delivery (COD) across West Bengal; GST Tax Invoice included with every order (${shop?.tax_inclusive ? 'prices are GST-inclusive' : 'GST added at checkout'}).

Live Catalog Products (ONLY cite products from this list; NEVER invent prices or products):
${catalogText || 'Catalog currently empty.'}

Customer's Orders:
${ordersText}

Instructions:
1. Reply in the same language as the customer (English, Hindi, or Hinglish), concise, polite, and helpful.
2. When recommending products, include up to 3 exact product IDs in "recommended_product_ids", and NEVER write raw UUID strings inside "reply" text.
3. Set "escalate_to_admin": true ONLY when the customer asks for: custom furniture sizes/designs, bulk/wholesale/B2B discount negotiation, order cancellation/return/refund, damaged item complaint, delivery date commitment outside standard info, or explicitly asks to talk to the owner/human.
4. If escalating, write a crisp 1-line "escalation_summary" for the shop owner.

Return ONLY valid JSON:
{
  "reply": "string",
  "recommended_product_ids": ["uuid"],
  "escalate_to_admin": boolean,
  "escalation_summary": "string or null",
  "quick_replies": ["2-3 short follow-up prompts"]
}
`.trim()

    const aiRaw = await callGroqChat({
      model: GROQ_TEXT_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: message },
      ],
      jsonMode: true,
      temperature: 0.25,
      maxTokens: 450,
      fastMode: true,
    })

    const aiParsed = parseJsonSafe(aiRaw) || {
      reply: aiRaw.replace(/```(?:json)?|```/gi, '').trim() || 'How can I help you shop today?',
      recommended_product_ids: [],
      escalate_to_admin: false,
      escalation_summary: null,
      quick_replies: [],
    }
    const reply = String(aiParsed.reply || 'How can I help you shop today?').trim()
    const recIds: string[] = Array.isArray(aiParsed.recommended_product_ids)
      ? aiParsed.recommended_product_ids.map(String).slice(0, 3)
      : []

    const recommendedProducts = recIds
      .map((id) => catalog.find((p) => p.id === id))
      .filter(Boolean)
      .map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        price: p.price,
        stock: p.stock,
        image: p.images?.[0] || '',
        hsn_code: p.hsn_code || '9403',
        gst_rate: p.gst_rate ?? 18,
        category: p.categories?.name || '',
      }))

    const escalated = Boolean(aiParsed.escalate_to_admin)
    const summary = aiParsed.escalation_summary ? String(aiParsed.escalation_summary) : null
    const quickReplies = Array.isArray(aiParsed.quick_replies)
      ? aiParsed.quick_replies.map(String).slice(0, 3)
      : []

    await saveMessages(
      reply,
      {
        products: recommendedProducts,
        escalated,
        escalation_summary: summary,
      },
      escalated,
      summary
    )

    return NextResponse.json({
      reply,
      products: recommendedProducts,
      escalated,
      aiPaused: escalated,
      escalationSummary: summary,
      quickReplies,
    })
  } catch (error) {
    console.error('AI chat error:', error)
    return NextResponse.json(
      { error: 'AI assistant is temporarily unavailable. Please try again.' },
      { status: 500 }
    )
  }
}
