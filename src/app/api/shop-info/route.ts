import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createServiceClient()
    const { data } = await supabase
      .from('shop_gst_settings')
      .select('shop_name, state, state_code, address, city, pin_code, phone, whatsapp_number, email, tax_inclusive')
      .eq('id', 1)
      .single()

    return NextResponse.json({
      data: data ?? {
        shop_name: 'Winder Enterprise',
        state: 'West Bengal',
        state_code: '19',
        address: 'Raghunathganj, Jangipur',
        city: 'Jangipur',
        pin_code: '742225',
        phone: '',
        whatsapp_number: '',
        email: 'winderenterprise.admin@gmail.com',
        tax_inclusive: true,
      },
    })
  } catch {
    return NextResponse.json({
      data: {
        shop_name: 'Winder Enterprise',
        state: 'West Bengal',
        state_code: '19',
        address: 'Raghunathganj, Jangipur',
        city: 'Jangipur',
        pin_code: '742225',
        phone: '',
        whatsapp_number: '',
        email: 'winderenterprise.admin@gmail.com',
        tax_inclusive: true,
      },
    })
  }
}
