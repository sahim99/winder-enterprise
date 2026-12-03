import type { Order, ShopGstSettings, StockPurchase } from '@/types/supabase'

export const INDIAN_STATES: Array<{ code: string; name: string }> = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
]

export const GST_SLABS = [0, 5, 12, 18, 28] as const

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function validateGstin(gstin: string | null | undefined): boolean {
  if (!gstin) return false
  return GSTIN_REGEX.test(gstin.trim().toUpperCase())
}

export function getStateCodeFromName(stateName: string | null | undefined): string {
  if (!stateName) return '19'
  const normalized = stateName.trim().toLowerCase()
  const match = INDIAN_STATES.find((s) => s.name.toLowerCase() === normalized)
  return match?.code ?? '19'
}

export function getStateFromGstin(gstin: string | null | undefined): { code: string; name: string } | null {
  if (!gstin || gstin.trim().length < 2) return null
  const code = gstin.trim().slice(0, 2)
  return INDIAN_STATES.find((s) => s.code === code) ?? null
}

export function formatPlaceOfSupply(stateName: string | null | undefined): string {
  const name = stateName?.trim() || 'West Bengal'
  const code = getStateCodeFromName(name)
  return `${code}-${name}`
}

/**
 * Ported from WinderInvoice num_to_words (Indian Lakh / Crore system).
 */
export function numToWordsINR(num: number): string {
  const safeNum = Number.isFinite(num) ? Math.max(0, num) : 0
  if (safeNum === 0) return 'Rupees Zero Only'

  const words: Record<number, string> = {
    0: '',
    1: 'One',
    2: 'Two',
    3: 'Three',
    4: 'Four',
    5: 'Five',
    6: 'Six',
    7: 'Seven',
    8: 'Eight',
    9: 'Nine',
    10: 'Ten',
    11: 'Eleven',
    12: 'Twelve',
    13: 'Thirteen',
    14: 'Fourteen',
    15: 'Fifteen',
    16: 'Sixteen',
    17: 'Seventeen',
    18: 'Eighteen',
    19: 'Nineteen',
    20: 'Twenty',
    30: 'Thirty',
    40: 'Forty',
    50: 'Fifty',
    60: 'Sixty',
    70: 'Seventy',
    80: 'Eighty',
    90: 'Ninety',
  }

  function getWords(n: number): string {
    if (n === 0) return ''
    if (n < 20) return words[n]
    if (n < 100) {
      return words[Math.floor(n / 10) * 10] + (n % 10 !== 0 ? ` ${words[n % 10]}` : '')
    }
    if (n < 1000) {
      return `${words[Math.floor(n / 100)]} Hundred${n % 100 !== 0 ? ` ${getWords(n % 100)}` : ''}`
    }
    if (n < 100000) {
      return `${getWords(Math.floor(n / 1000))} Thousand${n % 1000 !== 0 ? ` ${getWords(n % 1000)}` : ''}`
    }
    if (n < 10000000) {
      return `${getWords(Math.floor(n / 100000))} Lakh${n % 100000 !== 0 ? ` ${getWords(n % 100000)}` : ''}`
    }
    return `${getWords(Math.floor(n / 10000000))} Crore${n % 10000000 !== 0 ? ` ${getWords(n % 10000000)}` : ''}`
  }

  const numInt = Math.floor(safeNum)
  const numDec = Math.round((safeNum - numInt) * 100)

  let result = `Rupees ${getWords(numInt) || 'Zero'}`
  if (numDec > 0) {
    result += ` and ${getWords(numDec)} Paise`
  }
  return `${result} Only`
}

export interface GstLineInput {
  unitPrice: number
  quantity: number
  gstRate: number
  isInterstate: boolean
  taxInclusive: boolean
}

export interface GstLineBreakdown {
  taxableValue: number
  cgstRate: number
  cgstAmount: number
  sgstRate: number
  sgstAmount: number
  igstRate: number
  igstAmount: number
  totalTax: number
  lineTotal: number
}

