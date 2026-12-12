import { auth } from "@/auth"
import AdminReportsList from "@/components/admin/admin-reports-list"
import { isUserAdmin } from "@/lib/auth"
import { Loader2 } from "lucide-react"
import { Metadata } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Report management",
  description: "Handle reported MCP servers.",
}

export default async function AdminReportsPage() {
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
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">Report Management</h1>
        <p className="text-muted-foreground">Handle reported MCP servers.</p>
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        }
      >
        <AdminReportsList />
      </Suspense>
    </div>
  )
}
