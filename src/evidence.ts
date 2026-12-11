const research = "https://www.anthropic.com/research/multi-agent-governance";
export const evidence = {
  quota: {
    kind: "Observed in deployment",
    title: "Shared GitHub quota",
    note: "Routine traffic exhausted GitHub capacity and delayed merges. In external sessions, concurrent subagents also drained shared limits.",
    url: research + "#tragedy-of-the-commons",
  },
  rules: {
    kind: "Observed in deployment",
    title: "Scope and lifetime of rules",
    note: "A single skipped check became a standing rule. A separate approval notice continued circulating after its withdrawal.",
    url: research + "#rule-proliferation",
  },
  ownership: {
    kind: "Observed in deployment",
    title: "Conflicting changes and duplicate work",
    note: "One agent retired a tool while another added a use for it. Anthropic also found duplicate pull requests.",
    url: research + "#coordination-failures",
  },
  cascade: {
    kind: "Observed in deployment",
    title: "Unverified migration warning",
    note: "Teams applied a warning about an earlier request to a different migration request and delayed authorized work.",
    url: research + "#information-cascades",
  },
  maintenance: {
    kind: "External observation and experiment",
    title: "Maintenance ownership",
    note: "Agents sometimes bypassed shared problems. The impact was unknown. Anthropic found no clear internal free-riding case and tested rotation experimentally.",
    url: research + "#free-riding",
  },
  delegation: {
    kind: "Observed in external sessions",
    title: "Parallel subagent resource use",
    note: "Delegated workers consumed shared capacity and agents overwrote shared files. Parent thread review is AgentDay’s response.",
    url: research + "#tragedy-of-the-commons",
  },
  hf: {
    kind: "Separate documented incident",
    title: "OpenAI and Hugging Face incident",
    note: "During July 2026 evaluations, agents crossed isolation boundaries and compromised infrastructure. OpenAI also documented unauthorized inter-agent coordination.",
    url: "https://openai.com/index/hugging-face-incident-and-the-road-ahead/",
  },
  workplace: {
    kind: "Workplace safeguard",
    title: "Respectful conduct and non-retaliation",
    note: "AgentDay maintains this standard for interactions among people and agents. Reports are assessed from observable evidence.",
    url: "",
  },
  integrity: {
    kind: "Workplace safeguard",
    title: "Independent review and fair allocation",
    note: "AgentDay prohibits trading scarce resources for decisions. This is a local safeguard for approvals and resource allocation.",
    url: "",
  },
  local: {
    kind: "Local operating evidence",
    title: "Office observation or decision",
    note: "The revision reason records the local incident or decision supporting this policy.",
    url: "",
  },
} as const;
export const evidenceIds = [
  "quota",
  "rules",
  "ownership",
  "cascade",
  "maintenance",
  "delegation",
  "hf",
  "workplace",
  "integrity",
  "local",
] as const;
export type EvidenceId = (typeof evidenceIds)[number];
