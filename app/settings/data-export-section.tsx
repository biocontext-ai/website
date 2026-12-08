"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Download, Loader2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

export default function DataExportSection() {
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async () => {
    try {
      setIsExporting(true)
      const response = await fetch("/api/user/export")

      if (!response.ok) {
        throw new Error("Failed to export data")
      }

      const blob = await response.blob()
      const contentDisposition = response.headers.get("Content-Disposition")
      const filename = contentDisposition
        ? contentDisposition.split("filename=")[1]?.replace(/"/g, "")
        : `user-data-export-${new Date().toISOString().split("T")[0]}.json`

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast.success("Data exported")
    } catch (error) {
      console.error("Error exporting data:", error)
      toast.error("Could not export your data")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg" asChild>
          <h2>Export your data</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm">
            The JSON file contains your profile, reviews, collections and blog posts. Your chat conversations are stored
            only in your browser, so they are not part of the export.
          </p>
          <Button onClick={handleExport} disabled={isExporting} variant="outline" className="w-full sm:w-auto">
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {isExporting ? "Exporting…" : "Download my data"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
