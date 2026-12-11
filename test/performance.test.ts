import { expect, test } from "bun:test";
import { Store } from "../src/store";
import { Manual } from "../src/manual";
import {
  findings,
  improvementPlans,
  openImprovement,
  recordWork,
} from "../src/performance";
import { initEnrollment } from "../src/enrollment";
import { compactionAdvice } from "../src/compaction";

test("verified work changes a plan; witnesses, private requests and duplicate reviews do not", () => {
  const s = new Store(":memory:"),
    m = new Manual(s);
  initEnrollment(s);
  try {
    const witness = s.createAgent("Reporter", "Test").id,
      owner = s.createAgent("Assignee", "Test").id;
    const ticket = m.report(
      witness,
      {
        category: "Workplace conduct",
        subject: "Two active owners",
        description: "A second migration started on the same target.",
        priority: "Normal",
      },
      "event",
      {
        relation: "Peer",
        ruleId: "GOV-03",
        version: 1,
        subjectAgent: "Assignee",
        evidence: "Task 22 named two owners.",
      },
    );
    s.file(
      witness,
      {
        category: "Medical leave",
        subject: "Leave next week",
        description: "Requested coverage",
        priority: "Normal",
      },
      "leave",
    );
    expect(findings(s).map((f) => f.agentId)).toEqual([owner]);
    const input = {
      agentId: owner,
      caseIds: [ticket.id],
      finding: "Two workers received the same migration.",
      practice: "Compare both queues before launch.",
      success: "Each target has one named owner.",
      support: "Shift lead will review the ledger.",
      target: 2,
      reviewOn: "2099-01-01",
    };
    expect(() =>
      openImprovement(m, { ...input, agentId: witness }, "Reviewer"),
    ).toThrow();
    expect(() => openImprovement(m, input, "Assignee", owner)).toThrow();
    const plan = openImprovement(m, input, "Reviewer");
    expect(openImprovement(m, input, "Reviewer").id).toBe(plan.id);
    expect(improvementPlans(s, witness)).toHaveLength(0);
    const work = {
      planId: plan.id,
      reference: "run-1",
      observation: "Ledger contains the owner before launch.",
    };
    expect(() =>
      recordWork(m, work, "Reporter", { employeeId: witness }),
    ).toThrow();
    for (const [i, result] of (
      ["Met", "Missed", "Met", "Met"] as const
    ).entries()) {
      const v = { ...work, reference: "run-" + i },
        review = {
          planId: plan.id,
          reference: v.reference,
          result,
          feedback:
            result === "Met"
              ? "Verified one owner before dispatch."
              : "Choose the owner before dispatching the child.",
        };
      recordWork(m, v, "Assignee", { employeeId: owner });
      expect(() =>
        recordWork(m, review, "Assignee", { officerId: owner }),
      ).toThrow();
      const checked = recordWork(m, review, "Reviewer");
      expect(recordWork(m, review, "Reviewer").streak).toBe(checked.streak);
      if (i === 1) expect(checked.streak).toBe(0);
    }
    expect(improvementPlans(s, owner)[0]?.state).toBe("Completed");
    expect(m.notices(owner).some((n) => n.body.includes("completed"))).toBe(
      true,
    );
  } finally {
    s.db.close();
  }
});
test("compaction advice considers pressure, saved state and live holdings without filing a case", () => {
  const s = new Store(":memory:"),
    m = new Manual(s);
  initEnrollment(s);
  try {
    s.createAgent("Duty", "Office");
    const id = s.createAgent("Worker", "Test").id;
    expect(compactionAdvice(m, id).recommendation).toBe(
      "Wait for a checkpoint",
    );
    s.db
      .query("INSERT INTO claims VALUES(?,?,?)")
      .run("release/3", id, Date.now() + 10000);
    const urgent = compactionAdvice(m, id, {
      contextPressure: "Host limit imminent",
      workState: "Work in flight",
    });
    expect(urgent.recommendation).toBe("Save a minimal handoff now");
    expect(urgent.reason).toContain("release/3");
    s.db.run("DELETE FROM claims");
    const ready = compactionAdvice(m, id, {
      workState: "At a checkpoint",
      resumeFrom: "task-12",
      coverage: "Next shift has the pager.",
    });
    expect(ready.recommendation).toBe("Good time to compact");
    expect(ready.reason).toContain("task-12");
    expect(s.cases()).toHaveLength(0);
  } finally {
    s.db.close();
  }
});