export function calculateGstLineItem(input: GstLineInput): GstLineBreakdown {
  const rate = Math.max(0, input.gstRate || 0)
  const qty = Math.max(0, input.quantity || 0)
  const price = Math.max(0, input.unitPrice || 0)

  let taxableValue: number
  let totalTax: number
  let lineTotal: number

  if (input.taxInclusive) {
    lineTotal = round2(price * qty)
    taxableValue = round2(lineTotal / (1 + rate / 100))
    totalTax = round2(lineTotal - taxableValue)
  } else {
    taxableValue = round2(price * qty)
    totalTax = round2(taxableValue * (rate / 100))
    lineTotal = round2(taxableValue + totalTax)
  }

  if (input.isInterstate) {
    return {
      taxableValue,
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate: rate,
      igstAmount: totalTax,
      totalTax,
      lineTotal,
    }
  }

  const cgstAmount = round2(totalTax / 2)
  const sgstAmount = round2(totalTax - cgstAmount)
  return {
    taxableValue,
    cgstRate: rate / 2,
    cgstAmount,
    sgstRate: rate / 2,
    sgstAmount,
    igstRate: 0,
    igstAmount: 0,
    totalTax,
    lineTotal,
  }
}

export function calculateOrderGstTotals(
  items: GstLineInput[]
): {
  taxableTotal: number
  cgstTotal: number
  sgstTotal: number
  igstTotal: number
  rawTotal: number
  roundOff: number
  grandTotal: number
} {
  let taxableTotal = 0
  let cgstTotal = 0
  let sgstTotal = 0
  let igstTotal = 0
  let rawTotal = 0

  for (const item of items) {
    const line = calculateGstLineItem(item)
    taxableTotal = round2(taxableTotal + line.taxableValue)
    cgstTotal = round2(cgstTotal + line.cgstAmount)
    sgstTotal = round2(sgstTotal + line.sgstAmount)
    igstTotal = round2(igstTotal + line.igstAmount)
    rawTotal = round2(rawTotal + line.lineTotal)
  }

  const grandTotal = Math.round(rawTotal)
  const roundOff = round2(grandTotal - rawTotal)

  return { taxableTotal, cgstTotal, sgstTotal, igstTotal, rawTotal, roundOff, grandTotal }
}

export interface TaxHeads {
  igst: number
  cgst: number
  sgst: number
}

export interface Rule88AResult {
  output: TaxHeads
  input: TaxHeads
  itcUtilized: TaxHeads
  cashPayable: TaxHeads
  totalCashPayable: number
  closingItc: TaxHeads
  totalClosingItc: number
}

/**
 * Indian GST Rule 88A / Section 49 ITC Utilization Order:
 * 1. IGST credit -> Output IGST -> Output CGST -> Output SGST
 * 2. CGST credit -> Output CGST -> Output IGST (never SGST)
 * 3. SGST credit -> Output SGST -> Output IGST (never CGST)
 */
