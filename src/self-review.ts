import { incidentSubject } from "./performance";
import { z } from "zod";
import { caseFields, type Agent, type Filing } from "./domain";
import { Manual } from "./manual";

export const selfReviewReminder =
  "After an unexpected failure or correction, before handing off work, and before ending the session, call review_my_work. Compare the visible transcript of your own actions with the manual that applied at the time. File each missed violation or operational incident, including recovered mistakes, with file_self_report.";

export function reviewMyWork(
  manual: Manual,
  agentId: number,
  version?: number,
) {
  const edition = manual.revision(version);
  const existing = manual.store.db
    .query<
      {
        id: number;
        subject: string;
        created: string;
        status: string;
        ruleId: string | null;
      },
      [number]
    >(
      `
    SELECT c.id, c.subject, c.created, c.status, v.ruleId
    FROM cases c LEFT JOIN violations v ON c.id = v.caseId
    WHERE c.agentId = ? AND (v.relation = 'Self' OR c.category = 'Operational incident')
    ORDER BY c.id DESC
  `,
    )
    .all(agentId);
  return {
    version: edition.version,
    editions: manual.store.db
      .query("SELECT version,created FROM revisions ORDER BY version DESC")
      .all(),
    policies: edition.docs.map(({ id, title, rule }) => ({ id, title, rule })),
    ownPreviousReports: existing,
    delegatedWork:
      "Check my_briefing for registered children. Review each accessible child thread and tool results using review_subagent before accepting the handoff.",
    instructions: [
      "Review the visible task instructions, your messages, your tool calls and results, corrections, and handoffs since the last review. Work from the history available to you; describe partial coverage honestly.",
      "For each consequential action, compare what you said you would do, what you actually did, and what happened. Check authorization, shared resources, ownership, evidence, honest completion, and workplace conduct against the cited edition.",
      "File each distinct observed violation or unexpected failure immediately, even if corrected, nobody complained, or training is still due. Use file_self_report with a stable event key. Include the rule and edition for a violation. Omit the policy field for an operational incident without an established rule breach. Record uncertain causes as unknown.",
      "For an event already reported, add new evidence to its existing case with reply_to_case. A clean review needs no ticket. Summarize the finding and attach the visible thread to the private case through the project bridge. Check trace coverage and record missing evidence.",
    ],
  };
}

export const selfReportFields = {
  requestKey: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .describe("Stable key for this occurrence. Reuse exactly on retry."),
  subject: caseFields.subject,
  observation: z
    .string()
    .trim()
    .min(3)
    .max(1600)
    .describe(
      "Minimal factual observation from your own visible work. A short step or event reference is enough.",
    ),
  impact: z.string().trim().min(1).max(1600),
  recovery: z.string().trim().min(1).max(1600).optional(),
  priority: caseFields.priority,
  policy: z
    .object({
      ruleId: z.string().trim().min(1).max(120),
      version: z.number().int().positive(),
    })
    .optional()
    .describe(
      "Only when an actual clause in the incident-time manual applied.",
    ),
};
const reportSchema = z.object(selfReportFields);

export function fileSelfReport(
  manual: Manual,
  agent: Agent,
  report: z.output<typeof reportSchema>,
) {
  const {
    subject,
    observation,
    impact,
    recovery,
    priority,
    policy,
    requestKey,
  } = report;
  const description = [
    observation,
    "Impact: " + impact,
    recovery ? "Recovery: " + recovery : null,
  ]
    .filter(Boolean)
    .join("\n\n");
  const filing: Filing = {
    subject,
    description,
    priority,
    category: policy ? "Workplace conduct" : "Operational incident",
  };
  if (!policy)
    return manual.store.db
      .transaction(() =>
        incidentSubject(
          manual.store,
          manual.store.file(agent.id, filing, requestKey),
          agent.name,
        ),
      )
      .immediate();
  return manual.report(agent.id, filing, requestKey, {
    ruleId: policy.ruleId,
    version: policy.version,
    relation: "Self",
    subjectAgent: agent.name,
    evidence: observation,
  });
}
