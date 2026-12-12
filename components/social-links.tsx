import type { ReactNode } from "react"
import Bluesky from "./icons/bluesky"
import GitHub from "./icons/github"
import Zulip from "./icons/zulip"

export interface SocialLink {
  href: string
  label: string
  description: string
  icon: ReactNode
}

export const SOCIAL_LINKS: SocialLink[] = [
  {
    href: "https://scverse.zulipchat.com/#narrow/channel/518508",
    label: "Zulip",
    description: "Ask questions and talk to other contributors",
    icon: <Zulip className="size-4" />,
  },
  {
    href: "https://github.com/biocontext-ai",
    label: "GitHub",
    description: "Source code, templates and issues",
    icon: <GitHub className="size-4" />,
  },
  {
    href: "https://bsky.app/profile/biocontext.ai",
    label: "Bluesky",
    description: "News and new servers in the registry",
    icon: <Bluesky className="size-4" />,
  },
]
