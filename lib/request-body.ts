import { ApiException } from "@/lib/error-handling"

const DEFAULT_JSON_BODY_BYTES = 64 * 1024

export class RequestBodyTooLargeError extends Error {
  constructor(readonly limit: number) {
    super(`Request body exceeds ${limit} bytes`)
    this.name = "RequestBodyTooLargeError"
  }
}

type BodySource = Pick<Request, "body" | "headers">

export async function readBodyWithLimit(source: BodySource, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(source.headers.get("content-length") ?? 0) > maxBytes) throw new RequestBodyTooLargeError(maxBytes)
  if (!source.body) return new Uint8Array(0)

  const reader = source.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        throw new RequestBodyTooLargeError(maxBytes)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const body = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return body
}

export async function readTextWithLimit(source: BodySource, maxBytes: number): Promise<string> {
  return new TextDecoder().decode(await readBodyWithLimit(source, maxBytes))
}

export async function readJson(request: Request, maxBytes: number = DEFAULT_JSON_BODY_BYTES): Promise<unknown> {
  let text: string
  try {
    text = await readTextWithLimit(request, maxBytes)
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      throw new ApiException(413, { message: "Request body is too large" })
    }
    throw error
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new ApiException(400, { message: "Request body is not valid JSON" })
  }
}
