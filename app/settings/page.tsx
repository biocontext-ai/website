import { auth } from "@/auth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { isUserAdmin } from "@/lib/auth"
import { Metadata } from "next"
import { redirect } from "next/navigation"
import DataExportSection from "./data-export-section"
import DeleteAccountSection from "./delete-account-section"

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your account settings",
}

export default async function SettingsPage() {
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/signin")
  }

  const isAdmin = await isUserAdmin(session.user.id)

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <header className="mb-8 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Settings</h1>
      </header>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg" asChild>
              <h2>Account information</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y rounded-lg border text-sm">
              <div className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr] sm:gap-4">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="font-medium wrap-anywhere">{session.user.name || "Not set"}</dd>
              </div>
              <div className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr] sm:gap-4">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium wrap-anywhere">{session.user.email}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <DataExportSection />

        {!isAdmin && <DeleteAccountSection />}
      </div>
    </div>
  )
}
