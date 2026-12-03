'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Calendar, Receipt, PackagePlus, FileText, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  aggregateGstReport,
  getCurrentMonthRangeIst,
  getIndianFinancialYearLabel,
  getIstDateString,
} from '@/lib/gst-engine'
import type { Order, Product, ShopGstSettings, StockPurchase } from '@/types/supabase'
import { GstSummaryTab } from './GstSummaryTab'
import { StockPurchasesTab } from './StockPurchasesTab'
import { SalesHsnTab } from './SalesHsnTab'
import { GstSettingsTab } from './GstSettingsTab'

interface GstPortalClientProps {
  initialFrom: string
  initialTo: string
  orders: Order[]
  purchases: StockPurchase[]
  products: Product[]
  settings: ShopGstSettings
}

type TabKey = 'summary' | 'purchases' | 'sales' | 'settings'

export function GstPortalClient({
  initialFrom,
  initialTo,
  orders,
  purchases,
  products,
  settings,
}: GstPortalClientProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabKey>('summary')
  const [from, setFrom] = useState(initialFrom)
  const [to, setTo] = useState(initialTo)

  const report = aggregateGstReport(orders, purchases, settings)

  function applyRange(newFrom: string, newTo: string) {
    setFrom(newFrom)
    setTo(newTo)
    router.push(`/admin/gst?from=${newFrom}&to=${newTo}`)
  }

  function selectPreset(preset: 'this_month' | 'last_month' | 'this_fy') {
    if (preset === 'this_month') {
      const r = getCurrentMonthRangeIst()
      applyRange(r.from, r.to)
    } else if (preset === 'last_month') {
      const todayIst = getIstDateString(new Date())
      const [yStr, mStr] = todayIst.split('-')
      let y = Number(yStr)
      let m = Number(mStr) - 1
      if (m === 0) {
        m = 12
        y -= 1
      }
      const lastDay = new Date(y, m, 0).getDate()
      const mm = String(m).padStart(2, '0')
      applyRange(`${y}-${mm}-01`, `${y}-${mm}-${String(lastDay).padStart(2, '0')}`)
    } else {
      const fy = getIndianFinancialYearLabel(new Date())
      applyRange(fy.startDate, fy.endDate)
    }
  }

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Receipt }> = [
    { key: 'summary', label: 'GST Summary & CA Export', icon: Receipt },
    { key: 'purchases', label: 'Stock Imports (Input ITC)', icon: PackagePlus },
    { key: 'sales', label: 'Sales & HSN Register', icon: FileText },
    { key: 'settings', label: 'Shop GST Settings', icon: Settings },
  ]

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header + Period Controls */}
      <div className="glass-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
              GST &amp; Tax Management
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Track Output GST on sales, record Stock Imports for Input ITC, and export CA-ready GSTR-1 &amp; GSTR-3B reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => selectPreset('this_month')}>
              This Month
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => selectPreset('last_month')}>
              Last Month
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => selectPreset('this_fy')}>
              Full Financial Year
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-40 h-8 text-xs"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-40 h-8 text-xs"
          />
          <Button size="sm" className="h-8 text-xs font-bold" onClick={() => applyRange(from, to)}>
            Apply Period
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-card border border-border/50 text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'summary' && (
        <GstSummaryTab
          report={report}
          from={from}
          to={to}
          hasGstin={Boolean(settings.gstin && settings.gstin.trim().length === 15)}
        />
      )}

      {activeTab === 'purchases' && (
        <StockPurchasesTab
          products={products}
          purchases={purchases}
          shopState={settings.state || 'West Bengal'}
        />
      )}

      {activeTab === 'sales' && <SalesHsnTab orders={orders} report={report} />}

      {activeTab === 'settings' && <GstSettingsTab settings={settings} />}
    </div>
  )
}
