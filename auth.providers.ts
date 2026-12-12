export interface AuthProviderInfo {
  id: "github" | "linkedin"
  name: string
}

export const providerMap: AuthProviderInfo[] = [
  { id: "github", name: "GitHub" },
  { id: "linkedin", name: "LinkedIn" },
]
