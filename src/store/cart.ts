'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Product } from '@/types/supabase'

export type CartProduct = Pick<Product, 'id' | 'name' | 'price' | 'images' | 'slug'> & {
  stock?: number
  hsn_code?: string | null
  gst_rate?: number
}

export type CartItem = {
  product: CartProduct
  quantity: number
}

type CartStore = {
  items: CartItem[]
  addItem: (product: CartProduct, quantity?: number) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  totalItems: () => number
  totalPrice: () => number
  isOpen: boolean
  setIsOpen: (open: boolean) => void
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      setIsOpen: (open) => set({ isOpen: open }),

      addItem: (product, quantity = 1) => {
        set((state) => {
          const existing = state.items.find((i) => i.product.id === product.id)
          const maxStock = product.stock ?? existing?.product.stock
          if (maxStock !== undefined && maxStock <= 0) return state

          if (existing) {
            const desired = existing.quantity + quantity
            const capped = maxStock !== undefined ? Math.min(desired, maxStock) : desired
            return {
              items: state.items.map((i) =>
                i.product.id === product.id
                  ? { ...i, product: { ...i.product, ...product }, quantity: capped }
                  : i
              ),
            }
          }
          const initialQty = maxStock !== undefined ? Math.min(quantity, maxStock) : quantity
          return { items: [...state.items, { product, quantity: initialQty }] }
        })
      },

      removeItem: (productId) => {
        set((state) => ({ items: state.items.filter((i) => i.product.id !== productId) }))
      },

      updateQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId)
          return
        }
        set((state) => ({
          items: state.items.map((i) => {
            if (i.product.id !== productId) return i
            const maxStock = i.product.stock
            const capped = maxStock !== undefined ? Math.min(quantity, maxStock) : quantity
            return { ...i, quantity: capped }
          }),
        }))
      },

      clearCart: () => set({ items: [] }),

      totalItems: () => get().items.reduce((sum, i) => sum + i.quantity, 0),

      totalPrice: () => get().items.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    }),
    {
      name: 'winder-cart',
    }
  )
)
