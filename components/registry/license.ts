export function getLicenseDisplayText(license?: string | null): string {
  if (!license || license.includes("Unknown")) return "Unknown"
  return (
    license
      .split("/")
      .pop()
      ?.replace(/\.html$/, "") || license
  )
}
