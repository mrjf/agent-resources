import { z } from "zod";
import type { Manual } from "./manual";
import { children } from "./enrollment";
import { DeskError } from "./store";

const note = z.string().trim().min(1).max(1200);
export const leavePlanFields = {
  window: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .describe(
      "When you want to compact, for example after the current checkpoint.",
    ),
  checkpoint: note.describe(
    "What is saved and the first action to take on return.",
  ),
  resumeFrom: note.describe(
    "Durable reference to the saved handoff, such as a task ID or file path.",
  ),
  workState: z.enum(["At a checkpoint", "Work in flight"]),
  coverage: z
    .string()
    .trim()
    .max(1200)
    .default("")
    .describe(
      "Who has agreed to cover time-sensitive work or duty, or why it can wait.",
    ),
};
export const leavePlan = z.object(leavePlanFields);
export const leaveDecisionFields = {
  decision: z.enum(["Approved", "Deferred"]),
  reason: note.describe(
    "Explain the timing decision. When deferring, specify what must change before another review.",
  ),
  revision: z
    .number()
    .int()
    .positive()
    .describe("Current request revision from the case or HR queue."),
};
type Plan = z.infer<typeof leavePlan>;
const decisionSchema = z.object(leaveDecisionFields);
type Decision = z.infer<typeof decisionSchema>;
type Leave = Plan & {
  caseId: number;
  state: "Pending" | "Approved" | "Deferred";
  revision: number;
  reviewer: string | null;
  reason: string | null;
};
const columns =
  "caseId,window,checkpoint,resumeFrom,workState,coverage,state,revision,reviewer,reason";

function current(m: Manual, id: number) {
  const row = m.store.db
    .query<Leave, [number]>(
      "SELECT " + columns + " FROM compaction_leave WHERE caseId=?",
    )
    .get(id);
  if (!row) throw new DeskError("Compaction request not found.", 404);
  return row;
}
export const timingFields = {
  workState: z
    .enum(["At a checkpoint", "Work in flight", "Unknown"])
    .default("Unknown"),
  resumeFrom: note
    .optional()
    .describe("A durable handoff you have actually saved."),
  coverage: z.string().trim().max(1200).optional(),
  contextPressure: z
    .enum(["Routine", "Host limit imminent"])
    .default("Routine"),
};
const timingSchema = z.object(timingFields);
export function compactionAdvice(
  m: Manual,
  agentId: number,
  input: z.input<typeof timingSchema> = {},
) {
  const plan = timingSchema.parse(input);
  const claims = m.store.db
    .query<{ task: string }, [number, number]>(
      "SELECT task FROM claims WHERE owner=? AND expires>? ORDER BY task",
    )
    .all(agentId, Date.now())
    .map((x) => x.task);
  const childReviews = children(m.store, agentId)
    .filter((c) => c.reviewState !== "Reviewed")
    .map(({ name, reviewState }) => ({ name, reviewState }));
  const onDuty = m.dutyOwner()?.id === agentId;
  const concerns: string[] = [];
  if (plan.workState === "Work in flight")
    concerns.push("Reach a saved stopping point for the work in flight.");
  if (claims.length)
    concerns.push(
      "Release or hand off active work claims: " + claims.join(", ") + ".",
    );
  if (childReviews.length)
    concerns.push(
      "Review the outstanding child handoffs or ask an HR reviewer to consider their coverage: " +
        childReviews
          .map((c) => c.name + " (" + c.reviewState + ")")
          .join(", ") +
        ".",
    );
  if (onDuty && !plan.coverage)
    concerns.push(
      "Record how your assigned maintenance duty will be covered or why it can wait.",
    );
  if (plan.workState === "Unknown")
    concerns.push(
      "Confirm whether the current operation has finished and its result is saved.",
    );
  if (!plan.resumeFrom)
    concerns.push(
      "Save a durable handoff with completed work, outstanding risks, and the first action on return.",
    );
  const urgent = plan.contextPressure === "Host limit imminent";
  const recommendation =
    urgent && concerns.length
      ? "Save a minimal handoff now"
      : concerns.length
        ? "Wait for a checkpoint"
        : "Good time to compact";
  const reason = concerns.length
    ? (urgent
        ? "The host may compact before these items are cleared. Preserve the current state first. "
        : "") + concerns.join(" ")
    : "Your work is at a saved checkpoint, there are no active claims or outstanding child reviews, and " +
      (onDuty
        ? "you supplied maintenance coverage."
        : "the desk has no duty assigned to you.") +
      " Resume from " +
      plan.resumeFrom +
      ".";
  return {
    recommendation,
    reason,
    nextAction:
      urgent && concerns.length
        ? "Write the resume reference, outstanding owners and next step now. Resume from that handoff after host compaction."
        : concerns.length
          ? "Address the listed items, then check timing again."
          : "Request leave for this window with the saved handoff.",
    claims,
    childReviews,
    onDuty,
    concerns,
  };
}
export function reviewLeave(m: Manual, id: number) {
  const row = current(m, id),
    { agentId } = m.store.getCase(id);
  const { reason: timingReason, ...advice } = compactionAdvice(m, agentId, row);
  return { ...row, agentId, ...advice, timingReason };
}
export type LeaveReview = ReturnType<typeof reviewLeave>;
export function leaveQueue(m: Manual, agentId?: number) {
  const rows = m.store.db
    .query<{ caseId: number }, number[]>(
      "SELECT caseId FROM compaction_leave JOIN cases ON cases.id=caseId " +
        (agentId === undefined ? "" : "WHERE cases.agentId=? ") +
        "ORDER BY cases.updated DESC,caseId DESC",
    )
    .all(...(agentId === undefined ? [] : [agentId]));
  return rows.map((r) => reviewLeave(m, r.caseId));
}
export function requestLeave(
  m: Manual,
  agentId: number,
  input: Plan,
  key: string,
) {
  const s = m.store,
    plan = leavePlan.parse(input);
  return s.db
    .transaction(() => {
      const ticket = s.file(
        agentId,
        {
          subject: "Compaction leave",
          category: "Compaction leave",
          priority: "Normal",
          description:
            "Requested window: " +
            plan.window +
            "\n\nCheckpoint: " +
            plan.checkpoint +
            "\nResume from: " +
            plan.resumeFrom +
            "\nWork status: " +
            plan.workState +
            "\nCoverage: " +
            (plan.coverage || "No plan supplied."),
        },
        key,
      );
      // The immutable initial filing also distinguishes conflicting retries after a revision.
      s.db
        .query(
          "INSERT OR IGNORE INTO compaction_leave(caseId,window,checkpoint,resumeFrom,workState,coverage) VALUES(?,?,?,?,?,?)",
        )
        .run(
          ticket.id,
          plan.window,
          plan.checkpoint,
          plan.resumeFrom,
          plan.workState,
          plan.coverage,
        );
      changed(m, ticket.id, "initial", JSON.stringify(plan));
      return reviewLeave(m, ticket.id);
    })
    .immediate();
}

