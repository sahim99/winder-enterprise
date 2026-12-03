import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'

function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

async function getAuthenticatedUser() {
  const cookieStore = await cookies()
  const supabaseClient = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll() {},
      },
    }
  )
  const {
    data: { user },
  } = await supabaseClient.auth.getUser()
  return user
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const adminMode = searchParams.get('admin') === 'true'
    const targetSessionKey = searchParams.get('sessionKey')
    const targetUserId = searchParams.get('userId')

    const supabaseAdmin = getServiceClient()

    if (adminMode) {
      const isAdmin = await verifyAdminSessionToken(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
      if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

      const resolvedKey = targetSessionKey || (targetUserId ? `user:${targetUserId}` : null)

      if (resolvedKey) {
        const { data: messages, error } = await supabaseAdmin
          .from('chat_messages')
          .select('*')
          .eq('session_key', resolvedKey)
          .order('created_at', { ascending: true })

        if (!error) {
          const { data: thread } = await supabaseAdmin
            .from('chat_threads')
            .select('*')
            .eq('session_key', resolvedKey)
            .single()
          return NextResponse.json({ messages: messages ?? [], thread: thread ?? null })
        }

        // Legacy fallback before migration 0009
        const legacyUserId = resolvedKey.startsWith('user:') ? resolvedKey.slice(5) : targetUserId
        if (legacyUserId) {
          const { data: legacyMsgs, error: legacyErr } = await supabaseAdmin
            .from('chat_messages')
            .select('*')
            .eq('user_id', legacyUserId)
            .order('created_at', { ascending: true })
          if (legacyErr) throw legacyErr
          return NextResponse.json({ messages: legacyMsgs ?? [], thread: null })
        }
        return NextResponse.json({ messages: [], thread: null })
      }

      // Fetch threads sorted by AI escalation first, then newest
      const { data: threadRows, error: threadErr } = await supabaseAdmin
        .from('chat_threads')
        .select('*')
        .order('needs_admin', { ascending: false })
        .order('last_message_at', { ascending: false })

      if (!threadErr && threadRows) {
        const threads = threadRows.map((t: any) => ({
          sessionKey: t.session_key,
          userId: t.user_id,
          customerName: t.customer_name || 'Visitor',
          phone: t.phone,
          needsAdmin: Boolean(t.needs_admin),
          aiPaused: Boolean(t.ai_paused),
          escalationSummary: t.escalation_summary,
          lastMessage: t.last_message || '',
          lastMessageTime: t.last_message_at || t.created_at,
          unreadCount: Number(t.unread_admin_count || 0),
        }))
        return NextResponse.json({ threads })
      }

      // Legacy fallback: group chat_messages by user_id if chat_threads not yet created
      const { data: rawMsgs } = await supabaseAdmin
        .from('chat_messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200)
      const grouped = new Map<string, any>()
      for (const m of rawMsgs ?? []) {
        const key = m.user_id ? `user:${m.user_id}` : null
        if (!key) continue
        if (!grouped.has(key)) {
          grouped.set(key, {
            sessionKey: key,
            userId: m.user_id,
            customerName: 'Customer',
            phone: null,
            needsAdmin: false,
            aiPaused: false,
            escalationSummary: null,
            lastMessage: m.message,
            lastMessageTime: m.created_at,
            unreadCount: 0,
          })
        }
        if (m.sender_type === 'customer' && !m.is_read) {
          grouped.get(key).unreadCount += 1
        }
      }
      return NextResponse.json({ threads: Array.from(grouped.values()) })
    }

    // Customer or Guest thread read
    const user = await getAuthenticatedUser()
    const guestId = searchParams.get('guestSessionId')
    const sessionKey = user ? `user:${user.id}` : guestId ? `guest:${guestId}` : null

    if (!sessionKey) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: messages, error } = await supabaseAdmin
      .from('chat_messages')
      .select('*')
      .eq('session_key', sessionKey)
      .order('created_at', { ascending: true })

    if (!error) {
      const { data: thread } = await supabaseAdmin
        .from('chat_threads')
        .select('needs_admin, ai_paused, unread_customer_count')
        .eq('session_key', sessionKey)
        .single()

      return NextResponse.json({
        messages: messages ?? [],
        aiPaused: Boolean(thread?.ai_paused),
        needsAdmin: Boolean(thread?.needs_admin),
        unreadCount: Number(thread?.unread_customer_count || 0),
        persistenceReady: true,
      })
    }

    // Fallback before migration 0009
    if (user) {
      const { data: legacyMsgs } = await supabaseAdmin
        .from('chat_messages')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
      const unreadCount = (legacyMsgs ?? []).filter(
        (m: any) => m.sender_type === 'admin' && !m.is_read
      ).length
      return NextResponse.json({
        messages: legacyMsgs ?? [],
        aiPaused: false,
        needsAdmin: false,
        unreadCount,
        persistenceReady: false,
      })
    }

    return NextResponse.json({
      messages: [],
      aiPaused: false,
      needsAdmin: false,
      unreadCount: 0,
      persistenceReady: false,
    })
  } catch (error: unknown) {
    console.error('Messages GET error:', error)
    return NextResponse.json({ error: (error as Error).message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { message, senderType, targetUserId, targetSessionKey, guestSessionId } = body
    const supabaseAdmin = getServiceClient()

    if (senderType === 'admin') {
      const isAdmin = await verifyAdminSessionToken(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
      if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

      const sessionKey = targetSessionKey || (targetUserId ? `user:${targetUserId}` : null)
      if (!sessionKey) {
        return NextResponse.json({ error: 'Target sessionKey required' }, { status: 400 })
      }
      if (!message || !message.trim()) {
        return NextResponse.json({ error: 'Message cannot be empty' }, { status: 400 })
      }

      const resolvedUserId =
        targetUserId || (sessionKey.startsWith('user:') ? sessionKey.slice(5) : null)

      const { data, error } = await supabaseAdmin
        .from('chat_messages')
        .insert({
          user_id: resolvedUserId,
          session_key: sessionKey,
          sender_type: 'admin',
          message: message.trim(),
          is_read: false,
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      await supabaseAdmin.from('chat_threads').upsert(
        {
          session_key: sessionKey,
          user_id: resolvedUserId,
          ai_paused: true,
          last_message: message.trim(),
          last_message_at: new Date().toISOString(),
          unread_admin_count: 0,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'session_key' }
      )

      return NextResponse.json({ message: data })
    }

    // Customer or Guest message / phone save
    const user = await getAuthenticatedUser()
    const sessionKey = user
      ? `user:${user.id}`
      : guestSessionId
      ? `guest:${guestSessionId}`
      : null

    if (!sessionKey) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (user && body.phone) {
      await supabaseAdmin
        .from('profiles')
        .upsert(
          {
            id: user.id,
            phone: body.phone,
            name: user.user_metadata?.name || user.email?.split('@')[0] || 'Customer',
          },
          { onConflict: 'id' }
        )
    }

    if (body.phone || body.customerName) {
      await supabaseAdmin.from('chat_threads').upsert(
        {
          session_key: sessionKey,
          user_id: user?.id ?? null,
          ...(body.customerName ? { customer_name: String(body.customerName) } : {}),
          ...(body.phone ? { phone: String(body.phone) } : {}),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'session_key' }
      )
    }

    if (!message || !message.trim()) {
      return NextResponse.json({ success: true, phoneSaved: true })
    }

    const { data, error } = await supabaseAdmin
      .from('chat_messages')
      .insert({
        user_id: user?.id ?? null,
        session_key: sessionKey,
        sender_type: 'customer',
        message: message.trim(),
        is_read: false,
      })
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const { data: existingThread } = await supabaseAdmin
      .from('chat_threads')
      .select('unread_admin_count')
      .eq('session_key', sessionKey)
      .single()

    await supabaseAdmin.from('chat_threads').upsert(
      {
        session_key: sessionKey,
        user_id: user?.id ?? null,
        last_message: message.trim(),
        last_message_at: new Date().toISOString(),
        unread_admin_count: Number(existingThread?.unread_admin_count || 0) + 1,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_key' }
    )

    return NextResponse.json({ message: data })
  } catch (error: unknown) {
    console.error('Messages POST error:', error)
    return NextResponse.json({ error: (error as Error).message }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const sessionKeyParam = searchParams.get('sessionKey')
    const userIdParam = searchParams.get('userId')
    const guestIdParam = searchParams.get('guestSessionId')
    const readerType = searchParams.get('readerType')
    const action = searchParams.get('action')

    const supabaseAdmin = getServiceClient()

    if (readerType === 'admin') {
      const isAdmin = await verifyAdminSessionToken(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
      if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

      const sessionKey = sessionKeyParam || (userIdParam ? `user:${userIdParam}` : null)
      if (!sessionKey) return NextResponse.json({ error: 'sessionKey required' }, { status: 400 })

      if (action === 'resume_ai') {
        await supabaseAdmin
          .from('chat_threads')
          .update({ ai_paused: false, needs_admin: false, updated_at: new Date().toISOString() })
          .eq('session_key', sessionKey)
        return NextResponse.json({ success: true, aiPaused: false })
      }

      if (action === 'resolve') {
        await supabaseAdmin
          .from('chat_threads')
          .update({ needs_admin: false, updated_at: new Date().toISOString() })
          .eq('session_key', sessionKey)
        return NextResponse.json({ success: true })
      }

      await Promise.all([
        supabaseAdmin
          .from('chat_messages')
          .update({ is_read: true })
          .eq('session_key', sessionKey)
          .eq('sender_type', 'customer')
          .eq('is_read', false),
        supabaseAdmin
          .from('chat_threads')
          .update({ unread_admin_count: 0 })
          .eq('session_key', sessionKey),
      ])

      return NextResponse.json({ success: true })
    }

    const user = await getAuthenticatedUser()
    const sessionKey = user
      ? `user:${user.id}`
      : guestIdParam
      ? `guest:${guestIdParam}`
      : null
    if (!sessionKey) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (action === 'resume_ai') {
      await supabaseAdmin
        .from('chat_threads')
        .update({ ai_paused: false, updated_at: new Date().toISOString() })
        .eq('session_key', sessionKey)
      return NextResponse.json({ success: true, aiPaused: false })
    }

    await Promise.all([
      supabaseAdmin
        .from('chat_messages')
        .update({ is_read: true })
        .eq('session_key', sessionKey)
        .eq('sender_type', 'admin')
        .eq('is_read', false),
      supabaseAdmin
        .from('chat_threads')
        .update({ unread_customer_count: 0 })
        .eq('session_key', sessionKey),
    ])

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error('Messages PATCH error:', error)
    return NextResponse.json({ error: (error as Error).message }, { status: 500 })
  }
}
