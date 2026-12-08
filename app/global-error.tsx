"use client"

import { useEffect } from "react"
import "./globals.css"

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="en">
      <body className="bg-background text-foreground flex min-h-screen items-center justify-center p-4 font-sans">
        <title>BioContextAI could not be loaded</title>
        <main className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-semibold">BioContextAI could not be loaded</h1>
          <p className="text-muted-foreground">Try again in a moment.</p>
          <div className="flex flex-col justify-center gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => retry()}
              className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring rounded-md px-4 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-hidden"
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload is needed when the root layout has failed */}
            <a
              href="/"
              className="border-input hover:bg-accent focus-visible:ring-ring rounded-md border px-4 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-hidden"
            >
              Go to the homepage
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
