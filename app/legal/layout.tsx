import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Legal",
  description: "Legal information, terms of service, privacy policy, and legal notices for BioContextAI",
  robots: {
    index: true,
    follow: true,
  },
}

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container px-4 py-10 sm:px-6 lg:py-14">
      <article className="prose mx-auto w-full max-w-3xl [&_a]:wrap-anywhere">{children}</article>
    </div>
  )
}
