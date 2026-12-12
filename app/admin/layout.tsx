import { auth } from "@/auth"
import { isUserAdmin } from "@/lib/auth"
import { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin | BioContextAI" },
  description: "Administrative tools and user management",
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  )
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const session = await auth()

  // Check if user is authenticated
  if (!session?.user?.id) {
    redirect("/signin")
  }

  // Check if user is admin
  const adminStatus = await isUserAdmin(session.user.id)
  if (!adminStatus) {
    redirect("/")
  }

  return (
    <div className="bg-background min-h-screen">
      <div className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold">Admin Panel</h1>
              <div className="bg-border h-6 w-px" />
              <nav className="flex space-x-4">
                <Link
                  href="/admin/user"
                  className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
                >
                  User Management
                </Link>
                <Link
                  href="/admin/reviews"
                  className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
                >
                  Review Management
                </Link>
                <Link
                  href="/admin/reports"
                  className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
                >
                  Reports
                </Link>
                <Link
                  href="/admin/stats"
                  className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
                >
                  Statistics
                </Link>
              </nav>
            </div>
            <div className="text-muted-foreground text-sm">Logged in as {session.user.name || session.user.email}</div>
          </div>
        </div>
      </div>
      <main className="flex-1">{children}</main>
    </div>
  )
}
