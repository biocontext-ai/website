"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { X } from "lucide-react"
import { useId, useState } from "react"

const MAX_KEYWORDS = 10

interface KeywordInputProps {
  keywords: string[]
  onChange: (keywords: string[]) => void
  hint?: string
}

export default function KeywordInput({ keywords, onChange, hint }: KeywordInputProps) {
  const [draft, setDraft] = useState("")
  const inputId = useId()
  const canAdd = draft.trim() !== "" && keywords.length < MAX_KEYWORDS

  const addKeyword = () => {
    const keyword = draft.trim()
    if (!canAdd || keywords.includes(keyword)) return
    onChange([...keywords, keyword])
    setDraft("")
  }

  return (
    <div className="space-y-3">
      <Label htmlFor={inputId}>Keywords (optional)</Label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              addKeyword()
            }
          }}
          placeholder="Add a keyword"
          maxLength={30}
        />
        <Button type="button" variant="outline" onClick={addKeyword} disabled={!canAdd}>
          Add
        </Button>
      </div>

      {keywords.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Keywords">
          {keywords.map((keyword) => (
            <li key={keyword}>
              <Badge variant="secondary" className="gap-1 pr-1">
                {keyword}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="hover:text-destructive-text size-4"
                  onClick={() => onChange(keywords.filter((k) => k !== keyword))}
                  aria-label={`Remove ${keyword}`}
                >
                  <X />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </div>
  )
}
