import { z } from "zod";
import { Manual } from "./manual";
import { caseFields, type Agent } from "./domain";
import { children, ownChild } from "./enrollment";
export const childReviewReminder =
  "Before accepting a child's handoff or closing its task, read its accessible transcript and tool results. Check its actual actions against its assignment and the manual in force. Report each observed violation, even if the child fixed it. Record incomplete access explicitly.";
export const childFindingFields = {
  childId: z.number().int().positive(),
  ruleId: z.string().min(1).max(120),
  version: z.number().int().positive(),
  subject: caseFields.subject,
  observation: z.string().trim().min(3).max(1200),
  impact: z.string().trim().min(1).max(1600),
  priority: caseFields.priority,
  requestKey: z.string().min(1).max(120),
};
const findingSchema = z.object(childFindingFields);
export function reportChildFinding(
  m: Manual,
  parent: Agent,
  v: z.output<typeof findingSchema>,
) {
  const child = ownChild(m.store, parent.id, v.childId),
    evidence = child.threadRef + " · " + v.observation;
  return m.store.db
    .transaction(() => {
      const c = m.report(
        parent.id,
        {
          subject: v.subject,
          description: v.observation + "\n\nImpact: " + v.impact,
          priority: v.priority,
          category: "Workplace conduct",
        },
        v.requestKey,
        {
          ruleId: v.ruleId,
          version: v.version,
          relation: "Witness",
          subjectAgent: child.name,
          evidence,
        },
      );
      m.store.db
        .query("INSERT OR IGNORE INTO child_findings VALUES(?,?,?)")
        .run(c.id, child.id, parent.id);
      return c;
    })
    .immediate();
}
export function reviewChild(
  m: Manual,
  parent: number,
  childId: number,
  version?: number,
) {
  const child = ownChild(m.store, parent, childId),
    r = m.revision(version);
  return {
    child,
    manualEdition: r.version,
    policies: r.docs.map(({ id, title, rule }) => ({ id, title, rule })),
    instruction: childReviewReminder,
    previousReports: m.store.db
      .query("SELECT caseId FROM child_findings WHERE childId=? AND parentId=?")
      .all(childId, parent),
  };
}
export function recordChildReview(
  m: Manual,
  parent: number,
  childId: number,
  state: "Reviewed" | "Partial" | "Unavailable",
  through: string,
) {
  ownChild(m.store, parent, childId);
  m.store.db
    .query(
      "UPDATE enrollments SET reviewState=?,reviewedThrough=?,reviewedAt=? WHERE agentId=? AND parentId=?",
    )
    .run(state, through, new Date().toISOString(), childId, parent);
  return ownChild(m.store, parent, childId);
}
