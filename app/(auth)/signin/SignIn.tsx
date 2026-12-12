"use client"
import { providerMap, type AuthProviderInfo } from "@/auth.providers"
import GitHub from "@/components/icons/github"
import LinkedIn from "@/components/icons/linkedin"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { authClient } from "@/lib/auth-client"
import { UserIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useState, useTransition } from "react"

const ERROR_MESSAGES: Record<string, string> = {
  user_blocked: "This account has been blocked. Please contact us if you think this is a mistake.",
  accessdenied: "This account has been blocked. Please contact us if you think this is a mistake.",
  account_not_linked:
    "An account with this email address already exists. Please sign in with the provider you used before.",
  oauthaccountnotlinked:
    "An account with this email address already exists. Please sign in with the provider you used before.",
  email_doesn_t_match: "The email address of this provider does not match your account.",
  email_not_found: "The provider did not share an email address. Please make your email address available and retry.",
  state_not_found: "Your sign-in attempt expired. Please try again.",
  state_mismatch: "Your sign-in attempt expired. Please try again.",
  please_restart_the_process: "Your sign-in attempt expired. Please try again.",
  access_denied: "Sign-in was cancelled.",
  invalid_email_or_password: "Invalid email or password.",
}

const DEFAULT_ERROR_MESSAGE = "Sign-in failed. Please try again."

function describeError(code: string): string {
  return ERROR_MESSAGES[code.toLowerCase()] ?? DEFAULT_ERROR_MESSAGE
}

function safeCallbackPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/"
  return value
}

function ProviderIcon({ provider }: { provider: AuthProviderInfo }) {
  if (provider.id === "github") return <GitHub className="size-4" />
  if (provider.id === "linkedin") return <LinkedIn className="size-4" />
  return null
}

const SignIn = (props: { isTestMode: boolean }) => {
  const searchParams = useSearchParams()
  const isTestMode = !!props.isTestMode
  const callbackURL = safeCallbackPath(searchParams.get("callbackUrl"))
  const errorCode = searchParams.get("error")
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const signInWithProvider = (provider: AuthProviderInfo["id"]) => {
    if (isPending) return
    startTransition(async () => {
      setError(null)
      const { error: signInError } = await authClient.signIn.social({
        provider,
        callbackURL,
        errorCallbackURL: "/signin",
      })
      if (signInError) setError(signInError.message ?? DEFAULT_ERROR_MESSAGE)
    })
  }

  const signInWithPassword = (formData: FormData) => {
    if (isPending) return
    const email = formData.get("email")
    const password = formData.get("password")
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      setError("Email and password are required.")
      return
    }
    startTransition(async () => {
      setError(null)
      const { error: signInError } = await authClient.signIn.email({ email, password })
      if (signInError) {
        setError(signInError.code ? describeError(signInError.code) : (signInError.message ?? DEFAULT_ERROR_MESSAGE))
        return
      }
      window.location.assign(callbackURL)
    })
  }

  const visibleError = error ?? (errorCode ? describeError(errorCode) : null)

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 pt-12">
      <Card>
        <CardHeader className="text-center">
          <div className="bg-primary/10 mx-auto mb-4 flex size-12 items-center justify-center rounded-full">
            <UserIcon className="text-primary size-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl" asChild>
            <h1>Sign in to your account</h1>
          </CardTitle>
          <CardDescription className="text-center">
            Sign in to access chat, create collections, and contribute to the biomedical MCP community. If you
            don&apos;t have an account, one will be created for you automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            {visibleError && (
              <Alert variant="destructive">
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{visibleError}</AlertDescription>
              </Alert>
            )}
            {isTestMode && (
              <>
                <form action={signInWithPassword} className="flex flex-col gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="test@example.com"
                      defaultValue="test@example.com"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      placeholder="password"
                      defaultValue="password"
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isPending}>
                    Sign In with Test Credentials
                  </Button>
                </form>
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <Separator className="w-full" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card text-muted-foreground px-2">Or continue with</span>
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-col gap-2">
              {providerMap.map((provider) => (
                <Button
                  key={provider.id}
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isPending}
                  onClick={() => signInWithProvider(provider.id)}
                >
                  <ProviderIcon provider={provider} />
                  Sign in with {provider.name}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default SignIn
