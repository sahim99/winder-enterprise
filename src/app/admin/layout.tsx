import { cookies } from 'next/headers'
import { AdminNav } from '@/components/admin/AdminNav'
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin-auth'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value
  const isAuthenticated = await verifyAdminSessionToken(token)

  if (!isAuthenticated) {
    return <div className="min-h-screen bg-background">{children}</div>
  }

  return <AdminNav>{children}</AdminNav>
}
