import type { UserRole } from "@prisma/client"
import { createAuthClient } from "better-auth/react"
import { createContext, use } from "react"

export interface SessionUser {
  id: string
  name: string | null
  email: string
  image: string | null
  role: UserRole
}

export interface Session {
  user: SessionUser
  expires: string
}

export interface UseSessionResult {
  data: Session | null
}

export const authClient = createAuthClient({ basePath: "/auth" })

export const SessionContext = createContext<Promise<Session | null>>(Promise.resolve(null))

export function useSession(): UseSessionResult {
  return { data: use(use(SessionContext)) }
}
