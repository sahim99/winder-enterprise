'use client'

import { create } from 'zustand'

type UiStore = {
  bottomNavVisible: boolean
  setBottomNavVisible: (visible: boolean) => void
}

export const useUiStore = create<UiStore>((set) => ({
  bottomNavVisible: true,
  setBottomNavVisible: (visible) => set({ bottomNavVisible: visible }),
}))
