import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'
import { callGroqChat, GROQ_TEXT_MODEL } from '@/lib/groq'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const isAdmin = await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { sessionKey } = await request.json()
    if (!sessionKey) {
      return NextResponse.json({ error: 'sessionKey required' }, { status: 400 })
    }

    const supabase = await createServiceClient()
    const [{ data: msgs }, { data: thread }] = await Promise.all([
      (supabase as any)
        .from('chat_messages')
        .select('sender_type, message, created_at')
        .eq('session_key', sessionKey)
        .order('created_at', { ascending: true })
        .limit(20),
      (supabase as any)
        .from('chat_threads')
        .select('customer_name, phone, escalation_summary, user_id')
        .eq('session_key', sessionKey)
        .single(),
    ])

    let orderInfo = 'No linked orders.'
    if (thread?.user_id) {
      const { data: orders } = await supabase
        .from('orders')
        .select('id, invoice_no, status, total, created_at')
        .eq('user_id', thread.user_id)
        .order('created_at', { ascending: false })
        .limit(3)
      if (orders && orders.length > 0) {
        orderInfo = orders
          .map((o) => `${o.invoice_no || o.id.slice(0, 8)} (${o.status}, ₹${o.total})`)
          .join(', ')
      }
    }

    const transcript = ((msgs as any[]) ?? [])
      .map((m) => `${m.sender_type.toUpperCase()}: ${m.message}`)
      .join('\n')

    const suggestion = await callGroqChat({
      model: GROQ_TEXT_MODEL,
      temperature: 0.3,
      maxTokens: 300,
      messages: [
        {
          role: 'system',
          content:
            'You are assisting the shop owner of Winder Enterprise (furniture & home appliances in Jangipur, West Bengal). Draft a short, warm, professional reply to the customer based on the conversation and order context. Match the customer language (English/Hinglish/Hindi). Return ONLY the reply text.',
        },
        {
          role: 'user',
          content: `Customer: ${thread?.customer_name || 'Customer'} (${thread?.phone || 'no phone'})\nOrders: ${orderInfo}\nEscalation Summary: ${thread?.escalation_summary || 'None'}\n\nConversation:\n${transcript}`,
        },
      ],
    })

    return NextResponse.json({ suggestion: suggestion.trim() })
  } catch (error) {
    console.error('Admin suggest reply error:', error)
    return NextResponse.json({ error: 'Failed to generate reply suggestion' }, { status: 500 })
  }
}
