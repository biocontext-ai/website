import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { Fragment } from "react"

export interface BreadcrumbEntry {
  label: string
  href?: string
}

interface PageBreadcrumbsProps {
  items: BreadcrumbEntry[]
  structuredData?: boolean
  className?: string
}

function toJsonLd(items: BreadcrumbEntry[]): string {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://biocontext.ai"
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": items.map((item, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "name": item.label,
      ...(item.href ? { item: new URL(item.href, baseUrl).toString() } : {}),
    })),
  }
  return JSON.stringify(data).replace(/</g, "\\u003c")
}

export default function PageBreadcrumbs({ items, structuredData = true, className }: PageBreadcrumbsProps) {
  const allItems: BreadcrumbEntry[] = [{ label: "Home", href: "/" }, ...items]

  return (
    <>
      <Breadcrumb className={cn("mb-6", className)}>
        <BreadcrumbList>
          {allItems.map((item, index) => {
            const isLast = index === allItems.length - 1
            return (
              <Fragment key={`${index}-${item.label}`}>
                {index > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem className={isLast ? "min-w-0" : undefined}>
                  {isLast || !item.href ? (
                    <BreadcrumbPage className="block max-w-[60vw] truncate sm:max-w-md">{item.label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <Link href={item.href}>{item.label}</Link>
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
      {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(allItems) }} />}
    </>
  )
}
