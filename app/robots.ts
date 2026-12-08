import { MetadataRoute } from "next"

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://biocontext.ai"

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/llms.txt", "/llms-full.txt", "/api/v0.1/", "/api/v1/"],
        disallow: ["/api/", "/admin/", "/auth/", "/settings", "/signin", "/chat/demo", "/blog/create", "/blog/edit/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  }
}
