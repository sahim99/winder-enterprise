import { Suspense } from 'react'
import type { Metadata } from 'next'
import { Cormorant_Garamond, Outfit } from 'next/font/google'
import './globals.css'
import { NavbarWrapper } from '@/components/layout/NavbarWrapper'
import { Toaster } from '@/components/ui/sonner'
import { PromoBannerWrapper } from '@/components/layout/PromoBannerWrapper'
import { ThemeProvider } from '@/components/theme-provider'
import { MobileBottomNav } from '@/components/layout/MobileBottomNav'
import { AuthProvider } from '@/providers/AuthProvider'
import { GlobalChatWrapper } from '@/components/account/GlobalChatWrapper'
import { QuickViewModal } from '@/components/products/QuickViewModal'

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
})

export const metadata: Metadata = {
  title: { default: 'Winder Enterprise — Fine Furniture & Home Appliances', template: '%s | Winder Enterprise' },
  description:
    'Warm editorial furniture & smart home appliances crafted for modern Indian homes. Showroom in Jangipur, Murshidabad, West Bengal.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${outfit.variable} ${cormorant.variable} font-sans antialiased selection:bg-[#D5B98C]/40`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <AuthProvider>
            <Suspense fallback={null}>
              <PromoBannerWrapper />
            </Suspense>
            <Suspense fallback={null}>
              <NavbarWrapper />
            </Suspense>
            <main className="min-h-screen pb-16 md:pb-0">{children}</main>
            <MobileBottomNav />
            <GlobalChatWrapper />
            <QuickViewModal />
            <Toaster />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
