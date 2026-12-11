import { createHash } from "node:crypto";
import { DeskError, type Store } from "./store";
import { Manual, compilePolicy } from "./manual";

import {
  proposalSchema,
  projectContext,
  type Proposal,
} from "./project-schema";
export { proposalSchema, type Proposal } from "./project-schema";
type DraftRow = {
  id: number;
  digest: string;
  base: number;
  state: "Awaiting approval" | "Changes requested" | "Approved" | "Superseded";
  body: string;
  author: string;
  feedback: string;
  edition: number | null;
};
export function projectDraft(s: Store) {
  const row = s.db
    .query<DraftRow, []>(
      "SELECT * FROM project_drafts ORDER BY id DESC LIMIT 1",
    )
    .get();
  return row ? { ...row, body: JSON.parse(row.body) as Proposal } : null;
}
export function approvedBasics(s: Store) {
  const rows = s.db
    .query<{ body: string }, []>(
      "SELECT body FROM project_drafts WHERE state='Approved' ORDER BY id",
    )
    .all();
  const byId = new Map<string, Proposal["clauses"][number]>();
  let project = "";
  let monitoring: Proposal["monitoring"];
  for (const row of rows) {
    const p: Proposal = JSON.parse(row.body);
    project = p.project;
    if (p.monitoring) monitoring = p.monitoring;
    for (const c of p.clauses) byId.set(c.id, c);
  }
  return rows.length
    ? { project, monitoring, clauses: [...byId.values()] }
    : null;
}
export function propose(m: Manual, input: Proposal, author: string) {
  const proposal = proposalSchema.parse(input);
  // Validate the actual training source before the proposal reaches human review.
  proposal.clauses.forEach(asPolicy);
  const s = m.store;
  return s.db
    .transaction(() => {
      const base = m.revision().version,
        body = JSON.stringify(proposal),
        digest = createHash("sha256")
          .update(body + "|" + base)
          .digest("hex");
      const latest = projectDraft(s);
      if (
        latest?.digest === digest ||
        (latest?.state === "Approved" &&
          JSON.stringify(latest.body) === body &&
          latest.edition === base)
      )
        return latest;
      s.db.run(
        "UPDATE project_drafts SET state='Superseded' WHERE state='Awaiting approval'",
      );
      s.db
        .query(
          "INSERT INTO project_drafts(digest,base,state,body,author,feedback) VALUES(?,?,'Awaiting approval',?,?,'')",
        )
        .run(digest, base, body, author);
      return projectDraft(s)!;
    })
    .immediate();
}
function asPolicy(c: Proposal["clauses"][number]) {
  return {
    ...compilePolicy({
      id: c.id,
      title: c.title,
      section: "Project operating manual",
      rule: c.rule,
      caseNote: c.finding,
      source: "local",
      scenario: c.scenario,
      action: c.action,
      studies: [
        {
          code: "01",
          title: c.title,
          intro: c.rule,
          assignment: c.title,
          opening: c.scenario,
          evidence:
            "I want to check our next step with " +
            c.owner +
            ". Where can we see what this assignment allows?",
          hesitation:
            "Who should review this? Our manual assigns it to " + c.owner + ".",
          question: "What should the employee do here?",
          action: c.action,
          alternative:
            "Continue the work and leave the finding out of the handoff.",
          response: c.action,
          turn:
            "I have the case now. Let’s check it against our reporting rule. " +
            c.trigger,
          followQuestion: "What should the reviewer do next?",
          followAction: c.response,
          followAlternative: "Resolve the case as soon as the report arrives.",
          outcome:
            "The reviewer can check the action against the case evidence and record the outcome.",
        },
      ],
    }),
    projectContext: projectContext.parse(c),
  };
}
export function reviewDraft(
  m: Manual,
  id: number,
  decision: "approve" | "return",
  feedback: string,
) {
  const s = m.store,
    latest = projectDraft(s);
  if (!latest || latest.id !== id)
    throw new DeskError(
      "A newer draft is available. Review the current proposal.",
      409,
    );
  if (
    latest.state === (decision === "approve" ? "Approved" : "Changes requested")
  )
    return latest;
  if (latest.state !== "Awaiting approval")
    throw new DeskError("This draft has already been reviewed.", 409);
  const record = (state: string, edition: number | null) => {
    const result = s.db
      .query(
        "UPDATE project_drafts SET state=?,feedback=?,edition=? WHERE id=? AND state='Awaiting approval' AND id=(SELECT max(id) FROM project_drafts)",
      )
      .run(state, feedback, edition, id);
    if (!result.changes)
      throw new DeskError("The proposal changed during review.", 409);
  };
  if (decision === "return") {
    if (!feedback.trim())
      throw new DeskError("Describe the change the author should make.");
    record("Changes requested", null);
  } else
    m.publishBatch(
      latest.base,
      latest.body.clauses.map(asPolicy),
      "Approved project manual for " + latest.body.project,
      "Human administrator",
      (version) => {
        record("Approved", version);
        if (latest.body.monitoring) s.setMode(latest.body.monitoring.mode);
      },
    );
  return projectDraft(s)!;
}
