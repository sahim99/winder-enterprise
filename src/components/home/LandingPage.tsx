'use client'

import { useEffect, useState } from 'react'
import type { Product } from '@/types/supabase'
import dynamic from 'next/dynamic'
import MobileShowroom from './MobileShowroom'

const ScrollShowroom = dynamic(() => import('./ScrollShowroom'), { ssr: false })

interface LandingPageProps {
  fashion?: Product[]
  furniture?: Product[]
  electronics?: Product[]
  essentials?: Product[]
}

export function LandingPage({
  fashion = [],
  furniture = [],
  electronics = [],
  essentials = [],
}: LandingPageProps) {
  const [isMobile, setIsMobile] = useState<boolean | null>(null)

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  if (isMobile === null) {
    return (
      <div className="min-h-[calc(100dvh-6.25rem)] bg-background flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 mx-auto rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Entering 3D Showroom…
          </p>
        </div>
      </div>
    )
  }

  if (isMobile) {
    return (
      <MobileShowroom
        fashion={fashion}
        furniture={furniture}
        electronics={electronics}
        essentials={essentials}
      />
    )
  }

  return (
    <ScrollShowroom
      fashion={fashion}
      furniture={furniture}
      electronics={electronics}
      essentials={essentials}
    />
  )
}
