import { NextRequest, NextResponse } from 'next/server'
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getConfiguredAdminPassword,
} from '@/lib/admin-auth'

const VALID_USER_IDS = [
  'admin',
  'winderenterprise.admin@gmail.com',
  'sahim9733@gmail.com',
  'WINDER-ADMIN-01',
]

export async function POST(request: NextRequest) {
  try {
    const { userId, username, password } = await request.json()
    const inputId = (userId || username || '').trim().toLowerCase()
    const adminPassword = getConfiguredAdminPassword()

    if (!adminPassword) {
      return NextResponse.json(
        { error: 'Admin password is not configured on the server' },
        { status: 500 }
      )
    }

    const isUserValid = VALID_USER_IDS.some((id) => id.toLowerCase() === inputId)
    const isPassValid = password === adminPassword

    if (!isUserValid || !isPassValid) {
      return NextResponse.json({ error: 'Invalid User ID or Password' }, { status: 401 })
    }

    const sessionToken = await createAdminSessionToken(inputId)
    const response = NextResponse.json({ success: true })
    response.cookies.set(ADMIN_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })
    return response
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
