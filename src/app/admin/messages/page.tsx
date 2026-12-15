'use client'

import { useState, useEffect, useRef } from 'react'
import {
  MessageCircle,
  Search,
  Send,
  Phone,
  Loader2,
  Check,
  CheckCheck,
  Sparkles,
  AlertCircle,
  ArrowLeft,
  Bot,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

type ChatThread = {
  sessionKey: string
  userId: string | null
  customerName: string
  phone: string | null
  needsAdmin: boolean
  aiPaused: boolean
  escalationSummary: string | null
  lastMessage: string
  lastMessageTime: string
  unreadCount: number
}

type Message = {
  id: string
  message: string
  sender_type: 'customer' | 'ai' | 'admin'
  created_at: string
  is_read?: boolean
  metadata?: {
    products?: Array<{ id: string; name: string; price: number }>
  } | null
}

export default function AdminMessagesPage() {
  const [threads, setThreads] = useState<ChatThread[]>([])
  const [activeSessionKey, setActiveSessionKey] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [search, setSearch] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const fetchThreads = async () => {
    try {
      const res = await fetch(`/api/messages?admin=true&_t=${Date.now()}`)
      if (res.ok) {
        const data = await res.json()
        setThreads(data.threads || [])
      }
    } catch (e) {
      console.error(e)
    }
  }

  const fetchMessages = async (sessionKey: string) => {
    try {
      const res = await fetch(
        `/api/messages?admin=true&sessionKey=${encodeURIComponent(sessionKey)}&_t=${Date.now()}`
      )
      if (res.ok) {
        const data = await res.json()
        setMessages(data.messages || [])
        await fetch(
          `/api/messages?sessionKey=${encodeURIComponent(sessionKey)}&readerType=admin`,
          { method: 'PATCH' }
        )
        setThreads((prev) =>
          prev.map((t) => (t.sessionKey === sessionKey ? { ...t, unreadCount: 0 } : t))
        )
      }
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    const init = setTimeout(() => fetchThreads(), 0)
    const interval = setInterval(fetchThreads, 10000)
    return () => {
      clearTimeout(init)
      clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    if (!activeSessionKey) return
    const init = setTimeout(() => fetchMessages(activeSessionKey), 0)
    const interval = setInterval(() => fetchMessages(activeSessionKey), 5000)
    return () => {
      clearTimeout(init)
      clearInterval(interval)
    }
  }, [activeSessionKey])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!input.trim() || !activeSessionKey) return

    const tempMsg: Message = {
      id: Math.random().toString(),
      message: input.trim(),
      sender_type: 'admin',
      created_at: new Date().toISOString(),
      is_read: false,
    }

    setMessages((prev) => [...prev, tempMsg])
    setInput('')
    setIsLoading(true)

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: tempMsg.message,
          senderType: 'admin',
          targetSessionKey: activeSessionKey,
        }),
      })
      if (!res.ok) {
        toast.error('Failed to send message')
        setMessages((prev) => prev.filter((m) => m.id !== tempMsg.id))
      }
      fetchMessages(activeSessionKey)
      fetchThreads()
    } catch {
      toast.error('Network error sending message')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSuggestReply = async () => {
    if (!activeSessionKey) return
    setSuggesting(true)
    try {
      const res = await fetch('/api/admin/chat/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionKey: activeSessionKey }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Could not suggest reply')
      setInput(json.suggestion || '')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Suggestion failed')
    } finally {
      setSuggesting(false)
    }
  }

  const handleResumeAi = async () => {
    if (!activeSessionKey) return
    await fetch(
      `/api/messages?sessionKey=${encodeURIComponent(activeSessionKey)}&readerType=admin&action=resume_ai`,
      { method: 'PATCH' }
    )
    toast.success('Handed conversation back to Winder AI')
    fetchThreads()
  }

  const activeThread = threads.find((t) => t.sessionKey === activeSessionKey)

  const filteredThreads = threads.filter(
    (t) =>
      t.customerName.toLowerCase().includes(search.toLowerCase()) ||
      (t.phone && t.phone.includes(search)) ||
      (t.escalationSummary && t.escalationSummary.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-6rem)] gap-4">
      {/* Left Pane: Thread List */}
      <div
        className={`w-full md:w-1/3 lg:w-1/4 glass-card flex flex-col overflow-hidden shadow-xs ${
          activeSessionKey ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-border/40 shrink-0">
          <h2 className="text-lg font-black text-foreground mb-3 flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-primary" /> Customer &amp; AI Chats
          </h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search name, phone..."
              className="w-full pl-9 pr-4 py-2 bg-muted/50 border border-border/50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-border/30">
          {filteredThreads.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <p className="text-sm">No conversations yet.</p>
            </div>
          ) : (
            filteredThreads.map((thread) => (
              <button
                key={thread.sessionKey}
                onClick={() => setActiveSessionKey(thread.sessionKey)}
                className={`w-full p-4 text-left hover:bg-muted/30 transition-colors flex items-start gap-3 cursor-pointer ${
                  activeSessionKey === thread.sessionKey ? 'bg-primary/5 border-l-2 border-l-primary' : ''
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <span className="font-bold text-primary">
                    {thread.customerName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-sm text-foreground truncate">
                      {thread.customerName}
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {new Date(thread.lastMessageTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    {thread.needsAdmin && (
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400">
                        AI Escalated
                      </span>
                    )}
                    {!thread.userId && (
                      <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        Guest
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-1">{thread.lastMessage}</p>
                </div>
                {thread.unreadCount > 0 && (
                  <div className="bg-primary text-primary-foreground text-[10px] font-bold h-5 w-5 rounded-full flex items-center justify-center shrink-0">
                    {thread.unreadCount}
                  </div>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Pane: Chat Thread */}
      <div
        className={`flex-1 min-w-0 glass-card flex flex-col overflow-hidden shadow-xs relative ${
          activeSessionKey ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeSessionKey ? (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
            <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
              <MessageCircle className="h-8 w-8 opacity-50" />
            </div>
            <p className="font-medium text-foreground">Select a conversation</p>
            <p className="text-sm mt-1">AI-escalated customer chats appear at the top.</p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="p-4 border-b border-border/40 flex flex-wrap items-center justify-between gap-2 bg-muted/10 shrink-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSessionKey(null)}
                  className="md:hidden p-1.5 rounded-lg hover:bg-muted text-foreground"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <span className="font-bold text-primary">
                    {activeThread?.customerName.charAt(0).toUpperCase() || 'V'}
                  </span>
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-sm">
                    {activeThread?.customerName || 'Visitor'}
                  </h3>
                  {activeThread?.phone && (
                    <a
                      href={`https://wa.me/91${activeThread.phone.replace(/[^0-9]/g, '').slice(-10)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-emerald-600 hover:underline flex items-center gap-1 mt-0.5 font-medium"
                    >
                      <Phone className="h-3 w-3" /> {activeThread.phone} (WhatsApp)
                    </a>
                  )}
                </div>
              </div>

              {activeThread?.aiPaused && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleResumeAi}
                  className="h-8 text-xs rounded-full"
                >
                  <Bot className="h-3.5 w-3.5 mr-1.5" /> Hand Back to AI
                </Button>
              )}
            </div>

            {/* AI Escalation Summary Banner */}
            {activeThread?.escalationSummary && (
              <div className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/30 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 shrink-0">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  <strong>AI Brief:</strong> {activeThread.escalationSummary}
                </span>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/5">
              {messages.length === 0 ? (
                <div className="text-center text-muted-foreground mt-10">No messages found.</div>
              ) : (
                messages.map((msg) => {
                  const isStaff = msg.sender_type === 'admin' || msg.sender_type === 'ai'
                  const isAi = msg.sender_type === 'ai'
                  return (
                    <div key={msg.id} className={`flex ${isStaff ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 ${
                          msg.sender_type === 'admin'
                            ? 'bg-primary text-primary-foreground rounded-tr-sm'
                            : isAi
                            ? 'bg-blue-600/15 border border-blue-500/30 text-foreground rounded-tr-sm'
                            : 'bg-card border border-border/50 text-foreground rounded-tl-sm'
                        }`}
                      >
                        <p className="text-[9px] font-bold uppercase tracking-wider opacity-70 mb-0.5">
                          {msg.sender_type === 'admin' ? 'Shop Owner' : isAi ? 'Winder AI' : 'Customer'}
                        </p>
                        <p className="text-[13px] sm:text-[14px] leading-relaxed whitespace-pre-wrap">
                          {msg.message}
                        </p>
                        {isAi && msg.metadata?.products && msg.metadata.products.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-blue-500/20 flex flex-wrap gap-1.5">
                            {msg.metadata.products.map((p) => (
                              <span
                                key={p.id}
                                className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-background/70 border border-border/60 text-foreground"
                              >
                                {p.name} • ₹{Number(p.price || 0).toLocaleString('en-IN')}
                              </span>
                            ))}
                          </div>
                        )}
                        <span className="text-[10px] mt-1 flex items-center gap-1 opacity-70 justify-end">
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {msg.sender_type === 'admin' &&
                            (msg.is_read ? <CheckCheck className="h-3 w-3" /> : <Check className="h-3 w-3" />)}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <div className="p-3 sm:p-4 bg-transparent border-t border-border/40 shrink-0 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={suggesting}
                  onClick={handleSuggestReply}
                  className="h-7 text-xs rounded-full border-primary/40 text-primary"
                >
                  {suggesting ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3 mr-1" />
                  )}
                  AI Suggest Reply (Groq)
                </Button>
                <button
                  type="button"
                  onClick={() => setInput('Hi! How can we help you today?')}
                  className="text-xs bg-muted/50 border border-border/50 px-3 py-1 rounded-full hover:bg-muted font-medium"
                >
                  Greeting
                </button>
                <button
                  type="button"
                  onClick={() => setInput('Your order is being processed and will be shipped soon.')}
                  className="text-xs bg-muted/50 border border-border/50 px-3 py-1 rounded-full hover:bg-muted font-medium"
                >
                  Shipping Update
                </button>
              </div>

              <form onSubmit={handleSend} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Reply to customer (pauses AI automatically)..."
                  className="flex-1 bg-muted/30 border border-border/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <Button type="submit" className="rounded-xl h-11 px-5 font-bold" disabled={isLoading || !input.trim()}>
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 sm:mr-2" />}
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
