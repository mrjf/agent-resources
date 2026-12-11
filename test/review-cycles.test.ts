import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Store } from "../src/store";
import { Manual } from "../src/manual";
import {
  fileCycleSelfReview,
  fileCyclePeerReview,
  finishReviewCycle,
  myReviewCycles,
  openReviewCycle,
  receiveCycleFeedback,
  reviewCycles,
  shareCycleFeedback,
} from "../src/review-cycles";
import { reviewStatus } from "../src/review-cycle-model";

test("a private review survives retries, early closure and an office restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "agentday-reviews-"));
  const path = join(dir, "office.sqlite");
  let s = new Store(path);
  try {
    const m = new Manual(s);
    const a = s.createAgent("Employee A", "Research").id,
      b = s.createAgent("Employee B", "Research").id,
      other = s.createAgent("Reviewer", "HR").id;
    expect(reviewCycles(s)).toEqual([]);
    const input = {
      title: "Quarterly review",
      start: "2026-10-01",
      end: "2026-12-31",
      due: "2027-01-12",
      agentIds: [b, a],
      peerAssignments: [{ agentId: a, reviewerId: b }],
      requestKey: "quarter-4",
    };
    for (const bad of [
      { agentIds: [] },
      { agentIds: [9999] },
      { due: "2026-11-01" },
      { start: "2027-01-01" },
    ])
      expect(() => openReviewCycle(m, { ...input, ...bad }, "HR")).toThrow();
    const c = openReviewCycle(m, input, "HR");
    expect(openReviewCycle(m, { ...input, agentIds: [a, b, b] }, "HR")).toEqual(
      c,
    );
    expect(() =>
      openReviewCycle(m, { ...input, title: "Another cycle" }, "HR"),
    ).toThrow();
    expect(m.notices(a)).toHaveLength(1);
    expect(myReviewCycles(s, other)).toEqual([]);
    const own = {
      cycleId: c.id,
      outcome: "The acceptance check caught a missing citation.",
      reference: "digest/42",
      goal: "Review the next two research handoffs.",
    };
    expect(() => fileCycleSelfReview(m, other, own)).toThrow();
    expect(() => receiveCycleFeedback(m, c.id, a)).toThrow();
    expect(() =>
      openReviewCycle(
        m,
        { ...input, peerAssignments: [{ agentId: a, reviewerId: a }] },
        "HR",
      ),
    ).toThrow();
    const note = {
      cycleId: c.id,
      agentId: a,
      observation: "I checked the corrected citation after the handoff.",
      reference: "digest/42#review",
    };
    expect(() => fileCyclePeerReview(m, other, note)).toThrow();
    expect(() => fileCyclePeerReview(m, a, note)).toThrow();
    expect(myReviewCycles(s, b)[0]!.peerRequests[0]!.accepting).toBe(true);
    const peer = fileCyclePeerReview(m, b, note);
    expect(fileCyclePeerReview(m, b, note)).toEqual(peer);
    expect(() =>
      fileCyclePeerReview(m, b, { ...note, reference: "different" }),
    ).toThrow();
    expect(myReviewCycles(s, b)[0]!.peerRequests[0]!.response).toEqual(
      peer.response,
    );
    expect(JSON.stringify(myReviewCycles(s, a))).not.toContain(
      note.observation,
    );
    const result = fileCycleSelfReview(m, a, own);
    expect(fileCycleSelfReview(m, a, own)).toEqual(result);
    expect(() =>
      fileCycleSelfReview(m, a, { ...own, outcome: "Different account" }),
    ).toThrow();
    expect(myReviewCycles(s, b)[0]!.review!.self).toBeNull();
    expect(myReviewCycles(s, b)[0]).not.toHaveProperty("reviews");
    const verdict = {
      cycleId: c.id,
      agentId: a,
      rating: "Meets expectations" as const,
      feedback: "I verified the missing citation in item 42.",
      nextGoal: "Check two more handoffs.",
    };
    expect(() => shareCycleFeedback(m, verdict, "Employee A", a)).toThrow();
    const shared = shareCycleFeedback(m, verdict, "Reviewer", other);
    expect(shareCycleFeedback(m, verdict, "Reviewer", other)).toEqual(shared);
    expect(m.notices(a)).toHaveLength(2);
    const closed = finishReviewCycle(m, c.id);
    expect(finishReviewCycle(m, c.id)).toEqual(closed);
    expect(
      reviewStatus(
        closed,
        closed.reviews.find((r) => r.agentId === b)!,
      ),
    ).toBe("Closed without feedback");
    expect(() => fileCycleSelfReview(m, b, own)).toThrow();
    expect(() =>
      shareCycleFeedback(m, { ...verdict, agentId: b }, "HR"),
    ).toThrow();
    const ack = receiveCycleFeedback(m, c.id, a);
    expect(receiveCycleFeedback(m, c.id, a)).toEqual(ack);
    expect(ack.acknowledged).toBeTruthy();
    s.db.close();
    s = new Store(path);
    new Manual(s);
    expect(myReviewCycles(s, a)[0]!.review).toEqual(ack);
    expect(myReviewCycles(s, a)[0]!.closedAt).toBe(closed.closedAt);
  } finally {
    s.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
