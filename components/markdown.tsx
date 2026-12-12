import { parseGitHubComRepoUrl, parseGitLabComLinkContext } from "@/lib/repo-code-host-url"
import "@/node_modules/rehype-github-alerts/dist/styling/css/index.css"
import type { Root as HastRoot, RootContent } from "hast"
import { defaultSchema } from "hast-util-sanitize"
import { ImageIcon } from "lucide-react"
import { StaticImport } from "next/dist/shared/lib/get-img-props"
import Image from "next/image"
import ReactMarkdown, { type Components } from "react-markdown"
import rehypeExternalLinks from "rehype-external-links"
import { rehypeGithubAlerts } from "rehype-github-alerts"
import rehypeRaw from "rehype-raw"
import rehypeSanitize from "rehype-sanitize"
import remarkGfm from "remark-gfm"
import remarkSubSuper from "remark-supersub"
import { Pluggable, PluggableList } from "unified"
import CodeBlock from "./code-block"
import MarkdownImage from "./markdown-image"

interface MarkdownProps {
  children: string
  repositoryUrl?: string
  headingOffset?: number
  imagesAsLinks?: boolean
}

const HEADING_TAGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const

function shiftedHeadingComponents(offset: number): Components {
  if (offset <= 0) return {}
  return Object.fromEntries(
    HEADING_TAGS.map((tag, index) => {
      const Tag = HEADING_TAGS[Math.min(index + offset, HEADING_TAGS.length - 1)]
      const Heading: Components[typeof tag] = ({ node: _node, ...rest }) => <Tag {...rest} />
      return [tag, Heading]
    }),
  )
}

const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    "*": (defaultSchema.attributes?.["*"] || []).filter((attr) => {
      const attrName = Array.isArray(attr) ? attr[0] : attr
      return attrName !== "className" && attrName !== "style"
    }),
  },
}

// All string preprocessing below must stay linear in the input size: README content is untrusted and can be large.
function stripHtmlComments(content: string): string {
  const commentEnd = /--!?>/g
  let result = ""
  let position = 0

  while (position < content.length) {
    const start = content.indexOf("<!--", position)
    if (start === -1) {
      result += content.slice(position)
      break
    }
    result += content.slice(position, start)

    commentEnd.lastIndex = start + 4
    const end = commentEnd.exec(content)
    if (!end) break
    position = end.index + end[0].length
  }

  return result
}

function replaceDelimited(content: string, open: string, close: string, replace: (inner: string) => string): string {
  let result = ""
  let position = 0

  while (position < content.length) {
    const start = content.indexOf(open, position)
    if (start === -1) break
    const end = content.indexOf(close, start + open.length)
    if (end === -1) break
    result += content.slice(position, start) + replace(content.slice(start + open.length, end))
    position = end + close.length
  }

  return result + content.slice(position)
}

function cleanProblematicHtmlTags(content: string): string {
  const withoutWrapperTags = content.replace(/<\/?(?:body|section)\b[^<>\n]*>/gi, "")
  return stripHtmlComments(withoutWrapperTags).replace(/\n\s*\n\s*\n/g, "\n\n")
}

const RAW_FRIENDLY_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "svg", "ico", "pdf", "zip", "tar", "gz"] as const

function isRawFriendlyExtension(lowercaseExt: string): boolean {
  return (RAW_FRIENDLY_EXTENSIONS as readonly string[]).includes(lowercaseExt)
}

type RelativeRepoLinkRewrite = {
  toRaw: (path: string) => string
  toBlob: (path: string) => string
  toTree: (path: string) => string
}

function stripLeadingDotSlash(url: string): string {
  return url.startsWith("./") ? url.slice(2) : url
}

function isDangerousRelativeRepoPath(relPath: string): boolean {
  const p = relPath.trim()
  if (!p) return true
  if (p.startsWith("//")) return true
  if (p.startsWith("/") || p.startsWith("\\")) return true
  const normalized = stripLeadingDotSlash(p).replace(/\\/g, "/")
  return normalized.split("/").some((segment) => segment === "..")
}

function relativePathToNavigableUrl(relPath: string, r: RelativeRepoLinkRewrite): string | null {
  if (isDangerousRelativeRepoPath(relPath)) return null
  const p = stripLeadingDotSlash(relPath).replace(/\\/g, "/")
  if (!p) return null
  if (p.endsWith("/")) {
    const dir = p.replace(/\/+$/u, "").replace(/^\/+/u, "")
    return r.toTree(dir === "" ? "." : dir)
  }
  const lastSeg = p.split("/").pop() ?? p
  if (!lastSeg.includes(".")) {
    return r.toBlob(p)
  }
  const ext = lastSeg.split(".").pop()?.toLowerCase()
  if (ext && isRawFriendlyExtension(ext)) {
    return r.toRaw(p)
  }
  return r.toBlob(p)
}

function hasUrlScheme(url: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(url)
}

function rewriteRelativeHref(href: string, r: RelativeRepoLinkRewrite): string | null {
  if (href.startsWith("#") || hasUrlScheme(href)) return null
  return relativePathToNavigableUrl(href, r)
}

function rewriteRelativeSrc(src: string, r: RelativeRepoLinkRewrite): string | null {
  if (hasUrlScheme(src) || isDangerousRelativeRepoPath(src)) return null
  return r.toRaw(stripLeadingDotSlash(src).replace(/\\/g, "/"))
}

