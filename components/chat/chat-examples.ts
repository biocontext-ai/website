export interface ExamplePrompt {
  source: string
  prompt: string
}

export const EXAMPLE_PROMPTS: readonly ExamplePrompt[] = [
  { source: "STRING", prompt: "Which proteins interact with human SYNPO according to STRING?" },
  { source: "Ensembl", prompt: "What is the Ensembl gene ID of human TP53, and where is the gene located?" },
  { source: "Reactome", prompt: "Which Reactome pathways involve BRCA1?" },
  { source: "UniProt", prompt: "What does the protein encoded by CFTR do, according to UniProt?" },
  { source: "Open Targets", prompt: "Which diseases are most strongly associated with APOE in Open Targets?" },
  { source: "Europe PMC", prompt: "Find recent Europe PMC articles on base editing for sickle cell disease." },
]

export const DEMO_SCENARIOS = ["tools", "error", "no-key"] as const

export type DemoScenario = (typeof DEMO_SCENARIOS)[number]
