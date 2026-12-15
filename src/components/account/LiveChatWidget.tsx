'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  X,
  Send,
  Phone,
  Loader2,
  ShoppingBag,
  UserCheck,
  ExternalLink,
} from 'lucide-react'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { useCartStore } from '@/store/cart'
import { useUiStore } from '@/store/ui'
import { formatPrice } from '@/lib/utils'
import { toast } from 'sonner'
import { FuturisticAiLogo } from '@/components/chat/FuturisticAiLogo'
import type { Profile } from '@/types/supabase'

interface ChatProductCard {
  id: string
  name: string
  slug: string
  price: number
  stock: number
  image: string
  hsn_code?: string
  gst_rate?: number
  category?: string
}

interface ChatMessage {
  id: string
  message: string
  sender_type: 'customer' | 'ai' | 'admin'
  created_at: string
  is_read?: boolean
  metadata?: {
    products?: ChatProductCard[]
    escalated?: boolean
    escalation_summary?: string | null
  } | null
}

function getOrCreateGuestId(): string {
  if (typeof window === 'undefined') return ''
  let id = localStorage.getItem('winder_guest_chat_id')
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem('winder_guest_chat_id', id)
  }
  return id
}

export function LiveChatWidget({ profile, userId }: { profile: Profile | null; userId?: string }) {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [showContactCard, setShowContactCard] = useState(false)
  const [guestId, setGuestId] = useState('')
  const [guestName, setGuestName] = useState('')
  const [phone, setPhone] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [quickReplies, setQuickReplies] = useState<string[]>([])
  const [aiPaused, setAiPaused] = useState(false)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const bottomNavVisible = useUiStore((s) => s.bottomNavVisible)

  const isHiddenRoute =
    pathname?.startsWith('/admin') || pathname === '/login' || pathname === '/register'

  useEffect(() => {
    const t = setTimeout(() => {
      setGuestId(getOrCreateGuestId())
      const storedName = typeof window !== 'undefined' ? localStorage.getItem('winder_customer_name') : null
      if (profile?.name) setGuestName(profile.name)
      else if (storedName) setGuestName(storedName)

      const storedPhone = typeof window !== 'undefined' ? localStorage.getItem('winder_customer_phone') : null
      if (profile?.phone) setPhone(profile.phone)
      else if (storedPhone) setPhone(storedPhone)
    }, 0)
    return () => clearTimeout(t)
  }, [profile])

  const fetchHistory = async (markRead: boolean) => {
    if (!userId && !guestId) return
    try {
      const qs = guestId ? `&guestSessionId=${encodeURIComponent(guestId)}` : ''
      const res = await fetch(`/api/messages?_t=${Date.now()}${qs}`, { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data.messages) && data.messages.length > 0) {
        setMessages(data.messages)
      }
      setAiPaused(Boolean(data.aiPaused))
      const nextUnread = Number(data.unreadCount || 0)
      setUnreadCount(nextUnread)

      if (markRead && nextUnread > 0) {
        await fetch(`/api/messages?readerType=customer${qs}`, { method: 'PATCH' })
        setUnreadCount(0)
      }
    } catch {
      // ignore transient network errors
    }
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('winder-chat-unread', { detail: unreadCount }))
    }
  }, [unreadCount])

  useEffect(() => {
    if (isHiddenRoute || (!userId && !guestId)) return
    const init = setTimeout(() => fetchHistory(isOpen), 0)
    if (!isOpen) return () => clearTimeout(init)
    const interval = setInterval(() => fetchHistory(true), 8000)
    return () => {
      clearTimeout(init)
      clearInterval(interval)
    }
  }, [isOpen, userId, guestId, isHiddenRoute])

  useEffect(() => {
    const handleOpen = () => setIsOpen(true)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('open-winder-chat', handleOpen)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('open-winder-chat', handleOpen)
      window.removeEventListener('keydown', handleKey)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isOpen, showContactCard])

  if (isHiddenRoute) return null

  const sendMessageToAi = async (textToSend: string, forceEscalate = false) => {
    const clean = textToSend.trim()
    if (!clean || isLoading) return

    const optimisticUser: ChatMessage = {
      id: `local-${Date.now()}`,
      message: clean,
      sender_type: 'customer',
      created_at: new Date().toISOString(),
    }

    const historyForModel = messages
      .filter((m) => m.sender_type === 'customer' || m.sender_type === 'ai')
      .slice(-8)
      .map((m) => ({
        role: m.sender_type === 'customer' ? ('user' as const) : ('assistant' as const),
        content: m.message,
      }))

    setMessages((prev) => [...prev, optimisticUser])
    setInput('')
    setQuickReplies([])
    setIsLoading(true)

    try {
      const res = await fetch('/api/chat/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: historyForModel,
          guestSessionId: guestId || getOrCreateGuestId(),
          customerName: guestName || undefined,
          phone: phone || undefined,
          forceEscalate,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to reply')

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        message: json.reply,
        sender_type: 'ai',
        created_at: new Date().toISOString(),
        metadata: {
          products: json.products || [],
          escalated: Boolean(json.escalated),
          escalation_summary: json.escalationSummary || null,
        },
      }
      setMessages((prev) => [...prev, aiMsg])
      setAiPaused(Boolean(json.aiPaused))
      setQuickReplies(Array.isArray(json.quickReplies) ? json.quickReplies : [])

      if (json.escalated && !phone) {
        setShowContactCard(true)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send message')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessageToAi(input)
  }

  const handleTalkToOwner = () => {
    if (!phone) {
      setShowContactCard(true)
      return
    }
    sendMessageToAi('Please connect me with the shop owner.', true)
  }

  const handleSwitchBackToAi = async () => {
    try {
      const qs = guestId ? `&guestSessionId=${encodeURIComponent(guestId)}` : ''
      await fetch(`/api/messages?readerType=customer&action=resume_ai${qs}`, { method: 'PATCH' })
      setAiPaused(false)
      toast.success('Winder AI is active again')
    } catch {
      toast.error('Could not resume AI mode')
    }
  }

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10)
    if (cleanPhone.length !== 10) {
      toast.error('Please enter a valid 10-digit mobile number')
      return
    }
    setPhone(cleanPhone)
    if (typeof window !== 'undefined') {
      localStorage.setItem('winder_customer_phone', cleanPhone)
      if (guestName.trim()) localStorage.setItem('winder_customer_name', guestName.trim())
    }
    setShowContactCard(false)

    try {
      await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderType: 'customer',
          phone: cleanPhone,
          customerName: guestName.trim() || undefined,
          guestSessionId: guestId || getOrCreateGuestId(),
        }),
      })
      toast.success('Contact details sent to Shop Owner')
      await sendMessageToAi(`Connect me with the shop owner (Phone: ${cleanPhone})`, true)
    } catch {
      toast.error('Could not save phone number')
    }
  }

  const handleAddCardToCart = (prod: ChatProductCard) => {
    if (prod.stock <= 0) {
      toast.error('This item is currently out of stock')
      return
    }
    useCartStore.getState().addItem({
      id: prod.id,
      name: prod.name,
      price: prod.price,
      images: prod.image ? [prod.image] : [],
      slug: prod.slug,
      stock: prod.stock,
      hsn_code: prod.hsn_code,
      gst_rate: prod.gst_rate,
    })
    toast.success('Added to Cart', { description: prod.name })
  }

  return (
    <>
      {/* Refined Floating AI Capsule (Exclusively floating at bottom-right; coordinated above MobileBottomNav on mobile) */}
      <div
        className={`fixed right-4 md:right-6 z-40 transition-all duration-300 ${
          bottomNavVisible ? 'bottom-24 md:bottom-6' : 'bottom-4 md:bottom-6'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Winder AI Assistant"
          className="btn-press group relative flex items-center gap-2.5 pl-2 pr-4 py-1.5 rounded-full bg-[#20231E]/95 backdrop-blur-xl border border-[#D5B98C]/35 hover:border-[#D5B98C]/70 shadow-[0_12px_32px_rgba(32,35,30,0.28),0_0_20px_rgba(213,185,140,0.16)] text-[#F7F5F0] transition-[transform,border-color,box-shadow] duration-250 hover:-translate-y-0.5 cursor-pointer"
        >
          <FuturisticAiLogo size="sm" active={isOpen} />
          <div className="text-left pr-0.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold tracking-wide text-[#F7F5F0]">
                Winder AI
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </div>
            <p className="text-[10px] font-medium text-[#C8C3B8] leading-tight">
              {aiPaused ? 'Owner Connected' : 'Concierge'}
            </p>
          </div>
        </button>
        {unreadCount > 0 && !isOpen && (
          <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[11px] font-bold h-6 min-w-[24px] flex items-center justify-center px-1.5 rounded-full shadow-lg border-2 border-background tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </div>

      {/* Chat Drawer (Desktop corner card / Mobile fullscreen sheet) */}
      {isOpen && (
        <div
          style={{
            transformOrigin: 'bottom right',
            transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
          }}
          className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-[70] w-full sm:w-[400px] h-[100dvh] sm:h-[620px] sm:max-h-[calc(100vh-4rem)] flex flex-col bg-card sm:rounded-3xl shadow-2xl border-t sm:border border-border overflow-hidden animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-250"
          role="dialog"
          aria-modal="true"
          aria-label="Winder AI Assistant"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#20231E] via-[#2B3324] to-[#343E2C] p-4 flex items-center justify-between text-[#F7F5F0] shrink-0 border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                {aiPaused ? (
                  <div className="w-10 h-10 rounded-full bg-[#D5B98C]/15 border border-[#D5B98C]/40 flex items-center justify-center">
                    <UserCheck className="h-5 w-5 text-[#D5B98C]" />
                  </div>
                ) : (
                  <FuturisticAiLogo size="md" active />
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-[#20231E] rounded-full z-20" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-sm truncate flex items-center gap-1.5">
                  {aiPaused ? 'Winder Shop Owner' : 'Winder AI Concierge'}
                </h3>
                <p className="text-[10px] text-[#C8C3B8] truncate">
                  {aiPaused ? 'Human support active • Saved in inbox' : 'Catalog, room styling, orders & GST'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {aiPaused ? (
                <button
                  type="button"
                  onClick={handleSwitchBackToAi}
                  className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 transition-colors cursor-pointer"
                >
                  Ask AI
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleTalkToOwner}
                  className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  Talk to Owner
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close chat"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Inline Contact Capture Card (When escalating without phone) */}
          {showContactCard && (
            <form
              onSubmit={handleSaveContact}
              className="p-3.5 bg-amber-500/10 border-b border-amber-500/30 space-y-2.5 shrink-0"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-primary" /> Share mobile so Shop Owner can reply/call:
                </p>
                <button
                  type="button"
                  onClick={() => setShowContactCard(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Your name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs outline-none"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  placeholder="10-digit mobile"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs outline-none"
                />
              </div>
              <Button type="submit" size="sm" className="w-full h-8 text-xs font-bold rounded-lg">
                Connect to Shop Owner
              </Button>
            </form>
          )}

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/20">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground mt-6 space-y-4">
                <div className="mx-auto flex justify-center">
                  <FuturisticAiLogo size="lg" active />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">Namaste! Welcome to Winder Enterprise</p>
                  <p className="text-xs mt-1">
                    Ask in English, Hindi, or Hinglish for furniture, electronics, prices, orders, or custom quotes.
                  </p>
                </div>

                <div className="space-y-2 pt-2 text-left">
                  {[
                    'Show solid teak wood sofas',
                    'Best king size beds in stock',
                    'Track my latest order',
                    'Do you deliver across West Bengal with GST bill?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessageToAi(prompt)}
                      className="text-xs bg-card border border-border/60 px-3.5 py-2.5 rounded-xl hover:border-primary/50 hover:bg-muted/40 transition-colors w-full text-left font-medium text-foreground cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isCustomer = msg.sender_type === 'customer'
                const isAdminMsg = msg.sender_type === 'admin'
                const recProducts = msg.metadata?.products || []

                return (
                  <div key={msg.id} className="space-y-2">
                    <div className={`flex ${isCustomer ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${isCustomer
                          ? 'bg-primary text-primary-foreground rounded-tr-sm'
                          : isAdminMsg
                            ? 'bg-emerald-600 text-white rounded-tl-sm shadow-xs'
                            : 'bg-card border border-border/60 text-foreground rounded-tl-sm shadow-xs'
                          }`}
                      >
                        {!isCustomer && (
                          <p
                            className={`text-[9px] font-bold uppercase tracking-wider mb-1 ${isAdminMsg ? 'text-emerald-100' : 'text-primary'
                              }`}
                          >
                            {isAdminMsg ? 'Shop Owner' : 'Winder AI'}
                          </p>
                        )}
                        <p className="text-[13px] leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                        <span
                          className={`text-[9px] mt-1 block ${isCustomer
                            ? 'text-primary-foreground/70 text-right'
                            : isAdminMsg
                              ? 'text-emerald-100/80'
                              : 'text-muted-foreground'
                            }`}
                        >
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Product Recommendation Mini-Cards */}
                    {recProducts.length > 0 && (
                      <div className="space-y-2 pl-1">
                        {recProducts.map((prod) => (
                          <div
                            key={prod.id}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-card border border-border/60 shadow-xs"
                          >
                            <div className="h-12 w-12 rounded-lg bg-muted/40 overflow-hidden shrink-0 border border-border/40">
                              {prod.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={prod.image} alt={prod.name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-[10px] text-muted-foreground">
                                  Img
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-foreground truncate">{prod.name}</p>
                              <p className="text-xs font-bold text-primary">
                                {formatPrice(prod.price)}
                                <span className="text-[10px] font-normal text-muted-foreground ml-1.5">
                                  {prod.stock > 0 ? `${prod.stock} left` : 'Out of stock'}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleAddCardToCart(prod)}
                                disabled={prod.stock <= 0}
                                className="h-8 px-2.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                                title="Add to cart"
                              >
                                <ShoppingBag className="h-3 w-3" /> Add
                              </button>
                              <Link
                                href={`/products/${prod.slug}`}
                                onClick={() => setIsOpen(false)}
                                className="h-8 w-8 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                                title="View product"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-card border border-border/60 rounded-2xl rounded-tl-sm px-3.5 py-2.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Thinking...
                </div>
              </div>
            )}

            {quickReplies.length > 0 && !isLoading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {quickReplies.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    onClick={() => sendMessageToAi(qr)}
                    className="text-[11px] font-medium px-3 py-1 rounded-full bg-card border border-border/70 hover:border-primary/50 text-foreground transition-colors cursor-pointer"
                  >
                    {qr}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3 bg-card border-t border-border/50 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="text"
                placeholder={aiPaused ? 'Message Shop Owner...' : 'Ask about sofas, prices, orders...'}
                className="flex-1 h-10 bg-muted/50 border border-border/50 rounded-full px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <Button
                type="submit"
                size="icon"
                className="rounded-full h-10 w-10 shrink-0"
                disabled={isLoading || !input.trim()}
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
