import { cn } from "@/lib/utils"
import type { MDXComponents } from "mdx/types"
import { isValidElement, type ComponentProps, type ReactNode } from "react"

function textFromChildren(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children)
  }
  if (Array.isArray(children)) {
    return children.map(textFromChildren).join("")
  }
  if (isValidElement<{ children?: ReactNode }>(children)) {
    return textFromChildren(children.props.children)
  }
  return ""
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
}

function H2({ children, id, className, ...props }: ComponentProps<"h2">) {
  return (
    <h2 id={id ?? slugify(textFromChildren(children))} className={cn("scroll-mt-24", className)} {...props}>
      {children}
    </h2>
  )
}

function H3({ children, id, className, ...props }: ComponentProps<"h3">) {
  return (
    <h3 id={id ?? slugify(textFromChildren(children))} className={cn("scroll-mt-24", className)} {...props}>
      {children}
    </h3>
  )
}

function Table(props: ComponentProps<"table">) {
  return (
    <div className="mb-4 w-full overflow-x-auto">
      <table {...props} />
    </div>
  )
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h2: H2,
    h3: H3,
    table: Table,
    ...components,
  }
}
