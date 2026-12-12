import { PUBLICATION_URL } from "@/lib/publication"
import { ArrowUpRight } from "lucide-react"
import Link from "next/link"
import HideOnRoute from "./hide-on-route"
import Logo from "./logo"
import { SOCIAL_LINKS } from "./social-links"

interface FooterLink {
  href: string
  label: string
}

const FOOTER_COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Explore",
    links: [
      { href: "/registry", label: "Registry" },
      { href: "/chat", label: "Chat" },
      { href: "/collection", label: "Collections" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: "/docs", label: "Documentation" },
      { href: "/docs/community/team", label: "Team members" },
      { href: "/docs/community/governance", label: "Governance" },
      { href: PUBLICATION_URL, label: "Nature Biotechnology" },
      { href: "/llms.txt", label: "For AI agents (llms.txt)" },
    ],
  },
  {
    title: "Partner projects",
    links: [
      { href: "https://scverse.org", label: "scverse®" },
      { href: "https://biocypher.org/", label: "BioCypher" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/legal/notice", label: "Legal Notice" },
      { href: "/legal/terms", label: "Terms of Service" },
      { href: "/legal/privacy", label: "Privacy Policy" },
    ],
  },
]

const linkClassName =
  "text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded-sm transition-colors outline-hidden focus-visible:ring-[3px]"

function FooterNavLink({ href, label }: FooterLink) {
  if (href.startsWith("/") && !href.endsWith(".txt")) {
    return (
      <Link href={href} className={linkClassName}>
        {label}
      </Link>
    )
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkClassName}>
      {label}
      <ArrowUpRight className="size-3.5 opacity-70" aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

export default function Footer() {
  return (
    <HideOnRoute prefix="/chat">
      <FooterContent />
    </HideOnRoute>
  )
}

export function FooterContent() {
  return (
    <footer className="bg-muted/30 border-t">
      <div className="container mx-auto px-4 pt-12 pb-8 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-4">
            <Link href="/" className="flex w-fit items-center gap-2" aria-label="BioContextAI home">
              <Logo className="h-7 w-auto" aria-hidden />
              <span className="font-bold tracking-tight">BioContextAI</span>
            </Link>
            <p className="text-muted-foreground max-w-xs text-sm leading-relaxed">
              A community registry of biomedical MCP servers for agentic AI.
            </p>
            <ul className="flex items-center gap-1" aria-label="BioContextAI elsewhere">
              {SOCIAL_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${item.label} (opens in a new tab)`}
                    className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring flex size-9 items-center justify-center rounded-md outline-hidden transition-colors focus-visible:ring-[3px]"
                  >
                    {item.icon}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.title} className="flex flex-col gap-3 text-sm">
                <p className="text-foreground font-semibold">{column.title}</p>
                <ul className="flex flex-col gap-2.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <FooterNavLink {...link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <p className="text-muted-foreground mt-12 border-t pt-6 text-xs">© 2025–present BioContextAI</p>
      </div>
    </footer>
  )
}