function rehypeRelativeRepoLinks(options: { rewrite: RelativeRepoLinkRewrite }) {
  return (tree: HastRoot) => {
    const stack: Array<HastRoot | RootContent> = [tree]
    while (stack.length > 0) {
      const node = stack.pop()!
      if (node.type === "element") {
        const { href, src } = node.properties
        if (node.tagName === "a" && typeof href === "string") {
          const converted = rewriteRelativeHref(href, options.rewrite)
          if (converted) node.properties.href = converted
        } else if (node.tagName === "img" && typeof src === "string") {
          const converted = rewriteRelativeSrc(src, options.rewrite)
          if (converted) node.properties.src = converted
        }
      }
      if ("children" in node) stack.push(...node.children)
    }
  }
}

function githubRelativeLinkRewrite(repositoryUrl: string): RelativeRepoLinkRewrite | null {
  const parsed = parseGitHubComRepoUrl(repositoryUrl)
  if (!parsed) return null

  const { owner, repo, treeOrBlobRef } = parsed
  const ref = treeOrBlobRef ?? "main"
  const baseUrl = `https://github.com/${owner}/${repo}`
  return {
    toRaw: (path) => `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${path}`,
    toBlob: (path) => `${baseUrl}/blob/${ref}/${path}`,
    toTree: (path) => `${baseUrl}/tree/${ref}/${path}`,
  }
}

function gitlabRelativeLinkRewrite(projectPath: string, ref: string): RelativeRepoLinkRewrite {
  const baseUrl = `https://gitlab.com/${projectPath}`
  return {
    toRaw: (path) => `${baseUrl}/-/raw/${ref}/${path}`,
    toBlob: (path) => `${baseUrl}/-/blob/${ref}/${path}`,
    toTree: (path) => `${baseUrl}/-/tree/${ref}/${path}`,
  }
}

function relativeRepoLinkRewrite(repositoryUrl: string): RelativeRepoLinkRewrite | null {
  const gh = githubRelativeLinkRewrite(repositoryUrl)
  if (gh) return gh

  const gl = parseGitLabComLinkContext(repositoryUrl)
  if (gl) return gitlabRelativeLinkRewrite(gl.projectPath, gl.ref)

  return null
}

const Markdown = (props: MarkdownProps) => {
  const repoLinkRewrite = props.repositoryUrl ? relativeRepoLinkRewrite(props.repositoryUrl) : null

  const withUnderline = cleanProblematicHtmlTags(props.children).replace(
    /__(.*?)__/g,
    '<ins className="underline">$1</ins>',
  )
  const withDisplayMath = replaceDelimited(withUnderline, "\\[", "\\]", (equation) => `$$${equation}$$`)
  const string = replaceDelimited(withDisplayMath, "\\(", "\\)", (equation) => `$${equation}$`)

  return (
    <>
      <ReactMarkdown
        components={{
          ...shiftedHeadingComponents(props.headingOffset ?? 0),
          code: (props: any) => {
            const { node, inline, className, children, ...rest } = props

            const isBlock = !inline && (className?.includes("language-") || String(children).includes("\n"))

            if (!isBlock) {
              return (
                <code className={`bg-muted rounded px-1 py-0.5 font-mono text-sm ${className || ""}`} {...rest}>
                  {children}
                </code>
              )
            }

            const match = /language-(\w+)/.exec(className || "")
            const language = match ? match[1] : "text"
            const value = String(children).replace(/\n$/, "")

            return <CodeBlock value={value} language={language} className={className} />
          },
          img: ({ node, ...rest }) => {
            const substrings = rest.alt?.split("{{")
            const alt = substrings ? String(substrings[0]).trim() : rest.alt || "Image"

            const widthMatch = substrings && substrings.length >= 2 && String(substrings[1]).match(/w:\s?(\d+)/)
            const heightMatch = substrings && substrings.length >= 2 && String(substrings[1]).match(/h:\s?(\d+)/)

            const hasCustomDimensions = widthMatch || heightMatch
            const width = widthMatch ? parseInt(widthMatch[1], 10) : undefined
            const height = heightMatch ? parseInt(heightMatch[1], 10) : undefined

            const src = typeof rest.src === "string" ? rest.src : ""

            if (props.imagesAsLinks) {
              return /^https?:\/\//i.test(src) ? (
                <a
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1"
                >
                  <ImageIcon className="size-4 shrink-0" aria-hidden="true" />
                  {alt || "Image"}
                </a>
              ) : (
                <span>{alt || "Image"}</span>
              )
            }

            if (hasCustomDimensions) {
              return (
                <Image
                  src={src as string | StaticImport}
                  alt={alt}
                  width={width || 640}
                  height={height || 400}
                  className="object-contain select-none"
                  unoptimized
                />
              )
            }

            return <MarkdownImage src={src} alt={alt} />
          },
          table: ({ node, ...rest }) => {
            return (
              <div className="overflow-x-scroll p-1">
                <table className="table-auto">{rest.children}</table>
              </div>
            )
          },
        }}
        remarkPlugins={[remarkSubSuper, [remarkGfm, { singleTilde: false }] as Pluggable]}
        rehypePlugins={
          [
            rehypeRaw,
            ...(repoLinkRewrite ? [[rehypeRelativeRepoLinks, { rewrite: repoLinkRewrite }]] : []),
            [rehypeSanitize, sanitizeSchema],
            [
              rehypeExternalLinks,
              {
                target: "_blank",
                rel: ["noopener", "noreferrer"],
              },
            ],
            rehypeGithubAlerts,
          ] as PluggableList
        }
        allowedElements={[
          "a",
          "p",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
          "img",
          "table",
          "thead",
          "tbody",
          "tr",
          "th",
          "td",
          "ul",
          "ol",
          "li",
          "input",
          "blockquote",
          "code",
          "math",
          "pre",
          "em",
          "strong",
          "del",
          "ins",
          "hr",
          "br",
          "sup",
          "sub",
          "span",
          "div",
          "svg",
        ]}
      >
        {string}
      </ReactMarkdown>
    </>
  )
}

export default Markdown
