"use client"

import { useEffect, useRef, useState } from "react"

function describeImageSource(src: string): string {
  try {
    const url = new URL(src)
    const fileName = url.pathname.split("/").filter(Boolean).pop()
    return fileName ? `${url.hostname}: ${decodeURIComponent(fileName)}` : url.hostname
  } catch {
    return "Image"
  }
}

export default function MarkdownImage({ src, alt }: { src: string; alt: string }) {
  const imageRef = useRef<HTMLImageElement>(null)
  const [failed, setFailed] = useState(false)
  const label = alt || describeImageSource(src)

  useEffect(() => {
    const image = imageRef.current
    if (image?.complete && image.naturalWidth === 0) setFailed(true)
  }, [src])

  if (failed) return <span className="text-muted-foreground text-sm">{label}</span>

  return (
    // eslint-disable-next-line @next/next/no-img-element -- README images come from arbitrary hosts and have unknown sizes
    <img
      ref={imageRef}
      src={src}
      alt={label}
      onError={() => setFailed(true)}
      style={{ maxWidth: "100%" }}
      className="max-h-[480px] select-none"
    />
  )
}