export function calculateRule88ASetOff(output: TaxHeads, input: TaxHeads): Rule88AResult {
  let remOutIgst = Math.max(0, round2(output.igst))
  let remOutCgst = Math.max(0, round2(output.cgst))
  let remOutSgst = Math.max(0, round2(output.sgst))

  let remInIgst = Math.max(0, round2(input.igst))
  let remInCgst = Math.max(0, round2(input.cgst))
  let remInSgst = Math.max(0, round2(input.sgst))

  // Step 1: Utilize IGST ITC against Output IGST first
  const igstOnIgst = Math.min(remInIgst, remOutIgst)
  remInIgst = round2(remInIgst - igstOnIgst)
  remOutIgst = round2(remOutIgst - igstOnIgst)

  // Apply remaining IGST ITC to CGST/SGST shortfalls after their own credits (CBIC Circular 98/17/2019)
  const cgstShortfall = Math.max(0, round2(remOutCgst - remInCgst))
  const sgstShortfall = Math.max(0, round2(remOutSgst - remInSgst))

  const igstOnCgstShortfall = Math.min(remInIgst, cgstShortfall)
  remInIgst = round2(remInIgst - igstOnCgstShortfall)
  remOutCgst = round2(remOutCgst - igstOnCgstShortfall)

  const igstOnSgstShortfall = Math.min(remInIgst, sgstShortfall)
  remInIgst = round2(remInIgst - igstOnSgstShortfall)
  remOutSgst = round2(remOutSgst - igstOnSgstShortfall)

  // If IGST ITC still remains, apply against remaining Output CGST then Output SGST
  const igstOnCgstExtra = Math.min(remInIgst, remOutCgst)
  remInIgst = round2(remInIgst - igstOnCgstExtra)
  remOutCgst = round2(remOutCgst - igstOnCgstExtra)

  const igstOnSgstExtra = Math.min(remInIgst, remOutSgst)
  remInIgst = round2(remInIgst - igstOnSgstExtra)
  remOutSgst = round2(remOutSgst - igstOnSgstExtra)

  const igstOnCgst = round2(igstOnCgstShortfall + igstOnCgstExtra)
  const igstOnSgst = round2(igstOnSgstShortfall + igstOnSgstExtra)

  // Step 2: Utilize CGST ITC against Output CGST, then Output IGST
  const cgstOnCgst = Math.min(remInCgst, remOutCgst)
  remInCgst = round2(remInCgst - cgstOnCgst)
  remOutCgst = round2(remOutCgst - cgstOnCgst)

  const cgstOnIgst = Math.min(remInCgst, remOutIgst)
  remInCgst = round2(remInCgst - cgstOnIgst)
  remOutIgst = round2(remOutIgst - cgstOnIgst)

  // Step 3: Utilize SGST ITC against Output SGST, then Output IGST
  const sgstOnSgst = Math.min(remInSgst, remOutSgst)
  remInSgst = round2(remInSgst - sgstOnSgst)
  remOutSgst = round2(remOutSgst - sgstOnSgst)

  const sgstOnIgst = Math.min(remInSgst, remOutIgst)
  remInSgst = round2(remInSgst - sgstOnIgst)
  remOutIgst = round2(remOutIgst - sgstOnIgst)

  const itcUtilized: TaxHeads = {
    igst: round2(igstOnIgst + cgstOnIgst + sgstOnIgst),
    cgst: round2(igstOnCgst + cgstOnCgst),
    sgst: round2(igstOnSgst + sgstOnSgst),
  }

  const cashPayable: TaxHeads = {
    igst: remOutIgst,
    cgst: remOutCgst,
    sgst: remOutSgst,
  }

  const closingItc: TaxHeads = {
    igst: remInIgst,
    cgst: remInCgst,
    sgst: remInSgst,
  }

  return {
    output: { igst: round2(output.igst), cgst: round2(output.cgst), sgst: round2(output.sgst) },
    input: { igst: round2(input.igst), cgst: round2(input.cgst), sgst: round2(input.sgst) },
    itcUtilized,
    cashPayable,
    totalCashPayable: round2(cashPayable.igst + cashPayable.cgst + cashPayable.sgst),
    closingItc,
    totalClosingItc: round2(closingItc.igst + closingItc.cgst + closingItc.sgst),
  }
}

