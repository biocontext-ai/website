import { PUBLICATION_URL } from "@/lib/publication"
import Link from "next/link"

export default function ChatAbout() {
  return (
    <div className="text-muted-foreground space-y-3 text-sm leading-6">
      <p>
        BioContextAI Chat answers biomedical research questions with tools from MCP servers. You can add servers from
        the{" "}
        <Link href="/registry" className="text-primary hover:underline">
          Registry
        </Link>{" "}
        with the servers button below the message box. The chat can only use servers that have a public web address.
        Servers that run on your own computer, such as the{" "}
        <Link href="/docs/knowledgebase/chatbot" className="text-primary hover:underline">
          BioContextAI Knowledgebase MCP
        </Link>
        , work in desktop apps like Claude Desktop instead.
      </p>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          The chat uses your own API key, so the provider bills your account for each message. The provider&apos;s terms
          for your account apply.
        </li>
        <li>
          Data from MCP servers is subject to the terms and licences of each source. Please follow their rate limits,
          citation requirements and usage restrictions. See{" "}
          <Link href="/docs/knowledgebase" className="text-primary hover:underline">
            Data Sources and Licensing
          </Link>
          .
        </li>
        <li>Answers are for research and information only and are not medical advice. Always verify them.</li>
        <li>
          If BioContextAI helps your research, please cite our{" "}
          <a href={PUBLICATION_URL} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
            Correspondence in Nature Biotechnology
          </a>
          .
        </li>
        <li>Please do not enter personal data or patient data.</li>
        <li>
          Your conversations stay in this browser and are not stored on our servers, apart from error logs and messages
          in transit. We record usage and tool call statistics. The model and MCP providers have their own storage
          policies.
        </li>
        <li>
          BioContextAI Chat is provided &quot;as is&quot;, without warranties (see the{" "}
          <Link href="/legal/terms" className="text-primary hover:underline">
            Terms of Service
          </Link>
          ).
        </li>
      </ul>
    </div>
  )
}
