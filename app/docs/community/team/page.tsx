import Bluesky from "@/components/icons/bluesky"
import GitHub from "@/components/icons/github"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ExternalLink } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Team",
  description:
    "Meet the BioContextAI team: maintainers, contributors, and advisory committee members driving the development of biomedical MCP servers and research tools.",
  keywords: [
    "BioContextAI team",
    "maintainers",
    "contributors",
    "advisory committee",
    "open source community",
    "biomedical research",
    "MCP development",
  ],
  openGraph: {
    title: "Team | BioContextAI",
    description: "Meet the team behind BioContextAI",
    type: "website",
  },
}

const members = [
  {
    avatar: "https://www.github.com/maltekuehl.png",
    name: "Malte Kuehl",
    title: "Maintainer",
    bio: "MCP server development and project management.",
    links: [
      { icon: "github", link: "https://github.com/maltekuehl" },
      { icon: "bluesky", link: "https://bsky.app/profile/biocontext.ai" },
    ],
  },
  {
    avatar: "https://www.github.com/dschaub95.png",
    name: "Darius P. Schaub",
    title: "Maintainer",
    bio: "Registry development and maintenance.",
    links: [{ icon: "github", link: "https://github.com/dschaub95" }],
  },
  {
    avatar: "https://www.github.com/fcarli.png",
    name: "Francesco Carli",
    title: "Maintainer",
    bio: "BioChatter integration and MCP server development.",
    links: [{ icon: "github", link: "https://github.com/fcarli" }],
  },
  {
    avatar: "https://www.github.com/camifz.png",
    name: "Camila Fernández Zapata",
    title: "Maintainer",
    bio: "Biological use case evaluation and community engagement.",
    links: [{ icon: "github", link: "https://github.com/camifz" }],
  },
  {
    avatar: "https://www.github.com/nnnkaiser.png",
    name: "Nico Kaiser",
    title: "Maintainer",
    bio: "Registry maintenance.",
    links: [{ icon: "github", link: "https://github.com/nnnkaiser" }],
  },
  {
    avatar: "https://www.github.com/harryhaller001.png",
    name: "Malte Hellmig",
    title: "Maintainer",
    bio: "Template development & maintenance.",
    links: [{ icon: "github", link: "https://github.com/harryhaller001" }],
  },
  {
    avatar: "https://www.github.com/slobentanzer.png",
    name: "Sebastian Lobentanzer",
    title: "Advisory Committee",
    bio: "Open source processes and ecosystem integration.",
    links: [{ icon: "github", link: "https://github.com/slobentanzer" }],
  },
  {
    avatar: "https://www.github.com/Zethson.png",
    name: "Lukas Heumos",
    title: "Advisory Committee",
    bio: "Community management and project advisory.",
    links: [{ icon: "github", link: "https://github.com/Zethson" }],
  },
  {
    avatar: "https://www.github.com/saezrodriguez.png",
    name: "Julio Sáez Rodríguez",
    title: "Advisory Committee",
    bio: "Technical advisory and project guidance.",
    links: [{ icon: "github", link: "https://github.com/saezrodriguez" }],
  },
  {
    avatar: "https://www.github.com/vpuelles.png",
    name: "Victor Puelles",
    title: "Advisory Committee",
    bio: "Project supervision and strategic direction.",
    links: [{ icon: "github", link: "https://github.com/vpuelles" }],
  },
]

function getIconComponent(iconType: string) {
  switch (iconType) {
    case "github":
      return <GitHub className="h-4 w-4" />
    case "bluesky":
      return <Bluesky className="h-4 w-4" />
    default:
      return <ExternalLink className="h-4 w-4" />
  }
}

export default function TeamPage() {
  return (
    <div className="pb-4">
      {/* Header Section */}
      <div className="mb-10 max-w-3xl">
        <h1 className="mb-3 text-3xl font-bold tracking-tight">
          Meet the <span className="text-primary">BioContextAI</span> Team
        </h1>
        <p className="text-muted-foreground text-lg leading-relaxed">
          We are an interdisciplinary and multi-institute team of individuals looking to improve the next generation of
          agentic systems for biomedical research.
        </p>
      </div>

      {/* Team Members Grid */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {members.map((member, index) => (
          <Card
            key={index}
            className="group border-border/50 hover:border-primary/50 transition-all duration-300 hover:shadow-lg"
          >
            <CardHeader className="pb-4 text-center">
              <div className="mb-4 flex justify-center">
                <Avatar className="ring-background group-hover:ring-primary/20 h-24 w-24 shadow-lg ring-4 transition-all duration-300">
                  <AvatarImage src={member.avatar} alt={member.name} className="object-cover" />
                  <AvatarFallback className="from-primary/20 to-secondary/20 bg-linear-to-br text-lg font-semibold">
                    {member.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
              </div>
              <CardTitle className="text-xl font-bold" asChild>
                <h2>{member.name}</h2>
              </CardTitle>
              <CardDescription className="text-sm">
                <Badge variant="secondary" className="mt-2">
                  {member.title}
                </Badge>
              </CardDescription>
            </CardHeader>

            <CardContent className="text-center">
              <p className="text-muted-foreground mb-6 text-sm leading-relaxed">{member.bio}</p>

              {/* Social Links */}
              <div className="flex justify-center gap-2">
                {member.links.map((link, linkIndex) => (
                  <Button
                    key={linkIndex}
                    variant="outline"
                    size="sm"
                    asChild
                    className="hover:bg-primary hover:text-primary-foreground transition-colors"
                  >
                    <Link
                      href={link.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2"
                    >
                      {getIconComponent(link.icon)}
                      <span className="capitalize">{link.icon}</span>
                    </Link>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="from-primary/5 to-secondary/5 border-border/50 mt-12 rounded-lg border bg-linear-to-r p-8 text-center">
        <h2 className="mb-4 text-2xl font-bold">Contribute to BioContextAI</h2>
        <p className="text-muted-foreground mx-auto mb-6 max-w-2xl">
          You can add your MCP server to the registry, improve the website or help with governance.
        </p>
        <div className="flex flex-col justify-center gap-4 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/docs/community/governance">Read the governance page</Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href="/registry">Browse the registry</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
