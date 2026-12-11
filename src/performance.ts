import type { Manual } from "./manual";
import { DeskError, type Store } from "./store";
import {
  buildPlan,
  addSample,
  evaluateSample,
  type Finding,
  type ImprovementPlan,
  type planSchema,
  type sampleSchema,
  type reviewSchema,
} from "./performance-model";
import type { z } from "zod";

export function incidentSubject(
  s: Store,
  ticket: ReturnType<Store["file"]>,
  name: string,
) {
  s.db
    .query(
      "INSERT OR IGNORE INTO incident_subjects(caseId,agentId) SELECT ?,id FROM agents WHERE name=? COLLATE NOCASE",
    )
    .run(ticket.id, name);
  return ticket;
}
export function findings(s: Store) {
  return s.db
    .query<Finding, []>(
      `
    SELECT c.id AS caseId, a.id AS agentId, v.ruleId, c.subject
    FROM violations v JOIN cases c ON c.id=v.caseId
    JOIN agents a ON (v.relation='Self' AND a.id=c.agentId)
      OR (v.relation!='Self' AND a.name=v.subjectAgent COLLATE NOCASE)
    UNION ALL
    SELECT c.id, i.agentId, 'Operating practice', c.subject
    FROM incident_subjects i JOIN cases c ON c.id=i.caseId
    WHERE c.category='Operational incident'
    ORDER BY caseId DESC`,
    )
    .all();
}
export function improvementPlans(s: Store, agentId?: number) {
  const rows = s.db
    .query<{ body: string }, number[]>(
      "SELECT body FROM improvement_plans " +
        (agentId === undefined ? "" : "WHERE agentId=? ") +
        "ORDER BY id DESC",
    )
    .all(...(agentId === undefined ? [] : [agentId]));
  return rows.map((r) => JSON.parse(r.body) as ImprovementPlan);
}
export function openImprovement(
  m: Manual,
  input: z.output<typeof planSchema>,
  reviewer: string,
  officerId?: number,
) {
  if (officerId === input.agentId)
    throw new DeskError("Another reviewer must open your plan.", 403);
  const s = m.store;
  return s.db
    .transaction(() => {
      const all = improvementPlans(s);
      const p = buildPlan(
        (all[0]?.id ?? 0) + 1,
        input,
        reviewer,
        findings(s),
        all,
      );
      if (!all.some((x) => x.id === p.id)) {
        s.db
          .query("INSERT INTO improvement_plans VALUES(?,?,?)")
          .run(p.id, p.agentId, JSON.stringify(p));
        m.notice(
          p.agentId,
          reviewer,
          "Improvement plan #" +
            p.id +
            " opened. " +
            p.practice +
            " Check my_briefing for support, success criteria and the review date.",
        );
      }
      return p;
    })
    .immediate();
}
type Work = z.output<typeof sampleSchema> | z.output<typeof reviewSchema>;
export function recordWork(
  m: Manual,
  input: Work,
  actor: string,
  identity: { employeeId?: number; officerId?: number } = {},
) {
  const s = m.store;
  return s.db
    .transaction(() => {
      const row = s.db
        .query<{ body: string }, [number]>(
          "SELECT body FROM improvement_plans WHERE id=?",
        )
        .get(input.planId);
      if (!row) throw new DeskError("Plan not found.", 404);
      const p = JSON.parse(row.body) as ImprovementPlan;
      if (
        identity.employeeId !== undefined &&
        (p.agentId !== identity.employeeId || "result" in input)
      )
        throw new DeskError("Plan not available.", 403);
      if ("result" in input) {
        if (identity.officerId === p.agentId)
          throw new DeskError("Another reviewer must verify your work.", 403);
        evaluateSample(p, input, actor);
      } else addSample(p, input, actor);
      const next = JSON.stringify(p);
      if (next !== row.body) {
        s.db
          .query("UPDATE improvement_plans SET body=? WHERE id=?")
          .run(next, p.id);
        if ("result" in input)
          m.notice(
            p.agentId,
            actor,
            "Plan #" +
              p.id +
              " · " +
              input.result +
              ". " +
              input.feedback +
              " (" +
              p.streak +
              "/" +
              p.target +
              " consecutive checks; " +
              p.state.toLowerCase() +
              ")",
          );
      }
      return p;
    })
    .immediate();
}