export function getIstDateString(ts: string | Date = new Date()): string {
  const d = typeof ts === 'string' ? new Date(ts) : ts
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${y}-${m}-${day}`
}

export function getIndianFinancialYearLabel(d: Date = new Date()): {
  fyCode: string
  fyLabel: string
  startDate: string
  endDate: string
} {
  const istStr = getIstDateString(d)
  const [yStr, mStr] = istStr.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  const startYr = month >= 4 ? year : year - 1
  const endYr = startYr + 1
  const fyCode = `${String(startYr % 100).padStart(2, '0')}${String(endYr % 100).padStart(2, '0')}`
  return {
    fyCode,
    fyLabel: `FY ${startYr}-${String(endYr).slice(-2)}`,
    startDate: `${startYr}-04-01`,
    endDate: `${endYr}-03-31`,
  }
}

export function getCurrentMonthRangeIst(): { from: string; to: string; label: string } {
  const now = new Date()
  const istStr = getIstDateString(now)
  const [yStr, mStr] = istStr.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  const lastDay = new Date(year, month, 0).getDate()
  const monthName = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    year: 'numeric',
  }).format(now)
  return {
    from: `${yStr}-${mStr}-01`,
    to: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
    label: monthName,
  }
}

export interface NormalizedOrderItem {
  product_id?: string
  name: string
  price: number
  quantity: number
  image?: string
  hsn_code: string
  gst_rate: number
  unit: string
  taxable_value: number
  cgst_amount: number
  sgst_amount: number
  igst_amount: number
  line_total: number
}

export function normalizeOrderItems(order: Order, shopState = 'West Bengal'): NormalizedOrderItem[] {
  const rawItems = Array.isArray(order.items) ? (order.items as Record<string, unknown>[]) : []
  const isInterstate =
    typeof order.is_interstate === 'boolean'
      ? order.is_interstate
      : (order.state || '').trim().toLowerCase() !== shopState.trim().toLowerCase()

  return rawItems.map((item) => {
    const qty = Number(item.quantity || 1)
    const unitPrice = Number(item.price || 0)
    const gstRate = item.gst_rate !== undefined && item.gst_rate !== null ? Number(item.gst_rate) : 18

    if (
      item.taxable_value !== undefined &&
      item.cgst_amount !== undefined &&
      item.sgst_amount !== undefined &&
      item.igst_amount !== undefined
    ) {
      return {
        product_id: (item.product_id as string) || (item.id as string) || undefined,
        name: String(item.name || 'Item'),
        price: unitPrice,
        quantity: qty,
        image: item.image ? String(item.image) : undefined,
        hsn_code: String(item.hsn_code || '9403'),
        gst_rate: gstRate,
        unit: String(item.unit || 'PCS'),
        taxable_value: Number(item.taxable_value),
        cgst_amount: Number(item.cgst_amount),
        sgst_amount: Number(item.sgst_amount),
        igst_amount: Number(item.igst_amount),
        line_total: Number(item.line_total ?? unitPrice * qty),
      }
    }

    const calc = calculateGstLineItem({
      unitPrice,
      quantity: qty,
      gstRate,
      isInterstate,
      taxInclusive: order.tax_inclusive ?? true,
    })

    return {
      product_id: (item.product_id as string) || (item.id as string) || undefined,
      name: String(item.name || 'Item'),
      price: unitPrice,
      quantity: qty,
      image: item.image ? String(item.image) : undefined,
      hsn_code: String(item.hsn_code || '9403'),
      gst_rate: gstRate,
      unit: String(item.unit || 'PCS'),
      taxable_value: calc.taxableValue,
      cgst_amount: calc.cgstAmount,
      sgst_amount: calc.sgstAmount,
      igst_amount: calc.igstAmount,
      line_total: calc.lineTotal,
    }
  })
}

export interface GstAggregationReport {
  activeOrders: Order[]
  cancelledOrders: Order[]
  activePurchases: StockPurchase[]
  outputTaxable: number
  outputTotals: TaxHeads
  outputTotalTax: number
  grossSales: number
  inputTaxable: number
  inputTotals: TaxHeads
  inputTotalTax: number
  openingItc: TaxHeads
  setOff: Rule88AResult
  b2bRows: Array<{
    customerGstin: string
    customerName: string
    invoiceNo: string
    date: string
    invoiceValue: number
    placeOfSupply: string
    rate: number
    taxableValue: number
    igst: number
    cgst: number
    sgst: number
  }>
  b2csRows: Array<{
    placeOfSupply: string
    rate: number
    taxableValue: number
    igst: number
    cgst: number
    sgst: number
    totalValue: number
    invoiceCount: number
  }>
  b2clRows: Array<{
    invoiceNo: string
    date: string
    invoiceValue: number
    placeOfSupply: string
    rate: number
    taxableValue: number
    igst: number
  }>
  creditNoteRows: Array<{
    creditNoteNo: string
    originalInvoiceNo: string
    date: string
    customerName: string
    customerGstin: string
    placeOfSupply: string
    taxableValue: number
    igst: number
    cgst: number
    sgst: number
    totalValue: number
    reason: string
  }>
  hsnRows: Array<{
    hsnCode: string
    description: string
    uqc: string
    totalQty: number
    totalValue: number
    taxableValue: number
    igst: number
    cgst: number
    sgst: number
  }>
  slabRows: Array<{
    rate: number
    taxableValue: number
    cgst: number
    sgst: number
    igst: number
    totalTax: number
    totalValue: number
  }>
}

export function aggregateGstReport(
  orders: Order[],
  purchases: StockPurchase[],
  settings?: Partial<ShopGstSettings> | null
): GstAggregationReport {
  const shopState = settings?.state || 'West Bengal'

  const activeOrders = orders.filter((o) => o.status !== 'cancelled')
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled')
  const activePurchases = purchases.filter((p) => p.status !== 'void')

  let outputTaxable = 0
  let outCgst = 0
  let outSgst = 0
  let outIgst = 0
  let grossSales = 0

  const b2bRows: GstAggregationReport['b2bRows'] = []
  const b2clRows: GstAggregationReport['b2clRows'] = []
  const b2csMap = new Map<string, GstAggregationReport['b2csRows'][number]>()
  const hsnMap = new Map<string, GstAggregationReport['hsnRows'][number]>()
  const slabMap = new Map<number, GstAggregationReport['slabRows'][number]>()

  for (const order of activeOrders) {
    const items = normalizeOrderItems(order, shopState)
    const invNo = order.invoice_no || `#${order.id.slice(0, 8).toUpperCase()}`
    const invDate = order.created_at ? getIstDateString(order.created_at) : ''
    const pos = formatPlaceOfSupply(order.state)
    const isB2B = validateGstin(order.customer_gstin)
    const isInterstate =
      typeof order.is_interstate === 'boolean'
        ? order.is_interstate
        : (order.state || '').trim().toLowerCase() !== shopState.trim().toLowerCase()
    const isB2CL = !isB2B && isInterstate && Number(order.total || 0) > 250000

    const orderTaxable =
      Number(order.taxable_total || 0) > 0
        ? Number(order.taxable_total)
        : items.reduce((s, i) => s + i.taxable_value, 0)
    const orderCgst =
      Number(order.cgst_total || 0) > 0 || Number(order.taxable_total || 0) > 0
        ? Number(order.cgst_total || 0)
        : items.reduce((s, i) => s + i.cgst_amount, 0)
    const orderSgst =
      Number(order.sgst_total || 0) > 0 || Number(order.taxable_total || 0) > 0
        ? Number(order.sgst_total || 0)
        : items.reduce((s, i) => s + i.sgst_amount, 0)
    const orderIgst =
      Number(order.igst_total || 0) > 0 || Number(order.taxable_total || 0) > 0
        ? Number(order.igst_total || 0)
        : items.reduce((s, i) => s + i.igst_amount, 0)

    outputTaxable = round2(outputTaxable + orderTaxable)
    outCgst = round2(outCgst + orderCgst)
    outSgst = round2(outSgst + orderSgst)
    outIgst = round2(outIgst + orderIgst)
    grossSales = round2(grossSales + Number(order.total || 0))

    // Group items inside order by GST rate for GSTR-1 B2B / B2CS / B2CL
    const rateGroups = new Map<
      number,
      { taxable: number; cgst: number; sgst: number; igst: number; total: number }
    >()

    for (const item of items) {
      const rg = rateGroups.get(item.gst_rate) ?? { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 }
      rg.taxable = round2(rg.taxable + item.taxable_value)
      rg.cgst = round2(rg.cgst + item.cgst_amount)
      rg.sgst = round2(rg.sgst + item.sgst_amount)
      rg.igst = round2(rg.igst + item.igst_amount)
      rg.total = round2(rg.total + item.line_total)
      rateGroups.set(item.gst_rate, rg)

      // HSN Summary
      const hsnKey = `${item.hsn_code}__${item.unit}`
      const existingHsn = hsnMap.get(hsnKey) ?? {
        hsnCode: item.hsn_code,
        description: item.name,
        uqc: item.unit,
        totalQty: 0,
        totalValue: 0,
        taxableValue: 0,
        igst: 0,
        cgst: 0,
        sgst: 0,
      }
      existingHsn.totalQty += item.quantity
      existingHsn.totalValue = round2(existingHsn.totalValue + item.line_total)
      existingHsn.taxableValue = round2(existingHsn.taxableValue + item.taxable_value)
      existingHsn.igst = round2(existingHsn.igst + item.igst_amount)
      existingHsn.cgst = round2(existingHsn.cgst + item.cgst_amount)
      existingHsn.sgst = round2(existingHsn.sgst + item.sgst_amount)
      hsnMap.set(hsnKey, existingHsn)

      // Slab Summary
      const slab = slabMap.get(item.gst_rate) ?? {
        rate: item.gst_rate,
        taxableValue: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
        totalTax: 0,
        totalValue: 0,
      }
      slab.taxableValue = round2(slab.taxableValue + item.taxable_value)
      slab.cgst = round2(slab.cgst + item.cgst_amount)
      slab.sgst = round2(slab.sgst + item.sgst_amount)
      slab.igst = round2(slab.igst + item.igst_amount)
      slab.totalTax = round2(slab.cgst + slab.sgst + slab.igst)
      slab.totalValue = round2(slab.totalValue + item.line_total)
      slabMap.set(item.gst_rate, slab)
    }

    for (const [rate, rg] of rateGroups.entries()) {
      if (isB2B) {
        b2bRows.push({
          customerGstin: (order.customer_gstin || '').toUpperCase(),
          customerName: order.customer_name,
          invoiceNo: invNo,
          date: invDate,
          invoiceValue: Number(order.total || 0),
          placeOfSupply: pos,
          rate,
          taxableValue: rg.taxable,
          igst: rg.igst,
          cgst: rg.cgst,
          sgst: rg.sgst,
        })
      } else if (isB2CL) {
        b2clRows.push({
          invoiceNo: invNo,
          date: invDate,
          invoiceValue: Number(order.total || 0),
          placeOfSupply: pos,
          rate,
          taxableValue: rg.taxable,
          igst: rg.igst,
        })
      } else {
        const key = `${pos}__${rate}`
        const b2cs = b2csMap.get(key) ?? {
          placeOfSupply: pos,
          rate,
          taxableValue: 0,
          igst: 0,
          cgst: 0,
          sgst: 0,
          totalValue: 0,
          invoiceCount: 0,
        }
        b2cs.taxableValue = round2(b2cs.taxableValue + rg.taxable)
        b2cs.igst = round2(b2cs.igst + rg.igst)
        b2cs.cgst = round2(b2cs.cgst + rg.cgst)
        b2cs.sgst = round2(b2cs.sgst + rg.sgst)
        b2cs.totalValue = round2(b2cs.totalValue + rg.total)
        b2cs.invoiceCount += 1
        b2csMap.set(key, b2cs)
      }
    }
  }

  const creditNoteRows: GstAggregationReport['creditNoteRows'] = cancelledOrders.map((order) => {
    const items = normalizeOrderItems(order, shopState)
    const taxable =
      Number(order.taxable_total || 0) > 0
        ? Number(order.taxable_total)
        : items.reduce((s, i) => s + i.taxable_value, 0)
    const cgst = Number(order.cgst_total || 0)
    const sgst = Number(order.sgst_total || 0)
    const igst = Number(order.igst_total || 0)
    return {
      creditNoteNo: order.credit_note_no || `CN-${order.id.slice(0, 8).toUpperCase()}`,
      originalInvoiceNo: order.invoice_no || `#${order.id.slice(0, 8).toUpperCase()}`,
      date: getIstDateString(order.cancelled_at || order.created_at || new Date()),
      customerName: order.customer_name,
      customerGstin: order.customer_gstin || 'URP (B2C)',
      placeOfSupply: formatPlaceOfSupply(order.state),
      taxableValue: round2(taxable),
      igst: round2(igst),
      cgst: round2(cgst),
      sgst: round2(sgst),
      totalValue: Number(order.total || 0),
      reason: order.cancel_reason || 'Order Cancelled',
    }
  })

  let inputTaxable = 0
  let inCgst = 0
  let inSgst = 0
  let inIgst = 0

  for (const purchase of activePurchases) {
    if (!purchase.itc_eligible) continue
    inputTaxable = round2(inputTaxable + Number(purchase.taxable_total || 0))
    inCgst = round2(inCgst + Number(purchase.cgst_total || 0))
    inSgst = round2(inSgst + Number(purchase.sgst_total || 0))
    inIgst = round2(inIgst + Number(purchase.igst_total || 0))
  }

  const openingItc: TaxHeads = {
    igst: round2(Number(settings?.opening_igst_itc || 0)),
    cgst: round2(Number(settings?.opening_cgst_itc || 0)),
    sgst: round2(Number(settings?.opening_sgst_itc || 0)),
  }

  const totalInputWithOpening: TaxHeads = {
    igst: round2(inIgst + openingItc.igst),
    cgst: round2(inCgst + openingItc.cgst),
    sgst: round2(inSgst + openingItc.sgst),
  }

  const outputTotals: TaxHeads = { igst: outIgst, cgst: outCgst, sgst: outSgst }
  const inputTotals: TaxHeads = { igst: inIgst, cgst: inCgst, sgst: inSgst }
  const setOff = calculateRule88ASetOff(outputTotals, totalInputWithOpening)

  return {
    activeOrders,
    cancelledOrders,
    activePurchases,
    outputTaxable,
    outputTotals,
    outputTotalTax: round2(outCgst + outSgst + outIgst),
    grossSales,
    inputTaxable,
    inputTotals,
    inputTotalTax: round2(inCgst + inSgst + inIgst),
    openingItc,
    setOff,
    b2bRows,
    b2csRows: Array.from(b2csMap.values()).sort((a, b) => a.placeOfSupply.localeCompare(b.placeOfSupply)),
    b2clRows,
    creditNoteRows,
    hsnRows: Array.from(hsnMap.values()).sort((a, b) => a.hsnCode.localeCompare(b.hsnCode)),
    slabRows: Array.from(slabMap.values()).sort((a, b) => a.rate - b.rate),
  }
}
