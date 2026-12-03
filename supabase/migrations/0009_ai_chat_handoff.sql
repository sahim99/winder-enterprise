-- 0009: Industry-Grade AI Chatbot, Guest/Customer Threads & Admin Escalation Handoff

-- 1. Extend chat_messages for AI messages, guest sessions, and rich metadata (product cards / summaries)
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS session_key text,
  ADD COLUMN IF NOT EXISTS metadata jsonb;

-- Backfill session_key for existing user-based chat messages
UPDATE public.chat_messages
SET session_key = 'user:' || user_id::text
WHERE session_key IS NULL AND user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS chat_messages_session_key_idx
  ON public.chat_messages(session_key, created_at ASC);

-- 2. Chat threads table for Admin Escalation Inbox, Human Takeover & Unread Tracking
CREATE TABLE IF NOT EXISTS public.chat_threads (
  session_key text PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name text NOT NULL DEFAULT 'Visitor',
  phone text,
  needs_admin boolean NOT NULL DEFAULT false,
  ai_paused boolean NOT NULL DEFAULT false,
  escalation_summary text,
  last_message text,
  last_message_at timestamptz DEFAULT now(),
  unread_admin_count integer NOT NULL DEFAULT 0,
  unread_customer_count integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_threads_priority_idx
  ON public.chat_threads(needs_admin DESC, last_message_at DESC);

ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "chat_threads_service_all" ON public.chat_threads;
CREATE POLICY "chat_threads_service_all" ON public.chat_threads
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Backfill chat_threads from any existing chat_messages
INSERT INTO public.chat_threads (
  session_key,
  user_id,
  customer_name,
  phone,
  last_message,
  last_message_at,
  unread_admin_count
)
SELECT
  'user:' || cm.user_id::text AS session_key,
  cm.user_id,
  coalesce(p.name, 'Customer') AS customer_name,
  p.phone,
  (
    SELECT m2.message
    FROM public.chat_messages m2
    WHERE m2.user_id = cm.user_id
    ORDER BY m2.created_at DESC
    LIMIT 1
  ) AS last_message,
  MAX(cm.created_at) AS last_message_at,
  COUNT(*) FILTER (WHERE cm.sender_type = 'customer' AND coalesce(cm.is_read, false) = false)::int AS unread_admin_count
FROM public.chat_messages cm
LEFT JOIN public.profiles p ON p.id = cm.user_id
WHERE cm.user_id IS NOT NULL
GROUP BY cm.user_id, p.name, p.phone
ON CONFLICT (session_key) DO NOTHING;
