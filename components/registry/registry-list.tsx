import { MCPServerWithReviewSummary } from "@/lib/registry"
import RegistryCard from "./registry-card"

interface RegistryListProps {
  items: MCPServerWithReviewSummary[]
}

export default function RegistryList({ items }: RegistryListProps) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      {items.map((item, index) => (
        <li
          key={item.identifier || item["@id"] || item.name}
          itemProp="itemListElement"
          itemScope
          itemType="https://schema.org/ListItem"
        >
          <meta itemProp="position" content={(index + 1).toString()} />
          <div itemProp="item" className="h-full">
            <RegistryCard item={item} />
          </div>
        </li>
      ))}
    </ul>
  )
}
