import SaveToCollectionDialog from "@/components/collections/save-to-collection-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { MCPServerWithReviewSummary } from "@/lib/registry"
import { cn } from "@/lib/utils"
import { BookmarkIcon, FileCog, Scale, Star, ThumbsUp, TriangleAlert, Wifi, Wrench } from "lucide-react"
import Link from "next/link"
import { getLicenseDisplayText } from "./license"

interface RegistryCardProps {
  item: MCPServerWithReviewSummary
  children?: React.ReactNode
}

const MAX_TAGS = 3

function getServerHref(item: MCPServerWithReviewSummary): string {
  return `/registry/${encodeURIComponent(item.identifier || item["@id"] || "").replaceAll("%2F", "/")}`
}

interface MetaItemProps {
  icon: typeof Star
  label?: string
  children: React.ReactNode
  className?: string
}

function MetaItem({ icon: Icon, label, children, className }: MetaItemProps) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap", className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {children}
      {label && <span className="sr-only">{label}</span>}
    </span>
  )
}

export default function RegistryCard({ item, children }: RegistryCardProps) {
  const licenseText = getLicenseDisplayText(item.license)
  const hasLicense = licenseText !== "Unknown"
  const keywords = item.keywords ?? []
  const extraTags = keywords.length - MAX_TAGS
  const language = item.programmingLanguage?.[0]
  const serverId = item.identifier || item["@id"] || ""

  return (
    <Card
      className="group/card hover:border-primary/40 has-[[data-card-link]:focus-visible]:border-ring has-[[data-card-link]:focus-visible]:ring-ring relative flex h-full flex-col gap-4 p-5 transition-[border-color,box-shadow] duration-200 hover:shadow-md has-[[data-card-link]:focus-visible]:ring-[3px]"
      itemScope
      itemType="https://schema.org/SoftwareApplication"
      itemID={item["@id"]}
    >
      {item.additionalType?.map((type, index) => <link key={index} itemProp="additionalType" href={type} />) || (
        <>
          <link itemProp="additionalType" href="https://schema.org/SoftwareSourceCode" />
          <link itemProp="additionalType" href="https://schema.org/ScholarlyArticle" />
        </>
      )}
      {item.identifier && <meta itemProp="identifier" content={item.identifier} />}
      {item.applicationCategory && <meta itemProp="applicationCategory" content={item.applicationCategory} />}
      {item.datePublished && <meta itemProp="datePublished" content={item.datePublished} />}
      {item.operatingSystem?.map((os, index) => (
        <meta key={index} itemProp="operatingSystem" content={os} />
      ))}
      {item.featureList?.map((feature, index) => (
        <meta key={index} itemProp="featureList" content={feature} />
      ))}
      {item.programmingLanguage?.map((lang, index) => (
        <meta key={index} itemProp="programmingLanguage" content={lang} />
      ))}
      {hasLicense && item.license && <meta itemProp="license" content={item.license} />}
      {item.url && <link itemProp="url" href={item.url} />}
      {item.codeRepository && <link itemProp="codeRepository" href={item.codeRepository} />}
      {item.softwareHelp?.url && <link itemProp="softwareHelp" href={item.softwareHelp.url} />}
      {item.maintainer?.map((maintainer, index) => (
        <div key={index} itemProp="maintainer" itemScope itemType={`https://schema.org/${maintainer["@type"]}`} hidden>
          <meta itemProp="name" content={maintainer.name} />
          {maintainer.identifier && <meta itemProp="identifier" content={maintainer.identifier} />}
          {maintainer.url && <meta itemProp="url" content={maintainer.url} />}
        </div>
      ))}

      <div className="flex items-start gap-3">
        <h3 className="min-w-0 flex-1 text-lg leading-snug font-semibold tracking-tight" itemProp="name">
          <Link
            href={getServerHref(item)}
            data-card-link
            className="group-hover/card:text-primary line-clamp-2 outline-hidden transition-colors after:absolute after:inset-0 after:rounded-lg after:content-['']"
          >
            {item.name}
          </Link>
        </h3>
        <SaveToCollectionDialog mcpServerId={serverId} serverName={item.name}>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground hover:text-foreground relative z-10 -mt-1 -mr-2"
            aria-label={`Save ${item.name} to a collection`}
          >
            <BookmarkIcon />
          </Button>
        </SaveToCollectionDialog>
      </div>

      {item.upstream?.status === "deprecated" && (
        <Badge
          variant="outline"
          className="border-destructive/40 text-destructive-text -mt-2"
          title={item.upstream.statusMessage ?? undefined}
        >
          <TriangleAlert aria-hidden />
          Deprecated upstream
        </Badge>
      )}

      <p className="text-muted-foreground line-clamp-3 text-sm leading-relaxed" itemProp="description">
        {item.description}
      </p>

      {keywords.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {keywords.slice(0, MAX_TAGS).map((keyword) => (
            <li key={keyword}>
              <Badge variant="secondary" className="max-w-48 font-medium" itemProp="keywords">
                <span className="min-w-0 truncate">{keyword}</span>
              </Badge>
            </li>
          ))}
          {extraTags > 0 && (
            <li>
              <Badge variant="outline" className="text-muted-foreground font-medium">
                +{extraTags}
              </Badge>
            </li>
          )}
        </ul>
      )}

      {children && <div className="relative z-10 space-y-2 text-sm">{children}</div>}

      <div className="text-muted-foreground mt-auto flex items-center gap-3 border-t pt-3 text-xs">
        <span className="flex min-w-0 flex-1 items-center gap-3">
          {item.url && (
            <MetaItem icon={Wifi} className="text-primary font-medium">
              Remote
            </MetaItem>
          )}
          {item.installationConfig && (
            <MetaItem icon={FileCog} className="text-primary font-medium">
              mcp.json
            </MetaItem>
          )}
          {hasLicense && (
            <MetaItem icon={Scale} label="License" className="min-w-0">
              <span className="truncate" title={licenseText}>
                {licenseText}
              </span>
            </MetaItem>
          )}
          {language && <span className="hidden whitespace-nowrap sm:inline">{language}</span>}
        </span>

        <span className="ml-auto flex shrink-0 items-center gap-3">
          {item.toolCount !== undefined && item.toolCount > 0 && (
            <MetaItem icon={Wrench} label="tools">
              {item.toolCount}
            </MetaItem>
          )}
          {item.aggregateRating.totalReviews > 0 && (
            <MetaItem icon={ThumbsUp} label="net helpful votes">
              {item.aggregateRating.netVotes}
            </MetaItem>
          )}
          {item.githubStars !== undefined && item.githubStars > 0 && (
            <MetaItem icon={Star} label="GitHub stars" className="text-foreground font-medium">
              {item.githubStars.toLocaleString("en-US")}
            </MetaItem>
          )}
        </span>
      </div>
    </Card>
  )
}
