import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../src/store";
import { Manual } from "../src/manual";
import { enroll, initEnrollment } from "../src/enrollment";
import { recordChildReview } from "../src/delegation";
import { deskRound } from "../src/head";
import { requestLeave, reviewLeave, reviseLeave } from "../src/compaction";

test("the HR round considers work still owned at review time, and decisions survive a restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "agentday-leave-"));
  const db = join(dir, "desk.db");
  let store = new Store(db);
  try {
    let m = new Manual(store);
    initEnrollment(store);
    const parent = store.createAgent("Ruth", "Scheduling");
    const child = enroll(
      store,
      {
        name: "Jay",
        team: "Scheduling",
        registrationKey: crypto.randomUUID(),
        threadRef: "shift-41",
        assignment: "Review the shift log.",
      },
      "http://127.0.0.1/mcp",
      parent.id,
    );
    const plan = {
      window: "At the shift boundary",
      checkpoint: "Saved the queue. Resume with item six.",
      resumeFrom: "ticket/41#checkpoint",
      workState: "At a checkpoint" as const,
      coverage: "",
    };
    const untouched = requestLeave(m, parent.id, plan, "shift-41-leave");
    store.db
      .query("INSERT INTO claims VALUES(?,?,?)")
      .run("shift log", parent.id, Date.now() + 60_000);
    store.db
      .query("INSERT INTO claims VALUES(?,?,?)")
      .run("expired item", parent.id, Date.now() - 1);
    deskRound(m);
    const delayed = reviewLeave(m, untouched.caseId);
    expect(delayed.state).toBe("Deferred");
    expect(delayed.claims).toEqual(["shift log"]);
    expect(delayed.childReviews.map((c) => c.name)).toEqual(["Jay"]);
    expect(delayed.onDuty).toBe(true);
    expect(delayed.reason).toContain("maintenance duty");
    store.db.run("DELETE FROM claims WHERE owner=?", [parent.id]);
    recordChildReview(
      m,
      parent.id,
      child.id,
      "Reviewed",
      "Through the last shift log entry.",
    );
    reviseLeave(
      m,
      parent.id,
      untouched.caseId,
      { ...plan, coverage: "Pager accepted by the next shift." },
      delayed.revision,
      "covered",
    );
    deskRound(m);
    store.db.close();
    store = new Store(db);
    m = new Manual(store);
    initEnrollment(store);
    const final = reviewLeave(m, untouched.caseId);
    expect(final.state).toBe("Approved");
    expect(final.reason).toContain("ticket/41#checkpoint");
    expect(store.thread(untouched.caseId).entries).toHaveLength(3);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