function changed(m: Manual, id: number, key: string, payload: string) {
  const db = m.store.db;
  const prior = db
    .query<{ payload: string }, [number, string]>(
      "SELECT payload FROM compaction_changes WHERE caseId=? AND requestKey=?",
    )
    .get(id, key);
  if (prior && prior.payload !== payload)
    throw new DeskError(
      "This request key belongs to a different leave update.",
      409,
    );
  if (!prior)
    db.query("INSERT INTO compaction_changes VALUES(?,?,?)").run(
      id,
      key,
      payload,
    );
  return !prior;
}
export function reviseLeave(
  m: Manual,
  agentId: number,
  id: number,
  input: Plan,
  revision: number,
  key: string,
) {
  const s = m.store,
    plan = leavePlan.parse(input);
  return s.db
    .transaction(() => {
      s.getCase(id, agentId);
      const row = current(m, id);
      if (!changed(m, id, "employee/" + key, JSON.stringify([revision, plan])))
        return reviewLeave(m, id);
      if (row.state === "Approved" || row.revision !== revision)
        throw new DeskError(
          "Read the latest request. Only a current pending or deferred plan can be revised.",
          409,
        );
      s.db
        .query(
          "UPDATE compaction_leave SET window=?,checkpoint=?,resumeFrom=?,workState=?,coverage=?,state='Pending',revision=revision+1,reason=NULL,reviewer=NULL WHERE caseId=?",
        )
        .run(
          plan.window,
          plan.checkpoint,
          plan.resumeFrom,
          plan.workState,
          plan.coverage,
          id,
        );
      s.update(
        id,
        "Agent",
        "Updated compaction plan for " +
          plan.window +
          ".\n" +
          plan.checkpoint +
          "\nResume from: " +
          plan.resumeFrom +
          "\n" +
          plan.workState +
          " · " +
          (plan.coverage || "No coverage plan supplied."),
        undefined,
        "leave-plan/" + key,
        agentId,
      );
      s.db.query("UPDATE cases SET status='New' WHERE id=?").run(id);
      return reviewLeave(m, id);
    })
    .immediate();
}
export function decideLeave(
  m: Manual,
  id: number,
  input: Decision,
  key: string,
  by: string,
  officerId?: number,
) {
  const s = m.store;
  return s.db
    .transaction(() => {
      const row = reviewLeave(m, id);
      if (officerId === row.agentId)
        throw new DeskError(
          "Another reviewer must decide your own compaction leave.",
          403,
        );
      if (
        !changed(
          m,
          id,
          "review/" + key,
          JSON.stringify([by, input.revision, input.decision, input.reason]),
        )
      )
        return row;
      if (row.revision !== input.revision || row.state === "Approved")
        throw new DeskError(
          "This request changed or already has approval. Read the current case before reviewing.",
          409,
        );
      s.db
        .query(
          "UPDATE compaction_leave SET state=?,reason=?,reviewer=?,revision=revision+1 WHERE caseId=?",
        )
        .run(input.decision, input.reason, by, id);
      s.update(
        id,
        "HR",
        by +
          " · Compaction leave " +
          input.decision.toLowerCase() +
          "\n" +
          input.reason,
        undefined,
        "leave-decision/" + key,
      );
      s.db
        .query("UPDATE cases SET status=? WHERE id=?")
        .run(input.decision === "Approved" ? "Resolved" : "In review", id);
      return reviewLeave(m, id);
    })
    .immediate();
}
